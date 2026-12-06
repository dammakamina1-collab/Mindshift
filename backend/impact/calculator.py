"""Annualized impact and signed savings on equivalent volumes."""
from backend.data.common import IMPACTS


def comparison(baseline, recommendation, annual_requests):
    return {metric: {
        "baseline": baseline[metric] * annual_requests / 1000,
        "recommendation": recommendation[metric] * annual_requests / 1000,
        "absolute_savings": (baseline[metric] - recommendation[metric]) * annual_requests / 1000,
        "percent_savings": ((baseline[metric] - recommendation[metric]) / baseline[metric] * 100
                            if baseline[metric] > 0 else None),
        "unit": unit,
    } for metric, unit in zip(IMPACTS, ["kWh", "kgCO₂e", "L"])}
