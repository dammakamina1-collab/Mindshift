"""Load local trusted model artifacts once per process."""
from functools import lru_cache

import joblib

from backend.data.common import MODELS

ALGORITHMS = ("ridge", "random_forest", "extra_trees", "gradient_boosting", "dummy")


@lru_cache(maxsize=6)
def load_model(name):
    if name not in (*ALGORITHMS, "best_model"):
        raise ValueError("Algorithme inconnu.")
    return joblib.load(MODELS / f"{name}.joblib")
