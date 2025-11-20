from typing import List
import torch.nn as nn
from schemas.network import NetworkConfig


def get_activation(name: str):
    name = name.lower()
    if name == "relu":
        return nn.ReLU()
    if name == "sigmoid":
        return nn.Sigmoid()
    if name == "tanh":
        return nn.Tanh()
    if name == "softmax":
        return nn.Softmax(dim=1)
    return nn.Identity()


def build_model(cfg: NetworkConfig) -> nn.Module:
    layers: List[nn.Module] = []
    in_features = cfg.input_size

    for layer in cfg.layers:
        if layer.type != "Dense":
            raise ValueError(f"Unsupported layer type: {layer.type}")
        layers.append(nn.Linear(in_features, layer.units))
        act = get_activation(layer.activation)
        if not isinstance(act, nn.Identity):
            layers.append(act)
        in_features = layer.units

    layers.append(nn.Linear(in_features, cfg.num_classes))
    return nn.Sequential(*layers)
