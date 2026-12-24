import mqtt, { type MqttClient } from 'mqtt';
import {
  MQTT_DEFAULTS,
  type MqttConnectionState,
  type MqttTelemetryPayload,
  type NfcMqttPayload,
  type RawMqttPacket,
} from '../types/library';

export interface MqttHandlers {
  onStatusChange: (status: MqttConnectionState, detail?: string) => void;
  onTelemetry: (payload: MqttTelemetryPayload, packet: RawMqttPacket) => void;
  onNfcMessage: (payload: NfcMqttPayload, packet: RawMqttPacket) => void;
  onRawPacket: (packet: RawMqttPacket) => void;
}

interface QueuedNfcPublish {
  payload: NfcMqttPayload;
  onDelivered?: (ok: boolean) => void;
}

const MQTT_STORAGE_KEY = 'akilli_kutuphane_mqtt_broker';

export function loadMqttBrokerUrl(): string {
  try {
    const saved = localStorage.getItem(MQTT_STORAGE_KEY);
    if (saved && saved.startsWith('ws')) {
      return saved.trim();
    }
  } catch {
    // ignore storage errors
  }
  return MQTT_DEFAULTS.brokerUrl;
}

export function saveMqttBrokerUrl(url: string): void {
  try {
    localStorage.setItem(MQTT_STORAGE_KEY, url.trim());
  } catch {
    // ignore storage errors
  }
}

export class LibraryMqttService {
  private client: MqttClient | null = null;
  private handlers: MqttHandlers;
  private brokerUrl: string;
  private pendingNfcQueue: QueuedNfcPublish[] = [];

  constructor(handlers: MqttHandlers, brokerUrl = loadMqttBrokerUrl()) {
    this.handlers = handlers;
    this.brokerUrl = brokerUrl;
  }

  setBrokerUrl(url: string): void {
    this.brokerUrl = url;
    this.connect();
  }

  connect(): void {
    this.disconnect();
    this.handlers.onStatusChange('connecting', `${this.brokerUrl} sunucusuna bağlanılıyor...`);

    const clientId = `duzce_kutuphane_${Math.random().toString(16).slice(2, 10)}`;

    const client = mqtt.connect(this.brokerUrl, {
      clientId,
      clean: true,
      connectTimeout: 8000,
      reconnectPeriod: 2000,
      keepalive: 30,
    });

    this.client = client;

    client.on('connect', () => {
      this.handlers.onStatusChange('connected', this.brokerUrl);
      client.subscribe(
        [MQTT_DEFAULTS.wildcardTelemetryTopic, MQTT_DEFAULTS.wildcardNfcTopic],
        { qos: 0 },
        (err) => {
          if (err) {
            this.handlers.onStatusChange('error', `Abonelik hatası: ${err.message}`);
          }
        }
      );

      // Flush any NFC actions pressed before WSS finished connecting
      this.flushPendingNfc();
    });

    client.on('reconnect', () => {
      this.handlers.onStatusChange('reconnecting', 'Bağlantı yenileniyor...');
    });

    client.on('offline', () => {
      this.handlers.onStatusChange('disconnected', 'Broker çevrimdışı');
    });

    client.on('close', () => {
      if (this.client === client) {
        this.handlers.onStatusChange('disconnected', 'Bağlantı kapandı');
      }
    });

    client.on('error', (err) => {
      this.handlers.onStatusChange('error', err.message || 'MQTT bağlantı hatası');
    });

    client.on('message', (topic, messageBuffer) => {
      const raw = messageBuffer.toString('utf-8').trim();
      const timestamp = Date.now();
      const id = `${timestamp}-${Math.random().toString(36).slice(2, 7)}`;

      try {
        const parsed = JSON.parse(raw);

        if (topic.endsWith('/durum') && typeof parsed.masa === 'number') {
          const telemetry: MqttTelemetryPayload = {
            masa: Math.round(parsed.masa),
            radar: parsed.radar ? 1 : 0,
            ses: Math.max(0, Math.round(Number(parsed.ses) || 0)),
          };
          const packet: RawMqttPacket = {
            id,
            topic,
            raw,
            timestamp,
            parsed: telemetry,
            kind: 'telemetry',
          };
          this.handlers.onRawPacket(packet);
          this.handlers.onTelemetry(telemetry, packet);
          return;
        }

        if (
          topic.endsWith('/nfc') &&
          typeof parsed.masa === 'number' &&
          typeof parsed.action === 'string'
        ) {
          const nfcPayload: NfcMqttPayload = {
            id: typeof parsed.id === 'string' ? parsed.id : undefined,
            masa: Math.round(parsed.masa),
            action: parsed.action,
            durationMinutes: parsed.durationMinutes,
            note: parsed.note,
            timestamp: parsed.timestamp || timestamp,
          };
          const packet: RawMqttPacket = {
            id,
            topic,
            raw,
            timestamp,
            parsed: nfcPayload,
            kind: 'nfc',
          };
          this.handlers.onRawPacket(packet);
          this.handlers.onNfcMessage(nfcPayload, packet);
          return;
        }

        this.handlers.onRawPacket({
          id,
          topic,
          raw,
          timestamp,
          kind: 'other',
        });
      } catch {
        this.handlers.onRawPacket({
          id,
          topic,
          raw,
          timestamp,
          kind: 'other',
        });
      }
    });
  }

  private flushPendingNfc(): void {
    if (!this.client?.connected || this.pendingNfcQueue.length === 0) return;
    const items = [...this.pendingNfcQueue];
    this.pendingNfcQueue = [];
    for (const item of items) {
      this.publishNfcAction(item.payload, item.onDelivered);
    }
  }

  publishThreshold(threshold: number): void {
    if (!this.client?.connected) return;
    const payload = JSON.stringify({ esik: threshold, timestamp: Date.now() });
    this.client.publish(MQTT_DEFAULTS.thresholdCommandTopic, payload, { qos: 0 });
  }

  publishNfcAction(
    payload: NfcMqttPayload,
    onDelivered?: (ok: boolean) => void
  ): 'sent' | 'queued' {
    const normalized: NfcMqttPayload = {
      ...payload,
      timestamp: payload.timestamp || Date.now(),
    };

    if (!this.client?.connected) {
      this.pendingNfcQueue.push({ payload: normalized, onDelivered });
      return 'queued';
    }

    const topic = `${MQTT_DEFAULTS.topicPrefix}/masa${normalized.masa}/nfc`;
    this.client.publish(topic, JSON.stringify(normalized), { qos: 1 }, (err) => {
      onDelivered?.(!err);
    });
    return 'sent';
  }

  publishTestTelemetry(payload: MqttTelemetryPayload): boolean {
    if (!this.client?.connected) return false;
    const topic = `${MQTT_DEFAULTS.topicPrefix}/masa${payload.masa}/durum`;
    this.client.publish(topic, JSON.stringify(payload), { qos: 0 });
    return true;
  }

  disconnect(): void {
    if (this.client) {
      const old = this.client;
      this.client = null;
      old.removeAllListeners();
      old.end(true);
    }
  }
}
