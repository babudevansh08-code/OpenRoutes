import React from 'react';

const TONES = {
  // Exact 7 Atlas Editorial Logistics KPI palettes
  apricot: {
    bg: '#fff4ed',
    border: '#fdba8c',
    stripe: '#ea580c',
    chipBg: '#ffedd5',
    chipText: '#c2410c',
    label: '#7c2d12',
  },
  iris: {
    bg: '#f4f2ff',
    border: '#c4b5fd',
    stripe: '#6d28d9',
    chipBg: '#ede9fe',
    chipText: '#5b21b6',
    label: '#4c1d95',
  },
  sky: {
    bg: '#eff6ff',
    border: '#93c5fd',
    stripe: '#1d4ed8',
    chipBg: '#dbeafe',
    chipText: '#1e40af',
    label: '#1e3a8a',
  },
  seafoam: {
    bg: '#edfaf8',
    border: '#5eead4',
    stripe: '#0f766e',
    chipBg: '#ccfbf1',
    chipText: '#0f766e',
    label: '#115e59',
  },
  mint: {
    bg: '#ecfdf5',
    border: '#6ee7b7',
    stripe: '#059669',
    chipBg: '#d1fae5',
    chipText: '#047857',
    label: '#065f46',
  },
  butter: {
    bg: '#fffbeb',
    border: '#fcd34d',
    stripe: '#d97706',
    chipBg: '#fef3c7',
    chipText: '#b45309',
    label: '#92400e',
  },
  rose: {
    bg: '#fff1f2',
    border: '#fda4af',
    stripe: '#e11d48',
    chipBg: '#ffe4e6',
    chipText: '#be123c',
    label: '#9f1239',
  },
  // Friendly aliases for secondary pages
  teal: {
    bg: '#edfaf8',
    border: '#5eead4',
    stripe: '#0f766e',
    chipBg: '#ccfbf1',
    chipText: '#0f766e',
    label: '#115e59',
  },
  indigo: {
    bg: '#f4f2ff',
    border: '#c4b5fd',
    stripe: '#6d28d9',
    chipBg: '#ede9fe',
    chipText: '#5b21b6',
    label: '#4c1d95',
  },
  emerald: {
    bg: '#ecfdf5',
    border: '#6ee7b7',
    stripe: '#059669',
    chipBg: '#d1fae5',
    chipText: '#047857',
    label: '#065f46',
  },
  amber: {
    bg: '#fffbeb',
    border: '#fcd34d',
    stripe: '#d97706',
    chipBg: '#fef3c7',
    chipText: '#b45309',
    label: '#92400e',
  },
  blue: {
    bg: '#eff6ff',
    border: '#93c5fd',
    stripe: '#1d4ed8',
    chipBg: '#dbeafe',
    chipText: '#1e40af',
    label: '#1e3a8a',
  },
};

export default function MetricCard({ title, value, subtitle, tone = 'seafoam', badge }) {
  const s = TONES[tone] || TONES.seafoam;
  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card"
      style={{
        backgroundColor: s.bg,
        borderColor: s.border,
      }}
    >
      {/* Colored top-border accent stripe */}
      <span
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: s.stripe }}
        aria-hidden="true"
      />
      <div className="flex items-start justify-between gap-2 pt-0.5">
        <p
          className="text-[11px] font-bold uppercase tracking-wider"
          style={{ color: s.label }}
        >
          {title}
        </p>
        {badge ? (
          <span
            className="text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums"
            style={{ backgroundColor: s.chipBg, color: s.chipText }}
          >
            {badge}
          </span>
        ) : null}
      </div>
      <p className="text-2xl font-extrabold tabular-nums mt-2 text-[#102327]">{value}</p>
      {subtitle ? (
        <p className="text-xs text-[#516669] mt-1 truncate font-medium">{subtitle}</p>
      ) : null}
    </div>
  );
}
