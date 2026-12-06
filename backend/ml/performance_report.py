"""Evaluate catalog slices from saved holdout predictions and rank existing predictors."""
from functools import lru_cache

import pandas as pd
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error

from backend.data.common import IMPACTS, REPORTS

BASELINES = {"last_known", "dummy"}
METRIC_COLUMNS = ["mae", "rmse", "r2", "normalized_mae"]


def rank_predictors(comparison):
    results = []
    for algorithm, rows in comparison.groupby("algorithm", sort=False):
        validation = rows[rows.split.eq("validation")]
        test = rows[rows.split.eq("test")]
        results.append({
            "algorithm": algorithm,
            "label": test.label.iloc[0],
            "baseline": algorithm in BASELINES,
            "validation_nmae": float(validation.normalized_mae.mean()),
            "test_nmae": float(test.normalized_mae.mean()),
            "training_seconds": float(test.training_seconds.iloc[0]),
            "inference_ms_per_row": float(test.inference_ms_per_row.iloc[0]),
            "test_targets": test.set_index("target")[METRIC_COLUMNS].to_dict(orient="index"),
        })
    return sorted(results, key=lambda item: (item["validation_nmae"], item["inference_ms_per_row"], item["algorithm"]))


@lru_cache(maxsize=2)
def final_predictions(path, _modified_ns):
    columns = ["algorithm", "split", "target", "model", "actual", "predicted"]
    frame = pd.read_csv(path, usecols=columns)
    return frame[frame.split.eq("test")]


def catalog_performance(catalog, test, scales):
    groups = test.groupby("model")
    rows = []
    for model, rows_in_catalog in catalog.groupby("Model", sort=True):
        measured = groups.get_group(model) if model in groups.groups else test.iloc[:0]
        targets = {}
        for target, sample in measured.groupby("target"):
            mae = mean_absolute_error(sample.actual, sample.predicted)
            targets[target] = {
                "rows": len(sample),
                "mae": float(mae),
                "rmse": float(root_mean_squared_error(sample.actual, sample.predicted)),
                "normalized_mae": float(mae / scales[target]),
                "r2": float(r2_score(sample.actual, sample.predicted)) if sample.actual.nunique() > 1 else None,
            }
        rows.append({"model": model, "provider": ", ".join(sorted(rows_in_catalog.Company.unique())), "targets": targets})
    return rows


def performance_report(catalog, algorithm):
    comparison = pd.read_csv(REPORTS / "model_comparison.csv")
    metadata = pd.read_json(REPORTS / "training_metadata.json", typ="series")
    ranked = rank_predictors(comparison)
    learned = [row for row in ranked if not row["baseline"]]
    fastest = min(ranked, key=lambda item: (item["inference_ms_per_row"], item["validation_nmae"]))
    fastest_learned = min(learned, key=lambda item: (item["inference_ms_per_row"], item["validation_nmae"]))
    selected = algorithm or learned[0]["algorithm"]
    if not any(item["algorithm"] == selected for item in ranked):
        raise ValueError("Algorithme inconnu.")
    path = REPORTS / "ml_predictions.csv"
    frame = final_predictions(path, path.stat().st_mtime_ns)
    test = frame[frame.algorithm.eq(selected)]
    return {
        "algorithms": ranked,
        "best_overall": ranked[0]["algorithm"],
        "best_learned": learned[0]["algorithm"],
        "fastest_overall": fastest["algorithm"],
        "fastest_learned": fastest_learned["algorithm"],
        "catalog_algorithm": selected,
        "catalog": catalog_performance(catalog, test, metadata["normalization"]),
        "validation_rows": int(metadata["splits"]["validation"]["rows"]),
        "test_rows": int(metadata["splits"]["test"]["rows"]),
    }
