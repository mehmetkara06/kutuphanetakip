import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { LibraryEvent, LibraryEventType, SupabaseConfig } from '../types/library';

const STORAGE_KEY = 'akilli_kutuphane_supabase_config';

const DEFAULT_SUPABASE_CONFIG: SupabaseConfig = {
  url: 'https://mjbzcuknrsnkyyznqmrm.supabase.co',
  anonKey: 'sb_publishable_QJtDg8N1sgVCGZBpWcCo1g_TIgDwWAX',
};

export function loadSupabaseConfig(): SupabaseConfig {
  const envUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<SupabaseConfig>;
      if (parsed.url && parsed.anonKey) {
        return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
      }
    }
  } catch {
    // ignore storage errors
  }

  if (envUrl && envKey && !envUrl.includes('YOUR_PROJECT_ID')) {
    return { url: envUrl.trim(), anonKey: envKey.trim() };
  }

  return DEFAULT_SUPABASE_CONFIG;
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  try {
    if (!config.url.trim() || !config.anonKey.trim()) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ url: config.url.trim(), anonKey: config.anonKey.trim() })
      );
    }
  } catch {
    // ignore storage errors
  }
}

export function createLibrarySupabaseClient(config: SupabaseConfig): SupabaseClient | null {
  if (!config.url || !config.anonKey) return null;
  try {
    return createClient(config.url, config.anonKey, {
      auth: { persistSession: false },
    });
  } catch {
    return null;
  }
}

export interface SupabaseEventRow {
  id: string;
  table_id: number;
  event_type: LibraryEventType;
  message: string;
  sound_level: number | null;
  resolved: boolean;
  resolved_at: string | null;
  created_at: string;
}

export interface SupabaseBreakRow {
  table_id: number;
  is_on_break: boolean;
  break_started_at: string | null;
  break_ends_at: string | null;
  updated_at: string;
}

export function mapEventTitle(type: LibraryEventType): string {
  switch (type) {
    case 'noise_violation':
      return 'Gürültü Eşiği İhlali';
    case 'break_overtime':
      return 'Mola Süresi Aşıldı';
    case 'nfc_noise_report':
      return 'NFC Gürültü İhbarı';
    case 'nfc_fault_report':
      return 'NFC Arıza İhbarı';
    case 'break_start':
      return '15 dk Mola Başlatıldı';
    case 'break_return':
      return 'Öğrenci Masaya Döndü';
  }
}

export function rowToLibraryEvent(row: SupabaseEventRow): LibraryEvent {
  const requiresAction =
    row.event_type === 'noise_violation' ||
    row.event_type === 'break_overtime' ||
    row.event_type === 'nfc_noise_report' ||
    row.event_type === 'nfc_fault_report';

  return {
    id: row.id,
    tableId: row.table_id,
    type: row.event_type,
    title: mapEventTitle(row.event_type),
    message: row.message,
    soundLevel: row.sound_level ?? undefined,
    timestamp: new Date(row.created_at).getTime(),
    resolved: row.resolved,
    resolvedAt: row.resolved_at ? new Date(row.resolved_at).getTime() : undefined,
    source: 'supabase',
    requiresAction,
  };
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface SupabaseWriteResult {
  ok: boolean;
  id?: string;
  error?: string;
}

export async function checkSupabaseConnection(
  client: SupabaseClient | null
): Promise<{ ok: boolean; error?: string }> {
  if (!client) return { ok: false, error: 'Supabase yapılandırılmamış' };
  try {
    const { error } = await client
      .from('library_events')
      .select('id')
      .limit(1);

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Bağlantı hatası',
    };
  }
}

export async function insertSupabaseEvent(
  client: SupabaseClient | null,
  event: Omit<LibraryEvent, 'title' | 'source' | 'requiresAction'>
): Promise<SupabaseWriteResult> {
  if (!client) return { ok: false, error: 'Supabase bağlı değil' };
  try {
    const { data, error } = await client
      .from('library_events')
      .upsert(
        {
          id: event.id,
          table_id: event.tableId,
          event_type: event.type,
          message: event.message,
          sound_level: event.soundLevel ?? null,
          resolved: event.resolved,
        },
        { onConflict: 'id', ignoreDuplicates: true }
      )
      .select('id')
      .maybeSingle();

    if (error) return { ok: false, error: error.message };
    return { ok: true, id: data?.id ?? event.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Kayıt hatası',
    };
  }
}

export async function resolveSupabaseEvent(
  client: SupabaseClient | null,
  eventId: string
): Promise<void> {
  if (!client) return;
  // Only UUID rows exist in Supabase
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId)) {
    return;
  }
  try {
    await client
      .from('library_events')
      .update({ resolved: true, resolved_at: new Date().toISOString() })
      .eq('id', eventId);
  } catch {
    // ignore if offline
  }
}

export async function upsertSupabaseBreak(
  client: SupabaseClient | null,
  tableId: number,
  isOnBreak: boolean,
  breakStartedAt: number | null,
  breakEndsAt: number | null
): Promise<SupabaseWriteResult> {
  if (!client) return { ok: false, error: 'Supabase bağlı değil' };
  try {
    const { error } = await client.from('table_breaks').upsert({
      table_id: tableId,
      is_on_break: isOnBreak,
      break_started_at: breakStartedAt ? new Date(breakStartedAt).toISOString() : null,
      break_ends_at: breakEndsAt ? new Date(breakEndsAt).toISOString() : null,
      updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Mola kayıt hatası',
    };
  }
}

export async function fetchRecentSupabaseEvents(
  client: SupabaseClient | null
): Promise<LibraryEvent[]> {
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('library_events')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(40);

    if (error || !data) return [];
    return (data as SupabaseEventRow[]).map(rowToLibraryEvent);
  } catch {
    return [];
  }
}

export async function fetchSupabaseBreaks(
  client: SupabaseClient | null
): Promise<SupabaseBreakRow[]> {
  if (!client) return [];
  try {
    const { data, error } = await client.from('table_breaks').select('*');
    if (error || !data) return [];
    return data as SupabaseBreakRow[];
  } catch {
    return [];
  }
}
