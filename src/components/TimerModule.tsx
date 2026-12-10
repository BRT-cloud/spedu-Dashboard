import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Hourglass,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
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
    ? '#1F5E43'
    : isWarning
      ? '#B85D19'
      : '#1F5E43';

  const trackColor = isWarning ? '#FAF1E8' : isCompleted ? '#EEF4F0' : '#EAE8E1';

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
      className={`flex h-full min-h-0 flex-col rounded-2xl border bg-[#FDFCFA] p-5 shadow-[0_24px_60px_rgba(24,24,22,0.14)] transition-colors ${
        isWarning
          ? 'border-[#D99B66]'
          : isCompleted
            ? 'border-[#1F5E43]'
            : 'border-[#D4D1C7]'
      }`}
    >
      {/* Module Header */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#DFDDD6] pb-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
              isWarning
                ? 'border-[#E6C7A8] bg-[#FAF1E8] text-[#B85D19]'
                : isCompleted
                  ? 'border-[#C6DDD0] bg-[#EEF4F0] text-[#1F5E43]'
                  : 'border-[#DFDDD6] bg-[#F4F3EE] text-[#181816]'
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
            <h2 className="text-base font-bold leading-tight text-[#181816]">
              시각 타이머
            </h2>
            <p className="text-xs text-[#68665E]">
              Space 시작 및 일시정지
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCustomInput((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              showCustomInput
                ? 'border-[#181816] bg-[#181816] text-[#FDFCFA]'
                : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#68665E] hover:bg-[#F4F3EE] hover:text-[#181816]'
            }`}
            title="직접 시간 입력"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>직접 입력</span>
          </button>
          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] p-1.5 text-[#68665E] transition-colors hover:bg-[#F4F3EE] hover:text-[#181816]"
            aria-label="타이머 창 닫기"
            title="닫기 (Esc)"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Status Notice Banner */}
      {isWarning && (
        <div
          role="status"
          aria-live="polite"
          className="mb-3 flex items-center justify-center gap-2 rounded-xl border border-[#E6C7A8] bg-[#FAF1E8] px-3 py-2 text-sm font-semibold text-[#B85D19]"
        >
          <Hourglass className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>곧 마무리할 시간이에요</span>
        </div>
      )}

      {isCompleted && (
        <div
          role="status"
          aria-live="polite"
          className="mb-3 flex items-center justify-center gap-2 rounded-xl border border-[#C6DDD0] bg-[#EEF4F0] px-3 py-2 text-sm font-semibold text-[#1F5E43]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>시간이 끝났어요. 다음 활동을 준비해요</span>
        </div>
      )}

      {/* Optional Custom Time Inline Form */}
      {showCustomInput && (
        <form
          onSubmit={handleApplyCustom}
          className="mb-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#DFDDD6] bg-[#F4F3EE] px-3 py-2 text-xs"
        >
          <label className="flex items-center gap-1 font-semibold text-[#181816]">
            <input
              type="number"
              min={0}
              max={120}
              value={customMin}
              onChange={(e) => setCustomMin(e.target.value)}
              className="w-14 rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-2 py-1 text-center text-sm font-bold tabular-nums text-[#181816]"
            />
            <span>분</span>
          </label>
          <label className="flex items-center gap-1 font-semibold text-[#181816]">
            <input
              type="number"
              min={0}
              max={59}
              value={customSec}
              onChange={(e) => setCustomSec(e.target.value)}
              className="w-14 rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-2 py-1 text-center text-sm font-bold tabular-nums text-[#181816]"
            />
            <span>초</span>
          </label>
          <button
            type="submit"
            className="rounded-lg bg-[#181816] px-3 py-1.5 text-xs font-semibold text-[#FDFCFA] hover:bg-[#2E2E2B]"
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
            <circle cx={cx} cy={cy} r={outerRadius + 6} fill="#F4F3EE" stroke="#DFDDD6" strokeWidth="1.5" />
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
                  stroke={isMajor ? '#181816' : '#68665E'}
                  strokeWidth={isMajor ? 2 : 1.25}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Center Digital Readout Plate */}
            <circle
              cx={cx}
              cy={cy}
              r={innerRadius}
              fill="#FDFCFA"
              stroke="#DFDDD6"
              strokeWidth="2"
            />
            <text
              x={cx}
              y={cy + 2}
              textAnchor="middle"
              dominantBaseline="central"
              className="tabular-nums font-bold"
              fill={isWarning ? '#B85D19' : isCompleted ? '#1F5E43' : '#181816'}
              fontSize="34"
            >
              {formatMMSS(timer.remainingSeconds)}
            </text>
            <text
              x={cx}
              y={cy + 30}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#68665E"
              fontSize="11"
              fontWeight="600"
            >
              {timer.isRunning ? '진행 중' : isCompleted ? '완료' : '준비됨'}
            </text>
          </svg>
        </div>

        {/* Right Control Column */}
        <div className={`flex min-w-0 flex-1 flex-col justify-center gap-3 ${isFocused ? 'max-w-md' : ''}`}>
          {/* Primary Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleRun}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 font-semibold text-[#FDFCFA] transition-colors ${
                isFocused ? 'py-3.5 text-lg' : 'py-2.5 text-sm xl:text-base'
              } ${
                timer.isRunning
                  ? 'bg-[#B85D19] hover:bg-[#9C4E14]'
                  : 'bg-[#181816] hover:bg-[#2E2E2B]'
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
              className={`inline-flex items-center justify-center gap-1 rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] px-3 font-semibold text-[#181816] transition-colors hover:bg-[#F4F3EE] ${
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
              className={`inline-flex items-center justify-center rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] px-3 text-[#68665E] transition-colors hover:bg-[#F4F3EE] hover:text-[#181816] ${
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
            <p className="mb-1.5 text-xs font-semibold text-[#68665E]">빠른 시간 설정</p>
            <div className="grid grid-cols-3 gap-1.5">
              {PRESET_MINUTES.map((minutes) => {
                const isActive =
                  timer.totalSeconds === minutes * 60 && !timer.isRunning && !isCompleted;
                return (
                  <button
                    key={minutes}
                    type="button"
                    onClick={() => onSelectPreset(minutes)}
                    className={`rounded-xl border px-2 font-semibold tabular-nums transition-colors ${
                      isFocused ? 'py-2.5 text-base' : 'py-1.5 text-xs xl:text-sm'
                    } ${
                      isActive
                        ? 'border-[#1F5E43] bg-[#EEF4F0] text-[#1F5E43]'
                        : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#181816] hover:bg-[#F4F3EE]'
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
