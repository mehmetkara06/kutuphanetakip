export type TableStatus = 'empty' | 'occupied' | 'break' | 'noise_alert';

export type MqttConnectionState = 'connected' | 'connecting' | 'reconnecting' | 'disconnected' | 'error';

export interface MqttTelemetryPayload {
  masa: number;
  radar: 0 | 1;
  ses: number;
}

export interface NfcMqttPayload {
  id?: string;
  masa: number;
  action: 'break_start' | 'break_return' | 'nfc_noise_report' | 'nfc_fault_report';
  durationMinutes?: number;
  note?: string;
  timestamp?: number;
}

export interface RawMqttPacket {
  id: string;
  topic: string;
  raw: string;
  timestamp: number;
  parsed?: MqttTelemetryPayload | NfcMqttPayload;
  kind: 'telemetry' | 'nfc' | 'other';
}

export interface SoundSample {
  timestamp: number;
  ses: number;
}

export interface TableState {
  id: number;
  label: string;
  zone: string;
  /** True when this desk is backed by a real ESP32-S3 node or has received live MQTT data */
  isHardwareNode: boolean;
  /** True once at least one real MQTT packet has arrived for this desk */
  hasLiveSignal: boolean;
  radar: 0 | 1;
  ses: number;
  lastUpdated: number | null;
  isOnBreak: boolean;
  breakStartedAt: number | null;
  breakEndsAt: number | null;
  overtimeAlerted: boolean;
  soundHistory: SoundSample[];
}

export type LibraryEventType =
  | 'noise_violation'
  | 'break_overtime'
  | 'nfc_noise_report'
  | 'nfc_fault_report'
  | 'break_start'
  | 'break_return';

export interface LibraryEvent {
  id: string;
  tableId: number;
  type: LibraryEventType;
  title: string;
  message: string;
  soundLevel?: number;
  timestamp: number;
  resolved: boolean;
  resolvedAt?: number;
  source: 'mqtt' | 'nfc' | 'system' | 'supabase';
  requiresAction: boolean;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export const MQTT_BROKERS = [
  {
    id: 'emqx',
    label: 'EMQX (Önerilen · Hızlı)',
    url: 'wss://broker.emqx.io:8084/mqtt',
    espHost: 'broker.emqx.io',
  },
  {
    id: 'hivemq',
    label: 'HiveMQ (Yedek)',
    url: 'wss://broker.hivemq.com:8884/mqtt',
    espHost: 'broker.hivemq.com',
  },
] as const;

export const MQTT_DEFAULTS = {
  brokerUrl: import.meta.env.VITE_MQTT_BROKER_URL || 'wss://broker.emqx.io:8084/mqtt',
  topicPrefix: import.meta.env.VITE_MQTT_TOPIC_PREFIX || 'mehmet_duzce_kutuphane',
  primaryTopic: `${import.meta.env.VITE_MQTT_TOPIC_PREFIX || 'mehmet_duzce_kutuphane'}/masa1/durum`,
  wildcardTelemetryTopic: `${import.meta.env.VITE_MQTT_TOPIC_PREFIX || 'mehmet_duzce_kutuphane'}/+/durum`,
  wildcardNfcTopic: `${import.meta.env.VITE_MQTT_TOPIC_PREFIX || 'mehmet_duzce_kutuphane'}/+/nfc`,
  thresholdCommandTopic: `${import.meta.env.VITE_MQTT_TOPIC_PREFIX || 'mehmet_duzce_kutuphane'}/komut/esik`,
};

export const STATUS_META: Record<
  TableStatus,
  {
    label: string;
    shortLabel: string;
    color: string;
    bgSoft: string;
    borderSoft: string;
    textClass: string;
    dotClass: string;
  }
> = {
  empty: {
    label: 'Boş',
    shortLabel: 'Boş',
    color: '#10B981',
    bgSoft: 'bg-[#ECFDF5]',
    borderSoft: 'border-[#A7F3D0]',
    textClass: 'text-[#047857]',
    dotClass: 'bg-[#10B981]',
  },
  occupied: {
    label: 'Dolu',
    shortLabel: 'Dolu',
    color: '#EF4444',
    bgSoft: 'bg-[#FEF2F2]',
    borderSoft: 'border-[#FECACA]',
    textClass: 'text-[#B91C1C]',
    dotClass: 'bg-[#EF4444]',
  },
  break: {
    label: 'Molada',
    shortLabel: 'Molada',
    color: '#3B82F6',
    bgSoft: 'bg-[#EFF6FF]',
    borderSoft: 'border-[#BFDBFE]',
    textClass: 'text-[#1D4ED8]',
    dotClass: 'bg-[#3B82F6]',
  },
  noise_alert: {
    label: 'Gürültülü',
    shortLabel: 'Gürültü İhlali',
    color: '#F59E0B',
    bgSoft: 'bg-[#FFFBEB]',
    borderSoft: 'border-[#FDE68A]',
    textClass: 'text-[#B45309]',
    dotClass: 'bg-[#F59E0B]',
  },
};

export function computeTableStatus(table: TableState, noiseThreshold: number): TableStatus {
  if (table.ses >= noiseThreshold) {
    return 'noise_alert';
  }
  if (table.isOnBreak) {
    return 'break';
  }
  if (table.radar === 1) {
    return 'occupied';
  }
  return 'empty';
}

export function formatTimeClock(ts: number): string {
  return new Date(ts).toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatCountdown(remainingMs: number): string {
  const isNegative = remainingMs < 0;
  const totalSeconds = Math.floor(Math.abs(remainingMs) / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return isNegative ? `-${formatted}` : formatted;
}
