"use client";

import { useState, useMemo } from "react";

export default function PredictionPanel({
  mode,
  datasetConfig,
  builderConfig,
  preprocess,
  compileCfg,
  training,
}) {
  const [inputs, setInputs] = useState({});
  const [prediction, setPrediction] = useState(null);
  const [probs, setProbs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const featureColumns = useMemo(() => {
    if (!datasetConfig) return [];
    return (
      datasetConfig.featureColumns ||
      datasetConfig.columnNames.filter(
        (c) => c !== datasetConfig.targetColumn
      )
    );
  }, [datasetConfig]);

  if (!datasetConfig || featureColumns.length === 0) return null;
  if (mode !== "neural_net") return null;

  const handleInputChange = (col, value) => {
    setInputs((prev) => ({
      ...prev,
      [col]: value,
    }));
  };

  const handlePredict = async () => {
    setLoading(true);
    setError(null);
    setPrediction(null);
    setProbs(null);

    try {
      if (!builderConfig) {
        setError("Please define a network architecture first.");
        setLoading(false);
        return;
      }

      const networkConfig = {
        ...builderConfig,
        training,
        preprocess,
        compile: compileCfg,
      };

      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          networkConfig,
          datasetConfig,
          mlConfig: null,
          inputRow: inputs,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error || "Prediction failed.");
      } else {
        setPrediction(data.prediction);
        setProbs(data.probabilities || null);
      }
    } catch (err) {
      setError("Failed to call /api/predict: " + String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-medium">Prediction playground</h2>
          <p className="text-xs text-slate-400">
            Provide values for the independent variables and let the model
            predict{" "}
            <span className="font-semibold">
              {datasetConfig.targetColumn}
            </span>
            .
          </p>
        </div>
        <button
          onClick={handlePredict}
          disabled={loading}
          className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            loading
              ? "bg-slate-700 text-slate-300 cursor-not-allowed"
              : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
          }`}
        >
          {loading && (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-emerald-900 border-t-slate-50" />
          )}
          {loading ? "Predicting..." : "Predict"}
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
        {featureColumns.map((col) => (
          <label key={col} className="flex flex-col gap-1">
            <span className="text-[11px] text-slate-300">{col}</span>
            <input
              type="number"
              value={inputs[col] ?? ""}
              onChange={(e) => handleInputChange(col, e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100"
              placeholder="Enter value"
            />
          </label>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-900/30 px-3 py-2 text-xs text-red-100">
          {error}
        </div>
      )}

      {(prediction !== null || probs) && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100">
              Predicted {datasetConfig.targetColumn}
            </span>
            <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200">
              Class {prediction}
            </span>
          </div>
          {probs && (
            <div className="space-y-1">
              <span className="text-[10px] text-slate-400">
                Class probabilities
              </span>
              <div className="flex flex-wrap gap-1">
                {probs.map((p, idx) => (
                  <span
                    key={idx}
                    className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-200"
                  >
                    {idx}: {(p * 100).toFixed(1)}%
                  </span>
                ))}
              </div>
            </div>
          )}
          <p className="text-[10px] text-slate-500">
            This prediction is based on retraining a small neural network on the
            selected dataset, using the chosen independent variables as inputs.
          </p>
        </div>
      )}
    </div>
  );
}