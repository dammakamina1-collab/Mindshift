"""Expose sourced learning materials and personalized paths."""
from fastapi import APIRouter

from backend.app.schemas import LearningPath, LearningRequest, Resource
from backend.learning.catalog import learning_path, resources

router = APIRouter(prefix="/learning", tags=["Academy"])


@router.get("/resources")
def list_resources() -> list[Resource]:
    return resources()


@router.post("/recommend")
def recommend(request: LearningRequest) -> LearningPath:
    return learning_path(request)
