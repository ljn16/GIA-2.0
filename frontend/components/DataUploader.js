"use client";

import { useState } from "react";

export default function DataUploader({ onDatasetChange }) {
  const [preview, setPreview] = useState(null);
  const [targetColumn, setTargetColumn] = useState("");
  const [error, setError] = useState(null);

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setError("Please upload a .csv file (Excel → Save As → CSV).");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target.result;
      const rows = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0);

      if (rows.length < 2) {
        setError("Not enough rows in CSV.");
        return;
      }

      const header = rows[0].split(",").map((h) => h.trim());
      const dataRows = rows.slice(1).map((row) => row.split(","));

      const samples = dataRows
        .slice(0, 200)
        .map((cols) => {
          const obj = {};
          header.forEach((name, idx) => {
            const raw = cols[idx] ?? "";
            const num = Number(raw);
            obj[name] = Number.isFinite(num) ? num : raw;
          });
          return obj;
        });

      setPreview({ header, samples });
      const defaultTarget = header[header.length - 1] || "";
      setTargetColumn(defaultTarget);
      onDatasetChange?.({
        columnNames: header,
        targetColumn: defaultTarget,
        rows: samples,
      });
    };

    reader.onerror = () => setError("Failed to read file.");
    reader.readAsText(file);
  };

  const handleTargetChange = (e) => {
    const value = e.target.value;
    setTargetColumn(value);
    if (preview) {
      onDatasetChange?.({
        columnNames: preview.header,
        targetColumn: value,
        rows: preview.samples,
      });
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3 text-xs sm:text-sm">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Dataset</h2>
          <p className="text-xs text-slate-400">
            Upload a CSV (Excel → Save As → CSV) and pick the label column.
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-slate-700">
          Choose CSV
          <input
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFile}
          />
        </label>
      </div>

      {error && (
        <div className="rounded-md border border-red-500/40 bg-red-900/30 px-2 py-1 text-xs text-red-100">
          {error}
        </div>
      )}

      {preview && (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-slate-300">
              Columns:{" "}
              <span className="font-mono text-sky-300">
                {preview.header.join(", ")}
              </span>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-200">
              Target column:
              <select
                value={targetColumn}
                onChange={handleTargetChange}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
              >
                {preview.header.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="max-h-40 overflow-auto rounded-lg border border-slate-800 bg-slate-950/70">
            <table className="min-w-full text-[11px]">
              <thead className="bg-slate-900/80 border-b border-slate-800">
                <tr>
                  {preview.header.map((h) => (
                    <th
                      key={h}
                      className="px-2 py-1 text-left font-semibold text-slate-200"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.samples.slice(0, 10).map((row, idx) => (
                  <tr
                    key={idx}
                    className={
                      idx % 2 === 0 ? "bg-slate-900/40" : "bg-slate-900/10"
                    }
                  >
                    {preview.header.map((h) => (
                      <td key={h} className="px-2 py-1 text-slate-200">
                        {row[h]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[11px] text-slate-500">
            For this prototype, only the first 200 rows are sent to the backend.
          </p>
        </div>
      )}
    </div>
  );
}
