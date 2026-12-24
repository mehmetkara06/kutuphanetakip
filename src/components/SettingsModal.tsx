import React, { useState } from 'react';
import { Play, Save, Square, X } from 'lucide-react';
import { MQTT_BROKERS, MQTT_DEFAULTS, type SupabaseConfig } from '../types/library';

interface SettingsModalProps {
  open: boolean;
  config: SupabaseConfig;
  supabaseConnected: boolean;
  mqttBrokerUrl: string;
  simulationEnabled: boolean;
  onToggleSimulation: () => void;
  onChangeMqttBroker: (url: string) => void;
  onClose: () => void;
  onSaveSupabase: (config: SupabaseConfig) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  config,
  supabaseConnected,
  mqttBrokerUrl,
  simulationEnabled,
  onToggleSimulation,
  onChangeMqttBroker,
  onClose,
  onSaveSupabase,
}) => {
  const [url, setUrl] = useState(config.url);
  const [anonKey, setAnonKey] = useState(config.anonKey);

  React.useEffect(() => {
    setUrl(config.url);
    setAnonKey(config.anonKey);
  }, [config, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSupabase({ url: url.trim(), anonKey: anonKey.trim() });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
          <h3 className="text-base font-bold text-[#0F172A]">Bağlantı Ayarları</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Test Simulator Toggle */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <span>Test Simülatörü</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    simulationEnabled
                      ? 'bg-[#ECFDF5] text-[#047857]'
                      : 'bg-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  {simulationEnabled ? 'Çalışıyor' : 'Kapalı'}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#64748B]">
                Sensör bağlı değilken canlı örnek veri üretir.
              </p>
            </div>

            <button
              type="button"
              onClick={onToggleSimulation}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                simulationEnabled
                  ? 'border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
                  : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
              }`}
            >
              {simulationEnabled ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Durdur</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Başlat</span>
                </>
              )}
            </button>
          </div>

          {/* MQTT Broker Selector */}
          <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <div className="text-xs font-semibold text-[#0F172A]">MQTT Sunucusu</div>
            <div className="grid grid-cols-2 gap-2">
              {MQTT_BROKERS.map((broker) => {
                const active = mqttBrokerUrl === broker.url;
                return (
                  <button
                    key={broker.id}
                    type="button"
                    onClick={() => onChangeMqttBroker(broker.url)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? 'border-[#2563EB] bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
                        : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <div>{broker.label}</div>
                    <div className="mt-0.5 font-mono text-[10px] opacity-80">
                      {broker.espHost}
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="font-mono text-[11px] text-[#64748B]">
              Topic: {MQTT_DEFAULTS.primaryTopic}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F172A]">Supabase Veritabanı</span>
              <span className="text-[#64748B]">
                {supabaseConnected ? 'Bağlı' : 'Bağlı Değil'}
              </span>
            </div>

            <div>
              <label htmlFor="sb-url" className="mb-1 block text-xs text-[#64748B]">
                Supabase URL
              </label>
              <input
                id="sb-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxxx.supabase.co"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="sb-key" className="mb-1 block text-xs text-[#64748B]">
                Supabase Publishable / Anon Key
              </label>
              <input
                id="sb-key"
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="sb_publishable_..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E2E8F0] px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC]"
            >
              İptal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
