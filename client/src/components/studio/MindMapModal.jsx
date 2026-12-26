import { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { X, Download, RotateCcw, Loader2, GitFork, ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { agentApi } from "../../services/api";
import { closeMindMap, pushToast } from "../../store/slices/uiSlice";
import { updateCredits } from "../../store/slices/userSlice";
import { toFriendlyError } from "../../utils/friendlyErrors";

const COLOR_MAP = {
  emerald: "#38bdf8",
  cyan: "#38bdf8",
  blue: "#3b82f6",
  violet: "#8b5cf6",
  amber: "#f59e0b",
  magenta: "#d946ef",
};

function computeInitialPositions(tree) {
  const pos = { root: { x: 480, y: 310 } };
  const branches = tree?.branches || [];
  branches.forEach((b, bi) => {
    const angle = (bi / Math.max(1, branches.length)) * Math.PI * 2 - Math.PI / 2;
    const bx = 480 + Math.cos(angle) * 190;
    const by = 310 + Math.sin(angle) * 155;
    pos[b.id] = { x: bx, y: by };

    const children = b.children || [];
    children.forEach((c, ci) => {
      const spread = 0.34;
      const cAngle = angle + (ci - (children.length - 1) / 2) * spread;
      pos[c.id] = {
        x: 480 + Math.cos(cAngle) * 335,
        y: 310 + Math.sin(cAngle) * 260,
      };
    });
  });
  return pos;
}

export default function MindMapModal({ onAskNebula }) {
  const dispatch = useDispatch();
  const { mindMapOpen, mindMapSource } = useSelector((state) => state.ui);
  const svgRef = useRef(null);

  const [tree, setTree] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [errorDetails, setErrorDetails] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [positions, setPositions] = useState({});
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [selectedNode, setSelectedNode] = useState(null);
  const dragRef = useRef({ mode: null, nodeId: null, startX: 0, startY: 0, ox: 0, oy: 0 });

  useEffect(() => {
    if (!mindMapOpen) return;
    function onKey(e) {
      if (e.key === "Escape") dispatch(closeMindMap());
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mindMapOpen, dispatch]);

  useEffect(() => {
    if (!mindMapOpen || !mindMapSource) return;
    setError("");
    setErrorDetails("");
    setShowDetails(false);
    setSelectedNode(null);
    setPan({ x: 0, y: 0 });
    setZoom(1);

    if (mindMapSource.preloaded) {
      setTree(mindMapSource.preloaded);
      setPositions(computeInitialPositions(mindMapSource.preloaded));
      return;
    }

    let active = true;
    setLoading(true);
    setTree(null);
    agentApi
      .mindmap({ text: mindMapSource.text, title: mindMapSource.title || "" })
      .then(({ data }) => {
        if (!active) return;
        setTree(data.mindMap);
        setPositions(computeInitialPositions(data.mindMap));
        if (typeof data.credits === "number") {
          dispatch(updateCredits({ credits: data.credits, delta: -(data.creditsUsed || 0) }));
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          toFriendlyError(
            err,
            "Couldn't map that reply on this try — no credits were used. Tap Retry and I'll give it another go!"
          )
        );
        setErrorDetails(
          String(err?.response?.data?.message || err?.response?.data?.error || err?.message || "")
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mindMapOpen, mindMapSource, retryKey, dispatch]);

  const edges = useMemo(() => {
    if (!tree) return [];
    const list = [];
    for (const b of tree.branches || []) {
      list.push({ from: "root", to: b.id, color: COLOR_MAP[b.colorKey] || "#38bdf8" });
      for (const c of b.children || []) {
        list.push({ from: b.id, to: c.id, color: COLOR_MAP[b.colorKey] || "#8b5cf6" });
      }
    }
    return list;
  }, [tree]);

  if (!mindMapOpen) return null;

  function handlePointerMove(e) {
    const d = dragRef.current;
    if (!d.mode) return;
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;
    if (d.mode === "pan") {
      setPan({ x: d.ox + (e.clientX - d.startX), y: d.oy + (e.clientY - d.startY) });
    } else if (d.mode === "node" && d.nodeId) {
      setPositions((prev) => ({
        ...prev,
        [d.nodeId]: { x: d.ox + dx, y: d.oy + dy },
      }));
    }
  }

  function handlePointerUp() {
    dragRef.current = { mode: null, nodeId: null, startX: 0, startY: 0, ox: 0, oy: 0 };
  }

  async function handleDownloadPng() {
    const svg = svgRef.current;
    if (!svg || !tree) return;
    try {
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(svg);
      const img = new Image();
      const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 760;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#070818";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 50, 1200, 680);
        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 20px Inter, sans-serif";
        ctx.fillText(`Nebula AI Mind Map — ${tree.root.label}`, 36, 38);
        URL.revokeObjectURL(url);

        canvas.toBlob((png) => {
          if (!png) return;
          const link = document.createElement("a");
          link.href = URL.createObjectURL(png);
          link.download = "nebula-mind-map.png";
          link.click();
          URL.revokeObjectURL(link.href);
        });
      };
      img.src = url;
    } catch {
      dispatch(pushToast({ type: "error", message: "Could not export PNG." }));
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-md"
      onClick={() => dispatch(closeMindMap())}
    >
      <div
        className="glass-strong animate-float-up relative flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--glass-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <GitFork className="h-4.5 w-4.5 text-sky-500" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Neural Mind Map {tree?.root?.label ? `— ${tree.root.label}` : ""}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {tree && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setPositions(computeInitialPositions(tree));
                    setPan({ x: 0, y: 0 });
                    setZoom(1);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--glass-border)] px-2.5 py-1 text-[11px] text-slate-500 hover:text-sky-400"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-sky-600 hover:bg-sky-500/30 dark:text-sky-400"
                >
                  <Download className="h-3 w-3" /> PNG
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => dispatch(closeMindMap())}
              aria-label="Close mind map"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:text-rose-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div
          className="relative flex-1 overflow-hidden bg-[#070818]"
          onWheel={(e) => {
            e.preventDefault();
            setZoom((z) => Math.min(2.2, Math.max(0.5, z + (e.deltaY < 0 ? 0.1 : -0.1))));
          }}
          onPointerDown={(e) => {
            if (e.target.dataset?.node) return;
            dragRef.current = { mode: "pan", startX: e.clientX, startY: e.clientY, ox: pan.x, oy: pan.y };
          }}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {loading ? (
            <div className="flex h-full items-center justify-center gap-2 text-xs text-sky-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Mapping concepts (1 cr)...</span>
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center p-6">
              <div className="glass-strong max-w-md rounded-2xl border border-sky-500/25 bg-white/90 p-5 text-center shadow-xl dark:bg-[#0D1029]/90">
                <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500 dark:text-sky-400">
                  <GitFork className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  {error}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRetryKey((k) => k + 1)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-blue-500/25 transition hover:brightness-110"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </button>
                  {errorDetails && (
                    <button
                      type="button"
                      onClick={() => setShowDetails((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--glass-border)] px-3 py-2 text-xs text-slate-600 transition hover:border-sky-500/40 hover:text-sky-500 dark:text-slate-300"
                    >
                      <span>Details</span>
                      {showDetails ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
                {showDetails && errorDetails && (
                  <p className="mt-3 rounded-xl border border-[var(--glass-border)] bg-slate-100/80 px-3 py-2 text-left font-mono text-[11px] break-words text-slate-600 dark:bg-black/30 dark:text-slate-400">
                    {errorDetails}
                  </p>
                )}
              </div>
            </div>
          ) : tree ? (
            <svg
              ref={svgRef}
              viewBox="0 0 960 620"
              className="h-full w-full cursor-grab active:cursor-grabbing"
            >
              <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {edges.map((edge) => {
                  const a = positions[edge.from];
                  const b = positions[edge.to];
                  if (!a || !b) return null;
                  const mx = (a.x + b.x) / 2;
                  return (
                    <path
                      key={`${edge.from}-${edge.to}`}
                      d={`M ${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`}
                      fill="none"
                      stroke={edge.color}
                      strokeOpacity="0.6"
                      strokeWidth="2"
                    />
                  );
                })}

                {(() => {
                  const rPos = positions.root || { x: 480, y: 310 };
                  return (
                    <g
                      transform={`translate(${rPos.x}, ${rPos.y})`}
                      className="cursor-pointer"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        dragRef.current = {
                          mode: "node",
                          nodeId: "root",
                          startX: e.clientX,
                          startY: e.clientY,
                          ox: rPos.x,
                          oy: rPos.y,
                        };
                        setSelectedNode({ ...tree.root, color: "#38bdf8" });
                      }}
                    >
                      <rect
                        data-node="true"
                        x="-84"
                        y="-24"
                        width="168"
                        height="48"
                        rx="16"
                        fill="#13183A"
                        stroke="#38bdf8"
                        strokeWidth="2.5"
                      />
                      <text
                        data-node="true"
                        textAnchor="middle"
                        dy="5"
                        fill="#ffffff"
                        fontSize="12"
                        fontWeight="700"
                      >
                        {tree.root.label}
                      </text>
                    </g>
                  );
                })()}

                {(tree.branches || []).map((b) => {
                  const bp = positions[b.id] || { x: 480, y: 310 };
                  const color = COLOR_MAP[b.colorKey] || "#38bdf8";
                  return (
                    <g key={b.id}>
                      <g
                        transform={`translate(${bp.x}, ${bp.y})`}
                        className="cursor-pointer"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          dragRef.current = {
                            mode: "node",
                            nodeId: b.id,
                            startX: e.clientX,
                            startY: e.clientY,
                            ox: bp.x,
                            oy: bp.y,
                          };
                          setSelectedNode({ ...b, color });
                        }}
                      >
                        <rect
                          data-node="true"
                          x="-70"
                          y="-20"
                          width="140"
                          height="40"
                          rx="12"
                          fill="#0D1029"
                          stroke={color}
                          strokeWidth="1.8"
                        />
                        <text
                          data-node="true"
                          textAnchor="middle"
                          dy="4"
                          fill="#f1f5f9"
                          fontSize="11"
                          fontWeight="600"
                        >
                          {b.label}
                        </text>
                      </g>

                      {(b.children || []).map((c) => {
                        const cp = positions[c.id] || bp;
                        return (
                          <g
                            key={c.id}
                            transform={`translate(${cp.x}, ${cp.y})`}
                            className="cursor-pointer"
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              dragRef.current = {
                                mode: "node",
                                nodeId: c.id,
                                startX: e.clientX,
                                startY: e.clientY,
                                ox: cp.x,
                                oy: cp.y,
                              };
                              setSelectedNode({ ...c, color });
                            }}
                          >
                            <rect
                              data-node="true"
                              x="-62"
                              y="-16"
                              width="124"
                              height="32"
                              rx="10"
                              fill="#0A0D22"
                              stroke={color}
                              strokeOpacity="0.6"
                              strokeWidth="1.2"
                            />
                            <text
                              data-node="true"
                              textAnchor="middle"
                              dy="4"
                              fill="#cbd5e1"
                              fontSize="10"
                            >
                              {c.label}
                            </text>
                          </g>
                        );
                      })}
                    </g>
                  );
                })}
              </g>
            </svg>
          ) : null}

          {selectedNode && (
            <div className="glass-strong absolute bottom-4 left-4 max-w-xs rounded-2xl border border-sky-500/35 p-3.5 text-xs shadow-2xl">
              <p className="font-bold text-white">{selectedNode.label}</p>
              {selectedNode.summary && (
                <p className="mt-1 text-slate-300">{selectedNode.summary}</p>
              )}
              <button
                type="button"
                onClick={() => {
                  onAskNebula?.(`Expand on "${selectedNode.label}" in the context of ${tree?.root?.label || "this topic"}.`);
                  dispatch(closeMindMap());
                }}
                className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <span>Ask Nebula</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
