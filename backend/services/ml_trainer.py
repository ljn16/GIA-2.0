from typing import Dict, List, Tuple
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier

from schemas.network import DatasetConfig, MLConfig


def _prepare_xy(dataset: DatasetConfig) -> Tuple[np.ndarray, np.ndarray, Dict[str, int]]:
    cols = dataset.columnNames
    target_col = dataset.targetColumn

    feature_cols = [c for c in cols if c != target_col]

    X_list: List[List[float]] = []
    y_raw: List[str] = []

    for row in dataset.rows:
        y_raw.append(str(row.get(target_col, "")))
        feats: List[float] = []
        for c in feature_cols:
            v = row.get(c, 0)
            try:
                feats.append(float(v))
            except (TypeError, ValueError):
                feats.append(0.0)
        X_list.append(feats)

    X = np.asarray(X_list, dtype=float)

    labels = sorted(set(y_raw))
    label_to_idx = {lab: i for i, lab in enumerate(labels)}
    y = np.array([label_to_idx[lab] for lab in y_raw], dtype=int)

    return X, y, label_to_idx


def train_ml(dataset: DatasetConfig, ml_cfg: MLConfig | None = None) -> Dict:
    if ml_cfg is None:
        ml_cfg = MLConfig()

    X, y, label_to_idx = _prepare_xy(dataset)
    n_classes = len(label_to_idx)

    if ml_cfg.algorithm == "random_forest":
        model = RandomForestClassifier(n_estimators=50, random_state=0)
    else:
        model = LogisticRegression(max_iter=500)

    model.fit(X, y)

    acc = float(model.score(X, y))
    history = [{"epoch": 1, "loss": 0.0, "accuracy": acc}]

    importances = None
    if hasattr(model, "coef_"):
        importances = model.coef_[0].tolist()
    elif hasattr(model, "feature_importances_"):
        importances = model.feature_importances_.tolist()

    feature_cols = [c for c in dataset.columnNames if c != dataset.targetColumn]

    insights = []
    if importances is not None:
        for name, imp in zip(feature_cols, importances):
            insights.append(
                {
                    "name": f"Feature: {name}",
                    "weights_mean": float(imp),
                    "weights_std": 0.0,
                    "weights_abs_max": float(abs(imp)),
                    "activation_mean": 0.0,
                    "activation_std": 0.0,
                    "activation_min": 0.0,
                    "activation_max": 0.0,
                }
            )

    return {
        "history": history,
        "insights": insights,
        "label_mapping": label_to_idx,
        "n_classes": n_classes,
    }
