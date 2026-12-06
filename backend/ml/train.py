"""Train and compare fixed, deterministic CPU budgets on chronological holdouts."""
import platform
from time import perf_counter

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.base import clone
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import ExtraTreesRegressor, HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.inspection import permutation_importance
from sklearn.linear_model import Ridge
from sklearn.multioutput import MultiOutputRegressor
from sklearn.pipeline import Pipeline
from threadpoolctl import threadpool_limits

from backend.data.common import IMPACTS, MODELS, PREDICTORS, REPORTS, TARGETS, cleaned_data, write_json
from backend.ml.evaluate import figures, metrics
from backend.ml.preprocessing import preprocessing

SEED = 42
LABELS = {"ridge": "Ridge Regression", "random_forest": "Random Forest", "extra_trees": "Extra Trees",
          "gradient_boosting": "HistGradientBoosting", "dummy": "DummyRegressor",
          "last_known": "Dernière observation connue"}
KEY = ["Model", "Query Length", "Host", "Hardware"]
VALIDATION_TRIALS = {
    "ridge": [{}, {"alpha": 1}],
    "random_forest": [{}, {"max_depth": 20, "min_samples_leaf": 2}],
    "extra_trees": [{}, {"max_depth": 22, "min_samples_leaf": 1}],
    "gradient_boosting": [{}, {"estimator__max_iter": 140, "estimator__max_leaf_nodes": 31}],
    "dummy": [{}],
}


def date_splits(frame):
    dates = pd.DatetimeIndex(frame.SnapshotDate.dropna().unique()).sort_values()
    first, second = int(len(dates) * .70), int(len(dates) * .85)
    return {"train": dates[:first], "validation": dates[first:second], "test": dates[second:]}


def predictors():
    return {
        "ridge": Ridge(alpha=10),
        "random_forest": RandomForestRegressor(n_estimators=45, max_depth=16, min_samples_leaf=3,
                                                random_state=SEED, n_jobs=2),
        "extra_trees": ExtraTreesRegressor(n_estimators=50, max_depth=18, min_samples_leaf=2,
                                           random_state=SEED, n_jobs=2),
        "gradient_boosting": MultiOutputRegressor(HistGradientBoostingRegressor(
            max_iter=110, max_leaf_nodes=24, min_samples_leaf=15, random_state=SEED, early_stopping=False)),
        "dummy": DummyRegressor(strategy="mean"),
    }


def run():
    observations = cleaned_data()
    dates = date_splits(observations)
    usable = observations.dropna(subset=["SnapshotDate", *TARGETS])
    sets = {part: usable[usable.SnapshotDate.isin(group)].reset_index(drop=True) for part, group in dates.items()}
    history = sets.pop("train")
    y_train = history[TARGETS].to_numpy()
    scales = np.mean(np.abs(y_train), axis=0)
    MODELS.mkdir(parents=True, exist_ok=True)
    fitted, times, measured, aggregates, samples, table = {}, {}, {}, {}, [], []
    trials = {}

    def assess(name, split, forecast, elapsed):
        frame = sets[split]
        actual = frame[TARGETS].to_numpy()
        score = metrics(actual, forecast, scales)
        measured.setdefault(name, {})[split] = score
        aggregates.setdefault(name, {})[split] = float(np.mean([row["normalized_mae"] for row in score.values()]))
        for i, target in enumerate(IMPACTS):
            table.append({"algorithm": name, "label": LABELS[name], "split": split, "target": target,
                          **score[target], "training_seconds": times[name],
                          "inference_ms_per_row": elapsed * 1000 / len(frame), "rows": len(frame)})
            samples.append(pd.DataFrame({"algorithm": name, "split": split, "target": target,
                                         "snapshot": frame.SnapshotDate.dt.strftime("%Y-%m-%d"),
                                         "model": frame.Model, "actual": actual[:, i],
                                         "predicted": forecast[:, i], "residual": actual[:, i] - forecast[:, i]}))

    def pipeline_forecast(model, frame):
        started = perf_counter()
        values = np.maximum(model.predict(frame[PREDICTORS]), 0)
        return values, perf_counter() - started

    started = perf_counter()
    last = history.groupby(KEY, dropna=False).SnapshotDate.transform("max").eq(history.SnapshotDate)
    lookup = history.loc[last, KEY + TARGETS].groupby(KEY, dropna=False)[TARGETS].mean()
    times["last_known"] = perf_counter() - started

    def last_forecast(frame):
        started = perf_counter()
        aligned = lookup.reindex(pd.MultiIndex.from_frame(frame[KEY]))
        forecast = aligned.to_numpy()
        unknown = np.isnan(forecast).any(axis=1)
        forecast[unknown] = scales
        return forecast, perf_counter() - started, int(unknown.sum())

    for name, estimator in predictors().items():
        validation = sets["validation"]
        actual = validation[TARGETS].to_numpy()
        best = None
        trials[name] = []
        for settings in VALIDATION_TRIALS[name]:
            regressor = clone(estimator).set_params(**settings)
            trial = Pipeline([("preprocess", preprocessing(scale=name == "ridge")), ("regressor", regressor)])
            started = perf_counter()
            trial.fit(history[PREDICTORS], y_train)
            duration = perf_counter() - started
            forecast, inference = pipeline_forecast(trial, validation)
            error = float(np.mean(np.abs(actual - forecast).mean(axis=0) / scales))
            trials[name].append({"overrides": settings, "validation_mean_normalized_mae": error,
                                 "training_seconds": duration})
            if best is None or error < best[0]:
                best = (error, trial, duration, forecast, inference)
        _, model, times[name], forecast, inference = best
        fitted[name] = model
        joblib.dump(model, MODELS / f"{name}.joblib", compress=3)
        assess(name, "validation", forecast, inference)
        print(name, round(times[name], 2), round(aggregates[name]["validation"], 5), flush=True)

    fallback = {}
    values, elapsed, fallback["validation"] = last_forecast(sets["validation"])
    assess("last_known", "validation", values, elapsed)
    preferred = min((name for name in fitted if name != "dummy"), key=lambda name: aggregates[name]["validation"])
    joblib.dump(fitted[preferred], MODELS / "best_model.joblib", compress=3)

    for name, model in fitted.items():
        assess(name, "test", *pipeline_forecast(model, sets["test"]))
    values, elapsed, fallback["test"] = last_forecast(sets["test"])
    assess("last_known", "test", values, elapsed)
    validation = sets["validation"].sample(n=min(2000, len(sets["validation"])), random_state=SEED)

    def normalized_score(model, frame, actual):
        error = np.abs(actual - np.maximum(model.predict(frame), 0)).mean(axis=0)
        return -float(np.mean(error / scales))

    permutation = permutation_importance(fitted[preferred], validation[PREDICTORS], validation[TARGETS].to_numpy(),
                                         scoring=normalized_score, n_repeats=3, random_state=SEED)
    importance = sorted([{"feature": name, "importance": float(v), "std": float(s)}
                         for name, v, s in zip(PREDICTORS, permutation.importances_mean,
                                               permutation.importances_std)],
                        key=lambda row: row["importance"], reverse=True)
    metadata = {"seed": SEED, "preferred": preferred, "python": platform.python_version(),
                "scikit_learn": sklearn.__version__, "predictors": PREDICTORS, "targets": TARGETS,
                "excluded_incomplete_rows": int(len(observations) - len(usable)),
                "normalization": dict(zip(IMPACTS, map(float, scales))),
                "selection_metric": "Mean of target MAE divided by mean absolute training target",
                "selection_scope": "Four learned regressors, selected using validation only",
                "validation_trials": trials,
                "test_policy": "Models frozen after train; final test evaluated after selection",
                "last_known_fallback_rows": fallback,
                "settings": {name: repr(model.named_steps["regressor"]) for name, model in fitted.items()},
                "splits": {part: {"dates": len(group), "start": str(group.min().date()),
                                  "end": str(group.max().date()),
                                  "rows": len(history if part == "train" else sets[part])}
                           for part, group in dates.items()}}
    result = {"preferred": preferred, "labels": LABELS, "scores": measured, "aggregates": aggregates,
              "importance": importance, "metadata": metadata}
    comparison = pd.DataFrame(table)
    predictions = pd.concat(samples, ignore_index=True)
    comparison.to_csv(REPORTS / "model_comparison.csv", index=False)
    predictions.to_csv(REPORTS / "ml_predictions.csv", index=False)
    write_json(REPORTS / "ml_metrics.json", result)
    write_json(REPORTS / "training_metadata.json", metadata)
    figures(comparison, predictions[predictions.split.eq("test")], preferred, importance)
    print(f"Preferred: {preferred}, validation nMAE={aggregates[preferred]['validation']:.5f}", flush=True)


if __name__ == "__main__":
    with threadpool_limits(limits=2):
        run()
