import React from 'react';
import { Clock } from 'lucide-react';
import {
  STATUS_META,
  computeTableStatus,
  formatCountdown,
  type TableState,
} from '../types/library';

interface TableGridProps {
  tables: TableState[];
  selectedTableId: number;
  noiseThreshold: number;
  now: number;
  onSelectTable: (tableId: number) => void;
}

export const TableGrid: React.FC<TableGridProps> = ({
  tables,
  selectedTableId,
  noiseThreshold,
  now,
  onSelectTable,
}) => {
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-[#0F172A]">Masalar</h2>

        <div className="flex items-center gap-4 text-xs text-[#64748B]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" /> Boş
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#EF4444]" /> Dolu
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#3B82F6]" /> Molada
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Gürültülü
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {tables.map((table) => {
          const status = computeTableStatus(table, noiseThreshold);
          const meta = STATUS_META[status];
          const isSelected = table.id === selectedTableId;
          const isNoiseAlert = status === 'noise_alert';

          const maxScale = Math.max(noiseThreshold * 1.4, 1200);
          const soundPercent = Math.min(100, Math.round((table.ses / maxScale) * 100));

          const remainingBreakMs =
            table.isOnBreak && table.breakEndsAt ? table.breakEndsAt - now : null;
          const isBreakOvertime = remainingBreakMs !== null && remainingBreakMs <= 0;

          return (
            <button
              key={table.id}
              type="button"
              onClick={() => onSelectTable(table.id)}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                isNoiseAlert
                  ? 'border-[#F59E0B] bg-[#FFFBEB]/60'
                  : isSelected
                  ? 'border-[#2563EB] bg-[#F8FAFC] ring-2 ring-[#2563EB]/15'
                  : 'border-[#E2E8F0] bg-[#F8FAFC]/60 hover:border-[#CBD5E1] hover:bg-white'
              }`}
            >
              {/* Top: Masa No + Status */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold text-[#0F172A]">
                    {table.label}
                  </span>
                  {table.hasLiveSignal && (
                    <span
                      className="h-2 w-2 rounded-full bg-[#10B981]"
                      title="Canlı sensör verisi alınıyor"
                    />
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.bgSoft} ${meta.borderSoft} ${meta.textClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                  {meta.label}
                </span>
              </div>

              {/* Metrics: Radar + Sound */}
              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748B]">Radar</span>
                  <span className="font-mono font-semibold text-[#0F172A]">
                    {table.radar} ({table.radar === 1 ? 'Hareket Var' : 'Boş'})
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">Ses</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        isNoiseAlert ? 'text-[#D97706]' : 'text-[#0F172A]'
                      }`}
                    >
                      {table.ses}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${soundPercent}%`,
                        backgroundColor: isNoiseAlert ? '#F59E0B' : '#2563EB',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Break Countdown (only visible when on break) */}
              {remainingBreakMs !== null && (
                <div
                  className={`mt-3 flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                    isBreakOvertime
                      ? 'bg-[#FEF2F2] text-[#B91C1C]'
                      : 'bg-[#EFF6FF] text-[#1D4ED8]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    {isBreakOvertime
                      ? `Süre Aşıldı (${formatCountdown(remainingBreakMs)})`
                      : `Mola ${formatCountdown(remainingBreakMs)}`}
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};
