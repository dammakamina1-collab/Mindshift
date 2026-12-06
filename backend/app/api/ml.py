"""Offline evaluation reports and bounded interactive inference."""
from functools import lru_cache

import pandas as pd
from fastapi import APIRouter, Query
from pydantic import JsonValue

from backend.app.api.data import report
from backend.app.schemas import ImpactRequest, Prediction, Target
from backend.data.common import REPORTS, records
from backend.ml.performance_report import performance_report
from backend.ml.predict import impact
from backend.recommendation.recommender import catalog_row, dataset

router = APIRouter(tags=["Machine Learning"])


@router.get("/ml/metrics")
def metrics() -> dict[str, JsonValue]:
    return report("ml_metrics.json")


@router.get("/ml/algorithms")
def algorithms() -> list[dict[str, JsonValue]]:
    return records(pd.read_csv(REPORTS / "model_comparison.csv"))


@router.get("/ml/performance-report")
def evaluation_report(algorithm: str | None = None) -> dict[str, JsonValue]:
    return performance_report(dataset(), algorithm)


@lru_cache(maxsize=1)
def saved_predictions():
    return pd.read_csv(REPORTS / "ml_predictions.csv")


@router.get("/ml/predictions")
def predictions(target: Target = "energy", algorithm: str | None = None,
                split: str = Query("test", pattern="^(validation|test)$"),
                limit: int = Query(300, ge=1, le=2000)) -> list[dict[str, JsonValue]]:
    evidence = report("ml_metrics.json")
    model = algorithm or evidence["preferred"]
    if model not in evidence["labels"]:
        raise ValueError("Algorithme inconnu.")
    frame = saved_predictions()
    frame = frame[(frame.target == target) & (frame.algorithm == model) & (frame.split == split)]
    return records(frame.sample(min(limit, len(frame)), random_state=42))


@router.post("/predict-impact")
def predict(request: ImpactRequest) -> Prediction:
    return impact(catalog_row(request.model, request.tokens), report("ml_metrics.json")["preferred"])
