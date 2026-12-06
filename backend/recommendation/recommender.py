"""Use comparable, dated observations and preserve hard constraints."""
from functools import lru_cache

import pandas as pd

from backend.data.common import IMPACTS, PERFORMANCE, QUALITY, TARGETS, UNCERTAINTY, cleaned_data
from backend.impact.calculator import comparison
from backend.recommendation.baseline import quality_first
from backend.recommendation.pareto import frontier
from backend.recommendation.scoring import environmental, minmax, suitability
from backend.recommendation.task_mapping import TASKS
from backend.recommendation.token_optimizer import optimized_prompt, output_tokens

LATENCY, THROUGHPUT = PERFORMANCE[0], PERFORMANCE[2]
IDENTITY_KEY = ["Model", "API ID", "Host", "Hardware"]
RECOMMENDATION_VALUES = [*QUALITY, LATENCY, THROUGHPUT, *TARGETS, *UNCERTAINTY]


@lru_cache(maxsize=1)
def dataset():
    return cleaned_data()


def resolve_observations(frame):
    unique = frame.drop_duplicates(subset=[*IDENTITY_KEY, *RECOMMENDATION_VALUES])
    ambiguous = unique.duplicated(IDENTITY_KEY, keep=False)
    return unique.loc[~ambiguous].copy(), int(ambiguous.sum())


def observed_cohort(tokens):
    matching = dataset().loc[lambda frame: frame["Query Length"].eq(tokens)]
    snapshot = matching.SnapshotDate.max()
    frame, conflicts = resolve_observations(matching[matching.SnapshotDate.eq(snapshot)])
    return frame, str(snapshot.date()), conflicts


def catalog_row(model, tokens):
    history = dataset().loc[lambda frame: frame.Model.eq(model) & frame["Query Length"].eq(tokens)]
    if history.empty:
        raise ValueError("Cette variante ne possède aucune observation pour ce budget.")
    rows, _ = resolve_observations(history[history.SnapshotDate.eq(history.SnapshotDate.max())])
    if len(rows) != 1:
        raise ValueError("Dernier instantané ambigu pour cette variante et ce budget.")
    return rows.iloc[0]


def impact_values(row):
    return dict(zip(IMPACTS, map(float, row[TARGETS])))


def output_comparison(row, volume):
    frame = dataset()
    for column in IDENTITY_KEY:
        frame = frame[frame[column].eq(row[column])]
    frame = frame[frame.SnapshotDate.eq(row.SnapshotDate)]
    current = int(row["Query Length"])
    for length in sorted(frame["Query Length"].unique()):
        if length <= current:
            continue
        longer, _ = resolve_observations(frame[frame["Query Length"].eq(length)])
        if len(longer) == 1 and longer[TARGETS].notna().all(axis=None):
            return {"shorter_tokens": current, "longer_tokens": int(length),
                    "snapshot": str(row.SnapshotDate.date()),
                    "annual": comparison(impact_values(longer.iloc[0]), impact_values(row), volume)}
    return None


def candidate(row, used):
    return {"model": row.Model, "variant": row.Model, "provider": row.Company,
            "api_id": row["API ID"], "host": row.Host, "hardware": row.Hardware,
            "snapshot": str(row.SnapshotDate.date()), "tokens": int(row["Query Length"]),
            "quality": float(row.score), "benchmark_coverage": int(row.coverage),
            "benchmark_total": len(used), "benchmarks": {
                key: float(row[key]) if pd.notna(row[key]) else None for key in used},
            "latency": float(row[LATENCY]), "throughput": float(row[THROUGHPUT]),
            "impact": impact_values(row), "uncertainty": {
                name: float(row[col]) if pd.notna(row[col]) else None for name, col in zip(IMPACTS, UNCERTAINTY)},
            "environmental_score": float(row.environmental_score), "pareto": bool(row.pareto),
            "estimate_source": "official_dataset", "constraints_satisfied": True}


def rank(request):
    tokens, token_reason = output_tokens(request)
    frame, snapshot, conflicts = observed_cohort(tokens)
    frame["score"], frame["coverage"], coverage_ok, used, coverage = suitability(frame, TASKS[request.task][2])
    quality_ok = coverage_ok & frame.score.ge(request.min_quality)
    performance_ok = frame[LATENCY].le(request.max_latency) & frame[THROUGHPUT].ge(request.min_throughput)
    data_ok = frame[TARGETS].notna().all(axis=1)
    feasible = frame[quality_ok & performance_ok & data_ok].copy()
    cohort = {"snapshot": snapshot, "observations": len(frame), "ambiguous_rows_excluded": conflicts,
              "quality_pass": int(quality_ok.sum()), "performance_pass": int(performance_ok.sum()),
              "impact_available": int(data_ok.sum()), "feasible": len(feasible),
              "benchmark_reference_coverage": coverage, "benchmarks_used": used}
    if feasible.empty:
        return feasible, cohort, token_reason
    feasible["environmental_score"] = environmental(feasible, [request.energy_priority, request.carbon_priority,
                                                               request.water_priority])
    feasible["pareto"] = frontier(feasible[TARGETS].to_numpy())
    speed = minmax(feasible[[LATENCY, THROUGHPUT]])
    feasible["weighted_score"] = (request.quality_weight * feasible.score +
                                  request.performance_weight * 50 * (1 - speed[LATENCY] + speed[THROUGHPUT]) +
                                  request.sustainability_weight * feasible.environmental_score)
    feasible = feasible.sort_values(["pareto", "environmental_score", "score", "Model"],
                                    ascending=[False, False, False, True])
    return feasible, cohort, token_reason


def recommend(request):
    feasible, cohort, token_reason = rank(request)
    tokens, _ = output_tokens(request)
    used = cohort["benchmarks_used"]
    result = {"status": "no_feasible_model", "tokens": tokens, "token_reason": token_reason,
              "cohort": cohort, "annual_requests": request.annual_requests,
              "explanation": "Aucune observation ne satisfait ensemble les seuils et la couverture requise.",
              "prompt": optimized_prompt(request, tokens), "recommendation": None, "alternatives": [],
              "strategies": {}, "annual": None, "output_comparison": None, "candidates": []}
    if feasible.empty:
        return result
    optimal = feasible.iloc[0]
    baseline = quality_first(feasible)
    weighted = feasible.sort_values(["weighted_score", "score", "Model"], ascending=[False, False, True]).iloc[0]
    strategies = {key: candidate(row, used) for key, row in
                  [("quality_first", baseline), ("weighted", weighted), ("pareto", optimal)]}
    result.update(status="ok", recommendation=strategies["pareto"], strategies=strategies,
                  alternatives=[candidate(row, used) for _, row in feasible.iloc[1:4].iterrows()],
                  candidates=[candidate(row, used) for _, row in feasible.iterrows()],
                  annual=comparison(impact_values(baseline), impact_values(optimal), request.annual_requests),
                  output_comparison=output_comparison(optimal, request.annual_requests),
                  explanation=(f"{optimal.Model} satisfait les seuils et appartient au front de Pareto. "
                               "Le score environnemental pondéré départage les modèles non dominés. "
                               "La qualité relative repose sur les benchmarks disponibles dans cette population."))
    return result


def simulate(request, baseline_model=None, recommended_model=None):
    result = recommend(request)
    if result["status"] != "ok" or not (baseline_model or recommended_model):
        return result
    feasible, cohort, _ = rank(request)

    def resolve(name, default):
        if name is None:
            return default
        rows = feasible[feasible.Model.eq(name)]
        if len(rows) != 1:
            raise ValueError(f"{name} ne possède pas d’observation admissible unique dans ce scénario.")
        return rows.iloc[0]

    baseline = resolve(baseline_model, quality_first(feasible))
    optimal = resolve(recommended_model, feasible.iloc[0])
    used = cohort["benchmarks_used"]
    result.update(recommendation=candidate(optimal, used), simulation_baseline=candidate(baseline, used),
                  explanation="Comparaison des observations sélectionnées sous les mêmes contraintes.",
                  annual=comparison(impact_values(baseline), impact_values(optimal), request.annual_requests),
                  output_comparison=output_comparison(optimal, request.annual_requests))
    return result
