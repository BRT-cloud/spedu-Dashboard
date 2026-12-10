import React, { useMemo, useState } from 'react';
import { Gift, Plus, Undo2, X } from 'lucide-react';
import { BEHAVIOR_COLOR_STYLES, DEFAULT_BEHAVIORS, GROUP_META } from '../data/presets';
import { BehaviorItem, BehaviorMode, BehaviorState } from '../types/pbs';
import { getBehaviorDisplayCounts } from '../utils/export';

interface BehaviorDashboardModuleProps {
  behavior: BehaviorState;
  selectedGroupId: string;
  onChangeMode: (mode: BehaviorMode) => void;
  onSelectGroup: (groupId: string) => void;
  onRecordBehavior: (target: 'class' | string, behaviorId: string) => void;
  onUndo: () => void;
}

const DEFAULT_EMOJI_BY_ID: Record<string, string> = Object.fromEntries(
  DEFAULT_BEHAVIORS.map((b) => [b.id, b.emoji])
);

const BehaviorLineIcon: React.FC<{ item: BehaviorItem; className?: string }> = ({
  item,
  className = 'h-8 w-8 sm:h-9 sm:w-9',
}) => {
  const defaultEmoji = DEFAULT_EMOJI_BY_ID[item.id];
  const usesDefaultGlyph = defaultEmoji !== undefined && item.emoji === defaultEmoji;

  if (!usesDefaultGlyph) {
    return (
      <span className="text-3xl leading-none sm:text-4xl" aria-hidden="true">
        {item.emoji}
      </span>
    );
  }

  switch (item.id) {
    case 'beh-listen':
      return (
        <svg
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M9 14a7 7 0 0 1 13.4-2.8c1.1 2.5.4 5-1.4 6.6-1.3 1.1-2 2.4-2.3 4-.3 1.5-1.5 2.7-3.1 2.7a3.2 3.2 0 0 1-3.1-2.5" />
          <path d="M12.5 14.5a3.5 3.5 0 0 1 6.7-1.1c.5 1.3.1 2.6-.9 3.4-.8.7-1.3 1.6-1.5 2.6" />
          <path d="M24.5 9.5a9 9 0 0 1 0 11" />
        </svg>
      );
    case 'beh-care':
      return (
        <svg
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <circle cx="11.5" cy="11" r="3.5" />
          <circle cx="20.5" cy="11" r="3.5" />
          <path d="M5.5 24c0-3.3 2.7-5.5 6-5.5 1.9 0 3.6.7 4.5 1.9.9-1.2 2.6-1.9 4.5-1.9 3.3 0 6 2.2 6 5.5" />
          <path d="M16 7.5c.8-1.1 2.3-1.1 3.1 0 .7 1 .5 2.4-.5 3.3L16 13.2l-2.6-2.4c-1-.9-1.2-2.3-.5-3.3.8-1.1 2.3-1.1 3.1 0Z" />
        </svg>
      );
    case 'beh-safety':
      return (
        <svg
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M16 4.5 25.5 8v7.6c0 5.9-3.9 10.6-9.5 12.2-5.6-1.6-9.5-6.3-9.5-12.2V8L16 4.5Z" />
          <path d="m11.8 16.2 2.8 2.8 5.6-5.8" />
        </svg>
      );
    case 'beh-challenge':
      return (
        <svg
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M16 5v4.5M16 22.5V27M5 16h4.5M22.5 16H27" />
          <path d="m16 9.5 2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2 2-4.5Z" />
        </svg>
      );
    default:
      return (
        <span className="text-3xl leading-none sm:text-4xl" aria-hidden="true">
          {item.emoji}
        </span>
      );
  }
};

export const BehaviorDashboardModule: React.FC<BehaviorDashboardModuleProps> = ({
  behavior,
  selectedGroupId,
  onChangeMode,
  onSelectGroup,
  onRecordBehavior,
  onUndo,
}) => {
  const [rewardDismissed, setRewardDismissed] = useState(false);

  const fourBehaviors = useMemo(
    () => behavior.behaviors.slice(0, 4),
    [behavior.behaviors]
  );

  const displayCounts = useMemo(() => getBehaviorDisplayCounts(behavior), [behavior]);

  const totalCount = useMemo(
    () => fourBehaviors.reduce((acc, b) => acc + (displayCounts[b.id] ?? 0), 0),
    [displayCounts, fourBehaviors]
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
      totals[group.id] = fourBehaviors.reduce((sum, b) => sum + (map[b.id] ?? 0), 0);
    }
    return totals;
  }, [activeGroups, behavior.groupCounts, fourBehaviors]);

  const activeTarget = behavior.mode === 'class' ? 'class' : selectedGroupId;
  const selectedGroupMeta =
    activeGroups.find((g) => g.id === selectedGroupId) ?? activeGroups[0];
  const primaryBehaviorId = fourBehaviors[0]?.id ?? '';

  return (
    <section
      aria-label="긍정 기대행동 대시보드"
      className="flex h-full min-h-0 flex-col gap-3 sm:gap-4"
    >
      {/* Architectural Goal Progress Header (Directly on Stone Canvas) */}
      <div className="flex shrink-0 flex-col gap-2.5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          {/* Left: Goal Title & Reward */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-xl font-bold tracking-[-0.025em] text-[#181816] sm:text-2xl">
                오늘의 공동 목표
              </h2>
              <p className="truncate text-sm font-medium text-[#68665E] sm:text-base">
                {behavior.rewardText}
              </p>
            </div>
          </div>

          {/* Right: Underline Mode Tabs, Undo, Tabular Goal Ratio */}
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <div
              role="tablist"
              aria-label="기록 단위 선택"
              className="flex items-center gap-4 border-b border-[#DFDDD6]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={behavior.mode === 'class'}
                onClick={() => onChangeMode('class')}
                className={`-mb-px border-b-2 pb-1.5 text-sm font-semibold transition-colors ${
                  behavior.mode === 'class'
                    ? 'border-[#181816] text-[#181816]'
                    : 'border-transparent text-[#68665E] hover:text-[#181816]'
                }`}
              >
                우리 반 전체
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={behavior.mode === 'group'}
                onClick={() => onChangeMode('group')}
                className={`-mb-px border-b-2 pb-1.5 text-sm font-semibold transition-colors ${
                  behavior.mode === 'group'
                    ? 'border-[#181816] text-[#181816]'
                    : 'border-transparent text-[#68665E] hover:text-[#181816]'
                }`}
              >
                모둠별
              </button>
            </div>

            <button
              type="button"
              onClick={onUndo}
              disabled={behavior.undoStack.length === 0}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#68665E] transition-colors hover:text-[#181816] disabled:cursor-not-allowed disabled:opacity-35"
              title="최근 기록 되돌리기 (Z)"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span className="tabular-nums">되돌리기 ({behavior.undoStack.length})</span>
            </button>

            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-bold tracking-[-0.03em] text-[#181816] sm:text-3xl">
                {totalCount}
                <span className="ml-1 text-base font-medium text-[#68665E]">
                  / {behavior.dailyGoal}
                </span>
              </span>
              <span
                className={`text-sm font-bold ${
                  isGoalReached ? 'text-[#B85D19]' : 'text-[#1F5E43]'
                }`}
              >
                {goalPercent}%
              </span>
            </div>
          </div>
        </div>

        {/* Full-Width 4px Precision Progress Track */}
        <div
          className="h-1 w-full overflow-hidden rounded-full bg-[#E5E3DC]"
          role="progressbar"
          aria-valuenow={goalPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`h-full transition-[width] duration-300 ease-out ${
              isGoalReached ? 'bg-[#B85D19]' : 'bg-[#1F5E43]'
            }`}
            style={{ width: `${goalPercent}%` }}
          />
        </div>
      </div>

      {/* Group Selector Bar (Group Mode Only) */}
      {behavior.mode === 'group' && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {activeGroups.map((group) => {
            const isSelected = group.id === selectedGroupMeta.id;
            const gTotal = groupTotals[group.id] ?? 0;
            return (
              <div
                key={group.id}
                className={`inline-flex items-center overflow-hidden rounded-lg border transition-colors ${
                  isSelected
                    ? 'border-[#181816] bg-[#181816] text-[#FDFCFA]'
                    : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#181816] hover:border-[#9C9990]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectGroup(group.id)}
                  className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold"
                >
                  <span>{group.label}</span>
                  <span
                    className={`tabular-nums font-bold ${
                      isSelected ? 'text-[#C6DDD0]' : 'text-[#1F5E43]'
                    }`}
                  >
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
                    className={`border-l px-2 py-2 transition-colors ${
                      isSelected
                        ? 'border-white/15 hover:bg-white/10'
                        : 'border-[#DFDDD6] text-[#68665E] hover:bg-[#EEF4F0] hover:text-[#1F5E43]'
                    }`}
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

      {/* Restrained Goal Celebration Notice */}
      {isGoalReached && !rewardDismissed && (
        <div
          role="status"
          aria-live="polite"
          className="flex shrink-0 items-center justify-between gap-3 rounded-xl border border-[#E6C7A8] bg-[#FAF1E8] px-4 py-2.5 text-[#181816]"
        >
          <div className="flex items-center gap-2.5">
            <Gift className="h-4 w-4 shrink-0 text-[#B85D19]" aria-hidden="true" />
            <p className="text-sm font-semibold sm:text-base">
              공동 목표를 달성했습니다.{' '}
              <span className="font-bold text-[#B85D19]">{behavior.rewardText}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRewardDismissed(true)}
            className="rounded-lg p-1 text-[#68665E] transition-colors hover:bg-black/5 hover:text-[#181816]"
            aria-label="보상 배너 닫기"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Unified 2x2 Architectural Grid Sheet (4 Expected Behaviors Only) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-px overflow-hidden rounded-2xl border border-[#DFDDD6] bg-[#DFDDD6] sm:grid-cols-2 lg:grid-rows-2">
        {fourBehaviors.map((item, idx) => {
          const style = BEHAVIOR_COLOR_STYLES[item.colorKey];
          const cardCount =
            behavior.mode === 'class'
              ? item.count
              : behavior.groupCounts[selectedGroupMeta.id]?.[item.id] ?? 0;

          const itemGoalShare =
            behavior.dailyGoal > 0
              ? Math.min(100, Math.round((cardCount / Math.max(1, behavior.dailyGoal / 2)) * 100))
              : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onRecordBehavior(activeTarget, item.id)}
              className={`behavior-cell group relative flex flex-col justify-between overflow-hidden p-6 text-left focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset sm:p-8 lg:p-10 ${style.ringFocus}`}
            >
              {/* Subtle rising floor fill proportional to progress */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#1F5E43]/[0.035] transition-[height] duration-300 ease-out"
                style={{ height: `${Math.min(100, itemGoalShare * 0.45)}%` }}
              />

              {/* Top Row: Bespoke Minimal Line Icon + Quiet Shortcut Cue */}
              <div className="relative flex items-start justify-between gap-4">
                <div className={`transition-colors ${style.inkText}`}>
                  <BehaviorLineIcon item={item} />
                </div>

                <span className="text-sm font-medium tabular-nums text-[#9C9990] transition-colors group-hover:text-[#1F5E43]">
                  키 {idx + 1}
                  <span className="ml-2 opacity-0 transition-opacity group-hover:opacity-100">
                    +1
                  </span>
                </span>
              </div>

              {/* Bottom Row: Title & Description + Monumental Count Numeral */}
              <div className="relative mt-6 flex items-end justify-between gap-6">
                <div className="min-w-0">
                  <h3 className="text-2xl font-bold tracking-[-0.03em] text-[#181816] sm:text-3xl xl:text-[2.45rem] xl:leading-tight">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-sm font-normal leading-relaxed text-[#68665E] sm:text-base xl:text-lg">
                    {item.description}
                  </p>
                </div>

                <span
                  className={`behavior-numeral shrink-0 font-bold leading-none tracking-[-0.04em] tabular-nums text-6xl sm:text-7xl xl:text-[5.25rem] ${
                    cardCount > 0 ? style.inkText : 'text-[#181816]'
                  } group-hover:text-[#1F5E43]`}
                >
                  {cardCount}
                </span>
              </div>

              {/* Razor-thin 2px bottom progress line */}
              <span
                aria-hidden="true"
                className={`absolute bottom-0 left-0 h-[2px] transition-[width] duration-300 ease-out ${style.lineBar}`}
                style={{ width: `${itemGoalShare}%` }}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
};
