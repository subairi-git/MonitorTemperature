import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Snowflake, Wind } from 'lucide-react';
import { DeviceOutlineIcon } from './DeviceIcons';

interface Props {
  activeRoom: string;
  currentTemp: number | null;
  targetTemp: number;
  onChangeTargetTemp: (next: number) => void;
  ledState: 0 | 1;
  onToggleLed: (val: 0 | 1) => void;
}

export const CircularClimateCard: React.FC<Props> = ({
  activeRoom,
  currentTemp,
  targetTemp,
  onChangeTargetTemp,
  ledState,
  onToggleLed,
}) => {
  const [mode, setMode] = useState<'timer' | 'cool' | 'fan'>('cool');

  const displayTemp = currentTemp ?? targetTemp;
  const totalTicks = 24;
  // Map temperature range 15..40 C to active ticks
  const clamped = Math.min(40, Math.max(15, displayTemp));
  const activeTicks = Math.round(((clamped - 15) / 25) * totalTicks);

  const comfortLabel =
    displayTemp >= targetTemp + 2
      ? 'Warm Alert'
      : displayTemp <= 21
      ? 'Cool'
      : 'Medium Cold';

  return (
    <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
        {/* Left: Circular Segmented Gauge Dial */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative w-40 h-40 flex items-center justify-center">
            <svg viewBox="0 0 160 160" className="w-full h-full" aria-hidden="true">
              {Array.from({ length: totalTicks }).map((_, idx) => {
                const angle = (idx / totalTicks) * 360 - 90;
                const isActive = idx < activeTicks;
                return (
                  <rect
                    key={idx}
                    x="77.5"
                    y="10"
                    width="5"
                    height="15"
                    rx="2.5"
                    fill={isActive ? '#199CFF' : '#94D2FF'}
                    opacity={isActive ? 1 : 0.45}
                    transform={`rotate(${angle} 80 80)`}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-3xl font-extrabold text-slate-900 font-mono-tabular">
                {currentTemp !== null ? `${currentTemp.toFixed(1)}°C` : `${targetTemp}°C`}
              </span>
              <span className="text-[11px] font-medium text-slate-500 mt-0.5">
                {currentTemp !== null ? `Target ${targetTemp}°C` : 'Setpoint'}
              </span>
            </div>
          </div>

          <div className="mt-2 px-4 py-1 rounded-full bg-[#199CFF] text-white text-xs font-semibold shadow-sm">
            {comfortLabel}
          </div>
        </div>

        {/* Right: Device & Threshold Controls matching reference layout */}
        <div className="flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-500 truncate">{activeRoom}</p>
              <p className="text-sm font-bold text-slate-800 truncate">Lampu LED (MQTT)</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={ledState === 1}
              aria-label="Toggle Lampu LED MQTT"
              onClick={() => onToggleLed(ledState === 1 ? 0 : 1)}
              className={`relative w-12 h-6.5 rounded-full transition-colors duration-200 cursor-pointer shrink-0 ${
                ledState === 1 ? 'bg-emerald-500' : 'bg-slate-200'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5.5 h-5.5 rounded-full bg-white shadow transition-transform duration-200 ${
                  ledState === 1 ? 'translate-x-5.5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-center py-1">
            <DeviceOutlineIcon kind="ac" isOn={ledState === 1} className="w-16 h-12" />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col gap-2 flex-1">
              {(
                [
                  { id: 'timer', label: 'Auto', Icon: Clock },
                  { id: 'cool', label: 'Cool', Icon: Snowflake },
                  { id: 'fan', label: 'Fan', Icon: Wind },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMode(id)}
                    className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#199CFF]/40 bg-[#199CFF]/10 text-[#0c7cd5]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        active ? 'bg-[#199CFF]' : 'bg-transparent'
                      }`}
                    />
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Vertical Stepper Pill */}
            <div className="flex flex-col items-center justify-between bg-slate-50 border border-slate-200 rounded-full py-1.5 px-1.5 shadow-inner">
              <button
                type="button"
                onClick={() => onChangeTargetTemp(Math.min(40, targetTemp + 1))}
                aria-label="Increase temperature threshold"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#199CFF] hover:bg-white hover:shadow-sm transition cursor-pointer"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-bold text-slate-700 font-mono-tabular py-0.5">
                {targetTemp}°
              </span>
              <button
                type="button"
                onClick={() => onChangeTargetTemp(Math.max(15, targetTemp - 1))}
                aria-label="Decrease temperature threshold"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[#199CFF] hover:bg-white hover:shadow-sm transition cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
