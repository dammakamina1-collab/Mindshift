"""Recommendation, comparable scenarios, and catalog endpoints."""
from fastapi import APIRouter

from backend.app.schemas import (CatalogItem, PromptRecommendation, PromptRequest, Recommendation,
                                 RecommendationRequest, SimulateRequest, TaskItem)
from backend.recommendation.prompt_intent import interpret
from backend.recommendation.recommender import dataset, recommend, simulate
from backend.recommendation.task_mapping import catalog

router = APIRouter(tags=["Decision"])


@router.get("/models")
def models() -> list[CatalogItem]:
    return [CatalogItem(model=model, provider=provider, tokens=sorted(map(int, rows["Query Length"].unique())))
            for (model, provider), rows in dataset().groupby(["Model", "Company"])]


@router.get("/tasks")
def tasks() -> list[TaskItem]:
    return catalog()


@router.post("/recommend")
def recommendation(request: RecommendationRequest) -> Recommendation:
    return recommend(request)


@router.post("/recommend-prompt")
def recommend_prompt(request: PromptRequest) -> PromptRecommendation:
    intent = interpret(request.prompt, request.input_type)
    scenario = RecommendationRequest(organization="employee", input_type=request.input_type,
                                     task=intent["task"], complexity=intent["complexity"])
    return {"request": scenario, "result": recommend(scenario), "interpretation": intent}


@router.post("/compare-strategies")
def strategies(request: RecommendationRequest) -> Recommendation:
    return recommend(request)


@router.post("/simulate-impact")
def simulation(request: SimulateRequest) -> Recommendation:
    return simulate(request, request.baseline_model, request.recommended_model)
