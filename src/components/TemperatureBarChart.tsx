import React, { useMemo, useState } from 'react';
import { Thermometer, Zap } from 'lucide-react';
import type { TelemetryPoint } from '../types/iot';

interface Props {
  topic: string;
  currentTemp: number | null;
  history: TelemetryPoint[];
  targetThreshold: number;
  onSimulate: () => void;
  busy: boolean;
}

export const TemperatureBarChart: React.FC<Props> = ({
  topic,
  currentTemp,
  history,
  targetThreshold,
  onSimulate,
  busy,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visiblePoints = useMemo(() => {
    return history.slice(-8);
  }, [history]);

  const { maxVal, minVal, peakIdx } = useMemo(() => {
    if (visiblePoints.length === 0) {
      return { maxVal: 40, minVal: 15, peakIdx: -1 };
    }
    const vals = visiblePoints.map((p) => p.value);
    const max = Math.max(...vals, targetThreshold + 2, 32);
    const min = Math.min(...vals, 15);
    let bestIdx = 0;
    vals.forEach((v, i) => {
      if (v > vals[bestIdx]) bestIdx = i;
    });
    return { maxVal: max, minVal: min, peakIdx: bestIdx };
  }, [visiblePoints, targetThreshold]);

  const activePoint =
    hoveredIdx !== null && visiblePoints[hoveredIdx]
      ? visiblePoints[hoveredIdx]
      : visiblePoints[visiblePoints.length - 1] ?? null;

  return (
    <div className="relative bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)]">
      {/* Floating Top-Right Badge matching reference image */}
      <div
        className="absolute -top-4 right-4 w-12 h-12 rounded-full bg-white shadow-[0_8px_20px_rgba(15,23,42,0.18)] flex items-center justify-center border border-slate-100"
        aria-hidden="true"
      >
        <Zap className="w-6 h-6 text-amber-400 fill-amber-400" />
      </div>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 pr-10">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Live Sensor</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{topic}</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 font-mono-tabular">
              {currentTemp !== null ? `${currentTemp.toFixed(1)}°C` : '--.-°C'}
            </span>
            {activePoint && (
              <span className="text-xs font-medium text-slate-500 font-mono-tabular">
                at {activePoint.label}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Chart Area */}
      {visiblePoints.length === 0 ? (
        <div className="mt-5 h-44 flex flex-col items-center justify-center text-center rounded-2xl bg-slate-50/80 border border-dashed border-slate-200 px-4">
          <Thermometer className="w-7 h-7 text-[#199CFF] mb-2" />
          <p className="text-sm font-medium text-slate-700">
            Waiting for MQTT data on <span className="font-mono-tabular">{topic}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Publish temperature from your IoT device or send a live test packet via broker.emqx.io.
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
        <div className="mt-5 relative h-44 flex flex-col justify-end">
          {/* Threshold / Peak Callout */}
          {peakIdx >= 0 && (
            <div className="flex items-center justify-between text-[11px] font-medium mb-2 px-1">
              <span className="text-emerald-600 font-semibold flex items-center gap-1">
                <Zap className="w-3 h-3 fill-amber-400 text-amber-500" />
                Peak {visiblePoints[peakIdx].value.toFixed(1)}°C
              </span>
              <span className="text-slate-400 font-mono-tabular">
                Alert ≥ {targetThreshold}°C
              </span>
            </div>
          )}

          <div className="flex items-end justify-between gap-2.5 h-32 px-1">
            {visiblePoints.map((pt, idx) => {
              const span = Math.max(1, maxVal - minVal);
              const pct = Math.min(100, Math.max(18, ((pt.value - minVal) / span) * 100));
              const isHigh = pt.value >= targetThreshold;
              const isHovered = hoveredIdx === idx;
              return (
                <button
                  key={pt.id}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onFocus={() => setHoveredIdx(idx)}
                  onBlur={() => setHoveredIdx(null)}
                  className="group flex-1 h-full flex flex-col items-center justify-end focus:outline-none cursor-pointer"
                  aria-label={`Temperature ${pt.value}°C at ${pt.label}`}
                >
                  <div className="relative w-full flex justify-center items-end h-full">
                    {isHovered && (
                      <div className="absolute -top-7 px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-mono-tabular whitespace-nowrap z-10 shadow-sm">
                        {pt.value.toFixed(1)}°C
                      </div>
                    )}
                    <div
                      className={`w-4 sm:w-5 rounded-full transition-all duration-200 ${
                        isHigh
                          ? 'bg-amber-500 group-hover:bg-amber-600'
                          : isHovered
                          ? 'bg-[#0b84e3]'
                          : 'bg-[#199CFF] group-hover:bg-[#0f8ae8]'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 px-1">
            {visiblePoints.map((pt, idx) => (
              <span
                key={`lbl-${pt.id}`}
                className={`flex-1 text-center text-[10px] font-semibold font-mono-tabular truncate ${
                  hoveredIdx === idx ? 'text-[#199CFF]' : 'text-slate-500'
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
