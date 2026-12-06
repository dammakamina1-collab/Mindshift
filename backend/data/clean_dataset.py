"""Clean, validate, select, and document the dataset without imputing benchmarks."""
import json

import numpy as np
import pandas as pd

from backend.data.common import (CLEAN, IDENTITY, LENGTHS, NATOKENS, PERFORMANCE, PREDICTORS,
                                 QUALITY, REPORTS, SELECTED, TARGETS, UNCERTAINTY, raw_data, write_json)
from backend.data.inspect_dataset import dimensions


def context_window(series):
    parts = series.str.lower().str.extract(r"^([\d.]+)\s*([km]?)$")
    return (pd.to_numeric(parts[0], errors="coerce") * parts[1].map({"": 1, "k": 1000, "m": 1000000}))


def role(column):
    if column in TARGETS:
        return "Target", "Combined per-query mean in native units"
    if column in UNCERTAINTY:
        return "Visualization", "Dataset standard deviation, excluded from prediction"
    if column in PREDICTORS:
        return "Predictor; visualization", "Known catalog metadata or selected output budget"
    if column in QUALITY + PERFORMANCE:
        return "Recommendation; visualization", "Task or constraint evidence. Performance can determine the footprint estimates."
    if column in IDENTITY:
        return "Identification; visualization", "Preserves observation identity or labels the output budget"
    if "Equiv." in column or "Billion Prompts" in column:
        return "Excluded", "Projection or environmental equivalent derived from target quantities"
    if column.startswith(("Mean ", "Std ")):
        return "Excluded", "Related environmental outcome or uncertainty, excluded to prevent leakage"
    return "Excluded", "Outside the reviewed feature allowlist"


def clean():
    raw = raw_data()
    audit_path = REPORTS / "dataset_inspection.json"
    if not audit_path.exists():
        raise FileNotFoundError("Run backend.data.inspect_dataset first")
    inspection = json.loads(audit_path.read_text(encoding="utf-8"))
    normalized = raw.mask(raw.isin(["", *NATOKENS]), np.nan)
    exact = int(raw.duplicated().sum())
    frame = normalized.loc[~raw.duplicated(), SELECTED].copy()
    invalid = {}
    conversion = {"SnapshotDate": pd.to_datetime(frame.SnapshotDate, format="%m/%d/%Y", errors="coerce"),
                  "ContextWindow": context_window(frame.ContextWindow)}
    for column in QUALITY + PERFORMANCE + TARGETS + UNCERTAINTY + ["Query Length"]:
        source = frame[column].str.strip()
        numeric = pd.to_numeric(source.str.removesuffix("%").str.replace(",", "", regex=False), errors="coerce")
        numeric = numeric.where(np.isfinite(numeric))
        if column != "AA-OmniscienceAccuracy":
            numeric = numeric.where(numeric.ge(0))
        if column in QUALITY:
            numeric = numeric.where(numeric.le(100))
        if column == "Query Length":
            numeric = numeric.where(numeric.eq(frame.length.map(LENGTHS)))
        conversion[column] = numeric
    conversion["ContextWindow"] = conversion["ContextWindow"].where(conversion["ContextWindow"].gt(0))
    for column, converted in conversion.items():
        rejected = frame[column].notna() & converted.isna()
        if rejected.any():
            invalid[column] = {"count": int(rejected.sum()), "examples": frame.loc[rejected, column].unique()[:8].tolist()}
        frame[column] = converted
    identity_key = ["SnapshotDate", "Model", "length"]
    conflicts = frame.loc[frame.duplicated(identity_key, keep=False)].sort_values(identity_key)
    conflicts.to_csv(REPORTS / "conflicting_observations.csv", index=False)
    differences = conflicts.groupby(identity_key, dropna=False).nunique(dropna=False).gt(1).sum()
    investigation = {
        "rows_by_model": {key: int(value) for key, value in conflicts.Model.value_counts().items()},
        "keys_with_disagreement_by_column": {key: int(value) for key, value in differences.items() if value},
    }
    outliers = {}
    for column in TARGETS + PERFORMANCE:
        valid = frame[column].dropna()
        low, high = valid.quantile([.25, .75])
        limit = high + 1.5 * (high - low)
        outliers[column] = {"upper_fence": float(limit), "count_above": int(valid.gt(limit).sum()),
                            "min": float(valid.min()), "max": float(valid.max())}
    CLEAN.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(CLEAN, index=False, date_format="%Y-%m-%d")
    missing = pd.DataFrame({"feature": raw.columns, "raw_missing": normalized.isna().sum().values,
                            "clean_missing": [int(frame[c].isna().sum()) if c in frame else None for c in raw]})
    missing.to_csv(REPORTS / "missing_values.csv", index=False)
    selection = pd.DataFrame([
        {"feature": column, "retained": column in SELECTED, "role": role(column)[0],
         "rationale": "Entirely empty after missing marker normalization"
         if column in inspection["entirely_empty"] else role(column)[1]}
        for column in raw
    ])
    selection.to_csv(REPORTS / "feature_selection.csv", index=False)
    result = {
        **inspection, "clean": dimensions(frame), "exact_duplicates_removed": exact,
        "conflicting_rows": len(conflicts), "conflicting_keys": len(conflicts[identity_key].drop_duplicates()),
        "conflict_investigation": investigation,
        "shared_api_ids": int(frame.groupby("API ID").Model.nunique().gt(1).sum()),
        "invalid_values_to_null": invalid, "outliers_retained": outliers,
        "selected_features": SELECTED, "excluded_features": selection.loc[~selection.retained, "feature"].tolist(),
        "predictors": PREDICTORS, "targets": TARGETS, "uncertainty": UNCERTAINTY,
        "output_tokens": LENGTHS, "clean_missing": {c: int(frame[c].isna().sum()) for c in frame},
        "decisions": ["Exact raw duplicates only were removed. Conflicting keys were retained for investigation.",
                      "Blank and sentinel benchmarks remain null. Explicit zero remains a score.",
                      "Percent signs were stripped to retain percentage points. Index and signed accuracy scales were preserved.",
                      "Context suffixes use decimal k/m. Outlier flags are descriptive and do not remove observations.",
                      "All related environmental quantities and performance inputs are excluded from ML predictors."],
    }
    write_json(REPORTS / "data_quality_report.json", result)
    write_json(REPORTS / "cleaning_summary.json", {key: result[key] for key in
               ["raw", "clean", "exact_duplicates_removed", "conflicting_rows", "conflicting_keys",
                "invalid_values_to_null", "entirely_empty", "output_tokens", "decisions"]})
    print(result["clean"], f"{exact} duplicates removed, {len(conflicts)} conflicting rows", invalid)


if __name__ == "__main__":
    clean()
