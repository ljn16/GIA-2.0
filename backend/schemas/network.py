from pydantic import BaseModel
from typing import List, Literal, Dict, Union, Optional


class LayerConfig(BaseModel):
    id: str
    type: Literal["Dense"] = "Dense"
    units: int
    activation: Literal["relu", "sigmoid", "tanh", "softmax", "linear"] = "relu"


class TrainingConfig(BaseModel):
    epochs: int = 10
    learning_rate: float = 0.001
    batch_size: int = 32
    # NEW: fraction of data used for validation (0.0–0.5 is reasonable)
    val_split: float = 0.2


class PreprocessConfig(BaseModel):
    imputer: Literal["none", "mean", "median"] = "none"
    scaler: Literal["none", "standard", "minmax"] = "none"


class CompileConfig(BaseModel):
    loss: Literal["cross_entropy", "mse"] = "cross_entropy"
    optimizer: Literal["adam", "sgd", "rmsprop"] = "adam"


class NetworkConfig(BaseModel):
    input_size: int
    num_classes: int
    layers: List[LayerConfig]
    training: TrainingConfig
    preprocess: PreprocessConfig = PreprocessConfig()
    compile: CompileConfig = CompileConfig()


class DatasetConfig(BaseModel):
    columnNames: List[str]
    targetColumn: str
    rows: List[Dict[str, Union[float, int, str]]]


class MLConfig(BaseModel):
    algorithm: Literal["logistic_regression", "random_forest"] = "logistic_regression"


class ExperimentConfig(BaseModel):
    mode: Literal["neural_net", "ml"] = "neural_net"
    networkConfig: Optional[NetworkConfig] = None
    mlConfig: Optional[MLConfig] = None
    datasetConfig: Optional[DatasetConfig] = None