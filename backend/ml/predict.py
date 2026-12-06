"""Predict only observed catalog combinations."""
import numpy as np
from threadpoolctl import threadpool_limits

from backend.data.common import IMPACTS, PREDICTORS, TARGETS
from backend.ml.model_registry import ALGORITHMS, load_model


def impact(row, preferred):
    frame = row.to_frame().T
    for key in ["ContextWindow", "Query Length"]:
        frame[key] = frame[key].astype(float)
    with threadpool_limits(limits=2):
        forecasts = {name: dict(zip(IMPACTS, map(float, np.maximum(
            load_model(name).predict(frame[PREDICTORS])[0], 0)))) for name in ALGORITHMS}
    return {"model": str(row.Model), "tokens": int(row["Query Length"]),
            "snapshot": str(row.SnapshotDate.date()), "estimate_source": "ml_prediction",
            "dataset_estimate": {name: float(row[col]) if np.isfinite(row[col]) else None
                                 for name, col in zip(IMPACTS, TARGETS)},
            "dataset_source": "official_dataset", "preferred": preferred, "predictions": forecasts}
