-- Akıllı Kütüphane IoT Sistemi - Supabase Veritabanı Şeması
-- Bu SQL kodunu Supabase Dashboard -> SQL Editor bölümünde çalıştırabilirsiniz.

-- 1. NFC Olayları ve İhbarlar Tablosu
CREATE TABLE IF NOT EXISTS public.library_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  table_id INTEGER NOT NULL,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'break_start',
      'break_return',
      'break_overtime',
      'noise_violation',
      'nfc_noise_report',
      'nfc_fault_report'
    )
  ),
  message TEXT NOT NULL,
  sound_level INTEGER,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Masa Mola Durumları Tablosu
CREATE TABLE IF NOT EXISTS public.table_breaks (
  table_id INTEGER PRIMARY KEY,
  is_on_break BOOLEAN NOT NULL DEFAULT FALSE,
  break_started_at TIMESTAMPTZ,
  break_ends_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Gürültü Eşiği ve Sistem Ayarları Tablosu
CREATE TABLE IF NOT EXISTS public.library_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.library_settings (key, value)
VALUES ('noise_threshold', '{"value": 800}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Realtime (Canlı Güncelleme) etkinleştirme
ALTER PUBLICATION supabase_realtime ADD TABLE public.library_events;
ALTER PUBLICATION supabase_realtime ADD TABLE public.table_breaks;

-- Demo / Okul Projesi için Row Level Security (RLS) politikaları
ALTER TABLE public.library_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.table_breaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read/write on library_events"
  ON public.library_events FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read/write on table_breaks"
  ON public.table_breaks FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read/write on library_settings"
  ON public.library_settings FOR ALL USING (true) WITH CHECK (true);
