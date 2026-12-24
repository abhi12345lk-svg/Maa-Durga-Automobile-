import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  accent = 'neutral',
  onClick
}) {
  const accentTones = {
    crimson: 'bg-[#fef2f2] text-[#b91c1c] border-[#f5d0d0] dark:bg-red-950/50 dark:text-red-400 dark:border-red-900/60',
    rose: 'bg-[#fef2f2] text-[#b91c1c] border-[#f5d0d0] dark:bg-red-950/50 dark:text-red-400 dark:border-red-900/60',
    emerald: 'bg-[#f0fdf4] text-[#166534] border-[#d1f2dc] dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900/60',
    amber: 'bg-[#fffbeb] text-[#92400e] border-[#f5e1a4] dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900/60',
    neutral: 'bg-[#f4f3ef] text-[#2c2c29] border-[#e6e5e1] dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    blue: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-400 dark:border-blue-900/60',
    purple: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-400 dark:border-purple-900/60',
    cyan: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-400 dark:border-cyan-900/60'
  };

  const toneClass = accentTones[accent] || accentTones.neutral;
  const isPositiveTrend = typeof trend === 'string' && trend.trim().startsWith('+');
  const isNegativeTrend = typeof trend === 'string' && trend.trim().startsWith('-');

  return (
    <div
      className={`glass-card stat-card-inner p-[18px_20px] flex flex-col justify-between rounded-[10px] bg-white dark:bg-[#1e293b] border border-[#e6e5e1] dark:border-slate-700 shadow-xs transition-colors ${onClick ? 'glass-card-interactive' : ''}`}
      onClick={onClick}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <div className="text-[0.76rem] font-medium text-[#7a7872] dark:text-slate-400 tracking-[0.01em] truncate">
            {title}
          </div>
          <div
            className="stat-card-value mt-1.5 text-[1.5rem] font-semibold text-[#171716] dark:text-slate-100 tracking-tight num-tabular leading-tight truncate"
            title={String(value)}
          >
            {value}
          </div>
        </div>

        {Icon && (
          <div
            className={`stat-card-icon-box w-[34px] h-[34px] min-w-[34px] rounded-lg border flex items-center justify-center shrink-0 ${toneClass}`}
          >
            <Icon size={16} strokeWidth={1.85} />
          </div>
        )}
      </div>

      {(subtitle || trend) && (
        <div className="mt-3.5 pt-2.5 border-t border-[#f2f1ed] dark:border-slate-700/70 flex items-center justify-between gap-2 text-[0.74rem] flex-wrap">
          {subtitle && (
            <span className="text-[#7a7872] dark:text-slate-400 font-normal">
              {subtitle}
            </span>
          )}
          {trend && (isPositiveTrend || isNegativeTrend ? (
            <span
              className={`inline-flex items-center gap-0.5 font-semibold px-1.5 py-0.5 rounded num-tabular ${
                isPositiveTrend
                  ? 'text-[#166534] bg-[#f0fdf4] dark:text-emerald-300 dark:bg-emerald-950/60'
                  : 'text-[#991b1b] bg-[#fef2f2] dark:text-red-300 dark:bg-red-950/60'
              }`}
            >
              {isPositiveTrend ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
              {trend}
            </span>
          ) : (
            <span className="text-[#8a8882] dark:text-slate-400 font-medium text-[0.72rem]">
              {trend}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
