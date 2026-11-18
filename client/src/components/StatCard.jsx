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
    crimson: { bg: '#fef2f2', color: '#b91c1c', border: '#f5d0d0' },
    rose: { bg: '#fef2f2', color: '#b91c1c', border: '#f5d0d0' },
    emerald: { bg: '#f0fdf4', color: '#166534', border: '#d1f2dc' },
    amber: { bg: '#fffbeb', color: '#92400e', border: '#f5e1a4' },
    neutral: { bg: '#f4f3ef', color: '#2c2c29', border: '#e6e5e1' },
    blue: { bg: '#f4f3ef', color: '#2c2c29', border: '#e6e5e1' },
    purple: { bg: '#f4f3ef', color: '#2c2c29', border: '#e6e5e1' },
    cyan: { bg: '#f4f3ef', color: '#2c2c29', border: '#e6e5e1' }
  };

  const tone = accentTones[accent] || accentTones.neutral;
  const isPositiveTrend = typeof trend === 'string' && trend.trim().startsWith('+');
  const isNegativeTrend = typeof trend === 'string' && trend.trim().startsWith('-');

  return (
    <div
      className={`glass-card stat-card-inner ${onClick ? 'glass-card-interactive' : ''}`}
      onClick={onClick}
      style={{
        padding: '18px 20px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderRadius: '10px',
        background: '#ffffff',
        border: '1px solid #e6e5e1',
        boxShadow: '0 1px 2px rgba(20, 20, 19, 0.03)',
        transition: 'border-color 0.15s ease, box-shadow 0.15s ease'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ minWidth: 0, flex: 1, overflow: 'hidden' }}>
          <div style={{
            fontSize: '0.76rem',
            fontWeight: 500,
            color: '#7a7872',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis'
          }}>
            {title}
          </div>
          <div
            className="stat-card-value"
            style={{
              marginTop: '6px',
              fontSize: '1.5rem',
              fontWeight: 600,
              color: '#171716',
              letterSpacing: '-0.025em',
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1.2,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
            title={String(value)}
          >
            {value}
          </div>
        </div>

        {Icon && (
          <div
            className="stat-card-icon-box"
            style={{
              width: '34px',
              height: '34px',
              minWidth: '34px',
              borderRadius: '8px',
              background: tone.bg,
              border: `1px solid ${tone.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: tone.color,
              flexShrink: 0
            }}
          >
            <Icon size={16} strokeWidth={1.85} />
          </div>
        )}
      </div>

      {(subtitle || trend) && (
        <div style={{
          marginTop: '14px',
          paddingTop: '10px',
          borderTop: '1px solid #f2f1ed',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          fontSize: '0.74rem',
          flexWrap: 'wrap'
        }}>
          {subtitle && (
            <span style={{ color: '#7a7872', fontWeight: 400 }}>
              {subtitle}
            </span>
          )}
          {trend && (isPositiveTrend || isNegativeTrend ? (
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '2px',
              fontWeight: 600,
              color: isPositiveTrend ? '#166534' : '#991b1b',
              background: isPositiveTrend ? '#f0fdf4' : '#fef2f2',
              padding: '2px 6px',
              borderRadius: '4px',
              fontVariantNumeric: 'tabular-nums'
            }}>
              {isPositiveTrend ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
              {trend}
            </span>
          ) : (
            <span style={{ color: '#8a8882', fontWeight: 500, fontSize: '0.72rem' }}>
              {trend}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
