// frontend/components/TrainingDiagnostics.js
"use client";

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

  // Basic flags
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

  // --- Unstable / diverging ---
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

  // --- Overfitting ---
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

  // --- Underfitting ---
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

  // --- Good / healthy training ---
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

  // --- Default / mixed case ---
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

export default function TrainingDiagnostics({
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
    good_fit: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
    overfitting: "bg-amber-500/20 text-amber-200 border border-amber-500/40",
    underfitting: "bg-sky-500/20 text-sky-200 border border-sky-500/40",
    unstable: "bg-rose-500/20 text-rose-200 border border-rose-500/40",
    mixed: "bg-slate-700/40 text-slate-200 border border-slate-600/50",
  };

  const badgeText = {
    not_enough_data: "Needs more epochs",
    good_fit: "Healthy training",
    overfitting: "Likely overfitting",
    underfitting: "Likely underfitting",
    unstable: "Unstable",
    mixed: "Mixed signal",
  };

  const badgeClass =
    badgeColors[result.status] || badgeColors.mixed;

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
          <span className="font-semibold">{training?.epochs ?? "?"}</span>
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