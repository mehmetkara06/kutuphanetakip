import React from 'react';
import { BookOpen, RefreshCw, Settings, Wifi, WifiOff } from 'lucide-react';
import type { MqttConnectionState } from '../types/library';

interface HeaderBarProps {
  mqttStatus: MqttConnectionState;
  onReconnectMqtt: () => void;
  onOpenSettingsModal: () => void;
  stats: {
    total: number;
    empty: number;
    occupied: number;
    onBreak: number;
    activeAlerts: number;
  };
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  mqttStatus,
  onReconnectMqtt,
  onOpenSettingsModal,
  stats,
}) => {
  const isConnected = mqttStatus === 'connected';
  const isConnecting = mqttStatus === 'connecting' || mqttStatus === 'reconnecting';

  return (
    <header className="space-y-4">
      {/* Clean Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-3.5 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563EB] text-white">
            <BookOpen className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold tracking-tight text-[#0F172A]">
            Akıllı Kütüphane Yönetim Paneli
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Live MQTT Connection Badge */}
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
              isConnected
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                : isConnecting
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {isConnected ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : (
              <WifiOff className="h-3.5 w-3.5" />
            )}
            <span>
              MQTT {isConnected ? 'Bağlı' : isConnecting ? 'Bağlanıyor' : 'Koptu'}
            </span>
            {!isConnected && (
              <button
                type="button"
                onClick={onReconnectMqtt}
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/5"
                title="Yeniden bağlan"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            )}
          </div>

          {/* Subtle Settings Icon */}
          <button
            type="button"
            onClick={onOpenSettingsModal}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] transition hover:border-[#CBD5E1] hover:text-[#0F172A]"
            title="Bağlantı Ayarları"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Minimal Summary Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Toplam Masa</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#0F172A]">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Boş</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#10B981]">
            {stats.empty}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Dolu</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#EF4444]">
            {stats.occupied}
          </div>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-xs">
          <div className="text-xs font-medium text-[#64748B]">Molada</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#3B82F6]">
            {stats.onBreak}
          </div>
        </div>

        <div
          className={`col-span-2 rounded-xl border px-4 py-3 shadow-xs sm:col-span-1 ${
            stats.activeAlerts > 0
              ? 'border-[#FDE68A] bg-[#FFFBEB]'
              : 'border-[#E2E8F0] bg-white'
          }`}
        >
          <div className="text-xs font-medium text-[#64748B]">Aktif Uyarı</div>
          <div
            className={`mt-1 text-2xl font-bold tabular-nums ${
              stats.activeAlerts > 0 ? 'text-[#D97706]' : 'text-[#0F172A]'
            }`}
          >
            {stats.activeAlerts}
          </div>
        </div>
      </div>
    </header>
  );
};
