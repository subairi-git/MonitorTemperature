import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import mqtt, { MqttClient } from 'mqtt';
import { WebSocketServer, WebSocket } from 'ws';

export interface TelemetryPoint {
  id: string;
  value: number;
  timestamp: number;
  label: string;
}

export interface MqttLogEntry {
  id: string;
  topic: string;
  payload: string;
  direction: 'in' | 'out';
  timestamp: number;
}

export interface DeviceItem {
  id: string;
  name: string;
  room: string;
  kind: 'bulb' | 'ac' | 'tv' | 'fridge' | 'microwave' | 'fan';
  topic: string;
  isOn: boolean;
  isPrimaryMqtt?: boolean;
}

export interface MqttConfig {
  host: string;
  port: number;
  tempTopic: string;
  humTopic: string;
  ledTopic: string;
  retainLed: boolean;
}

interface ServerState {
  config: MqttConfig;
  mqttStatus: 'connecting' | 'connected' | 'reconnecting' | 'disconnected' | 'error';
  lastError: string | null;
  lastUpdated: number | null;
  temperature: number | null;
  humidity: number | null;
  ledState: 0 | 1;
  tempHistory: TelemetryPoint[];
  humHistory: TelemetryPoint[];
  messageLog: MqttLogEntry[];
  devices: DeviceItem[];
}

const DEFAULT_CONFIG: MqttConfig = {
  host: process.env.MQTT_HOST || 'broker.emqx.io',
  port: Number(process.env.MQTT_PORT) || 1883,
  tempTopic: process.env.MQTT_TEMP_TOPIC || 'IOT/Test1/temp',
  humTopic: process.env.MQTT_HUM_TOPIC || 'IOT/Test1/hum',
  ledTopic: process.env.MQTT_LED_TOPIC || 'IOT/Test1/mqtt',
  retainLed: true,
};

const state: ServerState = {
  config: { ...DEFAULT_CONFIG },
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
      topic: DEFAULT_CONFIG.ledTopic,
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

function formatTimeLabel(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function parseNumericPayload(raw: string): number | null {
  const trimmed = raw.trim();
  const direct = Number(trimmed);
  if (trimmed !== '' && Number.isFinite(direct)) {
    return Number(direct.toFixed(2));
  }
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const candidate =
      parsed.value ??
      parsed.temp ??
      parsed.temperature ??
      parsed.hum ??
      parsed.humidity;
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return Number(candidate.toFixed(2));
    }
    if (typeof candidate === 'string' && candidate.trim() !== '') {
      const n = Number(candidate);
      if (Number.isFinite(n)) return Number(n.toFixed(2));
    }
  } catch {
    // Not JSON
  }
  const match = trimmed.match(/-?\d+(\.\d+)?/);
  if (match) {
    const n = Number(match[0]);
    if (Number.isFinite(n)) return Number(n.toFixed(2));
  }
  return null;
}

function parseBinaryPayload(raw: string): 0 | 1 | null {
  const norm = raw.trim().toLowerCase();
  if (norm === '1' || norm === 'on' || norm === 'true' || norm === 'high') return 1;
  if (norm === '0' || norm === 'off' || norm === 'false' || norm === 'low') return 0;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const val = parsed.state ?? parsed.led ?? parsed.status ?? parsed.value;
    if (val === 1 || val === '1' || val === true || String(val).toLowerCase() === 'on') return 1;
    if (val === 0 || val === '0' || val === false || String(val).toLowerCase() === 'off') return 0;
  } catch {
    // Not JSON
  }
  return null;
}

function pushLog(entry: Omit<MqttLogEntry, 'id'>) {
  state.messageLog.unshift({
    ...entry,
    id: `${entry.timestamp}-${Math.random().toString(36).slice(2, 7)}`,
  });
  if (state.messageLog.length > 80) {
    state.messageLog.length = 80;
  }
}

const app = express();
app.use(express.json());

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcast(payload: unknown) {
  const data = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(data);
    }
  }
}

let mqttClient: MqttClient | null = null;

function subscribeAllTopics(client: MqttClient) {
  const topics = Array.from(
    new Set([
      state.config.tempTopic,
      state.config.humTopic,
      state.config.ledTopic,
      ...state.devices.map((d) => d.topic).filter(Boolean),
    ])
  );
  if (topics.length > 0) {
    client.subscribe(topics, { qos: 0 }, (err) => {
      if (err) {
        state.lastError = `Subscribe failed: ${err.message}`;
        broadcast({ type: 'status', mqttStatus: state.mqttStatus, lastError: state.lastError });
      }
    });
  }
}

function connectMqtt() {
  if (mqttClient) {
    try {
      mqttClient.removeAllListeners();
      mqttClient.end(true);
    } catch {
      // ignore cleanup error
    }
    mqttClient = null;
  }

  const brokerUrl = `mqtt://${state.config.host}:${state.config.port}`;
  const clientId = `smartiot-web-${Math.random().toString(16).slice(2, 10)}`;
  state.mqttStatus = 'connecting';
  state.lastError = null;
  broadcast({ type: 'status', mqttStatus: state.mqttStatus, lastError: null, config: state.config });

  const client = mqtt.connect(brokerUrl, {
    clientId,
    clean: true,
    connectTimeout: 8000,
    reconnectPeriod: 4000,
    keepalive: 30,
  });

  mqttClient = client;

  client.on('connect', () => {
    state.mqttStatus = 'connected';
    state.lastError = null;
    subscribeAllTopics(client);
    broadcast({
      type: 'status',
      mqttStatus: state.mqttStatus,
      lastError: null,
      config: state.config,
    });
  });

  client.on('reconnect', () => {
    state.mqttStatus = 'reconnecting';
    broadcast({ type: 'status', mqttStatus: state.mqttStatus, lastError: state.lastError });
  });

  client.on('close', () => {
    if (state.mqttStatus !== 'error') {
      state.mqttStatus = 'disconnected';
      broadcast({ type: 'status', mqttStatus: state.mqttStatus, lastError: state.lastError });
    }
  });

  client.on('error', (err) => {
    state.mqttStatus = 'error';
    state.lastError = err.message;
    broadcast({ type: 'status', mqttStatus: state.mqttStatus, lastError: state.lastError });
  });

  client.on('message', (topic, messageBuffer) => {
    const payload = messageBuffer.toString('utf8');
    const now = Date.now();
    state.lastUpdated = now;

    pushLog({
      topic,
      payload,
      direction: 'in',
      timestamp: now,
    });

    if (topic === state.config.tempTopic) {
      const val = parseNumericPayload(payload);
      if (val !== null) {
        state.temperature = val;
        state.tempHistory.push({
          id: `t-${now}-${Math.random().toString(36).slice(2, 6)}`,
          value: val,
          timestamp: now,
          label: formatTimeLabel(now),
        });
        if (state.tempHistory.length > 60) {
          state.tempHistory.shift();
        }
      }
    } else if (topic === state.config.humTopic) {
      const val = parseNumericPayload(payload);
      if (val !== null) {
        state.humidity = val;
        state.humHistory.push({
          id: `h-${now}-${Math.random().toString(36).slice(2, 6)}`,
          value: val,
          timestamp: now,
          label: formatTimeLabel(now),
        });
        if (state.humHistory.length > 60) {
          state.humHistory.shift();
        }
      }
    } else if (topic === state.config.ledTopic) {
      const bin = parseBinaryPayload(payload);
      if (bin !== null) {
        state.ledState = bin;
        state.devices = state.devices.map((d) =>
          d.topic === state.config.ledTopic ? { ...d, isOn: bin === 1 } : d
        );
      }
    } else {
      const bin = parseBinaryPayload(payload);
      if (bin !== null) {
        state.devices = state.devices.map((d) =>
          d.topic === topic ? { ...d, isOn: bin === 1 } : d
        );
      }
    }

    broadcast({
      type: 'state',
      state,
    });
  });
}

function publishMqtt(topic: string, payload: string, retain = false): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!mqttClient || !mqttClient.connected) {
      reject(new Error('MQTT broker is not connected yet.'));
      return;
    }
    mqttClient.publish(topic, payload, { qos: 0, retain }, (err) => {
      if (err) {
        reject(err);
        return;
      }
      const now = Date.now();
      state.lastUpdated = now;
      pushLog({
        topic,
        payload,
        direction: 'out',
        timestamp: now,
      });

      if (topic === state.config.ledTopic) {
        const bin = parseBinaryPayload(payload);
        if (bin !== null) {
          state.ledState = bin;
          state.devices = state.devices.map((d) =>
            d.topic === state.config.ledTopic ? { ...d, isOn: bin === 1 } : d
          );
        }
      } else {
        const bin = parseBinaryPayload(payload);
        if (bin !== null) {
          state.devices = state.devices.map((d) =>
            d.topic === topic ? { ...d, isOn: bin === 1 } : d
          );
        }
      }

      broadcast({ type: 'state', state });
      resolve();
    });
  });
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'init', state }));

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString('utf8')) as {
        type: string;
        value?: 0 | 1;
        deviceId?: string;
        topic?: string;
        payload?: string;
      };

      if (msg.type === 'led:set' && (msg.value === 0 || msg.value === 1)) {
        await publishMqtt(state.config.ledTopic, String(msg.value), state.config.retainLed);
      } else if (msg.type === 'device:toggle' && msg.deviceId) {
        const dev = state.devices.find((d) => d.id === msg.deviceId);
        if (dev) {
          const next = !dev.isOn;
          dev.isOn = next;
          if (dev.topic) {
            try {
              await publishMqtt(
                dev.topic,
                next ? '1' : '0',
                dev.topic === state.config.ledTopic ? state.config.retainLed : false
              );
            } catch {
              broadcast({ type: 'state', state });
            }
          } else {
            broadcast({ type: 'state', state });
          }
        }
      }
    } catch {
      // Ignore malformed WS message
    }
  });
});

// REST API Routes
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mqttStatus: state.mqttStatus,
    broker: `${state.config.host}:${state.config.port}`,
  });
});

app.get('/api/state', (_req, res) => {
  res.json(state);
});

app.post('/api/led', async (req, res) => {
  const { value } = req.body as { value?: number | string | boolean };
  const normalized: 0 | 1 =
    value === 1 || value === '1' || value === true || value === 'ON' ? 1 : 0;

  try {
    await publishMqtt(state.config.ledTopic, String(normalized), state.config.retainLed);
    res.json({ ok: true, ledState: normalized, topic: state.config.ledTopic });
  } catch (err) {
    res.status(503).json({ ok: false, error: (err as Error).message });
  }
});

app.post('/api/publish', async (req, res) => {
  const { topic, payload, retain } = req.body as {
    topic?: string;
    payload?: string | number;
    retain?: boolean;
  };
  if (!topic || payload === undefined || payload === null) {
    res.status(400).json({ ok: false, error: 'topic and payload are required' });
    return;
  }
  try {
    await publishMqtt(topic, String(payload), Boolean(retain));
    res.json({ ok: true, topic, payload: String(payload) });
  } catch (err) {
    res.status(503).json({ ok: false, error: (err as Error).message });
  }
});

app.post('/api/simulate-reading', async (req, res) => {
  const body = (req.body || {}) as { temp?: number; hum?: number };
  const baseTemp = state.temperature ?? 27.4;
  const baseHum = state.humidity ?? 62.0;
  const nextTemp =
    typeof body.temp === 'number'
      ? body.temp
      : Number((baseTemp + (Math.random() * 2.4 - 1.2)).toFixed(1));
  const nextHum =
    typeof body.hum === 'number'
      ? body.hum
      : Number(Math.min(95, Math.max(30, baseHum + (Math.random() * 4 - 2))).toFixed(1));

  try {
    await publishMqtt(state.config.tempTopic, String(nextTemp), false);
    await publishMqtt(state.config.humTopic, String(nextHum), false);
    res.json({ ok: true, temp: nextTemp, hum: nextHum });
  } catch (err) {
    res.status(503).json({ ok: false, error: (err as Error).message });
  }
});

app.post('/api/devices', (req, res) => {
  const { name, room, kind, topic } = req.body as Partial<DeviceItem>;
  if (!name || !topic) {
    res.status(400).json({ ok: false, error: 'Name and MQTT topic are required' });
    return;
  }
  const item: DeviceItem = {
    id: `dev-${Date.now().toString(36)}`,
    name: name.trim(),
    room: room?.trim() || 'Living Room',
    kind: kind || 'fan',
    topic: topic.trim(),
    isOn: false,
  };
  state.devices.push(item);
  if (mqttClient && mqttClient.connected) {
    mqttClient.subscribe(item.topic);
  }
  broadcast({ type: 'state', state });
  res.json({ ok: true, device: item });
});

app.post('/api/devices/:id/toggle', async (req, res) => {
  const dev = state.devices.find((d) => d.id === req.params.id);
  if (!dev) {
    res.status(404).json({ ok: false, error: 'Device not found' });
    return;
  }
  const next = typeof req.body?.isOn === 'boolean' ? req.body.isOn : !dev.isOn;
  dev.isOn = next;

  if (dev.topic && mqttClient?.connected) {
    try {
      await publishMqtt(
        dev.topic,
        next ? '1' : '0',
        dev.topic === state.config.ledTopic ? state.config.retainLed : false
      );
    } catch {
      // keep local state update if publish fails
    }
  } else {
    broadcast({ type: 'state', state });
  }
  res.json({ ok: true, device: dev });
});

app.delete('/api/devices/:id', (req, res) => {
  const dev = state.devices.find((d) => d.id === req.params.id);
  if (!dev || dev.isPrimaryMqtt) {
    res.status(400).json({ ok: false, error: 'Cannot remove primary MQTT LED device' });
    return;
  }
  state.devices = state.devices.filter((d) => d.id !== req.params.id);
  broadcast({ type: 'state', state });
  res.json({ ok: true });
});

app.post('/api/config', (req, res) => {
  const body = req.body as Partial<MqttConfig>;
  state.config = {
    host: body.host?.trim() || state.config.host,
    port: Number(body.port) || state.config.port,
    tempTopic: body.tempTopic?.trim() || state.config.tempTopic,
    humTopic: body.humTopic?.trim() || state.config.humTopic,
    ledTopic: body.ledTopic?.trim() || state.config.ledTopic,
    retainLed: typeof body.retainLed === 'boolean' ? body.retainLed : state.config.retainLed,
  };
  state.devices = state.devices.map((d) =>
    d.isPrimaryMqtt ? { ...d, topic: state.config.ledTopic } : d
  );
  connectMqtt();
  res.json({ ok: true, config: state.config });
});

app.post('/api/reconnect', (_req, res) => {
  connectMqtt();
  res.json({ ok: true });
});

app.post('/api/history/clear', (_req, res) => {
  state.tempHistory = [];
  state.humHistory = [];
  state.messageLog = [];
  broadcast({ type: 'state', state });
  res.json({ ok: true });
});

async function startServer() {
  connectMqtt();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartIoT Server listening on http://0.0.0.0:${PORT}`);
    console.log(`Connecting MQTT to mqtt://${state.config.host}:${state.config.port}`);
  });
}

startServer();
