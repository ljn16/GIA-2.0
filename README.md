# Experiment Builder v2

This repo contains:

- `backend/`: FastAPI backend that can:
  - Train a tiny neural network with PyTorch on dummy data.
  - Train a simple classic ML model (logistic regression / random forest) with scikit-learn on an uploaded CSV.

- `frontend/`: Next.js + Tailwind + React Flow frontend:
  - Visual neural network builder.
  - Mode toggle: Neural network vs Classic ML.
  - CSV uploader with header + target column selection.
  - Training history table and sparkline.
  - Layer/feature "insights" cards.

## Backend

```bash
# cd backend
# python -m venv venv
# source venv/bin/activate  # or venv\Scripts\activate on Windows
# pip install -r requirements.txt
# uvicorn main:app --reload --port 8000
cd backend
uvicorn main:app --reload
```

## Frontend

```bash
cd frontend
# npm install
npm run dev
```

Open http://localhost:3000.
