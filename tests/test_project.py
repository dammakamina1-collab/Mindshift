import hashlib
import json

import numpy as np
import pytest
from fastapi.testclient import TestClient
from threadpoolctl import threadpool_limits

from backend.app import main
from backend.app.audit import PROMPT_SCENARIOS, SCENARIOS, verify_scenario
from backend.data.common import IMPACTS, PREDICTORS, REPORTS, TARGETS, source_path
from backend.impact.calculator import comparison
from backend.ml.evaluate import metrics
from backend.ml.model_registry import ALGORITHMS, load_model
from backend.recommendation.pareto import frontier
from backend.recommendation.recommender import dataset, resolve_observations

client = TestClient(main.app)


def body(path, data=None):
    response = client.get(path) if data is None else client.post(path, json=data)
    assert response.status_code == 200, response.text[:500]
    return response.json()


def test_health_and_documentation():
    assert body("/api/health") == {"status": "ok", "missing": []}
    assert "Swagger UI" in client.get("/docs").text
    assert "/api/recommend" in body("/openapi.json")["paths"]


@pytest.mark.parametrize("route", ["summary", "quality-report", "features", "preview", "charts"])
def test_dataset_endpoints(route):
    assert body("/api/dataset/" + route)


def test_raw_unchanged_and_feature_contract():
    quality = body("/api/dataset/quality-report")
    assert hashlib.sha256(source_path().read_bytes()).hexdigest() == quality["sha256"]
    assert quality["raw"] == dict(rows=59926, columns=109, models=82, api_ids=62, providers=8, snapshots=402)
    assert quality["clean"]["columns"] == 33
    assert quality["entirely_empty"] == ["Chatbot Arena"]
    assert quality["output_tokens"] == {"Short": 300, "Medium": 1000, "Long": 1500, "Extra Long": 2000}
    assert not set(PREDICTORS) & set(TARGETS)
    assert quality["clean_missing"]["IFBench (Instruction Following)"] > 0
    assert dataset().groupby("API ID").Model.nunique().max() > 1


def test_preview_and_download():
    result = body("/api/dataset/preview?q=Claude&sort=Model&ascending=true&limit=3")
    assert len(result["rows"]) == 3 and all("Claude" in row["Model"] for row in result["rows"])
    with client.stream("GET", "/api/dataset/download") as response:
        assert response.status_code == 200 and "attachment" in response.headers["content-disposition"]
        assert next(response.iter_bytes()).startswith(b"SnapshotDate,Model")


def test_ml_artifacts_scores_split_and_selection():
    for name in (*ALGORITHMS, "best_model"):
        assert load_model(name).named_steps["preprocess"].feature_names_in_.tolist() == PREDICTORS
    result = body("/api/ml/metrics")
    rows = body("/api/ml/algorithms")
    assert len(rows) == 36
    splits = result["metadata"]["splits"]
    assert [splits[part]["dates"] for part in ("train", "validation", "test")] == [281, 60, 61]
    assert splits["train"]["end"] < splits["validation"]["start"] < splits["test"]["start"]
    assert splits["validation"]["end"] < splits["test"]["start"]
    assert result["preferred"] == min(set(ALGORITHMS) - {"dummy"},
                                      key=lambda name: result["aggregates"][name]["validation"])
    for split in ("validation", "test"):
        assert {row["rows"] for row in rows if row["split"] == split} == {splits[split]["rows"]}
    points = body("/api/ml/predictions?limit=5")
    assert len(points) == 5 and all(point["predicted"] >= 0 for point in points)
    assert all(abs(point["actual"] - point["predicted"] - point["residual"]) < 1e-8 for point in points)


def test_recompute_test_metrics_from_loaded_artifacts():
    evidence = body("/api/ml/metrics")
    split = evidence["metadata"]["splits"]["test"]
    frame = dataset()
    held_out = frame[frame.SnapshotDate.between(split["start"], split["end"])].dropna(subset=TARGETS)
    assert len(held_out) == split["rows"]
    scales = [evidence["metadata"]["normalization"][key] for key in IMPACTS]
    with threadpool_limits(limits=2):
        for name in (*ALGORITHMS, "best_model"):
            predicted = np.maximum(load_model(name).predict(held_out[PREDICTORS]), 0)
            live = metrics(held_out[TARGETS].to_numpy(), predicted, scales)
            saved = evidence["scores"][evidence["preferred"] if name == "best_model" else name]["test"]
            for target in IMPACTS:
                assert live[target] == pytest.approx(saved[target], abs=1e-10)


@pytest.mark.parametrize("scenario", SCENARIOS.values(), ids=SCENARIOS.keys())
def test_scenarios(scenario):
    result = body("/api/recommend", scenario)
    model = result["recommendation"]["model"]
    learning = body("/api/learning/recommend", {"model": model, "task": scenario["task"]})
    verify_scenario(scenario, result, learning)
    assert body("/api/compare-strategies", scenario)["strategies"] == result["strategies"]
    cohorts = body("/api/simulate-impact", {**scenario, "employees": 100, "baseline_model": model})
    assert cohorts["annual_requests"] == 220000
    assert all(row["absolute_savings"] == 0 for row in cohorts["annual"].values())
    prediction = body("/api/predict-impact", {"model": model, "tokens": result["tokens"]})
    assert prediction["dataset_estimate"] == result["recommendation"]["impact"]
    assert set(prediction["predictions"]) == set(ALGORITHMS)
    assert all(np.isfinite(v) and v >= 0 for row in prediction["predictions"].values() for v in row.values())


def test_pareto_and_signed_impact():
    assert frontier([[1, 2, 3], [2, 1, 3], [3, 3, 3], [1, 2, 3]]).tolist() == [True, True, False, True]
    values = comparison({"energy": 2, "carbon": 3, "water": 0}, {"energy": 4, "carbon": 1, "water": 2}, 1000)
    assert values["energy"]["percent_savings"] == -100
    assert values["water"]["percent_savings"] is None
    assert values["water"]["absolute_savings"] == -2


def test_weights_constraints_and_budget_influence():
    first = body("/api/recommend", {})
    second = body("/api/recommend", {"output_tokens": 1500})
    assert first["tokens"] != second["tokens"]
    assert first["candidates"] != second["candidates"]
    weighted = body("/api/compare-strategies", {"quality_weight": 1, "performance_weight": 0,
                                                 "sustainability_weight": 0})
    assert weighted["strategies"]["weighted"] == weighted["strategies"]["quality_first"]
    impossible = body("/api/recommend", {"min_throughput": 1000})
    assert impossible["status"] == "no_feasible_model" and not impossible["strategies"]


def test_conflicting_observations_are_not_arbitrarily_selected():
    rows = dataset().query("Model == 'DeepSeek V3 (DeepSeek)' and length == 'Short'")
    latest = rows[rows.SnapshotDate.eq(rows.SnapshotDate.max())]
    resolved, count = resolve_observations(latest)
    assert count == 2 and resolved.empty


def test_learning_preferences_and_task_relevance():
    catalog = body("/api/learning/resources")
    assert len(catalog) == len({entry["id"] for entry in catalog})
    assert any(row["type"] == "certification" and row["credential"] for row in catalog)
    for task in ["data_analysis", "letter"]:
        path = body("/api/learning/recommend", {"model": "GPT-5 (high)", "task": task, "language": "fr",
                                              "level": "beginner", "budget": "free"})
        assert path["steps"]
        assert all(x["resource"]["language"] == "fr" and task in x["resource"]["tasks"] for x in path["steps"])


def test_missing_artifacts(monkeypatch, tmp_path):
    from backend.app.api import data
    monkeypatch.setattr(data, "REPORTS", tmp_path)
    data.report.cache_clear()
    try:
        assert client.get("/api/dataset/summary").status_code == 503
    finally:
        data.report.cache_clear()
    monkeypatch.setattr(main, "MODELS", tmp_path)
    assert body("/api/health")["status"] == "degraded"


def test_invalid_inputs_and_json_safety():
    assert client.post("/api/recommend", json={"employees": -1}).status_code == 422
    assert client.post("/api/recommend", json={"task": "letter"}).status_code == 422
    assert client.post("/api/recommend", json={"file": "example.pdf"}).status_code == 422
    assert client.post("/api/recommend", content='{"max_latency":NaN}').status_code == 422
    assert client.post("/api/predict-impact", json={"model": "unobserved", "tokens": 300}).status_code == 422
    assert client.get("/api/dataset/preview?limit=10000").status_code == 422
    json.loads((REPORTS / "ml_metrics.json").read_text(), parse_constant=lambda token: pytest.fail(token))


@pytest.mark.parametrize("support", PROMPT_SCENARIOS)
def test_prompt_recommendations(support):
    prompt, task = PROMPT_SCENARIOS[support]
    reply = body("/api/recommend-prompt", {"prompt": prompt, "input_type": support})
    assert reply["interpretation"]["task"] == reply["request"]["task"] == task
    assert reply["interpretation"]["source"] == "text_similarity"
    assert reply["result"]["status"] == "ok"
    assert reply["result"] == body("/api/recommend", reply["request"])
    assert prompt not in json.dumps(reply, ensure_ascii=False)


def test_prompt_intent_changes_the_analysis_for_the_same_support():
    response = body("/api/recommend-prompt", {"prompt": "Donne une formule SOMME.SI pour Excel.", "input_type": "excel"})
    assert response["interpretation"]["task"] == "formula"
    assert response["result"]["tokens"] == 300
    response = body("/api/recommend-prompt", {"prompt": "Fais un résumé détaillé.", "input_type": "pdf"})
    assert response["interpretation"]["complexity"] == "complex"
    assert response["result"]["tokens"] == 1000
    response = body("/api/recommend-prompt", {"prompt": "Rédige une lettre administrative.", "input_type": "prompt"})
    assert response["interpretation"]["task"] == "letter"


def test_prompt_support_fallback_and_input_validation():
    response = body("/api/recommend-prompt", {"prompt": "Bonjour  ", "input_type": "pdf"})
    assert response["interpretation"]["task"] == "summary"
    assert response["interpretation"]["source"] == "support_default"
    for payload in [{"prompt": "     "}, {"prompt": "z" * 4001}, {"prompt": "Bonjour", "input_type": "png"},
                    {"prompt": "Bonjour", "input_type": "pdf", "file": "report.pdf"}]:
        assert client.post("/api/recommend-prompt", json=payload).status_code == 422


def test_performance_report_ranks_measured_predictors_and_covers_the_catalog():
    result = body("/api/ml/performance-report")
    predictors = result["algorithms"]
    metrics_report = body("/api/ml/metrics")
    comparison = body("/api/ml/algorithms")
    assert set(row["algorithm"] for row in predictors) == set(metrics_report["aggregates"])
    assert [row["validation_nmae"] for row in predictors] == sorted(row["validation_nmae"] for row in predictors)
    learned = [row for row in predictors if row["algorithm"] not in {"dummy", "last_known"}]
    assert result["best_overall"] == predictors[0]["algorithm"]
    assert result["best_learned"] == learned[0]["algorithm"] == metrics_report["preferred"]
    assert result["fastest_overall"] == min(predictors, key=lambda row: row["inference_ms_per_row"])["algorithm"]
    assert result["fastest_learned"] == min(learned, key=lambda row: row["inference_ms_per_row"])["algorithm"]
    for row in predictors:
        identifier = row["algorithm"]
        assert row["validation_nmae"] == pytest.approx(metrics_report["aggregates"][identifier]["validation"])
        assert row["test_nmae"] == pytest.approx(metrics_report["aggregates"][identifier]["test"])
        test_rows = [x for x in comparison if x["algorithm"] == identifier and x["split"] == "test"]
        assert row["training_seconds"] == pytest.approx(test_rows[0]["training_seconds"])
        assert row["inference_ms_per_row"] == pytest.approx(test_rows[0]["inference_ms_per_row"])
    assert {row["model"] for row in result["catalog"]} == set(dataset().Model.unique())
    for target in IMPACTS:
        assert sum(row["targets"].get(target, {}).get("rows", 0) for row in result["catalog"]) == result["test_rows"]


def test_performance_report_recomputes_catalog_errors_from_holdout_predictions():
    from backend.app.api.ml import saved_predictions

    result = body("/api/ml/performance-report?algorithm=ridge")
    assert result["catalog_algorithm"] == "ridge"
    assert any(not row["targets"] for row in result["catalog"])
    actual = saved_predictions().query("algorithm == 'ridge' and split == 'test' and target == 'energy'")
    by_model = {row["model"]: row["targets"].get("energy") for row in result["catalog"]}
    for model, group in actual.groupby("model"):
        errors = group.actual.to_numpy() - group.predicted.to_numpy()
        assert by_model[model]["mae"] == pytest.approx(np.mean(np.abs(errors)))
        assert by_model[model]["rmse"] == pytest.approx(np.sqrt(np.mean(errors ** 2)))
        if group.actual.nunique() <= 1:
            assert by_model[model]["r2"] is None
    assert client.get("/api/ml/performance-report?algorithm=unknown").status_code == 422
