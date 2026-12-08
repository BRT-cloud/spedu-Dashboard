import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Hourglass,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { TimerState } from '../types/pbs';

interface TimerModuleProps {
  timer: TimerState;
  isFocused: boolean;
  onToggleFocus: () => void;
  onToggleRun: () => void;
  onReset: () => void;
  onSelectPreset: (minutes: number) => void;
  onSetCustomTime: (totalSeconds: number) => void;
  onExtendOneMinute: () => void;
}

const PRESET_MINUTES = [1, 3, 5, 10, 15, 20];

function formatMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function buildClockwiseSectorPath(
  cx: number,
  cy: number,
  radius: number,
  remainingRatio: number
): string {
  const ratio = Math.min(1, Math.max(0, remainingRatio));
  if (ratio <= 0) return '';

  // Sweeps clockwise from elapsed angle to 12 o'clock so the wedge shrinks clockwise
  const elapsedDeg = (1 - ratio) * 360;
  const startRad = ((elapsedDeg - 90) * Math.PI) / 180;
  const startX = cx + radius * Math.cos(startRad);
  const startY = cy + radius * Math.sin(startRad);
  const endX = cx;
  const endY = cy - radius;
  const largeArcFlag = ratio > 0.5 ? 1 : 0;

  return `M ${cx} ${cy} L ${startX.toFixed(3)} ${startY.toFixed(3)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX.toFixed(3)} ${endY.toFixed(3)} Z`;
}

export const TimerModule: React.FC<TimerModuleProps> = ({
  timer,
  isFocused,
  onToggleFocus,
  onToggleRun,
  onReset,
  onSelectPreset,
  onSetCustomTime,
  onExtendOneMinute,
}) => {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customMin, setCustomMin] = useState('5');
  const [customSec, setCustomSec] = useState('0');

  const ratio =
    timer.totalSeconds > 0
      ? Math.min(1, Math.max(0, timer.remainingSeconds / timer.totalSeconds))
      : 0;

  const warningThreshold = Math.min(60, timer.totalSeconds * timer.warningRatio);
  const isWarning =
    !timer.isCompleted && timer.remainingSeconds > 0 && timer.remainingSeconds <= warningThreshold;
  const isCompleted = timer.isCompleted || (timer.remainingSeconds === 0 && timer.totalSeconds > 0);

  const sectorColor = isCompleted
    ? '#059669'
    : isWarning
      ? '#D97706'
      : '#0284C7';

  const trackColor = isWarning ? '#FEF3C7' : isCompleted ? '#D1FAE5' : '#E2E8F0';

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(0, Math.min(120, parseInt(customMin || '0', 10) || 0));
    const secs = Math.max(0, Math.min(59, parseInt(customSec || '0', 10) || 0));
    const total = mins * 60 + secs;
    if (total >= 10) {
      onSetCustomTime(total);
      setShowCustomInput(false);
    }
  };

  const cx = 110;
  const cy = 110;
  const outerRadius = 94;
  const innerRadius = 56;
  const tickMarks = Array.from({ length: 12 }, (_, idx) => idx * 30);

  return (
    <section
      aria-label="시각적 카운트다운 타이머"
      className={`pixel-panel flex h-full min-h-0 flex-col bg-[#FFFDF8]/95 p-3.5 transition-colors ${
        isWarning
          ? 'border-amber-600'
          : isCompleted
            ? 'border-emerald-700'
            : ''
      }`}
    >
      {/* Module Header */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-xl ${
              isWarning
                ? 'bg-amber-100 text-amber-700'
                : isCompleted
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-sky-100 text-sky-700'
            }`}
          >
            {isWarning ? (
              <Hourglass className="h-4 w-4" aria-hidden="true" />
            ) : isCompleted ? (
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Clock className="h-4 w-4" aria-hidden="true" />
            )}
          </div>
          <div>
            <h2 className="text-base font-bold leading-tight text-slate-900">
              시각 타이머
            </h2>
            <p className="text-xs text-slate-500">
              Space 시작·일시정지
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCustomInput((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
              showCustomInput
                ? 'border-sky-300 bg-sky-50 text-sky-800'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
            title="직접 시간 입력"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>직접 입력</span>
          </button>
          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label={isFocused ? '타이머 확대 닫기' : '타이머 집중 확대'}
            title={isFocused ? '4분할로 돌아가기' : '집중 확대 보기'}
          >
            {isFocused ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Status Notice Banner */}
      {isWarning && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 flex items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-900"
        >
          <Hourglass className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>곧 마무리할 시간이에요</span>
        </div>
      )}

      {isCompleted && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 flex items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-sm font-bold text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>시간이 끝났어요! 다음 활동을 준비해요</span>
        </div>
      )}

      {/* Optional Custom Time Inline Form */}
      {showCustomInput && (
        <form
          onSubmit={handleApplyCustom}
          className="mb-2 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs"
        >
          <label className="flex items-center gap-1 font-semibold text-slate-700">
            <input
              type="number"
              min={0}
              max={120}
              value={customMin}
              onChange={(e) => setCustomMin(e.target.value)}
              className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-sm font-bold tabular-nums text-slate-900"
            />
            <span>분</span>
          </label>
          <label className="flex items-center gap-1 font-semibold text-slate-700">
            <input
              type="number"
              min={0}
              max={59}
              value={customSec}
              onChange={(e) => setCustomSec(e.target.value)}
              className="w-14 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-sm font-bold tabular-nums text-slate-900"
            />
            <span>초</span>
          </label>
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
          >
            적용
          </button>
        </form>
      )}

      {/* Main Content: SVG Time-Timer + Controls */}
      <div
        className={`flex min-h-0 flex-1 items-center justify-center gap-4 ${
          isFocused ? 'flex-col md:flex-row md:gap-10' : 'flex-row'
        }`}
      >
        {/* Pure SVG Time-Timer Pie */}
        <div
          className={`relative flex shrink-0 items-center justify-center ${
            isFocused ? 'h-64 w-64 sm:h-80 sm:w-80' : 'h-40 w-40 xl:h-48 xl:w-48'
          }`}
        >
          <svg
            viewBox="0 0 220 220"
            className="h-full w-full"
            role="img"
            aria-label={`남은 시간 ${formatMMSS(timer.remainingSeconds)}`}
          >
            {/* Outer subtle frame */}
            <circle cx={cx} cy={cy} r={outerRadius + 6} fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="2" />
            {/* Background track */}
            <circle cx={cx} cy={cy} r={outerRadius} fill={trackColor} />

            {/* Remaining Time Sector */}
            {ratio >= 0.999 ? (
              <circle cx={cx} cy={cy} r={outerRadius} fill={sectorColor} opacity={0.92} />
            ) : ratio > 0 ? (
              <path
                d={buildClockwiseSectorPath(cx, cy, outerRadius, ratio)}
                fill={sectorColor}
                opacity={0.92}
              />
            ) : null}

            {/* 12 Clock Tick Marks */}
            {tickMarks.map((deg) => {
              const rad = ((deg - 90) * Math.PI) / 180;
              const isMajor = deg % 90 === 0;
              const r1 = outerRadius - (isMajor ? 10 : 6);
              const r2 = outerRadius;
              return (
                <line
                  key={deg}
                  x1={cx + r1 * Math.cos(rad)}
                  y1={cy + r1 * Math.sin(rad)}
                  x2={cx + r2 * Math.cos(rad)}
                  y2={cy + r2 * Math.sin(rad)}
                  stroke={isMajor ? '#334155' : '#64748B'}
                  strokeWidth={isMajor ? 2.5 : 1.5}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Center Digital Readout Plate */}
            <circle
              cx={cx}
              cy={cy}
              r={innerRadius}
              fill="#FFFDF8"
              stroke="#E2E8F0"
              strokeWidth="2.5"
            />
            <text
              x={cx}
              y={cy + 2}
              textAnchor="middle"
              dominantBaseline="central"
              className="tabular-nums font-extrabold"
              fill={isWarning ? '#B45309' : isCompleted ? '#047857' : '#0F172A'}
              fontSize="34"
            >
              {formatMMSS(timer.remainingSeconds)}
            </text>
            <text
              x={cx}
              y={cy + 30}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#64748B"
              fontSize="11"
              fontWeight="600"
            >
              {timer.isRunning ? '진행 중' : isCompleted ? '완료' : '준비됨'}
            </text>
          </svg>
        </div>

        {/* Right Control Column */}
        <div className={`flex min-w-0 flex-1 flex-col justify-center gap-2.5 ${isFocused ? 'max-w-md' : ''}`}>
          {/* Primary Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleRun}
              className={`pixel-btn flex flex-1 items-center justify-center gap-2 border-slate-900 px-4 font-bold text-white ${
                isFocused ? 'py-3.5 text-lg' : 'py-2.5 text-sm xl:text-base'
              } ${
                timer.isRunning
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-sky-600 hover:bg-sky-700'
              }`}
            >
              {timer.isRunning ? (
                <>
                  <Pause className="h-5 w-5" aria-hidden="true" />
                  <span>일시정지</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5" aria-hidden="true" />
                  <span>{isCompleted ? '다시 시작' : '시작'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onExtendOneMinute}
              className={`pixel-btn inline-flex items-center justify-center gap-1 border-slate-300 bg-white px-3 font-bold text-slate-700 hover:bg-slate-100 ${
                isFocused ? 'py-3.5 text-base' : 'py-2.5 text-sm'
              }`}
              title="1분 연장"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">1분</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              className={`inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 ${
                isFocused ? 'py-3.5' : 'py-2.5'
              }`}
              aria-label="타이머 초기화"
              title="초기화"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Preset Grid */}
          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-500">빠른 시간 설정</p>
            <div className="grid grid-cols-3 gap-1.5">
              {PRESET_MINUTES.map((minutes) => {
                const isActive =
                  timer.totalSeconds === minutes * 60 && !timer.isRunning && !isCompleted;
                return (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => onSelectPreset(minutes)}
                    className={`pixel-btn px-2 font-bold tabular-nums ${
                      isFocused ? 'py-2.5 text-base' : 'py-1.5 text-xs xl:text-sm'
                    } ${
                      isActive
                        ? 'border-sky-600 bg-sky-50 text-sky-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {minutes}분
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
