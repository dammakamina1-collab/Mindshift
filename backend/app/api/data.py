"""Dataset evidence, searchable preview, and export."""
import json
from functools import lru_cache

import pandas as pd
from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import JsonValue

from backend.app.schemas import Preview
from backend.data.common import CLEAN, REPORTS, records
from backend.recommendation.recommender import dataset

router = APIRouter(prefix="/dataset", tags=["Dataset"])


@lru_cache(maxsize=12)
def report(filename):
    return json.loads((REPORTS / filename).read_text(encoding="utf-8"))


@router.get("/summary")
def summary() -> dict[str, JsonValue]:
    evidence = report("data_quality_report.json")
    return {key: evidence[key] for key in ["raw", "clean", "first_snapshot", "last_snapshot", "output_tokens", "sha256"]}


@router.get("/quality-report")
def quality_report() -> dict[str, JsonValue]:
    return report("data_quality_report.json")


@router.get("/features")
def features() -> list[dict[str, JsonValue]]:
    return records(pd.read_csv(REPORTS / "feature_selection.csv"))


@router.get("/charts")
def charts() -> dict[str, JsonValue]:
    return report("dataset_charts.json")


@router.get("/preview")
def preview(q: str = Query("", max_length=120), limit: int = Query(15, ge=1, le=100),
            offset: int = Query(0, ge=0), sort: str = "SnapshotDate", ascending: bool = False) -> Preview:
    frame = dataset()
    if sort not in frame:
        raise HTTPException(422, "Colonne de tri inconnue.")
    if q.strip():
        matches = (frame.Model.str.contains(q, case=False, regex=False, na=False) |
                   frame.Company.str.contains(q, case=False, regex=False, na=False) |
                   frame["API ID"].str.contains(q, case=False, regex=False, na=False))
        frame = frame[matches]
    selected = frame.sort_values(sort, ascending=ascending, kind="stable").iloc[offset:offset + limit].copy()
    selected["SnapshotDate"] = selected.SnapshotDate.dt.strftime("%Y-%m-%d")
    return Preview(total=len(frame), columns=frame.columns.tolist(), rows=records(selected))


@router.get("/download", response_class=FileResponse)
def download():
    if not CLEAN.is_file():
        raise FileNotFoundError(CLEAN)
    return FileResponse(CLEAN, media_type="text/csv", filename=CLEAN.name)
