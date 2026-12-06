"""Generate dashboard chart data and standalone exploratory figures."""
import json

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from backend.data.common import IMPACTS, PERFORMANCE, QUALITY, REPORTS, TARGETS, cleaned_data, records, write_json


def distribution(series):
    return [{"name": str(label), "value": int(count)} for label, count in series.value_counts().items()]


def histogram(series, bins=18):
    counts, edges = np.histogram(series.dropna(), bins=bins)
    return [{"name": f"{left:.3g}–{right:.3g}", "value": int(count)}
            for left, right, count in zip(edges, edges[1:], counts)]


def charts():
    frame = cleaned_data()
    quality = json.loads((REPORTS / "data_quality_report.json").read_text(encoding="utf-8"))
    missing = [{"name": c, "before": round(quality["missing_raw"][c] / quality["raw"]["rows"] * 100, 2),
                "after": round(quality["clean_missing"][c] / len(frame) * 100, 2)}
               for c in QUALITY + PERFORMANCE + TARGETS]
    correlation = frame[["Query Length", *QUALITY, *PERFORMANCE, *TARGETS]].corr(min_periods=30)
    points = frame.dropna(subset=[QUALITY[0], PERFORMANCE[0], *TARGETS]).sample(n=650, random_state=42)
    timeline = frame.groupby(frame.SnapshotDate.dt.to_period("M")).size()
    result = {"providers": distribution(frame.Company), "models": distribution(frame.Model),
              "lengths": distribution(frame["Query Length"]), "missing": missing,
              "coverage": [{"name": c, "value": round(frame[c].notna().mean() * 100, 2)} for c in QUALITY],
              "environment": {name: histogram(frame[column]) for name, column in zip(IMPACTS, TARGETS)},
              "correlation": json.loads(correlation.to_json(orient="split")),
              "points": records(points[["Model", QUALITY[0], PERFORMANCE[0], *TARGETS]].rename(
                  columns={QUALITY[0]: "quality", PERFORMANCE[0]: "latency", **dict(zip(TARGETS, IMPACTS))})),
              "timeline": [{"name": str(month), "value": int(n)} for month, n in timeline.items()]}
    write_json(REPORTS / "dataset_charts.json", result)
    output = REPORTS / "figures"
    output.mkdir(exist_ok=True)

    def bars(name, rows, key="value"):
        fig, ax = plt.subplots(figsize=(10, max(3, len(rows) * .28)))
        ax.barh([row["name"] for row in rows][::-1], [row[key] for row in rows][::-1], color="#0D8C72")
        ax.set_title(name.replace("_", " ").title())
        fig.tight_layout()
        fig.savefig(output / f"{name}.png", dpi=120)
        plt.close(fig)

    for name in ["providers", "models", "lengths", "coverage", "timeline"]:
        bars(name, result[name])
    fig, ax = plt.subplots(figsize=(12, 8))
    y = np.arange(len(missing))
    ax.barh(y - .18, [r["before"] for r in missing], height=.35, label="Raw")
    ax.barh(y + .18, [r["after"] for r in missing], height=.35, label="Clean")
    ax.set(yticks=y, yticklabels=[r["name"] for r in missing], xlabel="Missing (%)")
    ax.legend()
    fig.tight_layout()
    fig.savefig(output / "missing_before_after.png", dpi=120)
    plt.close(fig)
    fig, ax = plt.subplots(figsize=(12, 10))
    image = ax.imshow(correlation, cmap="RdBu", vmin=-1, vmax=1)
    ax.set(xticks=range(len(correlation)), yticks=range(len(correlation)), yticklabels=correlation.index)
    ax.set_xticklabels(correlation.columns, rotation=90, fontsize=7)
    ax.tick_params(axis="y", labelsize=7)
    fig.colorbar(image, ax=ax)
    fig.tight_layout()
    fig.savefig(output / "correlation.png", dpi=120)
    plt.close(fig)
    for name, column in zip(IMPACTS, TARGETS):
        bars(f"{name}_distribution", result["environment"][name])
        for x, label in [(QUALITY[0], "quality"), (PERFORMANCE[0], "performance")]:
            fig, ax = plt.subplots()
            ax.scatter(points[x], points[column], s=10, alpha=.4, color="#0D8C72")
            ax.set(xlabel=x, ylabel=column, yscale="symlog")
            fig.tight_layout()
            fig.savefig(output / f"{label}_vs_{name}.png", dpi=120)
            plt.close(fig)
    print(f"EDA generated for {len(frame):,} observations")


if __name__ == "__main__":
    charts()
