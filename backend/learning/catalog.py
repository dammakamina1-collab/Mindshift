"""Rank a curated, sourced learning catalog independently of model ranking."""
import csv
from functools import lru_cache

from backend.data.common import ROOT
from backend.recommendation.recommender import dataset
from backend.recommendation.task_mapping import TASKS

RESOURCE_PATH = ROOT / "data" / "learning_resources.csv"
FORMAT_ORDER = {"tutorial": 0, "course": 1, "documentation": 2, "video": 3, "workshop": 4, "certification": 5}


@lru_cache(maxsize=1)
def resources():
    with RESOURCE_PATH.open(encoding="utf-8", newline="") as stream:
        return [{**row, "minutes": int(row["minutes"]) if row["minutes"] else None,
                 "price": row["price"] or None, "credential": row["credential"] or None,
                 "tasks": row["tasks"].split("|")} for row in csv.DictReader(stream)]


def learning_path(request):
    if request.task not in TASKS:
        raise ValueError("Tâche inconnue.")
    frame = dataset()
    providers = frame.loc[frame.Model.eq(request.model), "Company"].unique()
    if len(providers) != 1:
        raise ValueError("Variante non reconnue dans le catalogue.")
    provider = providers[0]
    matching = [row for row in resources() if
                row["provider"] in [provider, "all"] and
                (row["provider"] == provider or request.task in row["tasks"]) and
                (request.language == "any" or row["language"] == request.language) and
                (request.level == "any" or row["level"] == request.level) and
                (request.budget == "any" or row["price"] == "free") and
                (not request.certificate or row["credential"] is not None)]
    matching.sort(key=lambda row: (row["provider"] != provider, request.task not in row["tasks"],
                                   FORMAT_ORDER[row["type"]], row["id"]))
    return {"model": request.model, "provider": provider, "task": request.task,
            "steps": [{"step": i, "reason": "Ressource du fournisseur sélectionné" if row["provider"] == provider
                       else "Compétence transférable à cette tâche", "resource": row}
                      for i, row in enumerate(matching[:5], start=1)]}
