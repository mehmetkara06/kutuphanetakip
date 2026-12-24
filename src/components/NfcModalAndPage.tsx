import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Nfc, RotateCcw, Wrench } from 'lucide-react';
import type { NfcMqttPayload } from '../types/library';

interface StudentNfcPageProps {
  tableId: number;
  mqttConnected: boolean;
  onSendAction: (payload: NfcMqttPayload) => void;
}

export const StudentNfcPage: React.FC<StudentNfcPageProps> = ({
  tableId,
  mqttConnected,
  onSendAction,
}) => {
  const [note, setNote] = useState('');
  const [lastSent, setLastSent] = useState<string | null>(null);

  const send = (
    action: NfcMqttPayload['action'],
    label: string,
    durationMinutes?: number
  ) => {
    onSendAction({
      masa: tableId,
      action,
      durationMinutes,
      note: note.trim() || undefined,
      timestamp: Date.now(),
    });
    setLastSent(`${label} kaydedildi.`);
    setNote('');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-8 text-[#0F172A]">
      <div className="w-full max-w-sm space-y-5 rounded-3xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
            <Nfc className="h-3.5 w-3.5" />
            NFC Okundu
          </span>
          <span className="text-xs text-[#64748B]">
            {mqttConnected ? 'Bağlı' : 'Hazır'}
          </span>
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-bold text-[#0F172A]">Masa {tableId}</h1>
          <p className="mt-1 text-xs text-[#64748B]">
            Yapmak istediğiniz işlemi seçin
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => send('break_start', '15 dk Mola', 15)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            <Clock className="h-4 w-4" />
            <span>15 dk Mola Başlat</span>
          </button>

          <button
            type="button"
            onClick={() => send('break_return', 'Masaya Dönüş')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 py-3.5 text-sm font-semibold text-[#047857] transition hover:bg-[#D1FAE5]"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Döndüm</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => send('nfc_noise_report', 'Gürültü İhbarı')}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-3 text-xs font-semibold text-[#B45309] transition hover:bg-[#FEF3C7]"
            >
              <AlertTriangle className="h-4 w-4" />
              <span>Gürültü İhbarı</span>
            </button>

            <button
              type="button"
              onClick={() => send('nfc_fault_report', 'Arıza İhbarı')}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-3 text-xs font-semibold text-[#B91C1C] transition hover:bg-[#FEE2E2]"
            >
              <Wrench className="h-4 w-4" />
              <span>Arıza İhbarı</span>
            </button>
          </div>
        </div>

        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Kısa not (opsiyonel)..."
          className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#0F172A] placeholder-[#94A3B8] outline-none focus:border-[#2563EB]"
        />

        {lastSent && (
          <div className="flex items-center gap-2 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-medium text-[#047857]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{lastSent}</span>
          </div>
        )}
      </div>
    </div>
  );
};
