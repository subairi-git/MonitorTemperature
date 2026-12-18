import { useCallback, useEffect, useRef, useState } from 'react';
import type { DeviceKind, IoTState, MqttConfig } from '../types/iot';

const INITIAL_STATE: IoTState = {
  config: {
    host: 'broker.emqx.io',
    port: 1883,
    tempTopic: 'IOT/Test1/temp',
    humTopic: 'IOT/Test1/hum',
    ledTopic: 'IOT/Test1/mqtt',
    retainLed: true,
  },
  mqttStatus: 'connecting',
  lastError: null,
  lastUpdated: null,
  temperature: null,
  humidity: null,
  ledState: 0,
  tempHistory: [],
  humHistory: [],
  messageLog: [],
  devices: [
    {
      id: 'led-main',
      name: 'Lampu LED',
      room: 'Living Room',
      kind: 'bulb',
      topic: 'IOT/Test1/mqtt',
      isOn: false,
      isPrimaryMqtt: true,
    },
    {
      id: 'ac-living',
      name: 'Air Conditioner',
      room: 'Living Room',
      kind: 'ac',
      topic: 'IOT/Test1/ac',
      isOn: true,
    },
    {
      id: 'fridge-kitchen',
      name: 'Refrigerator',
      room: 'Kitchen',
      kind: 'fridge',
      topic: 'IOT/Test1/fridge',
      isOn: false,
    },
    {
      id: 'tv-living',
      name: 'Smart TV',
      room: 'Living Room',
      kind: 'tv',
      topic: 'IOT/Test1/tv',
      isOn: true,
    },
    {
      id: 'microwave-kitchen',
      name: 'Microwave',
      room: 'Kitchen',
      kind: 'microwave',
      topic: 'IOT/Test1/microwave',
      isOn: false,
    },
  ],
};

export function useIoTMqtt() {
  const [state, setState] = useState<IoTState>(INITIAL_STATE);
  const [wsConnected, setWsConnected] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'info' | 'error' | 'success' } | null>(
    null
  );
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: 'info' | 'error' | 'success' = 'info') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    let disposed = false;

    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: IoTState | null) => {
        if (!disposed && data) {
          setState(data);
        }
      })
      .catch(() => {
        // WebSocket will hydrate state
      });

    const connectWs = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!disposed) setWsConnected(true);
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            state?: IoTState;
            mqttStatus?: IoTState['mqttStatus'];
            lastError?: string | null;
            config?: MqttConfig;
          };
          if ((msg.type === 'init' || msg.type === 'state') && msg.state) {
            setState(msg.state);
          } else if (msg.type === 'status' && msg.mqttStatus) {
            setState((prev) => ({
              ...prev,
              mqttStatus: msg.mqttStatus!,
              lastError: msg.lastError ?? null,
              config: msg.config ?? prev.config,
            }));
          }
        } catch {
          // ignore invalid frame
        }
      };

      ws.onclose = () => {
        if (disposed) return;
        setWsConnected(false);
        reconnectTimerRef.current = window.setTimeout(connectWs, 2500);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connectWs();

    return () => {
      disposed = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, []);

  const setLed = useCallback(
    async (value: 0 | 1) => {
      setState((prev) => ({
        ...prev,
        ledState: value,
        devices: prev.devices.map((d) =>
          d.topic === prev.config.ledTopic ? { ...d, isOn: value === 1 } : d
        ),
      }));

      try {
        const res = await fetch('/api/led', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value }),
        });
        const data = (await res.json()) as { ok: boolean; error?: string };
        if (!res.ok || !data.ok) {
          showToast(data.error || 'Failed to publish LED state', 'error');
        } else {
          showToast(
            `Published "${value}" to ${state.config.ledTopic}`,
            'success'
          );
        }
      } catch {
        showToast('Network error publishing to MQTT bridge', 'error');
      }
    },
    [showToast, state.config.ledTopic]
  );

  const toggleDevice = useCallback(
    async (deviceId: string) => {
      const target = state.devices.find((d) => d.id === deviceId);
      if (!target) return;

      if (target.topic === state.config.ledTopic) {
        await setLed(target.isOn ? 0 : 1);
        return;
      }

      const nextState = !target.isOn;
      setState((prev) => ({
        ...prev,
        devices: prev.devices.map((d) => (d.id === deviceId ? { ...d, isOn: nextState } : d)),
      }));

      try {
        await fetch(`/api/devices/${encodeURIComponent(deviceId)}/toggle`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isOn: nextState }),
        });
      } catch {
        showToast('Unable to toggle device', 'error');
      }
    },
    [setLed, showToast, state.config.ledTopic, state.devices]
  );

  const addDevice = useCallback(
    async (payload: { name: string; room: string; kind: DeviceKind; topic: string }) => {
      const res = await fetch('/api/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !data.ok) {
        showToast(data.error || 'Failed to add device', 'error');
        return false;
      }
      showToast(`Added ${payload.name} (${payload.topic})`, 'success');
      return true;
    },
    [showToast]
  );

  const removeDevice = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/devices/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast('Device removed', 'info');
      }
    },
    [showToast]
  );

  const publishCustom = useCallback(
    async (topic: string, payload: string, retain = false) => {
      setActionBusy(true);
      try {
        const res = await fetch('/api/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ topic, payload, retain }),
        });
        const data = (await res.json()) as { ok: boolean; error?: string };
        if (!res.ok || !data.ok) {
          showToast(data.error || 'Publish failed', 'error');
          return false;
        }
        showToast(`Published "${payload}" to ${topic}`, 'success');
        return true;
      } catch {
        showToast('Failed to reach server', 'error');
        return false;
      } finally {
        setActionBusy(false);
      }
    },
    [showToast]
  );

  const simulateReading = useCallback(
    async (temp?: number, hum?: number) => {
      setActionBusy(true);
      try {
        const res = await fetch('/api/simulate-reading', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ temp, hum }),
        });
        const data = (await res.json()) as { ok: boolean; temp?: number; hum?: number; error?: string };
        if (!res.ok || !data.ok) {
          showToast(data.error || 'Failed to publish test reading', 'error');
          return false;
        }
        showToast(`Sent ${data.temp}°C & ${data.hum}% via broker.emqx.io`, 'success');
        return true;
      } catch {
        showToast('Failed to publish test reading', 'error');
        return false;
      } finally {
        setActionBusy(false);
      }
    },
    [showToast]
  );

  const updateConfig = useCallback(
    async (nextConfig: MqttConfig) => {
      setActionBusy(true);
      try {
        const res = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(nextConfig),
        });
        if (res.ok) {
          showToast(`Reconnecting to ${nextConfig.host}:${nextConfig.port}`, 'info');
        }
      } finally {
        setActionBusy(false);
      }
    },
    [showToast]
  );

  const reconnectBroker = useCallback(async () => {
    await fetch('/api/reconnect', { method: 'POST' });
    showToast('Reconnecting to EMQX broker...', 'info');
  }, [showToast]);

  const clearHistory = useCallback(async () => {
    await fetch('/api/history/clear', { method: 'POST' });
    showToast('Telemetry history cleared', 'info');
  }, [showToast]);

  return {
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
  };
}
