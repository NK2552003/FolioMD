import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LocateFixed, RotateCcw, Search, ZoomIn, ZoomOut } from 'lucide-react';
import type { GraphEdge, GraphNode, VaultIndex } from '../../types/vault';
import { MacToggle } from '../ui/FormControls';
import { HangingRopes } from '../ui/HangingRopes';

interface KnowledgeGraphProps {
  vaultIndex: VaultIndex;
  activeFileId: string;
  theme: 'light' | 'dark';
  onOpenFile: (fileId: string) => void;
  onCreateUnresolved: (title: string) => void;
}

interface SimNode extends GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export const KnowledgeGraph: React.FC<KnowledgeGraphProps> = ({
  vaultIndex,
  activeFileId,
  theme,
  onOpenFile,
  onCreateUnresolved,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [scope, setScope] = useState<'global' | 'local'>('global');
  const [showTags, setShowTags] = useState(true);
  const [showOrphans, setShowOrphans] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [zoom, setZoom] = useState(1);

  const cameraRef = useRef({ x: 0, y: 0, zoom: 1 });
  const simNodesRef = useRef<SimNode[]>([]);
  const simEdgesRef = useRef<GraphEdge[]>([]);
  const hoveredIdRef = useRef<string | null>(null);
  const dragStateRef = useRef<{
    type: 'none' | 'node' | 'pan';
    nodeId: string | null;
    startX: number;
    startY: number;
    moved: boolean;
    camStartX: number;
    camStartY: number;
  }>({
    type: 'none',
    nodeId: null,
    startX: 0,
    startY: 0,
    moved: false,
    camStartX: 0,
    camStartY: 0,
  });

  // Compute filtered graph
  const { visibleNodes, visibleEdges } = useMemo(() => {
    let nodes = vaultIndex.graphNodes.filter((n) => {
      if (!showTags && n.kind === 'tag') return false;
      if (!showOrphans && n.kind === 'note' && n.degree === 0) return false;
      return true;
    });

    const nodeIds = new Set(nodes.map((n) => n.id));
    let edges = vaultIndex.graphEdges.filter(
      (e) => nodeIds.has(e.source) && nodeIds.has(e.target)
    );

    if (scope === 'local' && activeFileId) {
      const localSet = new Set<string>([activeFileId]);
      // 1-hop neighbors
      edges.forEach((e) => {
        if (e.source === activeFileId) localSet.add(e.target);
        if (e.target === activeFileId) localSet.add(e.source);
      });
      nodes = nodes.filter((n) => localSet.has(n.id));
      edges = edges.filter((e) => localSet.has(e.source) && localSet.has(e.target));
    }

    return { visibleNodes: nodes, visibleEdges: edges };
  }, [vaultIndex.graphNodes, vaultIndex.graphEdges, showTags, showOrphans, scope, activeFileId]);

  // Initialize simulation nodes preserving existing coordinates where possible
  useEffect(() => {
    const prevMap = new Map(simNodesRef.current.map((n) => [n.id, n]));
    const radius = Math.max(120, visibleNodes.length * 14);
    simNodesRef.current = visibleNodes.map((n, idx) => {
      const prev = prevMap.get(n.id);
      if (prev) {
        return { ...n, x: prev.x, y: prev.y, vx: prev.vx * 0.5, vy: prev.vy * 0.5 };
      }
      const angle = (idx / Math.max(1, visibleNodes.length)) * Math.PI * 2;
      return {
        ...n,
        x: Math.cos(angle) * radius * (0.5 + (idx % 3) * 0.25),
        y: Math.sin(angle) * radius * (0.5 + ((idx + 1) % 3) * 0.25),
        vx: 0,
        vy: 0,
      };
    });
    simEdgesRef.current = visibleEdges;
    resetSimFramesRef.current?.();
  }, [visibleNodes, visibleEdges]);

  const resetLayout = () => {
    cameraRef.current = { x: 0, y: 0, zoom: 1 };
    setZoom(1);
    const nodes = simNodesRef.current;
    const radius = Math.max(120, nodes.length * 14);
    nodes.forEach((n, idx) => {
      const angle = (idx / Math.max(1, nodes.length)) * Math.PI * 2;
      n.x = Math.cos(angle) * radius * 0.7;
      n.y = Math.sin(angle) * radius * 0.7;
      n.vx = 0;
      n.vy = 0;
    });
    resetSimFramesRef.current?.();
  };

  // Demand-driven Animation + Physics Loop (stops RAF once settled to save Android battery)
  const wakeRenderRef = useRef<(() => void) | null>(null);
  const resetSimFramesRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let rafId = 0;
    let isLoopRunning = false;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frameCount = 0;

    const scheduleFrame = () => {
      if (isLoopRunning) return;
      isLoopRunning = true;
      rafId = requestAnimationFrame(step);
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = container.clientWidth;
      const h = container.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scheduleFrame();
    };

    const step = () => {
      isLoopRunning = false;
      frameCount++;
      const w = container.clientWidth;
      const h = container.clientHeight;
      const nodes = simNodesRef.current;
      const edges = simEdgesRef.current;
      const nodeById = new Map(nodes.map((n) => [n.id, n]));

      const isDragging = dragStateRef.current.type !== 'none';
      const shouldSimulate = isDragging || frameCount < 210;

      // Force simulation step (cools down after layout stabilizes to preserve mobile battery)
      if (shouldSimulate) {
        const repulsion = 2400;
        const springDist = 115;
        const springK = 0.015;
        const gravity = 0.008;
        const damping = 0.86;

        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          if (dragStateRef.current.type === 'node' && dragStateRef.current.nodeId === a.id) continue;

          // Center gravity
          a.vx += -a.x * gravity;
          a.vy += -a.y * gravity;

          // Pairwise repulsion
          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const distSq = dx * dx + dy * dy + 16;
            const force = repulsion / distSq;
            const dist = Math.sqrt(distSq);
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            a.vx += fx;
            a.vy += fy;
            if (!(dragStateRef.current.type === 'node' && dragStateRef.current.nodeId === b.id)) {
              b.vx -= fx;
              b.vy -= fy;
            }
          }
        }

        // Edge springs
        for (const e of edges) {
          const s = nodeById.get(e.source);
          const t = nodeById.get(e.target);
          if (!s || !t) continue;
          const dx = t.x - s.x;
          const dy = t.y - s.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const delta = dist - (e.kind === 'tag' ? springDist * 0.85 : springDist);
          const fx = (dx / dist) * delta * springK;
          const fy = (dy / dist) * delta * springK;
          if (!(dragStateRef.current.type === 'node' && dragStateRef.current.nodeId === s.id)) {
            s.vx += fx;
            s.vy += fy;
          }
          if (!(dragStateRef.current.type === 'node' && dragStateRef.current.nodeId === t.id)) {
            t.vx -= fx;
            t.vy -= fy;
          }
        }

        for (const n of nodes) {
          if (dragStateRef.current.type === 'node' && dragStateRef.current.nodeId === n.id) continue;
          n.vx *= damping;
          n.vy *= damping;
          n.x += n.vx;
          n.y += n.vy;
        }
      }

      // Draw frame
      const isDark = theme === 'dark';
      ctx.fillStyle = isDark ? '#0B0D10' : '#FFFFFF';
      ctx.fillRect(0, 0, w, h);

      const cam = cameraRef.current;
      const cx = w / 2 + cam.x;
      const cy = h / 2 + cam.y;

      // Subtle flat architectural grid dots
      const gridStep = 36 * cam.zoom;
      if (gridStep >= 18) {
        ctx.fillStyle = isDark ? '#1A1F27' : '#E2E8F0';
        const ox = ((cx % gridStep) + gridStep) % gridStep;
        const oy = ((cy % gridStep) + gridStep) % gridStep;
        for (let gx = ox; gx < w; gx += gridStep) {
          for (let gy = oy; gy < h; gy += gridStep) {
            ctx.fillRect(gx, gy, 1.5, 1.5);
          }
        }
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cam.zoom, cam.zoom);

      const hoverId = hoveredIdRef.current;
      const neighbors = new Set<string>();
      if (hoverId) {
        neighbors.add(hoverId);
        edges.forEach((e) => {
          if (e.source === hoverId) neighbors.add(e.target);
          if (e.target === hoverId) neighbors.add(e.source);
        });
      }

      const q = searchQuery.trim().toLowerCase();

      // Edges
      for (const e of edges) {
        const s = nodeById.get(e.source);
        const t = nodeById.get(e.target);
        if (!s || !t) continue;
        const highlighted = hoverId && (e.source === hoverId || e.target === hoverId);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        if (e.kind === 'tag') {
          ctx.setLineDash([4, 4]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.lineWidth = highlighted ? 1.8 : 1;
        ctx.strokeStyle = highlighted
          ? isDark
            ? '#3B82F6'
            : '#1D4ED8'
          : hoverId
          ? isDark
            ? 'rgba(51,59,72,0.35)'
            : 'rgba(203,213,225,0.4)'
          : isDark
          ? '#2C3340'
          : '#CBD5E1';
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Nodes
      for (const n of nodes) {
        const r = n.kind === 'tag' ? 6 : Math.min(16, 7 + n.degree * 1.3);
        const isActive = n.fileId === activeFileId;
        const isMatched = q.length > 0 && n.label.toLowerCase().includes(q);
        const isDimmed = (hoverId && !neighbors.has(n.id)) || (q.length > 0 && !isMatched);

        ctx.globalAlpha = isDimmed ? 0.22 : 1;

        // Outer ring for active or search-matched node
        if (isActive || isMatched) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, r + 4.5, 0, Math.PI * 2);
          ctx.strokeStyle = isDark ? '#3B82F6' : '#1D4ED8';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);

        if (n.kind === 'note') {
          ctx.fillStyle = isActive
            ? isDark
              ? '#3B82F6'
              : '#1D4ED8'
            : isDark
            ? '#F1F5F9'
            : '#0F172A';
          ctx.fill();
        } else if (n.kind === 'tag') {
          ctx.fillStyle = isDark ? '#22C55E' : '#15803D';
          ctx.fill();
        } else {
          ctx.fillStyle = isDark ? '#13161B' : '#F8F9FA';
          ctx.fill();
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([2, 2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Crisp label
        const showLabel = cam.zoom >= 0.7 || isActive || isMatched || hoverId === n.id;
        if (showLabel) {
          ctx.font = `${isActive || hoverId === n.id ? '600' : '500'} 11px "DM Sans", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = isDark ? '#E2E8F0' : '#0F172A';
          const shortLabel = n.label.length > 28 ? `${n.label.slice(0, 26)}…` : n.label;
          ctx.fillText(shortLabel, n.x, n.y + r + 14);
        }

        ctx.globalAlpha = 1;
      }

      ctx.restore();
      if (shouldSimulate) {
        scheduleFrame();
      }
    };

    wakeRenderRef.current = scheduleFrame;
    resetSimFramesRef.current = () => {
      frameCount = 0;
      scheduleFrame();
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    scheduleFrame();

    return () => {
      cancelAnimationFrame(rafId);
      isLoopRunning = false;
      wakeRenderRef.current = null;
      resetSimFramesRef.current = null;
      ro.disconnect();
    };
  }, [theme, activeFileId, searchQuery, visibleNodes.length, visibleEdges.length]);

  // Screen to world coordinate conversion
  const screenToWorld = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = cameraRef.current;
    return {
      x: (sx - rect.width / 2 - cam.x) / cam.zoom,
      y: (sy - rect.height / 2 - cam.y) / cam.zoom,
    };
  };

  const hitTestNode = (wx: number, wy: number): SimNode | null => {
    for (let i = simNodesRef.current.length - 1; i >= 0; i--) {
      const n = simNodesRef.current[i];
      const r = (n.kind === 'tag' ? 9 : Math.min(20, 11 + n.degree * 1.4)) / Math.min(1, cameraRef.current.zoom);
      const dx = wx - n.x;
      const dy = wy - n.y;
      if (dx * dx + dy * dy <= r * r) return n;
    }
    return null;
  };

  const applyZoom = (delta: number) => {
    const next = Math.max(0.35, Math.min(2.6, +(cameraRef.current.zoom + delta).toFixed(2)));
    cameraRef.current.zoom = next;
    setZoom(next);
    wakeRenderRef.current?.();
  };

  return (
    <div className="relative h-full w-full bg-white dark:bg-[#0B0D10] overflow-hidden">
      {/* Mobile: Stacked Toast-Deck Header | Desktop (sm+): Suspended Bulletin Sub-Header */}
      <div className="pointer-events-none absolute safe-top-sub inset-x-5 sm:inset-x-9 z-30 flex flex-col items-center">
        <HangingRopes className="w-full max-w-4xl" />
        <div className="pointer-events-auto w-full max-w-4xl rounded-b-[22px] rounded-t-2xl sm:rounded-2xl floating-toast-layer-2 pt-3 pb-2 px-3 sm:py-2 md:py-1.5 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
            <div className="w-full sm:w-auto grid grid-cols-2 p-1 rounded-xl bg-[#0F172A]/5 dark:bg-white/6 gap-1">
              <button
                type="button"
                onClick={() => setScope('global')}
                className={`sm:px-3.5 h-8 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  scope === 'global'
                    ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                Global Graph
              </button>
              <button
                type="button"
                onClick={() => setScope('local')}
                className={`sm:px-3.5 h-8 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                  scope === 'local'
                    ? 'bg-[#1D4ED8] dark:bg-[#3B82F6] text-white'
                    : 'text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                Local Note
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <div
                onClick={() => setShowTags((v) => !v)}
                className="flex items-center justify-between gap-2 px-3 h-10 md:h-9 rounded-xl bg-[#0F172A]/4 dark:bg-white/6 text-xs text-[#475569] dark:text-[#CBD5E1] cursor-pointer select-none"
              >
                <span className="font-medium">Tags</span>
                <MacToggle checked={showTags} onChange={setShowTags} size="sm" ariaLabel="Show tags" />
              </div>
              <div
                onClick={() => setShowOrphans((v) => !v)}
                className="flex items-center justify-between gap-2 px-3 h-10 md:h-9 rounded-xl bg-[#0F172A]/4 dark:bg-white/6 text-xs text-[#475569] dark:text-[#CBD5E1] cursor-pointer select-none"
              >
                <span className="font-medium">Orphans</span>
                <MacToggle checked={showOrphans} onChange={setShowOrphans} size="sm" ariaLabel="Show orphans" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:flex-initial">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Highlight node..."
                className="w-full md:w-48 h-10 md:h-9 pl-8 pr-3 text-xs rounded-xl border border-[#CBD5E1]/70 dark:border-white/12 bg-white/85 dark:bg-[#0B0D10]/75 text-[#0F172A] dark:text-[#F1F5F9] outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => applyZoom(-0.2)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#475569] dark:text-[#94A3B8] transition-colors"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums w-10 text-center text-[#475569] dark:text-[#94A3B8]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => applyZoom(0.2)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#475569] dark:text-[#94A3B8] transition-colors"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetLayout}
                className="w-9 h-9 inline-flex items-center justify-center rounded-full hover:bg-[#0F172A]/8 dark:hover:bg-white/10 text-[#475569] dark:text-[#94A3B8] transition-colors"
                title="Re-center & reset physics"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Edge-to-Edge Interactive Canvas Viewport */}
      <div ref={containerRef} className="w-full h-full relative overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block w-full h-full touch-none cursor-grab active:cursor-grabbing"
          onWheel={(e) => {
            e.preventDefault();
            applyZoom(e.deltaY < 0 ? 0.12 : -0.12);
          }}
          onPointerDown={(e) => {
            const world = screenToWorld(e.clientX, e.clientY);
            const hit = hitTestNode(world.x, world.y);
            if (hit) {
              dragStateRef.current = {
                type: 'node',
                nodeId: hit.id,
                startX: e.clientX,
                startY: e.clientY,
                moved: false,
                camStartX: cameraRef.current.x,
                camStartY: cameraRef.current.y,
              };
            } else {
              dragStateRef.current = {
                type: 'pan',
                nodeId: null,
                startX: e.clientX,
                startY: e.clientY,
                moved: false,
                camStartX: cameraRef.current.x,
                camStartY: cameraRef.current.y,
              };
            }
          }}
          onPointerMove={(e) => {
            const world = screenToWorld(e.clientX, e.clientY);
            const ds = dragStateRef.current;

            if (ds.type === 'node' && ds.nodeId) {
              if (Math.hypot(e.clientX - ds.startX, e.clientY - ds.startY) > 4) {
                ds.moved = true;
              }
              const target = simNodesRef.current.find((n) => n.id === ds.nodeId);
              if (target) {
                target.x = world.x;
                target.y = world.y;
                target.vx = 0;
                target.vy = 0;
              }
              wakeRenderRef.current?.();
              return;
            }

            if (ds.type === 'pan') {
              ds.moved = true;
              cameraRef.current.x = ds.camStartX + (e.clientX - ds.startX);
              cameraRef.current.y = ds.camStartY + (e.clientY - ds.startY);
              wakeRenderRef.current?.();
              return;
            }

            const hit = hitTestNode(world.x, world.y);
            const nextHover = hit ? hit.id : null;
            if (hoveredIdRef.current !== nextHover) {
              hoveredIdRef.current = nextHover;
              setHoveredNode(hit || null);
              wakeRenderRef.current?.();
            }
          }}
          onPointerUp={() => {
            const ds = dragStateRef.current;
            if (ds.type === 'node' && !ds.moved && ds.nodeId) {
              const node = simNodesRef.current.find((n) => n.id === ds.nodeId);
              if (node?.kind === 'note' && node.fileId) {
                onOpenFile(node.fileId);
              } else if (node?.kind === 'unresolved') {
                onCreateUnresolved(node.label);
              }
            }
            dragStateRef.current.type = 'none';
            dragStateRef.current.nodeId = null;
            wakeRenderRef.current?.();
          }}
          onPointerCancel={() => {
            dragStateRef.current.type = 'none';
            dragStateRef.current.nodeId = null;
            hoveredIdRef.current = null;
            setHoveredNode(null);
            wakeRenderRef.current?.();
          }}
          onPointerLeave={() => {
            dragStateRef.current.type = 'none';
            hoveredIdRef.current = null;
            setHoveredNode(null);
            wakeRenderRef.current?.();
          }}
        />

        {/* Quiet Legend & Node Count Overlay (Elevated above mobile floating dock) */}
        <div className="absolute left-3 lg:left-5 safe-bottom-float pointer-events-none px-3.5 py-2 rounded-full floating-capsule text-xs text-[#475569] dark:text-[#94A3B8] flex flex-wrap items-center gap-2.5 tabular-nums">
          <span>
            <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{visibleNodes.length}</strong> nodes
          </span>
          <span>·</span>
          <span>
            <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{visibleEdges.length}</strong> links
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">Click any note node to open</span>
        </div>

        {/* Hovered Node Detail Readout */}
        {hoveredNode && (
          <div className="absolute right-3 lg:right-5 safe-top-graph-card pointer-events-none px-3.5 py-2.5 rounded-2xl floating-capsule text-xs max-w-xs">
            <div className="flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <LocateFixed className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#3B82F6]" />
              <span className="truncate">{hoveredNode.label}</span>
            </div>
            <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
              {hoveredNode.kind === 'note'
                ? `${hoveredNode.course ? `${hoveredNode.course} · ` : ''}${hoveredNode.degree} connections · Click to open`
                : hoveredNode.kind === 'tag'
                ? `Tag hub · ${hoveredNode.degree} linked notes`
                : 'Unresolved wikilink · Click to create note'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
