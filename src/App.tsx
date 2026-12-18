import React, { useMemo, useState } from 'react';
import {
  BarChart2,
  Bell,
  Filter,
  Home,
  LayoutGrid,
  Monitor,
  Plus,
  Search,
  Settings,
  User,
  X,
} from 'lucide-react';
import { useIoTMqtt } from './hooks/useIoTMqtt';
import type { ActiveTab, DeviceKind } from './types/iot';
import { DeviceOutlineIcon } from './components/DeviceIcons';
import { TemperatureBarChart } from './components/TemperatureBarChart';
import { HumidityWaveChart } from './components/HumidityWaveChart';
import { CircularClimateCard } from './components/CircularClimateCard';
import { RoomsAndWeatherPanel } from './components/RoomsAndWeatherPanel';
import { AnalyticsView, DevicesView, SettingsView } from './components/SubPages';

export default function App() {
  const {
    state,
    wsConnected,
    actionBusy,
    toast,
    setLed,
    toggleDevice,
    addDevice,
    removeDevice,
    publishCustom,
    simulateReading,
    updateConfig,
    reconnectBroker,
    clearHistory,
  } = useIoTMqtt();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyActiveFilter, setOnlyActiveFilter] = useState(false);
  const [activeRoom, setActiveRoom] = useState('Living Room');
  const [targetTemp, setTargetTemp] = useState(28);
  const [showAlerts, setShowAlerts] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add-more modal form
  const [newDevName, setNewDevName] = useState('');
  const [newDevTopic, setNewDevTopic] = useState('IOT/Test1/relay');
  const [newDevKind, setNewDevKind] = useState<DeviceKind>('bulb');

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.devices.filter((d) => {
      if (onlyActiveFilter && !d.isOn) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.topic.toLowerCase().includes(q) ||
        d.room.toLowerCase().includes(q)
      );
    });
  }, [onlyActiveFilter, searchQuery, state.devices]);

  const alerts = useMemo(() => {
    const items: { id: string; title: string; detail: string }[] = [];
    if (state.temperature !== null && state.temperature >= targetTemp) {
      items.push({
        id: 'high-temp',
        title: `High Temperature Alert (${state.temperature.toFixed(1)}°C)`,
        detail: `Exceeds target threshold ${targetTemp}°C on ${state.config.tempTopic}`,
      });
    }
    if (state.humidity !== null && state.humidity >= 80) {
      items.push({
        id: 'high-hum',
        title: `High Humidity (${state.humidity.toFixed(1)}%)`,
        detail: `Reported via ${state.config.humTopic}`,
      });
    }
    if (state.mqttStatus === 'error' || state.mqttStatus === 'disconnected') {
      items.push({
        id: 'mqtt-conn',
        title: `MQTT Broker ${state.mqttStatus}`,
        detail: state.lastError || `Checking connection to ${state.config.host}:${state.config.port}`,
      });
    }
    return items;
  }, [
    state.config.host,
    state.config.humTopic,
    state.config.port,
    state.config.tempTopic,
    state.humidity,
    state.lastError,
    state.mqttStatus,
    state.temperature,
    targetTemp,
  ]);

  const handleModalAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDevName.trim() || !newDevTopic.trim()) return;
    const ok = await addDevice({
      name: newDevName,
      room: activeRoom,
      kind: newDevKind,
      topic: newDevTopic,
    });
    if (ok) {
      setNewDevName('');
      setShowAddModal(false);
    }
  };

  const navItems: { id: ActiveTab; label: string; Icon: React.ElementType }[] = [
    { id: 'dashboard', label: 'Dashboard', Icon: Home },
    { id: 'results', label: 'Results', Icon: BarChart2 },
    { id: 'device', label: 'Device', Icon: Monitor },
    { id: 'settings', label: 'Settings', Icon: Settings },
  ];

  const isMqttConnected = state.mqttStatus === 'connected';

  return (
    <div className="min-h-screen w-full text-slate-900 pb-10">
      {/* Top Navigation Bar matching reference design */}
      <header className="max-w-[1380px] mx-auto px-4 sm:px-8 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* Left: Brand Logo */}
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-2.5 py-4 text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <svg viewBox="0 0 28 24" className="w-6 h-5 text-white" fill="none" aria-hidden="true">
              <path d="M5 19L12 5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M14 19L21 5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            </svg>
            <span className="text-base font-bold tracking-tight">SmartIoT</span>
          </button>

          {/* Center: Signature Floating Sky-Blue Tab Island */}
          <div className="relative order-3 lg:order-2 w-full lg:w-auto flex justify-center">
            <nav
              aria-label="Primary navigation"
              className="relative bg-[#199CFF] rounded-b-[20px] px-4 sm:px-8 py-3 shadow-[0_12px_28px_rgba(8,25,62,0.28)] flex items-center justify-center gap-4 sm:gap-8 overflow-x-auto"
            >
              {navItems.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity cursor-pointer px-1.5 py-1 rounded-lg ${
                      active ? 'text-white underline underline-offset-8 decoration-2' : 'text-white/85 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Signature white rounded-square badge at bottom-left of blue bar */}
            <button
              type="button"
              onClick={() => setActiveTab('device')}
              title="Quick LED & Device Controls"
              aria-label="Quick Device Controls"
              className="hidden sm:flex absolute -bottom-3 -left-3 w-9 h-9 rounded-xl bg-white shadow-lg items-center justify-center text-[#199CFF] hover:scale-105 transition-transform cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Live Action Pills */}
          <div className="order-2 lg:order-3 flex items-center gap-2.5 py-3 shrink-0">
            <button
              type="button"
              onClick={() => simulateReading()}
              disabled={actionBusy}
              className="px-4 py-1.5 rounded-full bg-[#199CFF] hover:bg-[#0f8ae8] text-white text-xs font-semibold shadow-sm transition whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {actionBusy ? 'Sending...' : 'Test Publish'}
            </button>
            <button
              type="button"
              onClick={() => reconnectBroker()}
              className="px-4 py-1.5 rounded-full bg-white hover:bg-slate-50 text-[#199CFF] text-xs font-semibold shadow-sm transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isMqttConnected ? 'EMQX Live' : 'Reconnect'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="max-w-[1380px] mx-auto px-4 sm:px-8 mt-5">
        {/* Sub-Header Greeting + Search + Notifications matching screenshot */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-white shadow-md flex items-center justify-center text-[#199CFF] shrink-0">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                Hello, IoT Monitor
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/80 mt-0.5">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isMqttConnected
                        ? 'bg-emerald-400'
                        : state.mqttStatus === 'connecting' || state.mqttStatus === 'reconnecting'
                        ? 'bg-amber-400'
                        : 'bg-rose-400'
                    }`}
                  />
                  {isMqttConnected ? 'MQTT Connected' : `MQTT ${state.mqttStatus}`}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  {state.config.host}:{state.config.port}
                </span>
                <span aria-hidden="true">·</span>
                <span>{wsConnected ? 'Real-time Sync' : 'Syncing...'}</span>
              </div>
            </div>
          </div>

          {/* Search & Bell/Filter Row */}
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-80 lg:w-96">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search devices or topics..."
                aria-label="Search devices or MQTT topics"
                className="w-full h-10 pl-5 pr-11 rounded-full bg-white text-sm text-slate-800 placeholder:text-slate-400 shadow-[0_8px_20px_rgba(8,25,62,0.16)] focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
              />
              <Search className="w-4 h-4 text-slate-700 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAlerts((prev) => !prev)}
                aria-label="Toggle alerts"
                className="relative w-10 h-10 rounded-full bg-white shadow-[0_8px_20px_rgba(8,25,62,0.16)] flex items-center justify-center text-[#199CFF] hover:bg-slate-50 transition cursor-pointer shrink-0"
              >
                <Bell className="w-5 h-5 fill-[#199CFF]/15" />
                {alerts.length > 0 && (
                  <span className="absolute -top-0.5 -left-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white" />
                )}
              </button>

              {showAlerts && (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 p-4 z-30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-900">Sensor Alerts</span>
                    <button
                      type="button"
                      onClick={() => setShowAlerts(false)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">
                      All telemetry readings are within normal operating bounds.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {alerts.map((al) => (
                        <li key={al.id} className="p-2.5 rounded-xl bg-amber-50/80 text-xs">
                          <p className="font-semibold text-slate-900">{al.title}</p>
                          <p className="text-slate-600 mt-0.5">{al.detail}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Active Filter Toggle */}
            <button
              type="button"
              onClick={() => setOnlyActiveFilter((prev) => !prev)}
              aria-pressed={onlyActiveFilter}
              title={onlyActiveFilter ? 'Showing active ON devices' : 'Filter active ON devices'}
              aria-label="Filter active devices"
              className={`w-10 h-10 rounded-full shadow-[0_8px_20px_rgba(8,25,62,0.16)] flex items-center justify-center transition cursor-pointer shrink-0 ${
                onlyActiveFilter
                  ? 'bg-[#199CFF] text-white'
                  : 'bg-white text-[#199CFF] hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active View Switcher */}
        {activeTab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: Device Cards + Primary LED Control */}
            <section className="lg:col-span-4 space-y-3">
              <div className="flex items-center justify-between text-white">
                <h2 className="text-lg font-semibold tracking-tight">Device</h2>
                <span className="text-xs text-white/75 font-mono-tabular">
                  LED: {state.ledState === 1 ? 'ON (1)' : 'OFF (0)'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {filteredDevices.map((dev) => {
                  const isLed = dev.topic === state.config.ledTopic;
                  return (
                    <div
                      key={dev.id}
                      onClick={() => toggleDevice(dev.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleDevice(dev.id);
                        }
                      }}
                      className={`bg-white rounded-[24px] p-4 shadow-[0_14px_34px_rgba(10,27,64,0.18)] flex flex-col justify-between min-h-[168px] cursor-pointer transition-transform duration-150 hover:-translate-y-0.5 ${
                        isLed && dev.isOn ? 'ring-2 ring-amber-300' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono-tabular text-slate-400 truncate">
                          {isLed ? state.config.ledTopic : dev.room}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={dev.isOn}
                          aria-label={`Toggle ${dev.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleDevice(dev.id);
                          }}
                          className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 cursor-pointer ${
                            dev.isOn ? 'bg-emerald-500' : 'bg-slate-200'
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                              dev.isOn ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex flex-col items-center justify-center my-2">
                        <DeviceOutlineIcon
                          kind={dev.kind}
                          isOn={dev.isOn}
                          className="w-16 h-16"
                        />
                      </div>

                      <div className="text-center">
                        <p className="text-sm font-bold text-slate-800 truncate">{dev.name}</p>
                        {isLed && (
                          <p className="text-[11px] font-semibold text-[#199CFF] font-mono-tabular">
                            MQTT: {dev.isOn ? '1 (ON)' : '0 (OFF)'}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Add More Button Slot matching reference image */}
                <div className="flex flex-col items-center justify-center min-h-[168px] p-4 gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    aria-label="Add new MQTT device"
                    className="w-14 h-14 rounded-full bg-white shadow-[0_12px_26px_rgba(10,27,64,0.22)] flex items-center justify-center text-[#199CFF] hover:scale-105 transition-transform cursor-pointer"
                  >
                    <Plus className="w-7 h-7 stroke-[2.8]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="px-6 py-1.5 rounded-full bg-white text-slate-700 text-xs font-bold shadow-[0_8px_20px_rgba(10,27,64,0.18)] hover:bg-slate-50 transition cursor-pointer"
                  >
                    Add More
                  </button>
                </div>
              </div>
            </section>

            {/* MIDDLE COLUMN: Temperature Bar Chart + Living Room Circular Dial */}
            <section className="lg:col-span-4 space-y-6">
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-white tracking-tight">
                  Temperature Monitor
                </h2>
                <TemperatureBarChart
                  topic={state.config.tempTopic}
                  currentTemp={state.temperature}
                  history={state.tempHistory}
                  targetThreshold={targetTemp}
                  onSimulate={() => simulateReading()}
                  busy={actionBusy}
                />
              </div>

              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-white tracking-tight">{activeRoom}</h2>
                <CircularClimateCard
                  activeRoom={activeRoom}
                  currentTemp={state.temperature}
                  targetTemp={targetTemp}
                  onChangeTargetTemp={setTargetTemp}
                  ledState={state.ledState}
                  onToggleLed={setLed}
                />
              </div>
            </section>

            {/* RIGHT COLUMN: Humidity Curve Chart + Rooms & Live Weather */}
            <section className="lg:col-span-4 space-y-6">
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-white tracking-tight">
                  Humidity Monitor
                </h2>
                <HumidityWaveChart
                  topic={state.config.humTopic}
                  currentHum={state.humidity}
                  history={state.humHistory}
                  onSimulate={() => simulateReading()}
                  busy={actionBusy}
                />
              </div>

              <RoomsAndWeatherPanel
                activeRoom={activeRoom}
                onSelectRoom={setActiveRoom}
                temperature={state.temperature}
                humidity={state.humidity}
              />
            </section>
          </div>
        )}

        {activeTab === 'results' && (
          <AnalyticsView
            state={state}
            onSimulate={() => simulateReading()}
            onClearHistory={clearHistory}
            busy={actionBusy}
          />
        )}

        {activeTab === 'device' && (
          <DevicesView
            state={state}
            onSetLed={setLed}
            onToggleDevice={toggleDevice}
            onAddDevice={addDevice}
            onRemoveDevice={removeDevice}
            onPublishCustom={publishCustom}
            busy={actionBusy}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            config={state.config}
            mqttStatus={state.mqttStatus}
            lastError={state.lastError}
            onSaveConfig={updateConfig}
            onReconnect={reconnectBroker}
            busy={actionBusy}
          />
        )}
      </main>

      {/* Add Device Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-device-title"
        >
          <form
            onSubmit={handleModalAdd}
            className="w-full max-w-md bg-white rounded-[24px] p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 id="add-device-title" className="text-lg font-bold text-slate-900">
                Add MQTT Device
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Device Name
                </label>
                <input
                  type="text"
                  value={newDevName}
                  onChange={(e) => setNewDevName(e.target.value)}
                  placeholder="e.g. Garden Light"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  MQTT Topic (publishes 1 / 0)
                </label>
                <input
                  type="text"
                  value={newDevTopic}
                  onChange={(e) => setNewDevTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Icon Type</label>
                <select
                  value={newDevKind}
                  onChange={(e) => setNewDevKind(e.target.value as DeviceKind)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#199CFF]"
                >
                  <option value="bulb">LED / Bulb</option>
                  <option value="fan">Exhaust Fan</option>
                  <option value="ac">Air Conditioner</option>
                  <option value="tv">Smart TV</option>
                  <option value="fridge">Refrigerator</option>
                  <option value="microwave">Appliance</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#199CFF] text-white text-xs font-semibold hover:bg-[#0f8ae8] cursor-pointer"
              >
                Save Device
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Non-intrusive action feedback toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-full shadow-xl text-xs font-semibold text-white transition-all ${
            toast.tone === 'error'
              ? 'bg-rose-600'
              : toast.tone === 'success'
              ? 'bg-emerald-600'
              : 'bg-slate-900'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
