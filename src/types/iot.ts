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

export type DeviceKind = 'bulb' | 'ac' | 'tv' | 'fridge' | 'microwave' | 'fan';

export interface DeviceItem {
  id: string;
  name: string;
  room: string;
  kind: DeviceKind;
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

export interface IoTState {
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

export type ActiveTab = 'dashboard' | 'results' | 'device' | 'settings';
