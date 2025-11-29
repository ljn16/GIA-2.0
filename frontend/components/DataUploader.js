"use client";

import { useState } from "react";

function parseCsv(text) {
  // Very simple CSV parser: header + rows, comma-separated, no quotes/escapes.
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return { headers: [], rows: [] };

  const headers = lines[0].split(",").map((h) => h.trim());
  const rows = lines.slice(1).map((line) => {
    const cols = line.split(",");
    const row = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] !== undefined ? cols[idx].trim() : "";
    });
    return row;
  });

  return { headers, rows };
}

export default function DataUploader({ onDatasetChange }) {
  const [fileName, setFileName] = useState("");
  const [columnNames, setColumnNames] = useState([]);
  const [rows, setRows] = useState([]);
  const [targetColumn, setTargetColumn] = useState("");
  const [featureColumns, setFeatureColumns] = useState([]);
  const [error, setError] = useState(null);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setFileName(file.name);

    const text = await file.text();
    const { headers, rows: parsedRows } = parseCsv(text);

    if (!headers.length || !parsedRows.length) {
      setError("Could not parse CSV (no header or no rows).");
      setColumnNames([]);
      setRows([]);
      return;
    }

    const defaultTarget = headers[headers.length - 1];
    const defaultFeatures = headers.slice(0, -1);

    setColumnNames(headers);
    setRows(parsedRows);
    setTargetColumn(defaultTarget);
    setFeatureColumns(defaultFeatures);

    onDatasetChange?.({
      columnNames: headers,
      targetColumn: defaultTarget,
      featureColumns: defaultFeatures,
      rows: parsedRows,
    });
  };

  const handleTargetChange = (e) => {
    const newTarget = e.target.value;
    // Remove new target from feature columns if it was there
    const nextFeatureColumns = featureColumns.filter((c) => c !== newTarget);

    setTargetColumn(newTarget);
    setFeatureColumns(nextFeatureColumns);

    onDatasetChange?.({
      columnNames,
      targetColumn: newTarget,
      featureColumns: nextFeatureColumns,
      rows,
    });
  };

  const toggleFeatureColumn = (col) => {
    if (col === targetColumn) return; // safety: can't be both feature and target

    // Compute next featureColumns based on the current state
    const nextFeatureColumns = featureColumns.includes(col)
      ? featureColumns.filter((c) => c !== col)
      : [...featureColumns, col];

    setFeatureColumns(nextFeatureColumns);

    // Now safely notify parent AFTER state update was scheduled,
    // not inside a state updater (avoids the React warning).
    onDatasetChange?.({
      columnNames,
      targetColumn,
      featureColumns: nextFeatureColumns,
      rows,
    });
  };

  const hasData = columnNames.length > 0 && rows.length > 0;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-medium">Dataset</h2>
          <p className="text-xs text-slate-400">
            Upload a CSV, then choose the dependent and independent variables.
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-900">
          <span>Upload CSV</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={handleFile}
          />
        </label>
      </div>

      {fileName && (
        <p className="text-xs text-slate-400">
          Loaded:{" "}
          <span className="font-mono text-slate-200">{fileName}</span>
        </p>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-900/30 px-3 py-2 text-xs text-red-100">
          {error}
        </div>
      )}

      {hasData && (
        <div className="space-y-4 text-xs">
          {/* Target selection */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-100">
                Dependent variable (target)
              </span>
              <span className="text-[10px] uppercase tracking-wide text-slate-500">
                What to predict
              </span>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-400">
                Target column
              </span>
              <select
                value={targetColumn}
                onChange={handleTargetChange}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
              >
                {columnNames.map((col) => (
                  <option key={col} value={col}>
                    {col}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500">
                This is the column the model will try to{" "}
                <span className="font-semibold">predict</span>. In the
                current neural network mode, it should be encoded as
                integer class labels (0, 1, 2, …) for classification.
              </p>
            </label>
          </div>

          {/* Feature selection */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-100">
                Independent variables (features)
              </span>
              <span className="text-[10px] uppercase tracking-wide text-slate-500">
                Inputs used to predict
              </span>
            </div>
            <p className="text-[10px] text-slate-500">
              Select which columns act as{" "}
              <span className="font-semibold">inputs</span> for the
              model. These are the values you&apos;ll provide later when
              asking the model to make a prediction.
            </p>
            <div className="mt-1 grid grid-cols-2 gap-1 sm:grid-cols-3">
              {columnNames.map((col) => {
                const disabled = col === targetColumn;
                const checked = featureColumns.includes(col);
                return (
                  <label
                    key={col}
                    className={`flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] ${
                      disabled
                        ? "border-slate-700 bg-slate-900/50 text-slate-500"
                        : checked
                        ? "border-sky-500 bg-sky-500/10 text-sky-100"
                        : "border-slate-700 bg-slate-900 text-slate-200"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={checked && !disabled}
                      onChange={() => toggleFeatureColumn(col)}
                      className="h-3 w-3 accent-sky-400"
                    />
                    <span className="truncate">{col}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Tiny preview */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-100">
                Preview (first 5 rows)
              </span>
              <span className="text-[10px] text-slate-500">
                {rows.length} rows · {columnNames.length} columns
              </span>
            </div>
            <div className="max-h-40 overflow-auto rounded-lg border border-slate-800">
              <table className="min-w-full text-[11px]">
                <thead className="bg-slate-900/90">
                  <tr>
                    {columnNames.map((col) => (
                      <th
                        key={col}
                        className="px-2 py-1 text-left font-semibold text-slate-200"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 5).map((row, idx) => (
                    <tr
                      key={idx}
                      className={
                        idx % 2 === 0
                          ? "bg-slate-900/40"
                          : "bg-slate-900/10"
                      }
                    >
                      {columnNames.map((col) => (
                        <td
                          key={col}
                          className="px-2 py-1 text-slate-200"
                        >
                          {String(row[col] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}