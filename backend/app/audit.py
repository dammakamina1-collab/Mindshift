"""Exercise the real HTTP server and save end-to-end scenario evidence."""
import argparse

import httpx
import numpy as np

from backend.data.common import IMPACTS, REPORTS, write_json
from backend.recommendation.pareto import frontier

SCENARIOS = {
    "municipality_excel": {"organization": "municipality", "input_type": "excel", "task": "data_analysis"},
    "agency_pdf": {"organization": "agency", "input_type": "pdf", "task": "summary",
                   "complexity": "complex", "min_quality": 45, "max_latency": 15},
    "ministry_word": {"organization": "ministry", "input_type": "word", "task": "letter",
                      "min_quality": 55, "max_latency": 20},
    "employee_prompt": {"organization": "employee", "input_type": "prompt", "task": "question",
                         "complexity": "simple", "min_quality": 45, "max_latency": 5, "min_throughput": 35},
}
PROMPT_SCENARIOS = {
    "excel": ("Analyse les dépenses par service dans mon tableau et indique les écarts importants.", "data_analysis"),
    "pdf": ("Résume le rapport en cinq points et indique les principales décisions.", "summary"),
    "word": ("Rédige une lettre administrative pour confirmer la réception d’une demande.", "letter"),
    "prompt": ("Explique-moi comment suivre les demandes des citoyens dans ma commune.", "question"),
}


def verify_scenario(body, result, learning):
    winner = result["recommendation"]
    assert result["status"] == "ok" and winner["pareto"]
    assert learning["model"] == winner["model"] and learning["steps"]
    assert all(step["resource"]["provider"] in {"all", winner["provider"]} for step in learning["steps"])
    candidates = result["candidates"]
    baseline = result["strategies"]["quality_first"]
    assert baseline["quality"] == max(row["quality"] for row in candidates)
    flags = frontier([[row["impact"][key] for key in IMPACTS] for row in candidates])
    np.testing.assert_array_equal(flags, [row["pareto"] for row in candidates])
    for row in [*candidates, *result["strategies"].values()]:
        assert row["quality"] >= body.get("min_quality", 50)
        assert row["latency"] <= body.get("max_latency", 10)
        assert row["throughput"] >= body.get("min_throughput", 25)
        assert row["snapshot"] == winner["snapshot"] and row["tokens"] == winner["tokens"]
        assert row["estimate_source"] == "official_dataset"
    volume = body.get("employees", 50) * body.get("daily_requests", 10) * body.get("working_days", 220)
    assert result["annual_requests"] == volume
    for key in IMPACTS:
        expected, actual = baseline["impact"][key], winner["impact"][key]
        values = result["annual"][key]
        np.testing.assert_allclose([values["baseline"], values["recommendation"], values["absolute_savings"]],
                                   [expected * volume / 1000, actual * volume / 1000,
                                    (expected - actual) * volume / 1000])
        if expected:
            np.testing.assert_allclose(values["percent_savings"], (expected - actual) / expected * 100)


def run(base_url):
    evidence = {}
    with httpx.Client(base_url=base_url, timeout=30, trust_env=False) as client:
        def request(method, url, **kwargs):
            response = client.request(method, url, **kwargs)
            response.raise_for_status()
            return response.json()

        health = request("GET", "/api/health")
        assert health["status"] == "ok"
        swagger = client.get("/docs")
        assert swagger.is_success and "Swagger UI" in swagger.text
        paths = request("GET", "/openapi.json")["paths"]
        assert len(paths) >= 17
        for identifier, body in SCENARIOS.items():
            result = request("POST", "/api/recommend", json=body)
            winner = result["recommendation"]
            assert winner is not None, (identifier, result["cohort"])
            learning = request("POST", "/api/learning/recommend", json={"model": winner["model"], "task": body["task"]})
            verify_scenario(body, result, learning)
            assert request("POST", "/api/compare-strategies", json=body)["strategies"] == result["strategies"]
            assert request("POST", "/api/simulate-impact", json=body)["annual"] == result["annual"]
            prediction = request("POST", "/api/predict-impact", json={"model": winner["model"], "tokens": result["tokens"]})
            assert prediction["dataset_estimate"] == winner["impact"]
            evidence[identifier] = {"input": body, "result": result, "learning": learning, "prediction": prediction}
            print(identifier, winner["model"], result["tokens"], {
                key: round(result["annual"][key]["percent_savings"], 3) for key in IMPACTS})
        failed = request("POST", "/api/recommend", json={"min_throughput": 1000})
        assert failed["status"] == "no_feasible_model" and failed["recommendation"] is None
        strict_word = request("POST", "/api/recommend", json={**SCENARIOS["ministry_word"], "max_latency": 8})
        assert strict_word["status"] == "no_feasible_model"
        municipality = evidence["municipality_excel"]["result"]
        reverse = request("POST", "/api/simulate-impact", json={
            **SCENARIOS["municipality_excel"], "baseline_model": municipality["recommendation"]["model"],
            "recommended_model": municipality["strategies"]["quality_first"]["model"],
        })
        assert all(value["absolute_savings"] < 0 for value in reverse["annual"].values())
        prompt_evidence = {}
        for support, (prompt, task) in PROMPT_SCENARIOS.items():
            body = {"prompt": prompt, "input_type": support}
            reply = request("POST", "/api/recommend-prompt", json=body)
            assert reply["interpretation"]["task"] == task
            assert reply["interpretation"]["source"] == "text_similarity"
            assert reply["result"]["status"] == "ok"
            assert reply["result"] == request("POST", "/api/recommend", json=reply["request"])
            prompt_evidence[support] = {"input": body, "response": reply}
            print("prompt", support, task, reply["result"]["recommendation"]["model"], reply["result"]["tokens"])
        for path in ["/dataset/summary", "/dataset/quality-report", "/dataset/features", "/dataset/preview",
                     "/dataset/charts", "/ml/metrics", "/ml/algorithms", "/ml/predictions",
                     "/models", "/tasks", "/learning/resources"]:
            request("GET", "/api" + path)
    write_json(REPORTS / "audit_scenarios.json", {"swagger": True, "health": health, "scenarios": evidence,
                                                "no_feasible": failed, "strict_word": strict_word,
                                                "negative_savings_simulation": reverse,
                                                "prompt_scenarios": prompt_evidence})


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    run(parser.parse_args().url)
