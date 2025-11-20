from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from schemas.network import ExperimentConfig
from services.trainer import train_network
from services.ml_trainer import train_ml

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {"message": "FastAPI backend running!"}


@app.post("/train")
def train(cfg: ExperimentConfig):
    # Neural network mode
    if cfg.mode == "neural_net":
        if cfg.networkConfig is None:
            return {"error": "networkConfig is required for neural_net mode"}
        # NEW: pass datasetConfig to train_network so CSV is used if present
        return train_network(cfg.networkConfig, cfg.datasetConfig)

    # Classic ML mode
    if cfg.datasetConfig is None:
        return {"error": "datasetConfig is required for ml mode"}

    return train_ml(cfg.datasetConfig, cfg.mlConfig)