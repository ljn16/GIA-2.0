"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
} from "reactflow";
import "reactflow/dist/style.css";

const ACTIVATIONS = ["relu", "tanh", "sigmoid", "linear"];

const initialNodes = [
  {
    id: "input",
    type: "input",
    position: { x: 0, y: 0 },
    data: { label: "Input (size 8)" },
    style: {
      borderRadius: 12,
      padding: 8,
      background: "#020617",
      border: "1px solid #38bdf8",
      color: "#e5e7eb",
      fontSize: 12,
    },
  },
  {
    id: "output",
    type: "output",
    position: { x: 420, y: 0 },
    data: { label: "Output (3 classes)" },
    style: {
      borderRadius: 12,
      padding: 8,
      background: "#020617",
      border: "1px solid #22c55e",
      color: "#e5e7eb",
      fontSize: 12,
    },
  },
];

function buildChainEdges(nodes) {
  const denseNodes = nodes
    .filter((n) => n.data?.kind === "dense")
    .sort((a, b) => a.position.x - b.position.x);

  const edges = [];
  if (denseNodes.length === 0) {
    edges.push({
      id: "e-input-output",
      source: "input",
      target: "output",
      animated: true,
      style: { stroke: "#64748b" },
    });
    return edges;
  }

  edges.push({
    id: `e-input-${denseNodes[0].id}`,
    source: "input",
    target: denseNodes[0].id,
    animated: true,
    style: { stroke: "#64748b" },
  });

  for (let i = 0; i < denseNodes.length - 1; i++) {
    edges.push({
      id: `e-${denseNodes[i].id}-${denseNodes[i + 1].id}`,
      source: denseNodes[i].id,
      target: denseNodes[i + 1].id,
      animated: true,
      style: { stroke: "#64748b" },
    });
  }

  edges.push({
    id: `e-${denseNodes[denseNodes.length - 1].id}-output`,
    source: denseNodes[denseNodes.length - 1].id,
    target: "output",
    animated: true,
    style: { stroke: "#64748b" },
  });

  return edges;
}

function buildConfigFromNodes(nodes) {
  const denseNodes = nodes
    .filter((n) => n.data?.kind === "dense")
    .sort((a, b) => a.position.x - b.position.x);

  return {
    input_size: 8,
    num_classes: 3,
    layers: denseNodes.map((node) => ({
      id: node.id,
      type: "Dense",
      units: node.data.units ?? 16,
      activation: node.data.activation ?? "relu",
    })),
    training: {
      epochs: 10,
      learning_rate: 0.001,
      batch_size: 32,
    },
  };
}

export default function NetworkBuilder({ onConfigChange }) {
  const [nodes, setNodes] = useState(initialNodes);
  const [edges, setEdges] = useState(buildChainEdges(initialNodes));
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  const onNodesChange = useCallback(
    (changes) => {
      setNodes((nds) => {
        const updated = applyNodeChanges(changes, nds);
        setEdges(buildChainEdges(updated));
        return updated;
      });
    },
    []
  );

  const onEdgesChange = useCallback(
    (changes) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );

  const onConnect = useCallback(
    (connection) => setEdges((eds) => addEdge(connection, eds)),
    []
  );

  const onNodeClick = useCallback((_, node) => {
    if (node.data?.kind === "dense") {
      setSelectedNodeId(node.id);
    } else {
      setSelectedNodeId(null);
    }
  }, []);

  const handleAddDenseLayer = () => {
    setNodes((prevNodes) => {
      const denseCount =
        prevNodes.filter((n) => n.data?.kind === "dense").length + 1;
      const id = `dense_${denseCount}`;

      const newNode = {
        id,
        type: "default",
        position: { x: 120 * denseCount, y: 0 },
        data: {
          label: `Dense (16, RELU)`,
          units: 16,
          activation: "relu",
          kind: "dense",
        },
        style: {
          borderRadius: 12,
          padding: 8,
          background: "#020617",
          border: "1px solid #6366f1",
          color: "#e5e7eb",
          fontSize: 11,
        },
      };

      const updatedNodes = [...prevNodes, newNode];
      setEdges(buildChainEdges(updatedNodes));
      setSelectedNodeId(id);
      return updatedNodes;
    });
  };

  const denseLayers = useMemo(
    () => buildConfigFromNodes(nodes).layers,
    [nodes]
  );

  useEffect(() => {
    if (!onConfigChange) return;
    const cfg = buildConfigFromNodes(nodes);
    onConfigChange(cfg);
  }, [nodes, onConfigChange]);

  const selectedNode =
    selectedNodeId && nodes.find((n) => n.id === selectedNodeId);

  const handleUnitsChange = (e) => {
    const units = Math.max(1, parseInt(e.target.value || "1", 10));
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNodeId
          ? {
              ...n,
              data: {
                ...n.data,
                units,
                label: `Dense (${units}, ${n.data.activation.toUpperCase()})`,
              },
            }
          : n
      )
    );
  };

  const handleActivationChange = (e) => {
    const activation = e.target.value;
    setNodes((prev) =>
      prev.map((n) =>
        n.id === selectedNodeId
          ? {
              ...n,
              data: {
                ...n.data,
                activation,
                label: `Dense (${n.data.units}, ${activation.toUpperCase()})`,
              },
            }
          : n
      )
    );
  };

  const displayNodes = nodes.map((node) => {
    if (node.data?.kind === "dense" && node.id === selectedNodeId) {
      return {
        ...node,
        style: {
          ...(node.style || {}),
          border: "2px solid #f97316",
          boxShadow: "0 0 0 2px rgba(249,115,22,0.35)",
        },
      };
    }
    return node;
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-slate-100">
            Architecture builder
          </h2>
          <p className="text-xs text-slate-400">
            Add Dense layers, then click a layer to edit its units and activation.
          </p>
        </div>
        <button
          type="button"
          onClick={handleAddDenseLayer}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 shadow-sm hover:bg-slate-700 transition"
        >
          + Add Dense layer
        </button>
      </div>

      <div className="h-80 md:h-[420px] rounded-2xl border border-slate-800 bg-slate-950/80 overflow-hidden">
        <ReactFlow
          nodes={displayNodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          fitView
        >
          <MiniMap
            pannable
            zoomable
            style={{ background: "#020617" }}
            nodeColor={(node) =>
              node.id === "input"
                ? "#38bdf8"
                : node.id === "output"
                ? "#22c55e"
                : "#6366f1"
            }
          />
          <Controls />
          <Background gap={18} size={1} color="#1e293b" />
        </ReactFlow>
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-3 text-xs text-slate-300">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-slate-100">
            Current architecture
          </div>
          <div className="text-[11px]">
            <span className="font-mono text-sky-300">Input(8)</span>
            {denseLayers.map((layer) => (
              <span key={layer.id}>
                {" "}
                →{" "}
                <span className="font-mono text-indigo-300">
                  Dense({layer.units}, {layer.activation.toUpperCase()})
                </span>
              </span>
            ))}
            {" "}
            → <span className="font-mono text-emerald-300">Output(3)</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {denseLayers.length === 0 && (
            <span className="text-[11px] text-slate-500">
              No hidden layers yet. Click "Add Dense layer" above.
            </span>
          )}
          {denseLayers.map((layer, idx) => (
            <span
              key={layer.id}
              className="inline-flex items-center gap-1 rounded-full border border-slate-700 bg-slate-900/80 px-2 py-1 text-[11px]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
              <span className="font-semibold">Dense {idx + 1}</span>
              <span className="text-slate-400">
                {layer.units} units, {layer.activation.toUpperCase()}
              </span>
            </span>
          ))}
        </div>

        <div className="mt-2 border-t border-slate-800 pt-2 space-y-2">
          <div className="text-[11px] font-semibold text-slate-100">
            Layer inspector
          </div>
          {!selectedNode && (
            <p className="text-[11px] text-slate-500">
              Click any Dense layer in the graph above to select it.
            </p>
          )}
          {selectedNode && (
            <div className="space-y-2">
              <div className="text-[11px] text-slate-400">
                Editing:{" "}
                <span className="font-semibold text-slate-100">
                  {selectedNode.data.label}
                </span>
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-wide text-slate-400">
                  Units
                </span>
                <input
                  type="number"
                  min={1}
                  value={selectedNode.data.units ?? 16}
                  onChange={handleUnitsChange}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] uppercase tracking-wide text-slate-400">
                  Activation
                </span>
                <select
                  value={selectedNode.data.activation ?? "relu"}
                  onChange={handleActivationChange}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                >
                  {ACTIVATIONS.map((act) => (
                    <option key={act} value={act}>
                      {act.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-[11px] text-slate-500">
                These settings are sent to the backend when you train. They
                become PyTorch nn.Linear layers with that activation.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
