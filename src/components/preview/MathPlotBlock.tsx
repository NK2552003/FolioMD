import React, { useMemo, useState } from 'react';
import { compileSafeMathExpression } from '../../utils/safeMathParser';

interface MathPlotBlockProps {
  code: string;
  mode: 'plot' | 'chart';
}

function parseKeyValues(code: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const line of code.split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const val = line.slice(idx + 1).trim();
    if (key) map[key] = val;
  }
  return map;
}

export const MathPlotBlock: React.FC<MathPlotBlockProps> = React.memo(({ code, mode }) => {
  const cfg = useMemo(() => parseKeyValues(code), [code]);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Mathematical function plotter geometry & memoized samples (always called unconditionally to obey Rules of Hooks)
  const plotTitle = cfg.title || 'Function Plot';
  const xmin = parseFloat(cfg.xmin ?? '-6');
  const xmax = parseFloat(cfg.xmax ?? '6');
  const ymin = parseFloat(cfg.ymin ?? '-2');
  const ymax = parseFloat(cfg.ymax ?? '2');
  const fn1Expr = cfg.fn || 'sin(x)';
  const fn2Expr = cfg.fn2 || '';

  const samples = 220;
  const plotWidth = 560;
  const plotHeight = 230;
  const plotPadL = 42;
  const plotPadR = 16;
  const plotPadT = 18;
  const plotPadB = 30;
  const innerPlotW = plotWidth - plotPadL - plotPadR;
  const innerPlotH = plotHeight - plotPadT - plotPadB;

  const toX = (x: number) => plotPadL + ((x - xmin) / (xmax - xmin || 1)) * innerPlotW;
  const toY = (y: number) => plotPadT + innerPlotH - ((y - ymin) / (ymax - ymin || 1)) * innerPlotH;

  const { pts1, pts2, path1, path2 } = useMemo(() => {
    if (mode === 'chart') {
      return { pts1: [] as Array<{ x: number; y: number }>, pts2: [] as Array<{ x: number; y: number }>, path1: '', path2: '' };
    }
    const f1 = compileSafeMathExpression(fn1Expr);
    const f2 = compileSafeMathExpression(fn2Expr);
    const p1: Array<{ x: number; y: number }> = [];
    const p2: Array<{ x: number; y: number }> = [];

    for (let i = 0; i <= samples; i++) {
      const x = xmin + (i / samples) * (xmax - xmin);
      if (f1) {
        const y = f1(x);
        if (Number.isFinite(y)) p1.push({ x, y });
      }
      if (f2) {
        const y2 = f2(x);
        if (Number.isFinite(y2)) p2.push({ x, y: y2 });
      }
    }

    const buildPath = (pts: Array<{ x: number; y: number }>) => {
      let d = '';
      let penDown = false;
      for (const pt of pts) {
        if (pt.y < ymin - (ymax - ymin) || pt.y > ymax + (ymax - ymin)) {
          penDown = false;
          continue;
        }
        const sx = toX(pt.x).toFixed(1);
        const sy = Math.max(plotPadT, Math.min(plotPadT + innerPlotH, toY(pt.y))).toFixed(1);
        d += penDown ? ` L ${sx} ${sy}` : ` M ${sx} ${sy}`;
        penDown = true;
      }
      return d;
    };

    return { pts1: p1, pts2: p2, path1: buildPath(p1), path2: buildPath(p2) };
  }, [mode, fn1Expr, fn2Expr, xmin, xmax, ymin, ymax]);

  if (mode === 'chart') {
    const title = cfg.title || 'Data Chart';
    const chartType = cfg.type === 'line' ? 'line' : 'bar';
    const unit = cfg.unit || '';
    const labels = (cfg.labels || 'A, B, C, D').split(',').map((s) => s.trim());
    const values = (cfg.values || '10, 25, 18, 32').split(',').map((s) => parseFloat(s.trim()) || 0);
    const maxVal = Math.max(...values, 1) * 1.15;

    const width = 560;
    const height = 220;
    const padL = 44;
    const padR = 20;
    const padT = 20;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    return (
      <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832]">
          <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{title}</span>
          <span className="text-xs font-mono text-[#475569] dark:text-[#94A3B8]">
            {chartType === 'bar' ? 'bar chart' : 'line chart'}
          </span>
        </div>
        <div className="p-3 overflow-x-auto">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-[600px] mx-auto block">
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padT + plotH * (1 - t);
              const val = Math.round(maxVal * t * 10) / 10;
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={width - padR}
                    y2={y}
                    className="stroke-[#E2E8F0] dark:stroke-[#232832]"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-[#475569] dark:fill-[#94A3B8] text-[10px] font-mono"
                  >
                    {val}
                  </text>
                </g>
              );
            })}

            {chartType === 'bar' ? (
              values.map((v, i) => {
                const slotW = plotW / Math.max(values.length, 1);
                const barW = Math.min(42, slotW * 0.58);
                const x = padL + slotW * i + (slotW - barW) / 2;
                const barH = (v / maxVal) * plotH;
                const y = padT + plotH - barH;
                const active = hoverIdx === i;
                return (
                  <g
                    key={i}
                    onMouseEnter={() => setHoverIdx(i)}
                    onMouseLeave={() => setHoverIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={Math.max(2, barH)}
                      rx="3"
                      className={
                        active
                          ? 'fill-[#1E40AF] dark:fill-[#60A5FA]'
                          : 'fill-[#1D4ED8] dark:fill-[#3B82F6]'
                      }
                    />
                    <text
                      x={x + barW / 2}
                      y={y - 5}
                      textAnchor="middle"
                      className="fill-[#0F172A] dark:fill-[#F1F5F9] text-[10px] font-mono font-medium"
                    >
                      {v}
                      {unit}
                    </text>
                    <text
                      x={x + barW / 2}
                      y={height - 12}
                      textAnchor="middle"
                      className="fill-[#475569] dark:fill-[#94A3B8] text-[10px]"
                    >
                      {labels[i] || `#${i + 1}`}
                    </text>
                  </g>
                );
              })
            ) : (
              <>
                <polyline
                  fill="none"
                  className="stroke-[#1D4ED8] dark:stroke-[#3B82F6]"
                  strokeWidth="2.2"
                  points={values
                    .map((v, i) => {
                      const x = padL + (i / Math.max(values.length - 1, 1)) * plotW;
                      const y = padT + plotH - (v / maxVal) * plotH;
                      return `${x},${y}`;
                    })
                    .join(' ')}
                />
                {values.map((v, i) => {
                  const x = padL + (i / Math.max(values.length - 1, 1)) * plotW;
                  const y = padT + plotH - (v / maxVal) * plotH;
                  return (
                    <g key={i}>
                      <circle cx={x} cy={y} r="4" className="fill-[#1D4ED8] dark:fill-[#3B82F6]" />
                      <text
                        x={x}
                        y={y - 9}
                        textAnchor="middle"
                        className="fill-[#0F172A] dark:fill-[#F1F5F9] text-[10px] font-mono"
                      >
                        {v}
                        {unit}
                      </text>
                      <text
                        x={x}
                        y={height - 12}
                        textAnchor="middle"
                        className="fill-[#475569] dark:fill-[#94A3B8] text-[10px]"
                      >
                        {labels[i] || `#${i + 1}`}
                      </text>
                    </g>
                  );
                })}
              </>
            )}
          </svg>
        </div>
      </div>
    );
  }

  // Mathematical function plotter
  const title = plotTitle;
  const width = plotWidth;
  const height = plotHeight;
  const padL = plotPadL;
  const padR = plotPadR;
  const padT = plotPadT;
  const plotW = innerPlotW;
  const plotH = innerPlotH;

  const activePoint = hoverIdx !== null && pts1[hoverIdx] ? pts1[hoverIdx] : null;
  const zeroX = xmin <= 0 && xmax >= 0 ? toX(0) : null;
  const zeroY = ymin <= 0 && ymax >= 0 ? toY(0) : null;

  const updatePointerHover = (clientX: number, rect: DOMRect) => {
    const relX = ((clientX - rect.left) / rect.width) * width;
    const t = Math.max(0, Math.min(1, (relX - padL) / plotW));
    setHoverIdx(Math.round(t * Math.max(0, pts1.length - 1)));
  };

  return (
    <div className="my-5 rounded-2xl border border-[#E2E8F0] dark:border-[#232832] bg-[#F8F9FA] dark:bg-[#13161B] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E2E8F0] dark:border-[#232832]">
        <span className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{title}</span>
        <div className="flex items-center gap-3 text-[11px] font-mono text-[#475569] dark:text-[#94A3B8]">
          <span className="text-[#1D4ED8] dark:text-[#3B82F6]">f(x) = {fn1Expr}</span>
          {fn2Expr && <span className="text-[#15803D] dark:text-[#22C55E]">g(x) = {fn2Expr}</span>}
        </div>
      </div>
      <div className="p-3 overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full max-w-[600px] mx-auto block touch-pan-y"
          onPointerDown={(e) => updatePointerHover(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerMove={(e) => updatePointerHover(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setHoverIdx(null)}
          onPointerCancel={() => setHoverIdx(null)}
        >
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const gy = padT + plotH * t;
            const gx = padL + plotW * t;
            const yVal = (ymax - t * (ymax - ymin)).toFixed(1);
            const xVal = (xmin + t * (xmax - xmin)).toFixed(1);
            return (
              <g key={t}>
                <line x1={padL} y1={gy} x2={width - padR} y2={gy} className="stroke-[#E2E8F0] dark:stroke-[#232832]" strokeWidth="1" />
                <line x1={gx} y1={padT} x2={gx} y2={padT + plotH} className="stroke-[#E2E8F0] dark:stroke-[#232832]" strokeWidth="1" />
                <text x={padL - 6} y={gy + 3} textAnchor="end" className="fill-[#475569] dark:fill-[#94A3B8] text-[9px] font-mono">
                  {yVal}
                </text>
                <text x={gx} y={height - 10} textAnchor="middle" className="fill-[#475569] dark:fill-[#94A3B8] text-[9px] font-mono">
                  {xVal}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          {zeroX !== null && (
            <line x1={zeroX} y1={padT} x2={zeroX} y2={padT + plotH} className="stroke-[#94A3B8] dark:stroke-[#475569]" strokeWidth="1.2" />
          )}
          {zeroY !== null && (
            <line x1={padL} y1={zeroY} x2={width - padR} y2={zeroY} className="stroke-[#94A3B8] dark:stroke-[#475569]" strokeWidth="1.2" />
          )}

          {/* Curves */}
          {path2 && (
            <path d={path2} fill="none" className="stroke-[#15803D] dark:stroke-[#22C55E]" strokeWidth="1.6" strokeDasharray="4 3" />
          )}
          {path1 && (
            <path d={path1} fill="none" className="stroke-[#1D4ED8] dark:stroke-[#3B82F6]" strokeWidth="2.2" />
          )}

          {/* Interactive Crosshair */}
          {activePoint && (
            <g>
              <line
                x1={toX(activePoint.x)}
                y1={padT}
                x2={toX(activePoint.x)}
                y2={padT + plotH}
                className="stroke-[#475569] dark:stroke-[#94A3B8]"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle
                cx={toX(activePoint.x)}
                cy={Math.max(padT, Math.min(padT + plotH, toY(activePoint.y)))}
                r="4"
                className="fill-[#1D4ED8] dark:fill-[#3B82F6]"
              />
              <rect
                x={Math.min(width - 135, Math.max(padL, toX(activePoint.x) + 8))}
                y={padT + 4}
                width="124"
                height="22"
                rx="4"
                className="fill-white dark:fill-[#0B0D10] stroke-[#CBD5E1] dark:stroke-[#333B48]"
                strokeWidth="1"
              />
              <text
                x={Math.min(width - 135, Math.max(padL, toX(activePoint.x) + 8)) + 8}
                y={padT + 18}
                className="fill-[#0F172A] dark:fill-[#F1F5F9] text-[10px] font-mono"
              >
                x={activePoint.x.toFixed(2)}, y={activePoint.y.toFixed(2)}
              </text>
            </g>
          )}
        </svg>
        {pts2.length > 0 && (
          <div className="mt-1 text-center text-[11px] text-[#475569] dark:text-[#94A3B8]">
            Hover over the graph to inspect exact (x, y) coordinates.
          </div>
        )}
      </div>
    </div>
  );
});
