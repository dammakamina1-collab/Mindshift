"""Per-target evaluation and holdout visualizations."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error

from backend.data.common import IMPACTS, REPORTS


def metrics(actual, predicted, scales):
    return {
        target: {"mae": float(mean_absolute_error(actual[:, i], predicted[:, i])),
                 "rmse": float(root_mean_squared_error(actual[:, i], predicted[:, i])),
                 "r2": float(r2_score(actual[:, i], predicted[:, i])),
                 "normalized_mae": float(mean_absolute_error(actual[:, i], predicted[:, i]) / scales[i])}
        for i, target in enumerate(IMPACTS)
    }


def figures(comparison, predictions, preferred, importance):
    path = REPORTS / "figures"
    path.mkdir(exist_ok=True)
    table = comparison[comparison.split.eq("test")]
    for target in IMPACTS:
        summary = table[table.target.eq(target)].sort_values("normalized_mae")
        points = predictions[(predictions.algorithm == preferred) & (predictions.target == target)]
        fig, axes = plt.subplots(1, 2, figsize=(12, 5))
        axes[0].barh(summary.algorithm, summary.normalized_mae, color="#0D8C72")
        axes[0].set_xlabel("MAE / training mean")
        axes[1].barh(summary.algorithm, summary.rmse, color="#256B9F")
        axes[1].set_xlabel("RMSE (native units)")
        fig.suptitle(f"Final test error and baselines: {target}")
        fig.tight_layout()
        fig.savefig(path / f"ml_comparison_{target}.png", dpi=120)
        plt.close(fig)
        fig, axes = plt.subplots(1, 2, figsize=(10, 4))
        axes[0].scatter(points.actual, points.predicted, s=6, alpha=.2)
        end = max(points.actual.max(), points.predicted.max())
        axes[0].plot([0, end], [0, end], "--", color="#0D8C72")
        axes[0].set(xlabel="Actual", ylabel="Predicted")
        axes[1].hist(points.residual, bins=35, color="#0D8C72")
        axes[1].set(xlabel="Actual minus prediction", ylabel="Observations")
        fig.suptitle(f"{preferred}: {target}")
        fig.tight_layout()
        fig.savefig(path / f"ml_predictions_{target}.png", dpi=120)
        plt.close(fig)
    fig, ax = plt.subplots(figsize=(9, 4))
    ax.barh([row["feature"] for row in importance], [row["importance"] for row in importance], color="#0D8C72")
    ax.set_xlabel("Increase in validation mean normalized MAE after permutation")
    fig.tight_layout()
    fig.savefig(path / "ml_feature_importance.png", dpi=120)
    plt.close(fig)
