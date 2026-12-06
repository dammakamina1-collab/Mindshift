"""Compute non-dominance for per-query environmental costs."""
import numpy as np


def frontier(costs):
    values = np.asarray(costs, dtype=float)
    return np.array([not (np.all(values <= row, axis=1) & np.any(values < row, axis=1)).any()
                     for row in values], dtype=bool)
