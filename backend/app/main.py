"""EcoMind FastAPI server."""
import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.app.api import data, decision, ml, learning
from backend.app.config import ORIGINS
from backend.app.schemas import Health
from backend.data.common import CLEAN, MODELS, REPORTS
from backend.ml.model_registry import ALGORITHMS
from backend.learning.catalog import RESOURCE_PATH

app = FastAPI(title="EcoMind AI", version="1.0.0",
              description="Aide à la décision pour les administrations publiques tunisiennes.")
app.add_middleware(CORSMiddleware, allow_origins=ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["Content-Type"])
for router in (data.router, ml.router, decision.router, learning.router):
    app.include_router(router, prefix="/api")


@app.exception_handler(RequestValidationError)
async def invalid_request(_request: Request, error: RequestValidationError):
    return JSONResponse(status_code=422, content={"detail": [
        {"loc": item["loc"], "type": item["type"], "msg": item["msg"]} for item in error.errors()
    ]})


@app.exception_handler(FileNotFoundError)
async def missing_artifact(_request: Request, error: FileNotFoundError):
    logging.getLogger(__name__).error("Missing local artifact: %s", error)
    return JSONResponse(status_code=503, content={"detail": "Artefact local indisponible. Exécutez la préparation hors ligne."})


@app.exception_handler(ValueError)
async def invalid_operation(_request: Request, error: ValueError):
    return JSONResponse(status_code=422, content={"detail": str(error)})


@app.get("/api/health", tags=["Service"])
def health() -> Health:
    files = [CLEAN, RESOURCE_PATH, *(REPORTS / name for name in ["data_quality_report.json", "dataset_charts.json",
             "feature_selection.csv", "ml_metrics.json", "ml_predictions.csv", "model_comparison.csv"]),
             *(MODELS / f"{name}.joblib" for name in (*ALGORITHMS, "best_model"))]
    missing = [path.name for path in files if not path.is_file()]
    return Health(status="degraded" if missing else "ok", missing=missing)
