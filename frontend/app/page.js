"use client";

import { useState } from "react";
import NetworkBuilder from "../components/NetworkBuilder";
import DataUploader from "../components/DataUploader";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";

// =======================
// Training chart
// =======================
function TrainingChart({ history, valHistory, useLogLoss }) {
  if (!history || history.length === 0) return null;

  const lastTrain = history[history.length - 1];
  const lastVal =
    valHistory && valHistory.length === history.length
      ? valHistory[valHistory.length - 1]
      : null;

  const data = history.map((row, idx) => {
    const baseLoss = row.loss > 0 ? row.loss : 1e-6;
    const lossValue = useLogLoss ? Math.log10(baseLoss) : baseLoss;

    let valLossValue = null;
    let valLossRaw = null;
    let valAccPct = null;

    if (valHistory && valHistory[idx]) {
      const v = valHistory[idx];
      const vBase = v.loss > 0 ? v.loss : 1e-6;
      valLossValue = useLogLoss ? Math.log10(vBase) : vBase;
      valLossRaw = v.loss;
      valAccPct = v.accuracy * 100;
    }

    return {
      epoch: row.epoch,
      loss: lossValue,
      lossRaw: row.loss,
      accuracyPct: row.accuracy * 100,
      valLoss: valLossValue,
      valLossRaw,
      valAccuracyPct: valAccPct,
    };
  });

  const lossName = useLogLoss ? "Loss (log10)" : "Loss";
  const valLossName = useLogLoss ? "Val loss (log10)" : "Val loss";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>Loss &amp; accuracy over epochs</span>
        <span className="flex flex-col text-right">
          <span>
            train: loss {lastTrain.loss.toFixed(3)} · acc{" "}
            {(lastTrain.accuracy * 100).toFixed(1)}%
          </span>
          {lastVal && (
            <span className="text-slate-500">
              val: loss {lastVal.loss.toFixed(3)} · acc{" "}
              {(lastVal.accuracy * 100).toFixed(1)}%
            </span>
          )}
        </span>
      </div>
      <div className="h-52 w-full rounded-lg bg-slate-950/80 px-2 py-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis
              dataKey="epoch"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              stroke="#4b5563"
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              stroke="#4b5563"
              tickLine={false}
              domain={["auto", "auto"]}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              stroke="#4b5563"
              tickLine={false}
              domain={[0, 100]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#020617",
                border: "1px solid #1f2937",
                borderRadius: "0.5rem",
                fontSize: "0.75rem",
                color: "#e5e7eb",
              }}
              formatter={(value, name, props) => {
                if (name === lossName || name === valLossName) {
                  const rawKey =
                    name === lossName ? "lossRaw" : "valLossRaw";
                  const raw =
                    props && props.payload && props.payload[rawKey]
                      ? props.payload[rawKey]
                      : null;
                  if (useLogLoss) {
                    return [
                      value.toFixed(3),
                      raw != null
                        ? `${name}, loss=${raw.toFixed(4)}`
                        : name,
                    ];
                  }
                  return [value.toFixed(4), name];
                }
                if (
                  name.startsWith("Accuracy") ||
                  name.startsWith("Val accuracy")
                ) {
                  return [value.toFixed(1) + "%", name];
                }
                return [value, name];
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: "0.7rem" }}
              iconType="circle"
              verticalAlign="top"
              height={24}
            />

            {/* Training loss */}
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="loss"
              name={lossName}
              stroke="#38bdf8"
              strokeWidth={1.8}
              dot={{ r: 2 }}
              activeDot={{ r: 3 }}
            />

            {/* Validation loss */}
            {valHistory && (
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="valLoss"
                name={valLossName}
                stroke="#f97373"
                strokeWidth={1.5}
                dot={{ r: 2 }}
                activeDot={{ r: 3 }}
                strokeDasharray="4 3"
              />
            )}

            {/* Training accuracy */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="accuracyPct"
              name="Accuracy (%)"
              stroke="#a5b4fc"
              strokeWidth={1.4}
              dot={{ r: 2 }}
              activeDot={{ r: 3 }}
            />

            {/* Validation accuracy */}
            {valHistory && (
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="valAccuracyPct"
                name="Val accuracy (%)"
                stroke="#facc15"
                strokeWidth={1.4}
                dot={{ r: 2 }}
                activeDot={{ r: 3 }}
                strokeDasharray="4 3"
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// =======================
// Layer / feature insights chart
// =======================
function LayerInsightsChart({ insights, mode }) {
  if (!insights || insights.length === 0) return null;

  const data = insights.map((layer, idx) => ({
    idx: idx + 1,
    name: layer.name,
    weightAbsMax: layer.weights_abs_max,
    activationStd: layer.activation_std ?? 0,
  }));

  const weightLabel =
    mode === "neural_net" ? "Weight |w| max" : "Feature importance";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span>
          {mode === "neural_net"
            ? "Per-layer weights & activations"
            : "Per-feature importance"}
        </span>
        <span className="truncate max-w-[50%]">
          layers/features: {insights.length}
        </span>
      </div>
      <div className="h-52 w-full rounded-lg bg-slate-950/80 px-2 py-1">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis
              dataKey="idx"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              stroke="#4b5563"
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              stroke="#4b5563"
              tickLine={false}
              domain={["auto", "auto"]}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#020617",
                border: "1px solid #1f2937",
                borderRadius: "0.5rem",
                fontSize: "0.75rem",
                color: "#e5e7eb",
              }}
            />
            <Legend
              wrapperStyle={{ fontSize: "0.7rem" }}
              iconType="circle"
              verticalAlign="top"
              height={24}
            />
            <Bar
              dataKey="weightAbsMax"
              name={weightLabel}
              fill="#38bdf8"
              radius={[4, 4, 0, 0]}
            />
            {mode === "neural_net" && (
              <Bar
                dataKey="activationStd"
                name="Activation σ"
                fill="#a5b4fc"
                radius={[4, 4, 0, 0]}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// =======================
// Training diagnostics "coach"
// =======================
function analyzeTraining(history, valHistory) {
  if (!history || history.length < 3) {
    return {
      status: "not_enough_data",
      title: "Not enough data yet",
      summary:
        "There are too few epochs to confidently say how the model is behaving.",
      positives: [],
      suggestions: [
        "Train for more epochs (e.g. 20–50) to see clearer trends.",
        "Watch whether both training and validation loss move down over time.",
      ],
    };
  }

  const firstTrain = history[0];
  const lastTrain = history[history.length - 1];

  const trainLossDrop = firstTrain.loss - lastTrain.loss;
  const trainLossRelDrop =
    firstTrain.loss > 0 ? trainLossDrop / firstTrain.loss : 0;
  const trainAccEnd = lastTrain.accuracy;

  let valLossDrop = null;
  let valLossRelDrop = null;
  let valAccEnd = null;
  let valAccGap = null;

  if (valHistory && valHistory.length === history.length) {
    const firstVal = valHistory[0];
    const lastVal = valHistory[valHistory.length - 1];

    valLossDrop = firstVal.loss - lastVal.loss;
    valLossRelDrop = firstVal.loss > 0 ? valLossDrop / firstVal.loss : 0;
    valAccEnd = lastVal.accuracy;
    valAccGap = trainAccEnd - valAccEnd;
  }

  const trainImproved = trainLossRelDrop > 0.2; // >20% reduction
  const trainVeryGood = trainAccEnd > 0.9;

  const hasVal = valHistory && valHistory.length === history.length;
  const valImproved = hasVal && valLossRelDrop > 0.1;
  const valWorse = hasVal && valLossDrop < -0.05; // final loss > start loss by >5%
  const overfitGap = hasVal && valAccGap > 0.15; // 15 percentage-point gap

  const trainLowAcc = trainAccEnd < 0.6;
  const valLowAcc = hasVal && valAccEnd < 0.6;

  const unstableLoss =
    lastTrain.loss > firstTrain.loss * 2 && lastTrain.loss > 2.0;

  // Unstable / diverging
  if (unstableLoss) {
    return {
      status: "unstable",
      title: "Training looks unstable",
      summary:
        "Training loss is growing instead of shrinking, which suggests the learning rate or setup may be too aggressive.",
      positives: [],
      suggestions: [
        "Lower the learning rate (try 0.001 or 0.0005).",
        "Use Adam as the optimizer if you are not already.",
        "Check that your input features are scaled (Standard or Min–max).",
        "Try fewer layers or smaller layer sizes to see if a simpler model behaves better.",
      ],
    };
  }

  // Overfitting
  if (hasVal && trainImproved && (valWorse || overfitGap)) {
    const positives = [
      "The model is learning patterns in the training data (training loss decreases and accuracy is high).",
    ];
    if (valAccEnd && valAccEnd > 0.5) {
      positives.push(
        "Validation accuracy is still better than random guessing, so the model has learned something useful."
      );
    }

    return {
      status: "overfitting",
      title: "Model is likely overfitting",
      summary:
        "Training performance keeps improving, but validation performance lags behind or gets worse. This is a classic overfitting pattern.",
      positives,
      suggestions: [
        "Add or increase dropout in the hidden layers.",
        "Reduce the number of layers or the number of units per layer.",
        "Train for fewer epochs or stop training when validation loss starts rising.",
        "If possible, collect more data or augment your dataset.",
        "Try a slightly lower learning rate for more stable updates.",
      ],
    };
  }

  // Underfitting
  if (trainLowAcc && (!hasVal || valLowAcc) && !trainImproved) {
    return {
      status: "underfitting",
      title: "Model may be underfitting",
      summary:
        "Both training and validation performance are low and not improving much, which suggests the model is too simple or not trained long enough.",
      positives: [],
      suggestions: [
        "Increase the number of epochs so the model has more time to learn.",
        "Increase model capacity (more units or another hidden layer).",
        "Try a slightly higher learning rate, especially if loss is barely decreasing.",
        "Check that your label column and features are set up correctly.",
      ],
    };
  }

  // Good / healthy training
  if (hasVal && trainImproved && valImproved && (!overfitGap || valAccGap < 0.1)) {
    return {
      status: "good_fit",
      title: "Training looks healthy",
      summary:
        "Both training and validation loss are improving, and their performance stays relatively close. This suggests the model is learning patterns that generalize.",
      positives: [
        "Training loss is decreasing over time.",
        "Validation loss is also decreasing or plateauing.",
        "The gap between training and validation accuracy is modest.",
      ],
      suggestions: [
        "You can try a few more epochs to see if validation performance improves further.",
        "If validation accuracy plateaus, experiment with slightly different architectures or learning rates.",
        "Consider saving this configuration as a 'good baseline' preset.",
      ],
    };
  }

  // Default / mixed case
  const defaultPositives = [];
  if (trainImproved) {
    defaultPositives.push(
      "Training loss is decreasing, so the model is learning something from the data."
    );
  }
  if (hasVal && valImproved) {
    defaultPositives.push(
      "Validation loss is also improving, which is a good sign."
    );
  }

  return {
    status: "mixed",
    title: "Mixed training signal",
    summary:
      "The curves don’t clearly fall into one pattern (overfitting, underfitting, or stable). There may be a mix of effects.",
    positives: defaultPositives,
    suggestions: [
      "Try adjusting the learning rate slightly up or down.",
      "Experiment with a bit more or fewer epochs to see how the trends change.",
      "Inspect individual predictions if possible to see where the model struggles.",
    ],
  };
}

function TrainingDiagnostics({
  history,
  valHistory,
  training,
  compileCfg,
  preprocess,
  mode,
}) {
  if (!history || history.length === 0) return null;

  const result = analyzeTraining(history, valHistory);

  const badgeColors = {
    not_enough_data: "bg-slate-700 text-slate-100",
    good_fit:
      "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
    overfitting:
      "bg-amber-500/20 text-amber-200 border border-amber-500/40",
    underfitting: "bg-sky-500/20 text-sky-200 border border-sky-500/40",
    unstable: "bg-rose-500/20 text-rose-200 border border-rose-500/40",
    mixed:
      "bg-slate-700/40 text-slate-200 border border-slate-600/50",
  };

  const badgeText = {
    not_enough_data: "Needs more epochs",
    good_fit: "Healthy training",
    overfitting: "Likely overfitting",
    underfitting: "Likely underfitting",
    unstable: "Unstable",
    mixed: "Mixed signal",
  };

  const badgeClass = badgeColors[result.status] || badgeColors.mixed;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col">
          <span className="font-semibold text-slate-100">
            Training diagnostics
          </span>
          <span className="text-[10px] uppercase tracking-wide text-slate-500">
            Automatic interpretation of curves
          </span>
        </div>
        <span
          className={
            "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold " +
            badgeClass
          }
        >
          {badgeText[result.status]}
        </span>
      </div>

      <p className="text-[11px] text-slate-300">{result.summary}</p>

      {result.positives && result.positives.length > 0 && (
        <div className="space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-300">
            What&apos;s good
          </span>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
            {result.positives.map((p, idx) => (
              <li key={idx}>{p}</li>
            ))}
          </ul>
        </div>
      )}

      {result.suggestions && result.suggestions.length > 0 && (
        <div className="space-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-sky-300">
            Suggestions
          </span>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-200">
            {result.suggestions.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="border-t border-slate-800/70 pt-2 mt-1 text-[10px] text-slate-500 flex flex-wrap gap-x-3 gap-y-1">
        <span>
          Mode: <span className="font-semibold">{mode}</span>
        </span>
        <span>
          Epochs:{" "}
          <span className="font-semibold">
            {training?.epochs ?? "?"}
          </span>
        </span>
        <span>
          LR:{" "}
          <span className="font-semibold">
            {training?.learning_rate?.toFixed
              ? training.learning_rate.toFixed(5)
              : training?.learning_rate}
          </span>
        </span>
        <span>
          Optimizer:{" "}
          <span className="font-semibold">
            {compileCfg?.optimizer ?? "adam"}
          </span>
        </span>
        <span>
          Scaler:{" "}
          <span className="font-semibold">
            {preprocess?.scaler ?? "none"}
          </span>
        </span>
      </div>
    </div>
  );
}

// =======================
// Main page
// =======================
export default function HomePage() {
  const [mode, setMode] = useState("neural_net"); // "neural_net" | "ml"

  const [builderConfig, setBuilderConfig] = useState(null);
  const [datasetConfig, setDatasetConfig] = useState(null);

  const [preprocess, setPreprocess] = useState({
    imputer: "none",
    scaler: "none",
  });

  const [compileCfg, setCompileCfg] = useState({
    loss: "cross_entropy",
    optimizer: "adam",
  });

  const [training, setTraining] = useState({
    epochs: 10,
    batch_size: 32,
    learning_rate: 0.001,
    val_split: 0.2,
  });

  const [history, setHistory] = useState(null);
  const [valHistory, setValHistory] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [useLogLoss, setUseLogLoss] = useState(false);

  const handleTrainClick = async () => {
    setLoading(true);
    setError(null);
    setHistory(null);
    setValHistory(null);
    setInsights(null);

    try {
      let networkConfigToSend = null;

      if (mode === "neural_net") {
        if (!builderConfig) {
          setError("Please define a network architecture first.");
          setLoading(false);
          return;
        }

        networkConfigToSend = {
          ...builderConfig,
          training,
          preprocess,
          compile: compileCfg,
        };
      }

      const res = await fetch("/api/train", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          networkConfig: networkConfigToSend,
          datasetConfig,
          mlConfig: null,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error || "Unknown error");
      } else {
        setHistory(data.history || []);
        setValHistory(data.val_history || null);
        setInsights(data.insights || []);
      }
    } catch (err) {
      setError("Failed to call /api/train: " + String(err));
    } finally {
      setLoading(false);
    }
  };

  const hasHistory = history && history.length > 0;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-8 sm:px-8 lg:px-12">
      <div className="w-full max-w-[1600px] mx-auto space-y-6">
        <header className="space-y-3">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight bg-gradient-to-r from-sky-400 to-indigo-400 bg-clip-text text-transparent">
                Experiment builder
              </h1>
              <p className="max-w-2xl text-sm sm:text-base text-slate-300">
                Choose a model type, design a neural net architecture, upload a
                CSV, and train on a FastAPI backend.
              </p>
            </div>
            <div className="inline-flex items-center rounded-2xl border border-slate-700 bg-slate-900/70 p-1 text-xs">
              <button
                onClick={() => setMode("neural_net")}
                className={`px-3 py-1.5 rounded-xl font-semibold transition ${
                  mode === "neural_net"
                    ? "bg-sky-500 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                Neural network
              </button>
              <button
                onClick={() => setMode("ml")}
                className={`px-3 py-1.5 rounded-xl font-semibold transition ${
                  mode === "ml"
                    ? "bg-emerald-500 text-slate-950 shadow-sm"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                Classic ML
              </button>
            </div>
          </div>
        </header>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          {/* LEFT COLUMN */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 space-y-4">
              {mode === "neural_net" ? (
                <>
                  <NetworkBuilder onConfigChange={setBuilderConfig} />

                  {/* Preprocessing + compilation + training */}
                  <div className="grid gap-3 md:grid-cols-2">
                    {/* Preprocessing */}
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-slate-100">
                          Preprocessing
                        </h3>
                        <span className="text-[10px] uppercase tracking-wide text-slate-500">
                          Clean & scale inputs
                        </span>
                      </div>

                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-400">
                          Imputer
                        </span>
                        <select
                          value={preprocess.imputer}
                          onChange={(e) =>
                            setPreprocess((p) => ({
                              ...p,
                              imputer: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        >
                          <option value="none">None</option>
                          <option value="mean">Mean</option>
                          <option value="median">Median</option>
                        </select>
                        <p className="text-[10px] text-slate-500">
                          <span className="font-semibold">Good for:</span>{" "}
                          handling missing numeric values (e.g. empty cells).{" "}
                          <span className="font-semibold">Mean</span> works well
                          when the distribution is roughly symmetric;{" "}
                          <span className="font-semibold">median</span> is safer
                          for skewed data or outliers.{" "}
                          <span className="font-semibold">None</span> assumes
                          your data is already clean.
                        </p>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-400">
                          Scale data
                        </span>
                        <select
                          value={preprocess.scaler}
                          onChange={(e) =>
                            setPreprocess((p) => ({
                              ...p,
                              scaler: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        >
                          <option value="none">No scaling</option>
                          <option value="standard">
                            Standard (zero mean, unit var)
                          </option>
                          <option value="minmax">Min–max [0, 1]</option>
                        </select>
                        <p className="text-[10px] text-slate-500">
                          <span className="font-semibold">Standard</span>{" "}
                          scaling is usually best for neural nets with lots of
                          continuous features.{" "}
                          <span className="font-semibold">Min–max</span> is
                          useful when features have known bounds or you want
                          everything in [0, 1].{" "}
                          <span className="font-semibold">No scaling</span> is
                          okay when features are already on similar ranges.
                        </p>
                      </label>

                      <p className="text-[10px] text-slate-500">
                        In NN mode with a CSV, the inputs are numeric columns
                        (others become 0). The label column should currently be
                        an integer class index (0, 1, 2, …).
                      </p>
                    </div>

                    {/* Compilation + Training */}
                    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-slate-100">
                          Compilation &amp; training
                        </h3>
                        <span className="text-[10px] uppercase tracking-wide text-slate-500">
                          Loss · Optimizer · Epochs
                        </span>
                      </div>

                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-400">Loss</span>
                        <select
                          value={compileCfg.loss}
                          onChange={(e) =>
                            setCompileCfg((c) => ({
                              ...c,
                              loss: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        >
                          <option value="cross_entropy">
                            Cross-entropy (classification)
                          </option>
                          <option value="mse">
                            MSE (one-hot targets / experimental)
                          </option>
                        </select>
                        <p className="text-[10px] text-slate-500">
                          <span className="font-semibold">
                            Cross-entropy
                          </span>{" "}
                          is the standard choice for classification and usually
                          what you want.{" "}
                          <span className="font-semibold">MSE</span> on one-hot
                          labels is more of a teaching/experiment option and is
                          rarely better in practice.
                        </p>
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="text-[11px] text-slate-400">
                          Optimizer
                        </span>
                        <select
                          value={compileCfg.optimizer}
                          onChange={(e) =>
                            setCompileCfg((c) => ({
                              ...c,
                              optimizer: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        >
                          <option value="adam">Adam</option>
                          <option value="sgd">SGD + momentum</option>
                          <option value="rmsprop">RMSprop</option>
                        </select>
                        <p className="text-[10px] text-slate-500">
                          <span className="font-semibold">Adam</span> is a great
                          default (fast and forgiving).{" "}
                          <span className="font-semibold">
                            SGD + momentum
                          </span>{" "}
                          is good for more controlled experiments and can
                          generalize well with the right learning rate.{" "}
                          <span className="font-semibold">RMSprop</span> is
                          often used for noisy or non-stationary problems.
                        </p>
                      </label>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] text-slate-400">
                            Epochs
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={500}
                            value={training.epochs}
                            onChange={(e) =>
                              setTraining((t) => ({
                                ...t,
                                epochs: Math.max(
                                  1,
                                  parseInt(e.target.value || "1", 10)
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                          />
                          <p className="text-[10px] text-slate-500">
                            More epochs mean the model sees the data more
                            times. <span className="font-semibold">Good</span>{" "}
                            for underfitting models; too many can overfit and
                            just memorize training data.
                          </p>
                        </label>

                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] text-slate-400">
                            Batch size
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={1024}
                            value={training.batch_size}
                            onChange={(e) =>
                              setTraining((t) => ({
                                ...t,
                                batch_size: Math.max(
                                  1,
                                  parseInt(e.target.value || "1", 10)
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                          />
                          <p className="text-[10px] text-slate-500">
                            Small batches (e.g. 16–64) give noisier but more
                            frequent updates, often helping generalization. Very
                            large batches are faster per epoch but can get stuck
                            or require smaller learning rates.
                          </p>
                        </label>
                      </div>

                      {/* Learning rate slider */}
                      <label className="flex flex-col gap-1 mt-2">
                        <span className="text-[11px] text-slate-400">
                          Learning rate
                        </span>
                        <input
                          type="range"
                          min="0.00001"
                          max="0.1"
                          step="0.00001"
                          value={training.learning_rate}
                          onChange={(e) =>
                            setTraining((t) => ({
                              ...t,
                              learning_rate: parseFloat(e.target.value),
                            }))
                          }
                          className="w-full accent-sky-400"
                        />
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>0.00001</span>
                          <span className="font-semibold text-slate-300">
                            {training.learning_rate.toFixed(5)}
                          </span>
                          <span>0.10000</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                          <span className="font-semibold text-sky-300">
                            Learning rate (LR)
                          </span>{" "}
                          controls how big the weight updates are each step. A{" "}
                          <span className="font-semibold">lower LR</span>{" "}
                          (≈0.0001–0.001) is more stable but trains slower. A{" "}
                          <span className="font-semibold">higher LR</span>{" "}
                          (≈0.01–0.1) can train faster but may cause spikes,
                          oscillations, or divergence.
                        </p>
                      </label>

                      {/* Validation split slider */}
                      <label className="flex flex-col gap-1 mt-2">
                        <span className="text-[11px] text-slate-400">
                          Validation split
                        </span>
                        <input
                          type="range"
                          min="0.1"
                          max="0.4"
                          step="0.05"
                          value={training.val_split}
                          onChange={(e) =>
                            setTraining((t) => ({
                              ...t,
                              val_split: parseFloat(e.target.value),
                            }))
                          }
                          className="w-full accent-emerald-400"
                        />
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>10%</span>
                          <span className="font-semibold text-slate-300">
                            {(training.val_split * 100).toFixed(0)}%
                          </span>
                          <span>40%</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                          The validation set is held out from training and only
                          used to{" "}
                          <span className="font-semibold">
                            check generalization
                          </span>
                          . If training loss keeps going down but{" "}
                          <span className="font-semibold">
                            validation loss starts going up
                          </span>
                          , the model is probably overfitting.
                        </p>
                      </label>
                    </div>
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-emerald-600/40 bg-emerald-950/20 p-4 text-xs text-slate-100 space-y-2">
                  <h3 className="text-sm font-semibold">
                    Classic ML mode
                  </h3>
                  <p>
                    In this mode, the backend ignores the neural net
                    architecture and trains a simple scikit-learn model
                    (logistic regression or random forest) on your uploaded
                    CSV.
                  </p>
                  <p className="text-slate-400">
                    Use the Dataset card below to upload data and choose
                    the label column. Then click &quot;Train&quot; to run
                    the experiment.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs text-slate-400">
                  {mode === "neural_net" ? (
                    <>
                      <p>
                        Model: input size 8 → Dense layers →{" "}
                        {builderConfig?.num_classes ?? 3}-class
                        output.
                      </p>
                      <p>
                        In NN mode with a CSV, numeric columns become
                        features and the label column should be an integer
                        class (0..num_classes-1).
                      </p>
                    </>
                  ) : (
                    <>
                      <p>
                        Model: scikit-learn classifier trained on your
                        CSV.
                      </p>
                      <p>
                        Numeric features only; non-numerics are treated as
                        0 in this prototype.
                      </p>
                    </>
                  )}
                </div>
                <button
                  onClick={handleTrainClick}
                  disabled={loading}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                    loading
                      ? "bg-slate-700 text-slate-300 cursor-not-allowed"
                      : "bg-sky-500 text-slate-950 hover:bg-sky-400"
                  }`}
                >
                  {loading && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-900 border-t-slate-50" />
                  )}
                  {loading ? "Training..." : "Train"}
                </button>
              </div>

              {error && (
                <div className="mt-2 rounded-xl border border-red-500/40 bg-red-900/30 px-3 py-2 text-sm text-red-100">
                  <span className="font-semibold">Error:</span>{" "}
                  {error}
                </div>
              )}
            </div>

            {/* Dataset uploader */}
            <DataUploader onDatasetChange={setDatasetConfig} />
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-4">
            {/* Training history + diagnostics */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium flex items-center gap-2">
                  <span>Training history</span>
                  <span className="text-[0.7rem] uppercase tracking-wide text-slate-400">
                    {mode === "neural_net"
                      ? "PyTorch demo"
                      : "scikit-learn demo"}
                  </span>
                </h2>
                {hasHistory && (
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="uppercase tracking-wide">
                      Loss scale
                    </span>
                    <div className="inline-flex rounded-full border border-slate-700 bg-slate-950/70 p-0.5">
                      <button
                        className={`px-2 py-0.5 rounded-full ${
                          !useLogLoss
                            ? "bg-sky-500 text-slate-950"
                            : "text-slate-300"
                        }`}
                        onClick={() => setUseLogLoss(false)}
                      >
                        Linear
                      </button>
                      <button
                        className={`px-2 py-0.5 rounded-full ${
                          useLogLoss
                            ? "bg-sky-500 text-slate-950"
                            : "text-slate-300"
                        }`}
                        onClick={() => setUseLogLoss(true)}
                      >
                        Log
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {!hasHistory && !loading && !error && (
                <p className="text-sm text-slate-400">
                  Choose a mode, (optionally) upload a CSV, then train to
                  see loss and accuracy.
                </p>
              )}
              {loading && (
                <p className="text-sm text-slate-300 animate-pulse">
                  Training…
                </p>
              )}

              {hasHistory && (
                <div className="space-y-3">
                  <TrainingChart
                    history={history}
                    valHistory={valHistory}
                    useLogLoss={useLogLoss}
                  />

                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/40">
                    <div className="max-h-60 overflow-y-auto">
                      <table className="min-w-full text-xs sm:text-sm">
                        <thead className="bg-slate-900/80 border-b border-slate-800">
                          <tr>
                            <th className="px-3 py-2 text-left font-semibold text-slate-200">
                              Epoch
                            </th>
                            <th className="px-3 py-2 text-left font-semibold text-slate-200">
                              Train loss
                            </th>
                            <th className="px-3 py-2 text-left font-semibold text-slate-200">
                              Train acc
                            </th>
                            {valHistory && (
                              <>
                                <th className="px-3 py-2 text-left font-semibold text-slate-200">
                                  Val loss
                                </th>
                                <th className="px-3 py-2 text-left font-semibold text-slate-200">
                                  Val acc
                                </th>
                              </>
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {history.map((row, idx) => {
                            const vr =
                              valHistory && valHistory[idx]
                                ? valHistory[idx]
                                : null;
                            return (
                              <tr
                                key={row.epoch}
                                className={
                                  idx % 2 === 0
                                    ? "bg-slate-900/40"
                                    : "bg-slate-900/10"
                                }
                              >
                                <td className="px-3 py-1.5">
                                  {row.epoch}
                                </td>
                                <td className="px-3 py-1.5">
                                  {row.loss.toFixed(4)}
                                </td>
                                <td className="px-3 py-1.5">
                                  {(row.accuracy * 100).toFixed(1)}%
                                </td>
                                {valHistory && vr && (
                                  <>
                                    <td className="px-3 py-1.5">
                                      {vr.loss.toFixed(4)}
                                    </td>
                                    <td className="px-3 py-1.5">
                                      {(vr.accuracy * 100).toFixed(1)}%
                                    </td>
                                  </>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <TrainingDiagnostics
                    history={history}
                    valHistory={valHistory}
                    training={training}
                    compileCfg={compileCfg}
                    preprocess={preprocess}
                    mode={mode}
                  />
                </div>
              )}
            </div>

            {/* Insights */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
              <h2 className="text-lg font-medium flex items-center justify-between">
                <span>
                  {mode === "neural_net"
                    ? "Layer insights"
                    : "Feature insights"}
                </span>
                <span className="text-[0.7rem] uppercase tracking-wide text-slate-400">
                  Weights &amp; activations
                </span>
              </h2>

              {!insights && !loading && (
                <p className="text-sm text-slate-400">
                  After training, see how{" "}
                  {mode === "neural_net"
                    ? "each layer"
                    : "each feature"}{" "}
                  contributes.
                </p>
              )}

              {insights && insights.length > 0 && (
                <div className="space-y-3 text-xs">
                  <LayerInsightsChart insights={insights} mode={mode} />

                  {insights.map((layer) => (
                    <div
                      key={layer.name}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-100">
                          {layer.name}
                        </span>
                        <span className="text-[10px] uppercase tracking-wide text-slate-500">
                          abs max ≈{" "}
                          {layer.weights_abs_max.toFixed(3)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          weights mean ≈{" "}
                          {layer.weights_mean.toFixed(3)}
                        </span>
                        <span>
                          σ ≈ {layer.weights_std.toFixed(3)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full bg-sky-500"
                          style={{ width: "60%" }}
                        />
                      </div>
                      {mode === "neural_net" && (
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span>
                            act min:{" "}
                            {layer.activation_min.toFixed(3)} ·
                            max: {layer.activation_max.toFixed(3)}
                          </span>
                          <span>
                            σ:{" "}
                            {layer.activation_std.toFixed(3)}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-100">
                        How to read these insights
                      </span>
                      <span className="text-[10px] uppercase tracking-wide text-slate-500">
                        Interpretation
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">
                      <span className="font-semibold">
                        {mode === "neural_net"
                          ? "Weights"
                          : "Feature importance"}
                        :
                      </span>{" "}
                      larger absolute values usually mean that
                      layer/feature has a stronger influence on the
                      model&apos;s predictions. Small values suggest
                      it&apos;s less influential.
                    </p>
                    {mode === "neural_net" ? (
                      <p className="text-[11px] text-slate-300">
                        <span className="font-semibold">
                          Activations:
                        </span>{" "}
                        these summaries show what happens to a sample
                        as it flows through the network. Very small
                        ranges (all near zero) can indicate &quot;dead&quot;
                        neurons; very large values may indicate
                        exploding activations.
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-300">
                        In classic ML mode, each card represents a
                        feature. A higher importance magnitude
                        suggests that feature is more relevant in how
                        the model separates classes.
                      </p>
                    )}
                    <p className="text-[11px] text-slate-400">
                      Use these panels as a rough diagnostic tool, not
                      absolute truth. They&apos;re meant to help you
                      build intuition for how architecture,
                      preprocessing, and training choices affect what
                      the model learns.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}