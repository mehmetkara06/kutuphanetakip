import React, { useMemo } from 'react';
import type { TableState } from '../types/library';

interface NoiseControlPanelProps {
  tables: TableState[];
  selectedTableId: number;
  onSelectTable: (id: number) => void;
  noiseThreshold: number;
  onThresholdChange: (value: number) => void;
  now: number;
}

const THRESHOLD_MIN = 100;
const THRESHOLD_MAX = 2500;

export const NoiseControlPanel: React.FC<NoiseControlPanelProps> = ({
  tables,
  selectedTableId,
  onSelectTable,
  noiseThreshold,
  onThresholdChange,
  now,
}) => {
  const selectedTable =
    tables.find((t) => t.id === selectedTableId) ?? tables[0];

  const isExceeding = selectedTable.ses >= noiseThreshold;

  const windowMs = 60_000;
  const windowStart = now - windowMs;

  const samples = useMemo(() => {
    return selectedTable.soundHistory.filter((s) => s.timestamp >= windowStart);
  }, [selectedTable.soundHistory, windowStart]);

  const peak = useMemo(() => {
    let maxVal = selectedTable.ses;
    for (const s of samples) {
      if (s.ses > maxVal) maxVal = s.ses;
    }
    return maxVal;
  }, [samples, selectedTable.ses]);

  const width = 680;
  const height = 180;
  const pad = { top: 16, right: 16, bottom: 24, left: 44 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const yMax = Math.max(
    1200,
    Math.ceil((Math.max(noiseThreshold, peak) * 1.2) / 200) * 200
  );

  const toX = (ts: number) => {
    const ratio = Math.max(0, Math.min(1, (ts - windowStart) / windowMs));
    return pad.left + ratio * innerW;
  };

  const toY = (val: number) => {
    const ratio = Math.max(0, Math.min(1, val / yMax));
    return pad.top + innerH - ratio * innerH;
  };

  const points = samples.map((s) => ({
    x: toX(s.timestamp),
    y: toY(s.ses),
    over: s.ses >= noiseThreshold,
  }));

  const linePath =
    points.length > 1
      ? points
          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')
      : '';

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} Z`
      : '';

  const thresholdY = toY(noiseThreshold);
  const sliderFillPercent =
    ((noiseThreshold - THRESHOLD_MIN) / (THRESHOLD_MAX - THRESHOLD_MIN)) * 100;

  const yTicks = [0, 0.5, 1].map((r) => Math.round(yMax * r));

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Gürültü Eşiği ve Son 60 Saniye
          </h2>
          <p className="text-xs text-[#64748B]">
            {selectedTable.label} · Anlık Ses:{' '}
            <strong
              className={`font-mono ${
                isExceeding ? 'text-[#D97706]' : 'text-[#0F172A]'
              }`}
            >
              {selectedTable.ses}
            </strong>
            {isExceeding && (
              <span className="ml-2 rounded bg-[#FFFBEB] px-1.5 py-0.5 text-[11px] font-semibold text-[#B45309]">
                Eşik Aşıldı
              </span>
            )}
          </p>
        </div>

        <select
          value={selectedTable.id}
          onChange={(e) => onSelectTable(Number(e.target.value))}
          className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
        >
          {tables.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Simple Threshold Slider */}
      <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="noise-threshold-slider" className="font-medium text-[#334155]">
            Gürültü Uyarı Eşiği
          </label>
          <span className="font-mono font-bold text-[#2563EB]">{noiseThreshold}</span>
        </div>
        <input
          id="noise-threshold-slider"
          type="range"
          min={THRESHOLD_MIN}
          max={THRESHOLD_MAX}
          step={10}
          value={noiseThreshold}
          onChange={(e) => onThresholdChange(Number(e.target.value))}
          className="noise-slider mt-2.5 w-full"
          style={{
            background: `linear-gradient(to right, #2563EB 0%, #2563EB ${sliderFillPercent}%, #CBD5E1 ${sliderFillPercent}%, #CBD5E1 100%)`,
            borderRadius: '9999px',
            height: '6px',
          }}
        />
        <div className="mt-1.5 flex justify-between font-mono text-[10px] text-[#94A3B8]">
          <span>100</span>
          <span>800</span>
          <span>2500</span>
        </div>
      </div>

      {/* Clean 60s Line Chart */}
      <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[175px] w-full select-none">
          <defs>
            <linearGradient id="lightSoundArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = toY(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {[
            { label: '-60 sn', x: pad.left, anchor: 'start' as const },
            { label: '-30 sn', x: pad.left + innerW / 2, anchor: 'middle' as const },
            { label: 'Şimdi', x: width - pad.right, anchor: 'end' as const },
          ].map((t) => (
            <text
              key={t.label}
              x={t.x}
              y={height - 6}
              textAnchor={t.anchor}
              fill="#94A3B8"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              {t.label}
            </text>
          ))}

          {/* Threshold Line */}
          <line
            x1={pad.left}
            y1={thresholdY}
            x2={width - pad.right}
            y2={thresholdY}
            stroke="#F59E0B"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />

          {/* Line + Area */}
          {points.length > 1 ? (
            <>
              <path d={areaPath} fill="url(#lightSoundArea)" />
              <path
                d={linePath}
                fill="none"
                stroke="#2563EB"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          ) : points.length === 1 ? (
            <circle cx={points[0].x} cy={points[0].y} r="3.5" fill="#2563EB" />
          ) : (
            <text
              x={pad.left + innerW / 2}
              y={pad.top + innerH / 2}
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="12"
            >
              Veri bekleniyor...
            </text>
          )}
        </svg>
      </div>
    </section>
  );
};
