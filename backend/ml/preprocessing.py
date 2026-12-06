"""Transform only known model metadata and requested output budget."""
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from backend.data.common import CATEGORICAL, NUMERICAL


def preprocessing(scale=False):
    return ColumnTransformer([
        ("model_metadata", Pipeline([
            ("missing", SimpleImputer(strategy="most_frequent")),
            ("encoding", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]), CATEGORICAL),
        ("numbers", Pipeline([
            ("missing", SimpleImputer(strategy="median")),
            ("scale", StandardScaler() if scale else "passthrough"),
        ]), NUMERICAL),
    ], remainder="drop")
