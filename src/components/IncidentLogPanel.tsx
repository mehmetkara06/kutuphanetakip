import React, { useState } from 'react';
import { Check, CheckCircle2 } from 'lucide-react';
import { formatTimeClock, type LibraryEvent } from '../types/library';

interface IncidentLogPanelProps {
  events: LibraryEvent[];
  onResolveEvent: (id: string) => void;
}

export const IncidentLogPanel: React.FC<IncidentLogPanelProps> = ({
  events,
  onResolveEvent,
}) => {
  const [showAll, setShowAll] = useState(false);

  const activeEvents = events.filter((e) => e.requiresAction && !e.resolved);
  const displayed = showAll ? events : activeEvents;

  return (
    <aside className="flex h-full flex-col rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-[#0F172A]">İhbarlar ve Olaylar</h2>
          {activeEvents.length > 0 && (
            <span className="rounded-full bg-[#FFFBEB] px-2 py-0.5 font-mono text-xs font-bold text-[#B45309]">
              {activeEvents.length}
            </span>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setShowAll(false)}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              !showAll
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Aktif
          </button>
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              showAll
                ? 'bg-white text-[#0F172A] shadow-xs'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Tümü
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-4 lg:max-h-[640px]">
        {displayed.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <CheckCircle2 className="h-7 w-7 text-[#10B981]" />
            <p className="mt-2 text-sm font-medium text-[#0F172A]">
              Aktif ihbar bulunmuyor
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Gürültü, mola aşımı ve NFC ihbarları burada görünür.
            </p>
          </div>
        ) : (
          displayed.map((ev) => (
            <div
              key={ev.id}
              className={`rounded-xl border p-3.5 transition ${
                ev.resolved
                  ? 'border-[#E2E8F0] bg-[#F8FAFC] opacity-70'
                  : 'border-[#E2E8F0] bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#0F172A]">
                  Masa {ev.tableId} · {ev.title}
                </span>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  {formatTimeClock(ev.timestamp)}
                </span>
              </div>

              <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                {ev.message}
              </p>

              {ev.requiresAction && (
                <div className="mt-2.5 flex justify-end">
                  {!ev.resolved ? (
                    <button
                      type="button"
                      onClick={() => onResolveEvent(ev.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Çözüldü / Kontrol Edildi</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#10B981]">
                      <Check className="h-3.5 w-3.5" />
                      Kontrol Edildi
                    </span>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
