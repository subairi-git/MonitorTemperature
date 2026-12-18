import React, { useMemo, useState } from 'react';
import { Droplets, Sun } from 'lucide-react';
import type { TelemetryPoint } from '../types/iot';

interface Props {
  topic: string;
  currentHum: number | null;
  history: TelemetryPoint[];
  onSimulate: () => void;
  busy: boolean;
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export const HumidityWaveChart: React.FC<Props> = ({
  topic,
  currentHum,
  history,
  onSimulate,
  busy,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visiblePoints = useMemo(() => history.slice(-8), [history]);

  const coords = useMemo(() => {
    if (visiblePoints.length === 0) return [];
    const width = 320;
    const height = 110;
    const padX = 16;
    const padY = 18;

    const vals = visiblePoints.map((p) => p.value);
    const min = Math.min(...vals, 30);
    const max = Math.max(...vals, 90);
    const span = Math.max(5, max - min);

    return visiblePoints.map((pt, i) => {
      const x =
        visiblePoints.length === 1
          ? width / 2
          : padX + (i / (visiblePoints.length - 1)) * (width - padX * 2);
      const y = height - padY - ((pt.value - min) / span) * (height - padY * 2);
      return { x, y, pt };
    });
  }, [visiblePoints]);

  const pathD = useMemo(() => buildSmoothPath(coords), [coords]);

  const highlightIdx = hoveredIdx !== null ? hoveredIdx : Math.max(0, coords.length - 1);
  const highlightCoord = coords[highlightIdx];

  return (
    <div className="relative bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)]">
      {/* Floating Top-Right Sun Badge matching reference image */}
      <div
        className="absolute -top-4 right-4 w-12 h-12 rounded-full bg-white shadow-[0_8px_20px_rgba(15,23,42,0.18)] flex items-center justify-center border border-slate-100"
        aria-hidden="true"
      >
        <Sun className="w-6 h-6 text-amber-400 fill-amber-400" />
      </div>

      <div className="pr-10">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Relative Humidity</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{topic}</span>
        </div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-3xl font-bold tracking-tight text-slate-900 font-mono-tabular">
            {currentHum !== null ? `${currentHum.toFixed(1)}%` : '--.-%'}
          </span>
          {highlightCoord && (
            <span className="text-xs font-medium text-slate-500 font-mono-tabular">
              at {highlightCoord.pt.label}
            </span>
          )}
        </div>
      </div>

      {visiblePoints.length === 0 ? (
        <div className="mt-5 h-44 flex flex-col items-center justify-center text-center rounded-2xl bg-slate-50/80 border border-dashed border-slate-200 px-4">
          <Droplets className="w-7 h-7 text-[#199CFF] mb-2" />
          <p className="text-sm font-medium text-slate-700">
            Waiting for MQTT data on <span className="font-mono-tabular">{topic}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Real-time humidity curve updates automatically when EMQX receives data.
          </p>
          <button
            type="button"
            onClick={onSimulate}
            disabled={busy}
            className="mt-3 px-4 py-1.5 rounded-full text-xs font-semibold bg-[#199CFF] text-white hover:bg-[#0f8ae8] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Sending...' : 'Send Test Reading'}
          </button>
        </div>
      ) : (
        <div className="mt-5 h-44 flex flex-col justify-between">
          <div className="relative w-full h-32">
            <svg viewBox="0 0 320 110" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="humAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#199CFF" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#199CFF" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {coords.length >= 2 && (
                <path
                  d={`${pathD} L ${coords[coords.length - 1].x} 105 L ${coords[0].x} 105 Z`}
                  fill="url(#humAreaGrad)"
                />
              )}

              <path
                d={pathD}
                fill="none"
                stroke="#199CFF"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {coords.map((c, idx) => {
                const isSelected = idx === highlightIdx;
                return (
                  <g key={c.pt.id}>
                    {isSelected && (
                      <>
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r="11"
                          fill="#FACC15"
                          fillOpacity="0.28"
                        />
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r="6.5"
                          fill="#F59E0B"
                          stroke="#FFFFFF"
                          strokeWidth="2.5"
                        />
                        <text
                          x={c.x}
                          y={Math.max(12, c.y - 14)}
                          textAnchor="middle"
                          className="fill-emerald-600 text-[10px] font-bold font-mono-tabular"
                        >
                          {c.pt.value.toFixed(1)}%
                        </text>
                      </>
                    )}
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r="14"
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex items-center justify-between gap-2 px-1">
            {visiblePoints.map((pt, idx) => (
              <span
                key={`hlbl-${pt.id}`}
                className={`flex-1 text-center text-[10px] font-semibold font-mono-tabular truncate ${
                  highlightIdx === idx ? 'text-[#199CFF]' : 'text-slate-500'
                }`}
              >
                {pt.label.slice(0, 5)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
