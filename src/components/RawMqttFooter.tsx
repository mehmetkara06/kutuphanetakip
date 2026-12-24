import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import { formatTimeClock, type RawMqttPacket } from '../types/library';

interface RawMqttFooterProps {
  lastPacket: RawMqttPacket | null;
  recentPackets: RawMqttPacket[];
  packetCount: number;
  simulationEnabled: boolean;
  onToggleSimulation: () => void;
  onClearPackets: () => void;
}

export const RawMqttFooter: React.FC<RawMqttFooterProps> = ({
  lastPacket,
  recentPackets,
  packetCount,
  simulationEnabled,
  onToggleSimulation,
  onClearPackets,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [large, setLarge] = useState(false);

  return (
    <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white/95 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-sm">
      {/* Expandable Recent Data Panel */}
      {expanded && (
        <div className="mx-auto max-w-[1440px] border-b border-[#E2E8F0] px-4 py-3 sm:px-6">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#0F172A]">
                Son Gelen Veriler
              </span>
              <span className="rounded-full bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#475569]">
                {recentPackets.length} kayıt
              </span>
              {simulationEnabled && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#2563EB]" />
                  Sentetik Akış Aktif
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleSimulation}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  simulationEnabled
                    ? 'border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]'
                    : 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]'
                }`}
              >
                {simulationEnabled ? (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    <span>Sentetik Veriyi Durdur</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 fill-current" />
                    <span>Sentetik Veri Üret</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setLarge((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#475569] transition hover:border-[#CBD5E1] hover:text-[#0F172A]"
                title={large ? 'Normal boyuta dön' : 'Paneli daha fazla büyüt'}
              >
                {large ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Normal Boyut</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Daha Büyük</span>
                  </>
                )}
              </button>

              {recentPackets.length > 0 && (
                <button
                  type="button"
                  onClick={onClearPackets}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#64748B] transition hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Temizle</span>
                </button>
              )}
            </div>
          </div>

          <div
            className={`overflow-y-auto rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] transition-all duration-200 ${
              large ? 'max-h-[55vh]' : 'max-h-56'
            }`}
          >
            {recentPackets.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#94A3B8]">
                Henüz veri gelmedi. Gerçek MQTT akışı yoksa yukarıdaki{' '}
                <strong className="text-[#475569]">Sentetik Veri Üret</strong>{' '}
                butonuyla örnek veri akışı başlatabilirsiniz.
              </p>
            ) : (
              <table className="w-full text-left font-mono text-xs">
                <thead className="sticky top-0 border-b border-[#E2E8F0] bg-[#F1F5F9] text-[11px] text-[#64748B]">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Saat</th>
                    <th className="hidden px-3 py-2 font-semibold sm:table-cell">Topic</th>
                    <th className="px-3 py-2 font-semibold">Ham Veri (JSON)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {recentPackets.map((pkt) => (
                    <tr key={pkt.id} className="hover:bg-[#F8FAFC]">
                      <td className="whitespace-nowrap px-3 py-2 text-[#64748B]">
                        {formatTimeClock(pkt.timestamp)}
                      </td>
                      <td className="hidden max-w-[260px] truncate px-3 py-2 text-[#2563EB] sm:table-cell">
                        {pkt.topic}
                      </td>
                      <td className="break-all px-3 py-2 text-[#0F172A]">
                        {pkt.raw}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Always-Visible Compact Bottom Bar */}
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 font-mono text-xs sm:px-6">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setExpanded((v) => !v)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpanded((v) => !v);
            }
          }}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2"
        >
          <span className="shrink-0 font-sans font-medium text-[#64748B]">
            Son Veri:
          </span>
          <code className="truncate rounded bg-[#F1F5F9] px-2 py-0.5 text-[#0F172A]">
            {lastPacket ? lastPacket.raw : '{"masa":1,"radar":0,"ses":0}'}
          </code>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="hidden text-[#64748B] sm:inline">
            {lastPacket ? formatTimeClock(lastPacket.timestamp) : '--:--:--'}
          </span>

          <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-semibold text-[#475569]">
            #{packetCount}
          </span>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-sans text-xs font-semibold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <span>{expanded ? 'Küçült' : 'Büyüt'}</span>
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </footer>
  );
};
