"""Inspect the original CSV without modifying its bytes."""
import hashlib

import pandas as pd

from backend.data.common import NATOKENS, REPORTS, raw_data, source_path, write_json


def dimensions(frame):
    return {"rows": len(frame), "columns": len(frame.columns),
            "models": frame.Model.nunique(), "api_ids": frame["API ID"].nunique(),
            "providers": frame.Company.nunique(), "snapshots": frame.SnapshotDate.nunique()}


def inspect():
    raw = raw_data()
    normalized = raw.mask(raw.isin(["", *NATOKENS]), pd.NA)
    dates = pd.to_datetime(raw.SnapshotDate, format="%m/%d/%Y", errors="raise")
    with source_path().open("rb") as stream:
        checksum = hashlib.sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(chunk)
    result = {
        "file": source_path().name, "sha256": checksum.hexdigest(),
        "raw": dimensions(raw), "first_snapshot": str(dates.min().date()),
        "last_snapshot": str(dates.max().date()),
        "entirely_empty": normalized.columns[normalized.isna().all()].tolist(),
        "missing_raw": {key: int(value) for key, value in normalized.isna().sum().items()},
    }
    expected = {"rows": 59926, "columns": 109, "models": 82, "api_ids": 62,
                "providers": 8, "snapshots": 402}
    result["matches_official_dimensions"] = result["raw"] == expected
    write_json(REPORTS / "dataset_inspection.json", result)
    print(result["raw"], result["first_snapshot"], result["last_snapshot"])
    return result


if __name__ == "__main__":
    inspect()
