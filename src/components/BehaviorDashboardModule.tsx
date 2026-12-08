import React, { useMemo, useState } from 'react';
import {
  Award,
  Gift,
  Maximize2,
  Minimize2,
  Plus,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { BEHAVIOR_COLOR_STYLES, GROUP_META } from '../data/presets';
import { BehaviorMode, BehaviorState } from '../types/pbs';
import { getBehaviorDisplayCounts } from '../utils/export';

interface BehaviorDashboardModuleProps {
  behavior: BehaviorState;
  selectedGroupId: string;
  isFocused: boolean;
  hideFocusToggle?: boolean;
  onToggleFocus: () => void;
  onChangeMode: (mode: BehaviorMode) => void;
  onSelectGroup: (groupId: string) => void;
  onRecordBehavior: (target: 'class' | string, behaviorId: string) => void;
  onUndo: () => void;
}

export const BehaviorDashboardModule: React.FC<BehaviorDashboardModuleProps> = ({
  behavior,
  selectedGroupId,
  isFocused,
  hideFocusToggle = false,
  onToggleFocus,
  onChangeMode,
  onSelectGroup,
  onRecordBehavior,
  onUndo,
}) => {
  const [rewardDismissed, setRewardDismissed] = useState(false);

  const displayCounts = useMemo(() => getBehaviorDisplayCounts(behavior), [behavior]);

  const totalCount = useMemo(
    () => Object.values(displayCounts).reduce((acc, n) => acc + n, 0),
    [displayCounts]
  );

  const goalRatio =
    behavior.dailyGoal > 0 ? Math.min(1, totalCount / behavior.dailyGoal) : 0;
  const goalPercent = Math.round(goalRatio * 100);
  const isGoalReached = totalCount >= behavior.dailyGoal && behavior.dailyGoal > 0;

  const activeGroups = useMemo(
    () => GROUP_META.slice(0, Math.max(2, Math.min(6, behavior.groupCount))),
    [behavior.groupCount]
  );

  const groupTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const group of activeGroups) {
      const map = behavior.groupCounts[group.id] ?? {};
      totals[group.id] = behavior.behaviors.reduce((sum, b) => sum + (map[b.id] ?? 0), 0);
    }
    return totals;
  }, [activeGroups, behavior.behaviors, behavior.groupCounts]);

  const topStrength = useMemo(() => {
    let best = behavior.behaviors[0] ?? null;
    let bestCount = -1;
    for (const beh of behavior.behaviors) {
      const c = displayCounts[beh.id] ?? 0;
      if (c > bestCount) {
        bestCount = c;
        best = beh;
      }
    }
    return bestCount > 0 ? { item: best, count: bestCount } : null;
  }, [behavior.behaviors, displayCounts]);

  // SVG Star-Jar fill geometry
  const jarInnerTop = 24;
  const jarInnerHeight = 68;
  const fillHeight = Math.round(jarInnerHeight * goalRatio);
  const fillY = jarInnerTop + (jarInnerHeight - fillHeight);

  const activeTarget = behavior.mode === 'class' ? 'class' : selectedGroupId;
  const selectedGroupMeta =
    activeGroups.find((g) => g.id === selectedGroupId) ?? activeGroups[0];

  const primaryBehaviorId = behavior.behaviors[0]?.id ?? '';

  return (
    <section
      aria-label="기대행동 실시간 대시보드"
      className="pixel-panel flex h-full min-h-0 flex-col bg-[#FFFDF8]/90 p-3.5"
    >
      {/* Header */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              className={`font-bold leading-tight text-slate-900 ${
                isFocused ? 'text-xl sm:text-2xl' : 'text-base'
              }`}
            >
              긍정 기대행동
            </h2>
            <p className={`${isFocused ? 'text-xs sm:text-sm' : 'text-xs'} text-slate-500`}>
              단축키 1~{behavior.behaviors.length} 칭찬 · Z 되돌리기
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Class / Group Mode Tabs */}
          <div
            role="tablist"
            aria-label="기록 단위 선택"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={behavior.mode === 'class'}
              onClick={() => onChangeMode('class')}
              className={`rounded-md px-2.5 py-1 transition-colors ${
                behavior.mode === 'class'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              우리 반 전체
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={behavior.mode === 'group'}
              onClick={() => onChangeMode('group')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
                behavior.mode === 'group'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>모둠별</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onUndo}
            disabled={behavior.undoStack.length === 0}
            className="pixel-btn inline-flex items-center gap-1 border-slate-300 bg-white px-2 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
            title="최근 기록 되돌리기 (Z)"
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">{behavior.undoStack.length}</span>
          </button>

          {!hideFocusToggle && (
            <button
              type="button"
              onClick={onToggleFocus}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              aria-label={isFocused ? '기대행동 대시보드 확대 닫기' : '기대행동 대시보드 집중 확대'}
              title={isFocused ? '4분할로 돌아가기' : '집중 확대 보기'}
            >
              {isFocused ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Calm Celebration Banner when Goal 100% Reached */}
      {isGoalReached && !rewardDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-amber-950"
        >
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="text-sm font-extrabold leading-snug">
              <span>목표 달성 축하해요! </span>
              <span className="text-amber-800">{behavior.rewardText}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setRewardDismissed(true)}
            className="rounded-lg p-1 text-amber-700 hover:bg-amber-100"
            aria-label="보상 배너 닫기"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Main Scrollable Content Area */}
      <div className="pbs-scroll flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5">
        {/* Top Row: SVG Star Jar Goal Gauge + Group Selector (when group mode) */}
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 sm:flex-row sm:items-center">
          {/* Pure SVG Star Jar */}
          <div className="flex items-center gap-3">
            <svg
              viewBox="0 0 80 100"
              className={`shrink-0 ${isFocused ? 'h-24 w-20' : 'h-16 w-14'}`}
              role="img"
              aria-label={`오늘 목표 ${behavior.dailyGoal}회 중 ${totalCount}회 달성 (${goalPercent}%)`}
            >
              <defs>
                <clipPath id="pbs-jar-clip">
                  <rect x="14" y="24" width="52" height="68" rx="12" />
                </clipPath>
              </defs>
              {/* Jar Lid */}
              <rect x="22" y="10" width="36" height="10" rx="4" fill="#94A3B8" />
              <rect x="26" y="20" width="28" height="4" fill="#CBD5E1" />
              {/* Jar Body */}
              <rect
                x="14"
                y="24"
                width="52"
                height="68"
                rx="12"
                fill="#FFFFFF"
                stroke="#94A3B8"
                strokeWidth="2.5"
              />
              {/* Liquid/Star Fill */}
              <g clipPath="url(#pbs-jar-clip)">
                <rect
                  x="14"
                  y={fillY}
                  width="52"
                  height={fillHeight}
                  fill={isGoalReached ? '#F59E0B' : '#38BDF8'}
                  opacity="0.35"
                />
                <rect
                  x="14"
                  y={fillY}
                  width="52"
                  height="3"
                  fill={isGoalReached ? '#D97706' : '#0284C7'}
                />
                {/* Decorative Calm Stars inside filled area */}
                {goalRatio >= 0.2 && (
                  <text x="27" y="83" fontSize="13" textAnchor="middle">
                    ⭐
                  </text>
                )}
                {goalRatio >= 0.45 && (
                  <text x="51" y="79" fontSize="13" textAnchor="middle">
                    ⭐
                  </text>
                )}
                {goalRatio >= 0.7 && (
                  <text x="38" y="62" fontSize="14" textAnchor="middle">
                    ⭐
                  </text>
                )}
                {goalRatio >= 0.95 && (
                  <text x="40" y="42" fontSize="14" textAnchor="middle">
                    🌟
                  </text>
                )}
              </g>
            </svg>

            <div className="min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span
                  className={`font-extrabold tabular-nums text-slate-900 ${
                    isFocused ? 'text-4xl' : 'text-2xl'
                  }`}
                >
                  {totalCount}
                </span>
                <span
                  className={`font-bold tabular-nums text-slate-500 ${
                    isFocused ? 'text-base sm:text-lg' : 'text-sm'
                  }`}
                >
                  / {behavior.dailyGoal} 목표
                </span>
                <span
                  className={`ml-1 rounded-full px-2.5 py-0.5 font-extrabold tabular-nums ${
                    isFocused ? 'text-sm' : 'text-xs'
                  } ${
                    isGoalReached
                      ? 'bg-amber-200 text-amber-900'
                      : 'bg-sky-100 text-sky-900'
                  }`}
                >
                  {goalPercent}%
                </span>
              </div>
              <p
                className={`truncate font-semibold text-slate-600 ${
                  isFocused ? 'text-sm sm:text-base' : 'text-xs'
                }`}
              >
                {behavior.rewardText}
              </p>
            </div>
          </div>

          {/* Group Selector Chips (Anonymous numbers + icons only) */}
          {behavior.mode === 'group' && (
            <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
              {activeGroups.map((group) => {
                const isSelected = group.id === selectedGroupMeta.id;
                const gTotal = groupTotals[group.id] ?? 0;
                return (
                  <div
                    key={group.id}
                    className={`inline-flex items-center overflow-hidden rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50 ring-1 ring-sky-400'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectGroup(group.id)}
                      className="flex items-center gap-1 px-2 py-1 text-xs font-bold text-slate-800 hover:bg-sky-50/70"
                    >
                      <span>{group.icon}</span>
                      <span>{group.label}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 tabular-nums text-slate-700">
                        {gTotal}
                      </span>
                    </button>
                    {primaryBehaviorId && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectGroup(group.id);
                          onRecordBehavior(group.id, primaryBehaviorId);
                        }}
                        className="border-l border-slate-200 bg-emerald-50 px-1.5 py-1 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
                        title={`${group.label} 빠른 +1`}
                        aria-label={`${group.label} 빠른 칭찬 1점 추가`}
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Expected Behavior Cards (3~5 items) */}
        <div
          className={`grid gap-2.5 ${isFocused ? 'flex-1' : ''} ${
            behavior.behaviors.length <= 4
              ? 'grid-cols-2'
              : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {behavior.behaviors.map((item, idx) => {
            const style = BEHAVIOR_COLOR_STYLES[item.colorKey];
            const cardCount =
              behavior.mode === 'class'
                ? item.count
                : behavior.groupCounts[selectedGroupMeta.id]?.[item.id] ?? 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onRecordBehavior(activeTarget, item.id)}
                className={`pixel-card group flex flex-col justify-between text-left focus-visible:outline-none focus-visible:ring-2 ${
                  isFocused ? 'p-4 sm:p-5' : 'p-2.5'
                } ${style.cardBg} ${style.cardBorder} ${style.cardHover} ${style.ringFocus}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={isFocused ? 'text-3xl sm:text-4xl' : 'text-xl'}
                      aria-hidden="true"
                    >
                      {item.emoji}
                    </span>
                    <span
                      className={`font-extrabold leading-tight ${style.badgeText} ${
                        isFocused ? 'text-xl sm:text-2xl' : 'text-sm xl:text-base'
                      }`}
                    >
                      {item.title}
                    </span>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center justify-center rounded-lg font-extrabold tabular-nums text-white ${
                      isFocused ? 'px-3.5 py-1 text-xl sm:text-2xl' : 'px-2 py-0.5 text-sm'
                    } ${style.badgeBg}`}
                  >
                    {cardCount}
                  </span>
                </div>

                <div className="mt-2 flex items-end justify-between gap-2">
                  <p
                    className={`line-clamp-2 font-medium leading-snug text-slate-600 ${
                      isFocused ? 'text-sm sm:text-base' : 'text-[11px] xl:text-xs'
                    }`}
                  >
                    {item.description}
                  </p>
                  <span
                    className={`shrink-0 rounded-md bg-white/80 font-bold tabular-nums text-slate-500 ring-1 ring-slate-200/80 ${
                      isFocused ? 'px-2 py-0.5 text-xs' : 'px-1.5 py-0.5 text-[10px]'
                    }`}
                  >
                    {idx + 1} · +1
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Real-Time Strength Analysis Mini Chart (Pure SVG) */}
        <div className="mt-auto shrink-0 rounded-xl border border-slate-200/80 bg-white px-3 py-2">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Award className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
              <span>오늘 실천 강점 분석</span>
            </div>
            {topStrength && topStrength.item ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900">
                <Trophy className="h-3 w-3 text-amber-700" aria-hidden="true" />
                🏆 오늘 우리 반 강점 TOP 1: {topStrength.item.emoji} {topStrength.item.title}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-slate-400">
                첫 긍정행동을 기록해 보세요
              </span>
            )}
          </div>

          <svg
            viewBox={`0 0 380 ${behavior.behaviors.length * 22 + 4}`}
            className="w-full"
            role="img"
            aria-label="기대행동별 실천 비율 가로 막대 차트"
          >
            {behavior.behaviors.map((beh, index) => {
              const count = displayCounts[beh.id] ?? 0;
              const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
              const barWidth = Math.max(pct > 0 ? 4 : 0, Math.round((pct / 100) * 210));
              const y = index * 22 + 2;
              const fill = BEHAVIOR_COLOR_STYLES[beh.colorKey].barFill;

              return (
                <g key={beh.id} transform={`translate(0, ${y})`}>
                  <text
                    x="0"
                    y="13"
                    fontSize="11"
                    fontWeight="700"
                    fill="#334155"
                  >
                    {beh.emoji} {beh.title.slice(0, 6)}
                  </text>
                  <rect x="92" y="4" width="210" height="12" rx="6" fill="#F1F5F9" />
                  <rect x="92" y="4" width={barWidth} height="12" rx="6" fill={fill} />
                  <text
                    x="378"
                    y="13"
                    textAnchor="end"
                    fontSize="11"
                    fontWeight="700"
                    fill="#475569"
                    className="tabular-nums"
                  >
                    {count}회 ({pct}%)
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </section>
  );
};
