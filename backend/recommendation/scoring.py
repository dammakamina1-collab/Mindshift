"""Scores referenced to the same dated, same-output model population."""
import math

import pandas as pd

from backend.data.common import TARGETS

MIN_REFERENCE_COVERAGE = .25
MIN_CANDIDATE_COVERAGE = .60


def minmax(frame):
    span = frame.max() - frame.min()
    return (frame - frame.min()).div(span.where(span.ne(0))).where(frame.isna() | span.ne(0), .5)


def suitability(frame, benchmarks):
    covered = {column: int(frame[column].notna().sum()) for column in benchmarks}
    minimum = max(2, math.ceil(len(frame) * MIN_REFERENCE_COVERAGE))
    used = [column for column in benchmarks if covered[column] >= minimum and frame[column].nunique() > 1]
    scores = minmax(frame[used])
    count = scores.notna().sum(axis=1)
    # Mean over observed benchmarks after the independent minimum coverage check.
    quality = scores.mean(axis=1) * 100
    eligible = count.ge(max(min(2, len(used)), math.ceil(len(used) * MIN_CANDIDATE_COVERAGE)))
    if not used:
        eligible = pd.Series(False, index=frame.index)
    return quality, count, eligible, used, covered


def environmental(frame, weights):
    total = sum(weights)
    normalized_weights = [w / total for w in weights] if total else [1 / len(TARGETS)] * len(TARGETS)
    costs = minmax(frame[TARGETS]).mul(normalized_weights, axis=1).sum(axis=1)
    return (1 - costs) * 100
