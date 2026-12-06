"""Reviewed column roles and workspace paths."""
import json
import os
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
REPORTS = ROOT / "reports"
MODELS = ROOT / "artifacts" / "models"
CLEAN = ROOT / "data" / "processed" / "cleaned_environmental_dataset.csv"
IDENTITY = ["SnapshotDate", "Model", "API ID", "Company", "Size", "Hardware", "Host",
            "ContextWindow", "length", "Query Length"]
QUALITY = ["Artificial Analysis Intelligence Index", "IFBench (Instruction Following)",
           "MMLU-Pro (Reasoning & Knowledge)", "AA-LCR (Long Context Reasoning)",
           "AA-OmniscienceAccuracy", "AA-OmniscienceNon-HallucinationRate", "GDPval-AA",
           "HumanEval (Coding)", "LiveCodeBench (Coding)", "SciCode (Coding)",
           "Math 500 (Competition Math)", "GPQA Diamond (Scientific Reasoning)"]
PERFORMANCE = ["First AnswerToken (s)", "MedianFirst Chunk (s)", "MedianTokens/s",
               "P95First Chunk (s)", "P5Tokens/s"]
TARGETS = ["Mean Combined Energy (Wh)", "Mean Combined Carbon (gCO2e)",
           "Mean Combined Water (Site & Source, mL)"]
UNCERTAINTY = [column.replace("Mean ", "Std ", 1) for column in TARGETS]
SELECTED = IDENTITY + QUALITY + PERFORMANCE + TARGETS + UNCERTAINTY
CATEGORICAL = ["Model", "Company", "Size", "Hardware", "Host"]
NUMERICAL = ["ContextWindow", "Query Length"]
PREDICTORS = CATEGORICAL + NUMERICAL
LENGTHS = {"Short": 300, "Medium": 1000, "Long": 1500, "Extra Long": 2000}
IMPACTS = ["energy", "carbon", "water"]
NATOKENS = ["--", "—", "N/A", "n/a", "null"]


def source_path():
    override = os.getenv("ECOMIND_RAW_DATASET")
    if override:
        return ROOT / override
    canonical = ROOT / "master_environmental_dataset.csv"
    return canonical if canonical.is_file() else ROOT / "master_environmental_dataset (1).csv"


def raw_data():
    return pd.read_csv(source_path(), dtype=str, keep_default_na=False, encoding="utf-8-sig")


def cleaned_data():
    return pd.read_csv(CLEAN, parse_dates=["SnapshotDate"])


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False), encoding="utf-8")


def records(frame):
    return json.loads(frame.to_json(orient="records", date_format="iso"))
