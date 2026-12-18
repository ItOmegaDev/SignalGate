import React, { useEffect, useRef, useState } from 'react';
import { TelemetryMetrics } from '../types';

interface SignalScopeProps {
  telemetry: TelemetryMetrics;
  language: 'ua' | 'en';
}

const SAMPLE_COUNT = 48;
const VIEW_W = 240;
const VIEW_H = 72;
const PAD_Y = 8;

/**
 * Live oscilloscope of the real RPS telemetry stream.
 * Samples once per second into a fixed ring buffer; never invents data.
 */
export const SignalScope: React.FC<SignalScopeProps> = ({ telemetry, language }) => {
  const [history, setHistory] = useState<number[]>(() => Array(SAMPLE_COUNT).fill(0));
  const latestRps = useRef(telemetry.currentRps);
  latestRps.current = telemetry.currentRps;

  useEffect(() => {
    const id = setInterval(() => {
      setHistory((prev) => [...prev.slice(1), latestRps.current]);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const maxValue = Math.max(10, ...history);
  const points = history
    .map((value, index) => {
      const x = (index / (SAMPLE_COUNT - 1)) * VIEW_W;
      const ratio = Math.min(1, Math.max(0, value / maxValue));
      const y = VIEW_H - PAD_Y - ratio * (VIEW_H - PAD_Y * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const lastY = (() => {
    const last = history[history.length - 1];
    const ratio = Math.min(1, Math.max(0, last / maxValue));
    return VIEW_H - PAD_Y - ratio * (VIEW_H - PAD_Y * 2);
  })();

  return (
    <div className="border border-[var(--line)] bg-[var(--paper)]/70 p-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="micro">
          {language === 'ua' ? 'SIGNAL / RPS 60S' : 'SIGNAL / RPS 60S'}
        </span>
        <span className="font-[var(--mono)] text-[10px] text-[var(--muted)] tabular-nums">
          <span className="text-[var(--signal)]">{telemetry.currentRps}</span> rps
          <span className="mx-1.5 text-[var(--faint)]">/</span>
          max {maxValue}
        </span>
      </div>
      <div className="scope-screen bg-[var(--bg)] border border-[var(--line)]/60 h-[84px]">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="none"
          className="w-full h-full block"
          role="img"
          aria-label={language === 'ua' ? 'Графік RPS у реальному часі' : 'Live RPS trace'}
        >
          {/* Instrument graticule: 4 horizontal, 6 vertical */}
          {[0.25, 0.5, 0.75].map((r) => (
            <line
              key={`h${r}`}
              x1="0"
              x2={VIEW_W}
              y1={VIEW_H * r}
              y2={VIEW_H * r}
              stroke="var(--line)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {[1, 2, 3, 4, 5].map((c) => (
            <line
              key={`v${c}`}
              x1={(VIEW_W / 6) * c}
              x2={(VIEW_W / 6) * c}
              y1="0"
              y2={VIEW_H}
              stroke="var(--line)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <line
            x1="0"
            x2={VIEW_W}
            y1={VIEW_H - PAD_Y}
            y2={VIEW_H - PAD_Y}
            stroke="var(--line-strong)"
            strokeWidth="1"
            strokeDasharray="2 3"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            className="scope-trace"
            points={points}
            fill="none"
            stroke="var(--signal)"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          {/* Current sample head */}
          <rect
            x={VIEW_W - 2}
            y={lastY - 2}
            width="4"
            height="4"
            fill="var(--signal)"
          />
        </svg>
        <div className="scope-sweep" aria-hidden="true" />
      </div>
      <div className="flex justify-between mt-1.5 font-[var(--mono)] text-[10px] uppercase tracking-wider text-[var(--faint)]">
        <span>-60s</span>
        <span>p95 {telemetry.p95LatencyMs} ms</span>
        <span>now</span>
      </div>
    </div>
  );
};
