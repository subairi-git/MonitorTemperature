import React, { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  Lightbulb,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Trash2,
} from 'lucide-react';
import type { DeviceItem, DeviceKind, IoTState, MqttConfig } from '../types/iot';
import { DeviceOutlineIcon } from './DeviceIcons';

interface AnalyticsProps {
  state: IoTState;
  onSimulate: () => void;
  onClearHistory: () => void;
  busy: boolean;
}

export const AnalyticsView: React.FC<AnalyticsProps> = ({
  state,
  onSimulate,
  onClearHistory,
  busy,
}) => {
  const stats = useMemo(() => {
    const tVals = state.tempHistory.map((p) => p.value);
    const hVals = state.humHistory.map((p) => p.value);
    const avg = (arr: number[]) =>
      arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1) : '--';
    return {
      tempMin: tVals.length ? Math.min(...tVals).toFixed(1) : '--',
      tempMax: tVals.length ? Math.max(...tVals).toFixed(1) : '--',
      tempAvg: avg(tVals),
      humMin: hVals.length ? Math.min(...hVals).toFixed(1) : '--',
      humMax: hVals.length ? Math.max(...hVals).toFixed(1) : '--',
      humAvg: avg(hVals),
    };
  }, [state.tempHistory, state.humHistory]);

  const exportCsv = () => {
    const rows = [
      ['Type', 'Topic', 'Value', 'Timestamp'],
      ...state.tempHistory.map((p) => [
        'Temperature',
        state.config.tempTopic,
        String(p.value),
        new Date(p.timestamp).toISOString(),
      ]),
      ...state.humHistory.map((p) => [
        'Humidity',
        state.config.humTopic,
        String(p.value),
        new Date(p.timestamp).toISOString(),
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emqx-iot-telemetry-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 text-white">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Real-Time Telemetry Analytics</h2>
          <p className="text-sm text-white/80">
            Live MQTT stream from {state.config.host}:{state.config.port}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onSimulate}
            disabled={busy}
            className="px-4 py-2 rounded-full bg-[#199CFF] text-white text-xs font-semibold hover:bg-[#0f8ae8] transition cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Publishing...' : 'Publish Test Reading'}
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2 rounded-full bg-white text-slate-800 text-xs font-semibold hover:bg-slate-100 transition flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onClearHistory}
            className="px-4 py-2 rounded-full bg-white/15 text-white text-xs font-semibold hover:bg-white/25 transition cursor-pointer"
          >
            Clear Log
          </button>
        </div>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: `Temperature (${state.config.tempTopic})`,
            main: state.temperature !== null ? `${state.temperature.toFixed(1)} °C` : '--.- °C',
            sub: `Min ${stats.tempMin}° · Avg ${stats.tempAvg}° · Max ${stats.tempMax}°`,
          },
          {
            label: `Humidity (${state.config.humTopic})`,
            main: state.humidity !== null ? `${state.humidity.toFixed(1)} %` : '--.- %',
            sub: `Min ${stats.humMin}% · Avg ${stats.humAvg}% · Max ${stats.humMax}%`,
          },
          {
            label: `LED Actuator (${state.config.ledTopic})`,
            main: state.ledState === 1 ? 'ON (1)' : 'OFF (0)',
            sub: `Payload binary state on ${state.config.ledTopic}`,
          },
          {
            label: 'Packet Buffer',
            main: `${state.messageLog.length} msgs`,
            sub: `${state.tempHistory.length} temp · ${state.humHistory.length} hum samples`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-[22px] p-5 shadow-[0_12px_28px_rgba(10,27,64,0.16)]"
          >
            <p className="text-xs font-medium text-slate-500 truncate">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900 font-mono-tabular">
              {card.main}
            </p>
            <p className="mt-1 text-xs text-slate-500 font-mono-tabular">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* MQTT Packet Log Table */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)]">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#199CFF]" />
            <h3 className="text-base font-bold text-slate-900">Live MQTT Message Inspector</h3>
          </div>
          <span className="text-xs text-slate-500 font-mono-tabular">
            {state.messageLog.length} recent events
          </span>
        </div>

        {state.messageLog.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No MQTT packets captured yet. Toggle Lampu LED or click "Publish Test Reading".
          </div>
        ) : (
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pr-4">Time</th>
                  <th className="py-2.5 pr-4">Dir</th>
                  <th className="py-2.5 pr-4">Topic</th>
                  <th className="py-2.5 text-right">Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {state.messageLog.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 text-xs text-slate-500 font-mono-tabular whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleTimeString('en-GB', { hour12: false })}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          entry.direction === 'out' ? 'text-[#199CFF]' : 'text-emerald-600'
                        }
                      >
                        {entry.direction === 'out' ? 'PUB →' : '← SUB'}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-mono-tabular text-slate-800">
                      {entry.topic}
                    </td>
                    <td className="py-2.5 text-right text-xs font-semibold font-mono-tabular text-slate-900">
                      {entry.payload}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

interface DevicesViewProps {
  state: IoTState;
  onSetLed: (val: 0 | 1) => void;
  onToggleDevice: (id: string) => void;
  onAddDevice: (p: { name: string; room: string; kind: DeviceKind; topic: string }) => Promise<boolean>;
  onRemoveDevice: (id: string) => void;
  onPublishCustom: (topic: string, payload: string, retain?: boolean) => Promise<boolean>;
  busy: boolean;
}

export const DevicesView: React.FC<DevicesViewProps> = ({
  state,
  onSetLed,
  onToggleDevice,
  onAddDevice,
  onRemoveDevice,
  onPublishCustom,
  busy,
}) => {
  const [customTopic, setCustomTopic] = useState(state.config.tempTopic);
  const [customPayload, setCustomPayload] = useState('28.5');
  const [newName, setNewName] = useState('');
  const [newRoom, setNewRoom] = useState('Living Room');
  const [newTopic, setNewTopic] = useState('IOT/Test1/relay2');
  const [newKind, setNewKind] = useState<DeviceKind>('fan');

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    await onPublishCustom(customTopic, customPayload, false);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newTopic.trim()) return;
    const ok = await onAddDevice({
      name: newName,
      room: newRoom,
      kind: newKind,
      topic: newTopic,
    });
    if (ok) {
      setNewName('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Dedicated LED Control Hero Card */}
      <div className="bg-white rounded-[24px] p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-colors ${
              state.ledState === 1 ? 'bg-amber-100' : 'bg-slate-100'
            }`}
          >
            <Lightbulb
              className={`w-8 h-8 ${
                state.ledState === 1 ? 'text-amber-500 fill-amber-400' : 'text-slate-500'
              }`}
            />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Kontrol Lampu LED (MQTT)</h2>
            <p className="text-sm text-slate-500">
              Topic <span className="font-mono-tabular font-semibold text-slate-700">{state.config.ledTopic}</span> ·
              Current State: <strong className="font-mono-tabular text-slate-900">{state.ledState} ({state.ledState === 1 ? 'ON' : 'OFF'})</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <button
            type="button"
            onClick={() => onSetLed(1)}
            className={`flex-1 md:flex-none px-6 py-2.5 rounded-full text-sm font-bold transition cursor-pointer ${
              state.ledState === 1
                ? 'bg-emerald-500 text-white shadow-md'
                : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
            }`}
          >
            Turn ON (1)
          </button>
          <button
            type="button"
            onClick={() => onSetLed(0)}
            className={`flex-1 md:flex-none px-6 py-2.5 rounded-full text-sm font-bold transition cursor-pointer ${
              state.ledState === 0
                ? 'bg-slate-900 text-white shadow-md'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Turn OFF (0)
          </button>
        </div>
      </div>

      {/* All Registered Devices */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {state.devices.map((dev: DeviceItem) => (
          <div
            key={dev.id}
            className="bg-white rounded-[22px] p-5 shadow-[0_12px_28px_rgba(10,27,64,0.16)] flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <DeviceOutlineIcon kind={dev.kind} isOn={dev.isOn} className="w-12 h-12 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">{dev.name}</p>
                <p className="text-xs text-slate-500 truncate">
                  {dev.room} · <span className="font-mono-tabular">{dev.topic}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={dev.isOn}
                onClick={() => onToggleDevice(dev.id)}
                className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                  dev.isOn ? 'bg-emerald-500' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    dev.isOn ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
              {!dev.isPrimaryMqtt && (
                <button
                  type="button"
                  onClick={() => onRemoveDevice(dev.id)}
                  aria-label={`Remove ${dev.name}`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Add Device & Custom MQTT Publisher */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-[24px] p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)] space-y-4"
        >
          <div className="flex items-center gap-2">
            <Plus className="w-5 h-5 text-[#199CFF]" />
            <h3 className="text-base font-bold text-slate-900">Add MQTT Device Card</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Device Name (e.g. Pump)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
              required
            />
            <input
              type="text"
              placeholder="Room (e.g. Garden)"
              value={newRoom}
              onChange={(e) => setNewRoom(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
            />
            <input
              type="text"
              placeholder="MQTT Topic (e.g. IOT/Test1/pump)"
              value={newTopic}
              onChange={(e) => setNewTopic(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
              required
            />
            <select
              value={newKind}
              onChange={(e) => setNewKind(e.target.value as DeviceKind)}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
            >
              <option value="bulb">Light / LED</option>
              <option value="fan">Exhaust / Fan</option>
              <option value="ac">Air Conditioner</option>
              <option value="tv">Smart TV</option>
              <option value="fridge">Refrigerator</option>
              <option value="microwave">Appliance</option>
            </select>
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-full bg-[#199CFF] text-white text-xs font-semibold hover:bg-[#0f8ae8] transition cursor-pointer"
          >
            Add Device
          </button>
        </form>

        <form
          onSubmit={handlePublish}
          className="bg-white rounded-[24px] p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)] space-y-4"
        >
          <div className="flex items-center gap-2">
            <Send className="w-5 h-5 text-[#199CFF]" />
            <h3 className="text-base font-bold text-slate-900">Quick MQTT Test Publisher</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="Topic"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
              required
            />
            <input
              type="text"
              value={customPayload}
              onChange={(e) => setCustomPayload(e.target.value)}
              placeholder="Payload (e.g. 28.5 or 1)"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
              required
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-full bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Publishing...' : 'Publish to EMQX Broker'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface SettingsViewProps {
  config: MqttConfig;
  mqttStatus: IoTState['mqttStatus'];
  lastError: string | null;
  onSaveConfig: (next: MqttConfig) => Promise<void>;
  onReconnect: () => Promise<void>;
  busy: boolean;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  mqttStatus,
  lastError,
  onSaveConfig,
  onReconnect,
  busy,
}) => {
  const [form, setForm] = useState<MqttConfig>(config);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveConfig(form);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-[24px] p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)] space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-[#199CFF]" />
            <h2 className="text-lg font-bold text-slate-900">MQTT Broker Configuration</h2>
          </div>
          <button
            type="button"
            onClick={onReconnect}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#199CFF] hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Reconnect ({mqttStatus})
          </button>
        </div>

        {lastError && (
          <p className="text-xs text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">{lastError}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Broker Host</label>
            <input
              type="text"
              value={form.host}
              onChange={(e) => setForm({ ...form, host: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Port (TCP)</label>
            <input
              type="number"
              value={form.port}
              onChange={(e) => setForm({ ...form, port: Number(e.target.value) })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Temperature Topic
            </label>
            <input
              type="text"
              value={form.tempTopic}
              onChange={(e) => setForm({ ...form, tempTopic: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Humidity Topic
            </label>
            <input
              type="text"
              value={form.humTopic}
              onChange={(e) => setForm({ ...form, humTopic: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              LED Control Topic (1/0)
            </label>
            <input
              type="text"
              value={form.ledTopic}
              onChange={(e) => setForm({ ...form, ledTopic: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
            />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={form.retainLed}
            onChange={(e) => setForm({ ...form, retainLed: e.target.checked })}
            className="w-4 h-4 rounded accent-[#199CFF]"
          />
          <span>Retain LED state (1/0) on broker for ESP32 / hardware reconnect sync</span>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="px-6 py-2.5 rounded-full bg-[#199CFF] text-white text-sm font-semibold hover:bg-[#0f8ae8] transition cursor-pointer disabled:opacity-60"
        >
          {busy ? 'Applying...' : 'Save & Reconnect'}
        </button>
      </form>

      {/* Hardware & Render Deployment Guide */}
      <div className="bg-white rounded-[24px] p-6 shadow-[0_14px_34px_rgba(10,27,64,0.18)] space-y-4">
        <h3 className="text-lg font-bold text-slate-900">ESP32 / Render.com Integration</h3>
        <p className="text-sm text-slate-600">
          Your Node.js backend bridges raw TCP MQTT (<span className="font-mono-tabular font-semibold">{config.host}:{config.port}</span>) to the browser via WebSockets so Render.com Web Services and ESP32/Arduino hardware work seamlessly together.
        </p>

        <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 text-xs font-mono-tabular overflow-x-auto leading-relaxed">
          <div># Render.com Build & Start Commands</div>
          <div className="text-sky-300">Build Command: npm install &amp;&amp; npm run build</div>
          <div className="text-emerald-300">Start Command: npm start</div>
          <div className="mt-3"># MQTT Topics</div>
          <div>Temp (Sub): {config.tempTopic}</div>
          <div>Hum  (Sub): {config.humTopic}</div>
          <div>LED  (Pub/Sub 1|0): {config.ledTopic}</div>
        </div>
      </div>
    </div>
  );
};
