import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Nfc,
  RefreshCw,
  RotateCcw,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { generateUuid } from '../lib/supabaseClient';
import {
  formatCountdown,
  type MqttConnectionState,
  type NfcMqttPayload,
  type TableState,
} from '../types/library';

interface StudentNfcPageProps {
  tableId: number;
  table: TableState | undefined;
  now: number;
  mqttStatus: MqttConnectionState;
  supabaseStatus: 'checking' | 'connected' | 'error';
  deliveryFeedback: { status: 'sending' | 'sent' | 'error'; text: string } | null;
  onRetryConnection: () => void;
  onSendAction: (payload: NfcMqttPayload, label: string) => void;
}

export const StudentNfcPage: React.FC<StudentNfcPageProps> = ({
  tableId,
  table,
  now,
  mqttStatus,
  supabaseStatus,
  deliveryFeedback,
  onRetryConnection,
  onSendAction,
}) => {
  const [note, setNote] = useState('');
  const [cooldown, setCooldown] = useState(false);

  const isMqttConnected = mqttStatus === 'connected';
  const isSupabaseConnected = supabaseStatus === 'connected';
  const isConnected = isSupabaseConnected || isMqttConnected;
  const isConnecting =
    !isConnected &&
    (supabaseStatus === 'checking' ||
      mqttStatus === 'connecting' ||
      mqttStatus === 'reconnecting');

  const isOnBreak = Boolean(table?.isOnBreak);
  const remainingMs =
    isOnBreak && table?.breakEndsAt ? table.breakEndsAt - now : null;
  const isOvertime = remainingMs !== null && remainingMs <= 0;

  const send = (
    action: NfcMqttPayload['action'],
    label: string,
    durationMinutes?: number
  ) => {
    if (cooldown) return;
    setCooldown(true);
    window.setTimeout(() => setCooldown(false), 700);

    onSendAction(
      {
        id: generateUuid(),
        masa: tableId,
        action,
        durationMinutes,
        note: note.trim() || undefined,
        timestamp: Date.now(),
      },
      label
    );
    setNote('');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
      <div className="w-full max-w-sm space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
        {/* Top Status Row */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
            <Nfc className="h-3.5 w-3.5" />
            NFC Okundu
          </span>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              isConnected
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                : isConnecting
                ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {isConnected ? (
              <Wifi className="h-3 w-3" />
            ) : isConnecting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            <span>
              {isConnected ? 'Canlı Bağlı' : isConnecting ? 'Bağlanıyor...' : 'Bağlantı Yok'}
            </span>
            {!isConnected && !isConnecting && (
              <button
                type="button"
                onClick={onRetryConnection}
                className="ml-0.5 rounded-full p-0.5 hover:bg-black/5"
                title="Yeniden bağlan"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        {/* Desk Title */}
        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#0F172A]">Masa {tableId}</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Akıllı Kütüphane Öğrenci İşlemleri
          </p>
        </div>

        {/* Live Break Countdown Banner when on break */}
        {remainingMs !== null && (
          <div
            className={`rounded-2xl border p-4 text-center ${
              isOvertime
                ? 'border-[#FECACA] bg-[#FEF2F2]'
                : 'border-[#BFDBFE] bg-[#EFF6FF]'
            }`}
          >
            <div
              className={`text-xs font-semibold ${
                isOvertime ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'
              }`}
            >
              {isOvertime ? 'Mola Süresi Doldu!' : 'Aktif Mola Geri Sayımı'}
            </div>
            <div
              className={`mt-1 font-mono text-3xl font-bold tabular-nums ${
                isOvertime ? 'text-[#DC2626]' : 'text-[#1E40AF]'
              }`}
            >
              {formatCountdown(remainingMs)}
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={cooldown}
            onClick={() => send('break_start', '15 dk Mola Başlatıldı', 15)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3.5 text-sm font-semibold text-white transition active:scale-[0.99] hover:bg-[#1D4ED8] disabled:opacity-60"
          >
            <Clock className="h-4 w-4" />
            <span>{isOnBreak ? 'Molayı 15 dk Yenile' : '15 dk Mola Başlat'}</span>
          </button>

          <button
            type="button"
            disabled={cooldown}
            onClick={() => send('break_return', 'Masaya Dönüş Bildirildi')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3.5 text-sm font-semibold text-[#047857] transition active:scale-[0.99] hover:bg-[#D1FAE5] disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Döndüm</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={cooldown}
              onClick={() => send('nfc_noise_report', 'Gürültü İhbarı Gönderildi')}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-3 text-xs font-semibold text-[#B45309] transition active:scale-[0.99] hover:bg-[#FEF3C7] disabled:opacity-60"
            >
              <AlertTriangle className="h-4 w-4" />
              <span>Gürültü İhbarı</span>
            </button>

            <button
              type="button"
              disabled={cooldown}
              onClick={() => send('nfc_fault_report', 'Arıza İhbarı Gönderildi')}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-3 text-xs font-semibold text-[#B91C1C] transition active:scale-[0.99] hover:bg-[#FEE2E2] disabled:opacity-60"
            >
              <Wrench className="h-4 w-4" />
              <span>Arıza İhbarı</span>
            </button>
          </div>
        </div>

        {/* Optional Note Input */}
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="İhbar notu ekle (opsiyonel)..."
          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none focus:border-[#2563EB]"
        />

        {/* Real Delivery Feedback */}
        {deliveryFeedback && (
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
              deliveryFeedback.status === 'sent'
                ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                : deliveryFeedback.status === 'error'
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]'
            }`}
          >
            {deliveryFeedback.status === 'sent' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : deliveryFeedback.status === 'error' ? (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            ) : (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            )}
            <span>{deliveryFeedback.text}</span>
          </div>
        )}
      </div>
    </div>
  );
};
