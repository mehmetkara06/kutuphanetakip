import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HeaderBar } from './components/HeaderBar';
import { IncidentLogPanel } from './components/IncidentLogPanel';
import { StudentNfcPage } from './components/NfcModalAndPage';
import { NoiseControlPanel } from './components/NoiseControlPanel';
import { RawMqttFooter } from './components/RawMqttFooter';
import { SettingsModal } from './components/SettingsModal';
import { TableGrid } from './components/TableGrid';
import {
  LibraryMqttService,
  loadMqttBrokerUrl,
  saveMqttBrokerUrl,
} from './lib/mqttClient';
import {
  checkSupabaseConnection,
  createLibrarySupabaseClient,
  fetchRecentSupabaseEvents,
  fetchSupabaseBreaks,
  generateUuid,
  insertSupabaseEvent,
  loadSupabaseConfig,
  mapEventTitle,
  resolveSupabaseEvent,
  rowToLibraryEvent,
  saveSupabaseConfig,
  upsertSupabaseBreak,
  type SupabaseBreakRow,
  type SupabaseEventRow,
} from './lib/supabaseClient';
import {
  MQTT_DEFAULTS,
  computeTableStatus,
  type LibraryEvent,
  type MqttConnectionState,
  type MqttTelemetryPayload,
  type NfcMqttPayload,
  type RawMqttPacket,
  type SupabaseConfig,
  type TableState,
} from './types/library';

const DEFAULT_NOISE_THRESHOLD = 800;
const NOISE_LOG_COOLDOWN_MS = 10_000;
const HISTORY_RETENTION_MS = 70_000;

function createInitialTables(): TableState[] {
  const now = Date.now();
  return [
    {
      id: 1,
      label: 'Masa 1',
      zone: 'A Bölgesi',
      isHardwareNode: true,
      hasLiveSignal: false,
      radar: 0,
      ses: 0,
      lastUpdated: null,
      isOnBreak: false,
      breakStartedAt: null,
      breakEndsAt: null,
      overtimeAlerted: false,
      soundHistory: [],
    },
    {
      id: 2,
      label: 'Masa 2',
      zone: 'A Bölgesi',
      isHardwareNode: false,
      hasLiveSignal: false,
      radar: 1,
      ses: 310,
      lastUpdated: now,
      isOnBreak: false,
      breakStartedAt: null,
      breakEndsAt: null,
      overtimeAlerted: false,
      soundHistory: [{ timestamp: now, ses: 310 }],
    },
    {
      id: 3,
      label: 'Masa 3',
      zone: 'A Bölgesi',
      isHardwareNode: false,
      hasLiveSignal: false,
      radar: 0,
      ses: 180,
      lastUpdated: now,
      isOnBreak: true,
      breakStartedAt: now - 4 * 60_000,
      breakEndsAt: now + 11 * 60_000,
      overtimeAlerted: false,
      soundHistory: [{ timestamp: now, ses: 180 }],
    },
    {
      id: 4,
      label: 'Masa 4',
      zone: 'A Bölgesi',
      isHardwareNode: false,
      hasLiveSignal: false,
      radar: 0,
      ses: 140,
      lastUpdated: now,
      isOnBreak: false,
      breakStartedAt: null,
      breakEndsAt: null,
      overtimeAlerted: false,
      soundHistory: [{ timestamp: now, ses: 140 }],
    },
    {
      id: 5,
      label: 'Masa 5',
      zone: 'B Bölgesi',
      isHardwareNode: false,
      hasLiveSignal: false,
      radar: 1,
      ses: 390,
      lastUpdated: now,
      isOnBreak: false,
      breakStartedAt: null,
      breakEndsAt: null,
      overtimeAlerted: false,
      soundHistory: [{ timestamp: now, ses: 390 }],
    },
    {
      id: 6,
      label: 'Masa 6',
      zone: 'B Bölgesi',
      isHardwareNode: false,
      hasLiveSignal: false,
      radar: 0,
      ses: 165,
      lastUpdated: now,
      isOnBreak: false,
      breakStartedAt: null,
      breakEndsAt: null,
      overtimeAlerted: false,
      soundHistory: [{ timestamp: now, ses: 165 }],
    },
    {
      id: 7,
      label: 'Masa 7',
      zone: 'B Bölgesi',
      isHardwareNode: false,
      hasLiveSignal: false,
      radar: 1,
      ses: 350,
      lastUpdated: now,
      isOnBreak: false,
      breakStartedAt: null,
      breakEndsAt: null,
      overtimeAlerted: false,
      soundHistory: [{ timestamp: now, ses: 350 }],
    },
    {
      id: 8,
      label: 'Masa 8',
      zone: 'B Bölgesi',
      isHardwareNode: false,
      hasLiveSignal: false,
      radar: 0,
      ses: 150,
      lastUpdated: now,
      isOnBreak: false,
      breakStartedAt: null,
      breakEndsAt: null,
      overtimeAlerted: false,
      soundHistory: [{ timestamp: now, ses: 150 }],
    },
  ];
}

function getNfcRouteFromUrl(): { isNfcView: boolean; tableId: number } {
  const params = new URLSearchParams(window.location.search);
  const pathMatch = window.location.pathname.match(/\/nfc\/(\d+)\/?$/i);
  const hashMatch = window.location.hash.match(/nfc=(\d+)/i);

  if (pathMatch) {
    const id = Number(pathMatch[1]);
    return { isNfcView: true, tableId: id >= 1 && id <= 50 ? id : 1 };
  }

  if (hashMatch) {
    const id = Number(hashMatch[1]);
    return { isNfcView: true, tableId: id >= 1 && id <= 50 ? id : 1 };
  }

  const nfcParam = params.get('nfc');
  if (nfcParam) {
    const id = Number(nfcParam);
    return { isNfcView: true, tableId: Number.isFinite(id) && id >= 1 ? id : 1 };
  }

  if (params.get('view') === 'nfc') {
    const masa = Number(params.get('masa') || '1');
    return { isNfcView: true, tableId: Number.isFinite(masa) && masa >= 1 ? masa : 1 };
  }

  return { isNfcView: false, tableId: 1 };
}

export const App: React.FC = () => {
  const nfcRoute = useMemo(() => getNfcRouteFromUrl(), []);

  const [tables, setTables] = useState<TableState[]>(() => createInitialTables());
  const [selectedTableId, setSelectedTableId] = useState<number>(1);
  const [noiseThreshold, setNoiseThreshold] = useState<number>(DEFAULT_NOISE_THRESHOLD);
  const [now, setNow] = useState<number>(() => Date.now());

  const [mqttStatus, setMqttStatus] = useState<MqttConnectionState>('connecting');
  const [mqttBrokerUrl, setMqttBrokerUrl] = useState<string>(() => loadMqttBrokerUrl());
  const [lastPacket, setLastPacket] = useState<RawMqttPacket | null>(null);
  const [recentPackets, setRecentPackets] = useState<RawMqttPacket[]>([]);
  const [packetCount, setPacketCount] = useState<number>(0);
  const [events, setEvents] = useState<LibraryEvent[]>([]);
  const [simulationEnabled, setSimulationEnabled] = useState<boolean>(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);
  const [supabaseStatus, setSupabaseStatus] = useState<
    'checking' | 'connected' | 'error'
  >('checking');
  const [nfcDeliveryFeedback, setNfcDeliveryFeedback] = useState<{
    status: 'sending' | 'sent' | 'error';
    text: string;
  } | null>(null);

  const [supabaseConfig, setSupabaseConfig] = useState<SupabaseConfig>(() =>
    loadSupabaseConfig()
  );
  const [supabaseClient, setSupabaseClient] = useState<SupabaseClient | null>(null);

  const mqttServiceRef = useRef<LibraryMqttService | null>(null);
  const thresholdRef = useRef<number>(noiseThreshold);
  const tablesRef = useRef<TableState[]>(tables);
  const supabaseRef = useRef<SupabaseClient | null>(null);
  const lastNoiseAlertByTableRef = useRef<Record<number, number>>({});
  const lastLiveHardwareTsRef = useRef<Record<number, number>>({});
  const processedNfcIdsRef = useRef<Set<string>>(new Set());
  const broadcastRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    thresholdRef.current = noiseThreshold;
  }, [noiseThreshold]);

  useEffect(() => {
    tablesRef.current = tables;
  }, [tables]);

  const pushEvent = useCallback(
    (
      eventInput: Omit<LibraryEvent, 'id' | 'title'> & { id?: string },
      persistToSupabase = true
    ) => {
      const eventId =
        eventInput.id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventInput.id)
          ? eventInput.id
          : generateUuid();

      const fullEvent: LibraryEvent = {
        ...eventInput,
        id: eventId,
        title: mapEventTitle(eventInput.type),
      };

      setEvents((prev) => {
        // Strict dedupe by UUID or identical event within 3 seconds
        const isDuplicate = prev.some(
          (e) =>
            e.id === fullEvent.id ||
            (e.tableId === fullEvent.tableId &&
              e.type === fullEvent.type &&
              e.message === fullEvent.message &&
              Math.abs(e.timestamp - fullEvent.timestamp) < 3000)
        );
        if (isDuplicate) return prev;
        return [fullEvent, ...prev].slice(0, 100);
      });

      if (persistToSupabase && supabaseRef.current) {
        insertSupabaseEvent(supabaseRef.current, {
          id: fullEvent.id,
          tableId: fullEvent.tableId,
          type: fullEvent.type,
          message: fullEvent.message,
          soundLevel: fullEvent.soundLevel,
          timestamp: fullEvent.timestamp,
          resolved: fullEvent.resolved,
        });
      }
    },
    []
  );

  const applyTelemetry = useCallback(
    (payload: MqttTelemetryPayload, isRealMqtt: boolean, rawPacket?: RawMqttPacket) => {
      const ts = rawPacket?.timestamp ?? Date.now();
      const threshold = thresholdRef.current;

      if (isRealMqtt) {
        lastLiveHardwareTsRef.current[payload.masa] = ts;
      }

      setTables((prev) => {
        const exists = prev.some((t) => t.id === payload.masa);
        const list = exists
          ? prev
          : [
              ...prev,
              {
                id: payload.masa,
                label: `Masa ${payload.masa}`,
                zone: 'Kütüphane',
                isHardwareNode: isRealMqtt,
                hasLiveSignal: isRealMqtt,
                radar: payload.radar,
                ses: payload.ses,
                lastUpdated: ts,
                isOnBreak: false,
                breakStartedAt: null,
                breakEndsAt: null,
                overtimeAlerted: false,
                soundHistory: [],
              },
            ];

        return list.map((table) => {
          if (table.id !== payload.masa) return table;
          const nextHistory = [
            ...table.soundHistory.filter((s) => s.timestamp >= ts - HISTORY_RETENTION_MS),
            { timestamp: ts, ses: payload.ses },
          ];
          return {
            ...table,
            isHardwareNode: table.isHardwareNode || isRealMqtt,
            hasLiveSignal: table.hasLiveSignal || isRealMqtt,
            radar: payload.radar,
            ses: payload.ses,
            lastUpdated: ts,
            soundHistory: nextHistory,
          };
        });
      });

      if (!nfcRoute.isNfcView && payload.ses >= threshold) {
        const lastAlert = lastNoiseAlertByTableRef.current[payload.masa] ?? 0;
        if (ts - lastAlert >= NOISE_LOG_COOLDOWN_MS) {
          lastNoiseAlertByTableRef.current[payload.masa] = ts;
          pushEvent({
            tableId: payload.masa,
            type: 'noise_violation',
            message: `Gürültü eşiği aşıldı (Ölçülen: ${payload.ses} / Eşik: ${threshold}).`,
            soundLevel: payload.ses,
            timestamp: ts,
            resolved: false,
            source: isRealMqtt ? 'mqtt' : 'system',
            requiresAction: true,
          });
        }
      }
    },
    [pushEvent, nfcRoute.isNfcView]
  );

  const applyNfcAction = useCallback(
    (payload: NfcMqttPayload, source: 'nfc' | 'mqtt' | 'supabase' = 'nfc') => {
      const ts = payload.timestamp || Date.now();
      const eventId = payload.id || generateUuid();
      const dedupeKey = payload.id || `${payload.masa}-${payload.action}-${Math.floor(ts / 3000)}`;
      if (processedNfcIdsRef.current.has(dedupeKey)) {
        return;
      }
      processedNfcIdsRef.current.add(dedupeKey);
      if (processedNfcIdsRef.current.size > 200) {
        processedNfcIdsRef.current.clear();
      }

      if (payload.action === 'break_start') {
        const mins = payload.durationMinutes ?? 15;
        const endsAt = ts + Math.round(mins * 60_000);

        setTables((prev) =>
          prev.map((t) =>
            t.id === payload.masa
              ? {
                  ...t,
                  isOnBreak: true,
                  breakStartedAt: ts,
                  breakEndsAt: endsAt,
                  overtimeAlerted: false,
                }
              : t
          )
        );

        upsertSupabaseBreak(supabaseRef.current, payload.masa, true, ts, endsAt);

        pushEvent({
          id: eventId,
          tableId: payload.masa,
          type: 'break_start',
          message: `NFC ile ${mins} dakikalık mola başlatıldı.`,
          timestamp: ts,
          resolved: false,
          source,
          requiresAction: false,
        });
        return;
      }

      if (payload.action === 'break_return') {
        setTables((prev) =>
          prev.map((t) =>
            t.id === payload.masa
              ? {
                  ...t,
                  isOnBreak: false,
                  breakStartedAt: null,
                  breakEndsAt: null,
                  overtimeAlerted: false,
                }
              : t
          )
        );

        upsertSupabaseBreak(supabaseRef.current, payload.masa, false, null, null);

        pushEvent({
          id: eventId,
          tableId: payload.masa,
          type: 'break_return',
          message: `Öğrenci NFC okutarak masaya döndü.`,
          timestamp: ts,
          resolved: false,
          source,
          requiresAction: false,
        });
        return;
      }

      if (payload.action === 'nfc_noise_report') {
        pushEvent({
          id: eventId,
          tableId: payload.masa,
          type: 'nfc_noise_report',
          message: payload.note
            ? `Öğrenci gürültü ihbarı: "${payload.note}"`
            : `NFC üzerinden gürültü ihbarı gönderildi.`,
          timestamp: ts,
          resolved: false,
          source,
          requiresAction: true,
        });
        return;
      }

      if (payload.action === 'nfc_fault_report') {
        pushEvent({
          id: eventId,
          tableId: payload.masa,
          type: 'nfc_fault_report',
          message: payload.note
            ? `Arıza ihbarı: "${payload.note}"`
            : `NFC üzerinden arıza ihbarı gönderildi.`,
          timestamp: ts,
          resolved: false,
          source,
          requiresAction: true,
        });
      }
    },
    [pushEvent]
  );

  const handleSendNfcFromTagPage = useCallback(
    async (payload: NfcMqttPayload, label: string) => {
      const ts = payload.timestamp || Date.now();
      const eventId = payload.id || generateUuid();
      const enriched: NfcMqttPayload = {
        ...payload,
        id: eventId,
        timestamp: ts,
      };

      setNfcDeliveryFeedback({
        status: 'sending',
        text: `${label} gönderiliyor...`,
      });

      // Update local state immediately (without duplicating Supabase write below)
      applyNfcAction(enriched, 'nfc');

      try {
        broadcastRef.current?.postMessage({ type: 'nfc', payload: enriched });
      } catch {
        // ignore if BroadcastChannel unavailable
      }

      let delivered = false;

      // 1. MQTT publish (instant if port 8884 is open on network)
      mqttServiceRef.current?.publishNfcAction(enriched, (ok) => {
        if (ok && !delivered) {
          delivered = true;
          setNfcDeliveryFeedback({
            status: 'sent',
            text: `${label} — Kütüphane paneline iletildi.`,
          });
        }
      });

      // 2. Primary reliable HTTPS (port 443) delivery via Supabase
      if (supabaseRef.current) {
        let breakOk = true;
        if (enriched.action === 'break_start') {
          const mins = enriched.durationMinutes ?? 15;
          const res = await upsertSupabaseBreak(
            supabaseRef.current,
            enriched.masa,
            true,
            ts,
            ts + Math.round(mins * 60_000)
          );
          breakOk = res.ok;
        } else if (enriched.action === 'break_return') {
          const res = await upsertSupabaseBreak(
            supabaseRef.current,
            enriched.masa,
            false,
            null,
            null
          );
          breakOk = res.ok;
        }

        const eventMessage =
          enriched.action === 'break_start'
            ? `NFC ile ${enriched.durationMinutes ?? 15} dakikalık mola başlatıldı.`
            : enriched.action === 'break_return'
            ? 'Öğrenci NFC okutarak masaya döndü.'
            : enriched.action === 'nfc_noise_report'
            ? enriched.note
              ? `Öğrenci gürültü ihbarı: "${enriched.note}"`
              : 'NFC üzerinden gürültü ihbarı gönderildi.'
            : enriched.note
            ? `Arıza ihbarı: "${enriched.note}"`
            : 'NFC üzerinden arıza ihbarı gönderildi.';

        const evRes = await insertSupabaseEvent(supabaseRef.current, {
          id: eventId,
          tableId: enriched.masa,
          type: enriched.action,
          message: eventMessage,
          timestamp: ts,
          resolved: false,
        });

        if (evRes.ok && breakOk) {
          delivered = true;
          setSupabaseStatus('connected');
          setNfcDeliveryFeedback({
            status: 'sent',
            text: `${label} — Kütüphane paneline iletildi.`,
          });
        } else if (!delivered) {
          setNfcDeliveryFeedback({
            status: 'error',
            text: `Gönderilemedi: ${evRes.error || 'Bağlantı hatası'}`,
          });
        }
      }
    },
    [applyNfcAction]
  );

  // Live MQTT connection
  useEffect(() => {
    const service = new LibraryMqttService(
      {
        onStatusChange: (status) => {
          setMqttStatus(status);
        },
        onRawPacket: (packet) => {
          setLastPacket(packet);
          setPacketCount((c) => c + 1);
          setRecentPackets((prev) => [packet, ...prev].slice(0, 60));
        },
        onTelemetry: (payload, packet) => {
          applyTelemetry(payload, true, packet);
        },
        onNfcMessage: (payload) => {
          applyNfcAction(payload, 'mqtt');
        },
      },
      mqttBrokerUrl
    );

    mqttServiceRef.current = service;
    service.connect();

    return () => {
      service.disconnect();
      mqttServiceRef.current = null;
    };
  }, [applyTelemetry, applyNfcAction, mqttBrokerUrl]);

  // Same-browser cross-tab NFC sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('akilli_kutuphane_nfc');
    broadcastRef.current = ch;
    ch.onmessage = (event) => {
      if (event.data?.type === 'nfc' && event.data.payload) {
        applyNfcAction(event.data.payload as NfcMqttPayload, 'nfc');
      }
    };
    return () => {
      ch.close();
      broadcastRef.current = null;
    };
  }, [applyNfcAction]);

  // Supabase connection & realtime listener
  useEffect(() => {
    const client = createLibrarySupabaseClient(supabaseConfig);
    supabaseRef.current = client;
    setSupabaseClient(client);

    if (!client) {
      setSupabaseStatus('error');
      return;
    }

    let active = true;
    setSupabaseStatus('checking');

    checkSupabaseConnection(client).then((res) => {
      if (!active) return;
      setSupabaseStatus(res.ok ? 'connected' : 'error');
    });

    const syncFromSupabase = () => {
      fetchRecentSupabaseEvents(client).then((rows) => {
        if (!active || rows.length === 0) return;
        setEvents((prev) => {
          const prevMap = new Map(prev.map((e) => [e.id, e]));
          for (const row of rows) {
            const existing = prevMap.get(row.id);
            if (!existing) {
              prevMap.set(row.id, row);
            } else if (row.resolved && !existing.resolved) {
              prevMap.set(row.id, { ...existing, resolved: true, resolvedAt: row.resolvedAt });
            }
          }
          return Array.from(prevMap.values())
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, 100);
        });
      });

      fetchSupabaseBreaks(client).then((rows) => {
        if (!active || rows.length === 0) return;
        for (const row of rows) {
          applyBreakRow(row);
        }
      });
    };

    const applyBreakRow = (row: SupabaseBreakRow) => {
      const nextBreakEndsAt = row.break_ends_at
        ? new Date(row.break_ends_at).getTime()
        : null;
      setTables((prev) =>
        prev.map((t) => {
          if (t.id !== row.table_id) return t;
          const isSameBreak =
            t.isOnBreak === row.is_on_break && t.breakEndsAt === nextBreakEndsAt;
          return {
            ...t,
            isOnBreak: row.is_on_break,
            breakStartedAt: row.break_started_at
              ? new Date(row.break_started_at).getTime()
              : null,
            breakEndsAt: nextBreakEndsAt,
            overtimeAlerted: isSameBreak ? t.overtimeAlerted : false,
          };
        })
      );
    };

    syncFromSupabase();

    // Periodic lightweight sync over HTTPS 443 in case WebSocket/MQTT is blocked on mobile/campus Wi-Fi
    const syncInterval = window.setInterval(syncFromSupabase, 5000);

    const channel = client
      .channel('library_realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'library_events' },
        (change) => {
          const row = change.new as SupabaseEventRow;
          const mapped = rowToLibraryEvent(row);
          setEvents((prev) => {
            const isDuplicate = prev.some(
              (e) =>
                e.id === mapped.id ||
                (e.tableId === mapped.tableId &&
                  e.type === mapped.type &&
                  e.message === mapped.message &&
                  Math.abs(e.timestamp - mapped.timestamp) < 3000)
            );
            if (isDuplicate) return prev;
            return [mapped, ...prev].slice(0, 100);
          });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'table_breaks' },
        (change) => {
          if (change.new && typeof (change.new as SupabaseBreakRow).table_id === 'number') {
            applyBreakRow(change.new as SupabaseBreakRow);
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.clearInterval(syncInterval);
      client.removeChannel(channel);
    };
  }, [supabaseConfig]);

  // 1-second timer for break countdowns & overtime alerts
  useEffect(() => {
    const interval = window.setInterval(() => {
      const currentTs = Date.now();
      setNow(currentTs);

      const expiredTableIds = tablesRef.current
        .filter(
          (t) =>
            t.isOnBreak &&
            t.breakEndsAt !== null &&
            currentTs >= t.breakEndsAt &&
            !t.overtimeAlerted
        )
        .map((t) => t.id);

      if (!nfcRoute.isNfcView && expiredTableIds.length > 0) {
        const expiredSet = new Set(expiredTableIds);
        setTables((prev) =>
          prev.map((t) =>
            expiredSet.has(t.id) ? { ...t, overtimeAlerted: true } : t
          )
        );

        for (const tableId of expiredTableIds) {
          pushEvent({
            tableId,
            type: 'break_overtime',
            message: `Masa ${tableId} — Mola süresi aşıldı, eşya kontrolü gerekebilir.`,
            timestamp: currentTs,
            resolved: false,
            source: 'system',
            requiresAction: true,
          });
        }
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [pushEvent, nfcRoute.isNfcView]);

  // Simulator loop (controlled from Settings modal or bottom data bar; real live MQTT always takes priority)
  useEffect(() => {
    if (!simulationEnabled) return;

    let tick = 0;

    const emitSyntheticStep = () => {
      tick += 1;
      const currentTs = Date.now();

      for (const t of tablesRef.current) {
        const lastLive = lastLiveHardwareTsRef.current[t.id] ?? 0;
        if (currentTs - lastLive < 5000) continue;

        let nextRadar: 0 | 1 = t.radar;
        if (tick === 1 && t.id === 1) {
          nextRadar = 1;
        } else if (Math.random() < 0.05 && !t.isOnBreak) {
          nextRadar = t.radar === 1 ? 0 : 1;
        }

        const baseSound = t.isOnBreak ? 160 : nextRadar === 1 ? 360 : 170;
        let nextSes = Math.max(
          90,
          Math.round(baseSound + (Math.random() - 0.45) * 180)
        );

        if ((t.id === 1 && tick % 12 === 5) || (nextRadar === 1 && Math.random() < 0.03)) {
          nextSes = Math.round(thresholdRef.current + 120 + Math.random() * 220);
        }

        const payload: MqttTelemetryPayload = {
          masa: t.id,
          radar: nextRadar,
          ses: nextSes,
        };
        const simPacket: RawMqttPacket = {
          id: `sim-${currentTs}-${t.id}-${Math.random().toString(36).slice(2, 6)}`,
          topic: `${MQTT_DEFAULTS.topicPrefix}/masa${t.id}/durum`,
          raw: JSON.stringify(payload),
          timestamp: currentTs,
          parsed: payload,
          kind: 'telemetry',
        };

        if (t.id === 1) {
          setLastPacket(simPacket);
          setPacketCount((c) => c + 1);
          setRecentPackets((prev) => [simPacket, ...prev].slice(0, 60));
        }
        applyTelemetry(payload, false, simPacket);
      }
    };

    // Emit immediately when enabled so user sees live stream without delay
    emitSyntheticStep();
    const interval = window.setInterval(emitSyntheticStep, 1000);

    return () => window.clearInterval(interval);
  }, [simulationEnabled, applyTelemetry]);

  const handleThresholdChange = (value: number) => {
    setNoiseThreshold(value);
    mqttServiceRef.current?.publishThreshold(value);
  };

  const handleResolveEvent = (id: string) => {
    const resolvedAt = Date.now();
    setEvents((prev) =>
      prev.map((e) => (e.id === id ? { ...e, resolved: true, resolvedAt } : e))
    );
    resolveSupabaseEvent(supabaseRef.current, id);
  };

  const handleSaveSupabase = (cfg: SupabaseConfig) => {
    saveSupabaseConfig(cfg);
    setSupabaseConfig(cfg);
  };

  const handleChangeMqttBroker = (url: string) => {
    saveMqttBrokerUrl(url);
    setMqttBrokerUrl(url);
  };

  const stats = useMemo(() => {
    let empty = 0;
    let occupied = 0;
    let onBreak = 0;
    let noiseDesks = 0;

    for (const table of tables) {
      const st = computeTableStatus(table, noiseThreshold);
      if (st === 'empty') empty += 1;
      else if (st === 'occupied') occupied += 1;
      else if (st === 'break') onBreak += 1;
      else if (st === 'noise_alert') noiseDesks += 1;
    }

    const unresolvedIncidents = events.filter((e) => e.requiresAction && !e.resolved).length;

    return {
      total: tables.length,
      empty,
      occupied,
      onBreak,
      activeAlerts: Math.max(unresolvedIncidents, noiseDesks),
    };
  }, [tables, noiseThreshold, events]);

  // NFC page opens ONLY when accessed via desk NFC tag URL (?nfc=1, ?view=nfc&masa=1, #nfc=1, or .../nfc/1)
  if (nfcRoute.isNfcView) {
    const currentTable = tables.find((t) => t.id === nfcRoute.tableId);
    return (
      <StudentNfcPage
        tableId={nfcRoute.tableId}
        table={currentTable}
        now={now}
        mqttStatus={mqttStatus}
        supabaseStatus={supabaseStatus}
        deliveryFeedback={nfcDeliveryFeedback}
        onRetryConnection={() => {
          mqttServiceRef.current?.connect();
          if (supabaseRef.current) {
            setSupabaseStatus('checking');
            checkSupabaseConnection(supabaseRef.current).then((res) => {
              setSupabaseStatus(res.ok ? 'connected' : 'error');
            });
          }
        }}
        onSendAction={handleSendNfcFromTagPage}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-14 text-[#0F172A]">
      <div className="mx-auto max-w-[1440px] space-y-5 px-4 py-5 sm:px-6">
        <HeaderBar
          mqttStatus={mqttStatus}
          onReconnectMqtt={() => mqttServiceRef.current?.connect()}
          onOpenSettingsModal={() => setSettingsModalOpen(true)}
          stats={stats}
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-8">
            <TableGrid
              tables={tables}
              selectedTableId={selectedTableId}
              noiseThreshold={noiseThreshold}
              now={now}
              onSelectTable={setSelectedTableId}
            />

            <NoiseControlPanel
              tables={tables}
              selectedTableId={selectedTableId}
              onSelectTable={setSelectedTableId}
              noiseThreshold={noiseThreshold}
              onThresholdChange={handleThresholdChange}
              now={now}
            />
          </div>

          <div className="xl:col-span-4">
            <IncidentLogPanel
              events={events}
              onResolveEvent={handleResolveEvent}
            />
          </div>
        </div>
      </div>

      <RawMqttFooter
        lastPacket={lastPacket}
        recentPackets={recentPackets}
        packetCount={packetCount}
        simulationEnabled={simulationEnabled}
        onToggleSimulation={() => setSimulationEnabled((v) => !v)}
        onClearPackets={() => setRecentPackets([])}
      />

      <SettingsModal
        open={settingsModalOpen}
        config={supabaseConfig}
        supabaseConnected={Boolean(supabaseClient)}
        mqttBrokerUrl={mqttBrokerUrl}
        simulationEnabled={simulationEnabled}
        onToggleSimulation={() => setSimulationEnabled((v) => !v)}
        onChangeMqttBroker={handleChangeMqttBroker}
        onClose={() => setSettingsModalOpen(false)}
        onSaveSupabase={handleSaveSupabase}
      />
    </div>
  );
};

export default App;
