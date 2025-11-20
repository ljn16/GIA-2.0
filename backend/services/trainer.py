from typing import List, Dict, Optional

import torch
import torch.nn as nn
import torch.optim as optim
import torch.nn.functional as F

from schemas.network import NetworkConfig, DatasetConfig
from services.builder import build_model


def generate_dummy_data(num_samples: int, input_size: int, num_classes: int):
    """Fallback toy dataset when no CSV is provided."""
    X = torch.randn(num_samples, input_size)
    y = torch.randint(0, num_classes, (num_samples,))
    return X, y


def build_dataset_for_nn(cfg: NetworkConfig, dataset: Optional[DatasetConfig]):
    """
    Build (X, y) for neural network training.

    - If dataset is None: use dummy data.
    - If dataset is provided: use numeric features from CSV.
    - For now, we assume the target column is an integer class index in
      [0, cfg.num_classes - 1]. Non-numeric / out-of-range labels are clamped.
    """
    if dataset is None:
        return generate_dummy_data(512, cfg.input_size, cfg.num_classes)

    cols = dataset.columnNames
    target_col = dataset.targetColumn

    feature_cols = [c for c in cols if c != target_col]

    X_list: List[List[float]] = []
    y_list: List[int] = []

    for row in dataset.rows:
        # Build feature vector
        feats: List[float] = []
        for c in feature_cols:
            v = row.get(c, 0)
            try:
                feats.append(float(v))
            except (TypeError, ValueError):
                feats.append(0.0)
        X_list.append(feats)

        # Build target (class index)
        raw_label = row.get(target_col, 0)
        try:
            cls = int(raw_label)
        except (TypeError, ValueError):
            cls = 0

        if cfg.num_classes <= 0:
            cfg_classes = 1
        else:
            cfg_classes = cfg.num_classes

        cls = max(0, min(cfg_classes - 1, cls))
        y_list.append(cls)

    if not X_list:
        # Safety: fall back to dummy if CSV had no usable rows
        return generate_dummy_data(512, cfg.input_size, cfg.num_classes)

    X = torch.tensor(X_list, dtype=torch.float32)
    y = torch.tensor(y_list, dtype=torch.long)

    # If feature dimension doesn't match cfg.input_size, auto-adjust by truncating/padding.
    if X.shape[1] != cfg.input_size:
        input_size = cfg.input_size
        feat_dim = X.shape[1]

        if feat_dim > input_size:
            X = X[:, :input_size]
        else:
            pad_width = input_size - feat_dim
            pad = torch.zeros(X.shape[0], pad_width)
            X = torch.cat([X, pad], dim=1)

    return X, y


def apply_preprocessing(cfg: NetworkConfig, X: torch.Tensor) -> torch.Tensor:
    """
    Apply simple preprocessing to X based on cfg.preprocess.
    """
    X_proc = X.clone()

    # Imputer: once we work with real NaNs, this is where they'd be handled.
    if cfg.preprocess.imputer in ("mean", "median"):
        # In a real pipeline, you would replace NaNs with column mean/median.
        # Dummy/CSV data here typically won't contain NaNs, so this is a stub.
        pass

    # Scaler
    if cfg.preprocess.scaler == "standard":
        mean = X_proc.mean(dim=0, keepdim=True)
        std = X_proc.std(dim=0, keepdim=True)
        X_proc = (X_proc - mean) / (std + 1e-8)
    elif cfg.preprocess.scaler == "minmax":
        x_min = X_proc.min(dim=0, keepdim=True).values
        x_max = X_proc.max(dim=0, keepdim=True).values
        X_proc = (X_proc - x_min) / (x_max - x_min + 1e-8)

    return X_proc


def get_loss_fn(cfg: NetworkConfig) -> nn.Module:
    """
    Map cfg.compile.loss -> actual PyTorch loss.

    - "cross_entropy": nn.CrossEntropyLoss (good default for classification)
    - "mse": MSE between softmax(logits) and one-hot targets (more experimental)
    """
    if cfg.compile.loss == "cross_entropy":
        return nn.CrossEntropyLoss()

    if cfg.compile.loss == "mse":
        base_loss = nn.MSELoss()

        class MSEOneHotLoss(nn.Module):
            def __init__(self, num_classes: int):
                super().__init__()
                self.num_classes = num_classes
                self.base = base_loss

            def forward(self, logits: torch.Tensor, targets: torch.Tensor):
                one_hot = F.one_hot(targets, num_classes=self.num_classes).float()
                probs = F.softmax(logits, dim=1)
                return self.base(probs, one_hot)

        return MSEOneHotLoss(cfg.num_classes)

    # Fallback
    return nn.CrossEntropyLoss()


def get_optimizer(cfg: NetworkConfig, model: nn.Module) -> optim.Optimizer:
    """
    Map cfg.compile.optimizer -> PyTorch optimizer.
    """
    lr = cfg.training.learning_rate

    if cfg.compile.optimizer == "sgd":
        # Classical SGD with momentum; good for controlled experiments
        return optim.SGD(model.parameters(), lr=lr, momentum=0.9)
    if cfg.compile.optimizer == "rmsprop":
        # Works well on noisy gradients (e.g., RNNs, some CNNs)
        return optim.RMSprop(model.parameters(), lr=lr)
    # Default: Adam (usually best starting point)
    return optim.Adam(model.parameters(), lr=lr)


def compute_layer_insights(
    model: nn.Module, X: torch.Tensor, num_hidden_layers: int
) -> List[Dict]:
    """
    Simple per-layer stats. Frontend currently uses:
    - name
    - weights_mean, weights_std, weights_abs_max
    - activation_min, activation_max, activation_std
    """
    model.eval()
    with torch.no_grad():
        x = X[:1]
        layer_idx = 0
        out: List[Dict] = []

        for module in model:
            x = module(x)
            if isinstance(module, nn.Linear):
                layer_idx += 1
                w = module.weight.data
                name = f"Dense {layer_idx}" if layer_idx <= num_hidden_layers else "Output"
                out.append(
                    {
                        "name": name,
                        "weights_mean": float(w.mean().item()),
                        "weights_std": float(w.std().item()),
                        "weights_abs_max": float(w.abs().max().item()),
                        "activation_mean": float(x.mean().item()),
                        "activation_std": float(x.std().item()),
                        "activation_min": float(x.min().item()),
                        "activation_max": float(x.max().item()),
                    }
                )
    return out


def train_network(cfg: NetworkConfig, dataset: Optional[DatasetConfig] = None) -> Dict:
    """
    Train a neural network defined by cfg on either:
    - CSV-based DatasetConfig, or
    - dummy synthetic data if no dataset is provided.

    Now includes:
    - train/validation split controlled by cfg.training.val_split
    - 'history' and 'val_history' in the response.
    """
    device = torch.device("cpu")
    model = build_model(cfg).to(device)

    # Build dataset: CSV if present, otherwise dummy data
    X_raw, y = build_dataset_for_nn(cfg, dataset)
    X_raw, y = X_raw.to(device), y.to(device)

    # Apply preprocessing (imputer + scaler)
    X = apply_preprocessing(cfg, X_raw)

    n = X.shape[0]

    # --- Train / validation split ---
    val_frac = getattr(cfg.training, "val_split", 0.2)
    # Clamp to [0.0, 0.5] to avoid weird values
    val_frac = max(0.0, min(0.5, float(val_frac)))
    val_size = int(n * val_frac)

    if val_size > 0 and val_size < n:
        perm = torch.randperm(n)
        val_idx = perm[:val_size]
        train_idx = perm[val_size:]
        X_train, y_train = X[train_idx], y[train_idx]
        X_val, y_val = X[val_idx], y[val_idx]
    else:
        # No validation set (either val_frac == 0 or dataset too small)
        X_train, y_train = X, y
        X_val, y_val = None, None

    # Loss & optimizer from compile config
    crit = get_loss_fn(cfg)
    opt = get_optimizer(cfg, model)

    history: List[Dict] = []
    val_history: List[Dict] = []

    epochs = cfg.training.epochs
    batch_size = cfg.training.batch_size
    train_n = X_train.shape[0]

    for epoch in range(1, epochs + 1):
        # -------- Training phase --------
        model.train()
        epoch_loss = 0.0
        correct = 0
        total = 0

        for start in range(0, train_n, batch_size):
            end = min(start + batch_size, train_n)
            xb = X_train[start:end]
            yb = y_train[start:end]

            opt.zero_grad()
            out = model(xb)
            loss = crit(out, yb)
            loss.backward()
            opt.step()

            epoch_loss += loss.item() * (end - start)
            preds = out.argmax(dim=1)
            correct += (preds == yb).sum().item()
            total += (end - start)

        avg_loss = epoch_loss / max(total, 1)
        acc = float(correct) / max(total, 1)
        history.append({"epoch": epoch, "loss": float(avg_loss), "accuracy": acc})

        # -------- Validation phase --------
        if X_val is not None and y_val is not None:
            model.eval()
            with torch.no_grad():
                val_total = X_val.shape[0]
                val_loss_total = 0.0
                val_correct = 0

                for start in range(0, val_total, batch_size):
                    end = min(start + batch_size, val_total)
                    xb = X_val[start:end]
                    yb = y_val[start:end]

                    out = model(xb)
                    vloss = crit(out, yb)
                    val_loss_total += vloss.item() * (end - start)
                    preds = out.argmax(dim=1)
                    val_correct += (preds == yb).sum().item()

                val_avg_loss = val_loss_total / max(val_total, 1)
                val_acc = float(val_correct) / max(val_total, 1)

                val_history.append(
                    {"epoch": epoch, "loss": float(val_avg_loss), "accuracy": val_acc}
                )

    # Layer insights
    insights = compute_layer_insights(model, X_train, len(cfg.layers))

    return {
        "history": history,
        "val_history": val_history,  # frontend will use this if present
        "insights": insights,
    }