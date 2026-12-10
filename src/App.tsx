import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  ClipboardList,
  Lock,
  Maximize,
  Minimize,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BehaviorDashboardModule } from './components/BehaviorDashboardModule';
import { NoiseMeterModule } from './components/NoiseMeterModule';
import { ScheduleModule } from './components/ScheduleModule';
import { SettingsDrawer } from './components/SettingsDrawer';
import { TimerModule } from './components/TimerModule';
import {
  GROUP_META,
  createEmptyGroupCounts,
  createInitialDashboardState,
} from './data/presets';
import {
  BehaviorItem,
  BehaviorMode,
  DashboardState,
  NoiseLiveStatus,
  NoiseState,
  ScheduleState,
  ScheduleTemplate,
  ToastMessage,
} from './types/pbs';
import { getBehaviorDisplayCounts } from './utils/export';
import {
  playBehaviorPositiveSound,
  playGoalAchievedSound,
  playTimerCompleteChime,
  playUndoSound,
} from './utils/sound';
import { loadDashboardState, saveDashboardState } from './utils/storage';

type DockToolId = 'timer' | 'noise' | 'schedule' | null;

function formatMiniTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isEditableElement(target: Element | null): boolean {
  if (!target) return false;
  const tagName = target.tagName.toUpperCase();
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  return (target as HTMLElement).isContentEditable === true;
}

export function App(): React.ReactElement {
  const [state, setState] = useState<DashboardState>(() => loadDashboardState());
  const [activeDockTool, setActiveDockTool] = useState<DockToolId>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [noiseLive, setNoiseLive] = useState<NoiseLiveStatus>({
    level: 0,
    approxDb: 30,
    isCaution: false,
    isMeasuring: false,
  });

  const toastTimerRef = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Persist to localStorage on every state update
  useEffect(() => {
    saveDashboardState(state);
  }, [state]);

  // Sync fullscreen state with browser events
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'positive') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 2000);
    },
    []
  );

  // Countdown timer interval
  useEffect(() => {
    if (!state.timer.isRunning) return;

    const interval = window.setInterval(() => {
      let justCompleted = false;

      setState((prev) => {
        if (!prev.timer.isRunning) return prev;
        if (prev.timer.remainingSeconds <= 1) {
          justCompleted = true;
          return {
            ...prev,
            timer: {
              ...prev.timer,
              remainingSeconds: 0,
              isRunning: false,
              isCompleted: true,
            },
          };
        }
        return {
          ...prev,
          timer: {
            ...prev.timer,
            remainingSeconds: prev.timer.remainingSeconds - 1,
          },
        };
      });

      if (justCompleted) {
        playTimerCompleteChime(stateRef.current.muted);
        showToast('시간이 끝났습니다. 다음 활동을 준비해요.', 'info');
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [state.timer.isRunning, showToast]);

  // Timer actions
  const handleToggleTimer = useCallback(() => {
    setState((prev) => {
      const needsRestart = prev.timer.remainingSeconds === 0;
      return {
        ...prev,
        timer: {
          ...prev.timer,
          remainingSeconds: needsRestart ? prev.timer.totalSeconds : prev.timer.remainingSeconds,
          isRunning: !prev.timer.isRunning,
          isCompleted: false,
        },
      };
    });
  }, []);

  const handleResetTimer = useCallback(() => {
    setState((prev) => ({
      ...prev,
      timer: {
        ...prev.timer,
        remainingSeconds: prev.timer.totalSeconds,
        isRunning: false,
        isCompleted: false,
      },
    }));
  }, []);

  const handleSelectTimerPreset = useCallback((minutes: number) => {
    const secs = minutes * 60;
    setState((prev) => ({
      ...prev,
      timer: {
        ...prev.timer,
        totalSeconds: secs,
        remainingSeconds: secs,
        isRunning: false,
        isCompleted: false,
      },
    }));
  }, []);

  const handleSetCustomTime = useCallback((totalSeconds: number) => {
    const safe = Math.max(10, Math.min(7200, totalSeconds));
    setState((prev) => ({
      ...prev,
      timer: {
        ...prev.timer,
        totalSeconds: safe,
        remainingSeconds: safe,
        isRunning: false,
        isCompleted: false,
      },
    }));
  }, []);

  const handleExtendOneMinute = useCallback(() => {
    setState((prev) => ({
      ...prev,
      timer: {
        ...prev.timer,
        totalSeconds: prev.timer.totalSeconds + 60,
        remainingSeconds: prev.timer.remainingSeconds + 60,
        isCompleted: false,
      },
    }));
    showToast('타이머가 1분 연장되었습니다.', 'info');
  }, [showToast]);

  // Noise actions
  const handleUpdateNoise = useCallback((patch: Partial<NoiseState>) => {
    setState((prev) => ({
      ...prev,
      noise: { ...prev.noise, ...patch },
    }));
  }, []);

  // Schedule actions
  const handleToggleStep = useCallback((stepId: string) => {
    setState((prev) => ({
      ...prev,
      schedule: {
        ...prev.schedule,
        steps: prev.schedule.steps.map((s) =>
          s.id === stepId ? { ...s, done: !s.done } : s
        ),
      },
    }));
  }, []);

  const handleApplyTemplate = useCallback(
    (template: ScheduleTemplate) => {
      setState((prev) => ({
        ...prev,
        schedule: {
          ...prev.schedule,
          nowTitle: template.nowTitle,
          nextTitle: template.nextTitle,
          steps: template.steps.slice(0, 4).map((text, idx) => ({
            id: `step-${Date.now()}-${idx}`,
            text,
            done: false,
          })),
        },
      }));
      showToast(`'${template.name}' 일정 루틴을 적용했습니다.`, 'info');
    },
    [showToast]
  );

  const handleUpdateSchedule = useCallback((patch: Partial<ScheduleState>) => {
    setState((prev) => ({
      ...prev,
      schedule: { ...prev.schedule, ...patch },
    }));
  }, []);

  // Behavior actions (4 expected behaviors)
  const handleRecordBehavior = useCallback(
    (target: 'class' | string, behaviorId: string) => {
      const current = stateRef.current;
      const behItem = current.behavior.behaviors.slice(0, 4).find((b) => b.id === behaviorId);
      if (!behItem) return;

      const prevCounts = getBehaviorDisplayCounts(current.behavior);
      const prevTotal = Object.values(prevCounts).reduce((a, b) => a + b, 0);
      const nextTotal = prevTotal + 1;
      const justReachedGoal =
        prevTotal < current.behavior.dailyGoal &&
        nextTotal >= current.behavior.dailyGoal;

      const targetLabel =
        target === 'class'
          ? '우리 반'
          : GROUP_META.find((g) => g.id === target)?.label ?? target;

      setState((prev) => {
        const now = Date.now();
        const nextBehaviors =
          target === 'class'
            ? prev.behavior.behaviors.map((b) =>
                b.id === behaviorId ? { ...b, count: b.count + 1 } : b
              )
            : prev.behavior.behaviors;

        const nextGroupCounts =
          target !== 'class'
            ? {
                ...prev.behavior.groupCounts,
                [target]: {
                  ...(prev.behavior.groupCounts[target] ?? {}),
                  [behaviorId]: (prev.behavior.groupCounts[target]?.[behaviorId] ?? 0) + 1,
                },
              }
            : prev.behavior.groupCounts;

        const nextUndo = [
          ...prev.behavior.undoStack,
          { target, behaviorId, timestamp: now },
        ].slice(-10);

        const nextLogs = [
          ...prev.behavior.dailyLogs,
          {
            id: `log-${now}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: now,
            target,
            targetLabel,
            behaviorId,
            behaviorTitle: behItem.title,
            emoji: behItem.emoji,
          },
        ];

        return {
          ...prev,
          behavior: {
            ...prev.behavior,
            behaviors: nextBehaviors,
            groupCounts: nextGroupCounts,
            undoStack: nextUndo,
            dailyLogs: nextLogs,
          },
        };
      });

      if (justReachedGoal) {
        playGoalAchievedSound(current.muted);
        showToast(`목표 달성! ${current.behavior.rewardText}`, 'positive');
      } else {
        playBehaviorPositiveSound(current.muted);
        showToast(`${targetLabel} '${behItem.title}' 실천 +1`, 'positive');
      }
    },
    [showToast]
  );

  const handleUndoBehavior = useCallback(() => {
    const current = stateRef.current;
    if (current.behavior.undoStack.length === 0) return;

    const lastEntry = current.behavior.undoStack[current.behavior.undoStack.length - 1];
    const behItem = current.behavior.behaviors.find((b) => b.id === lastEntry.behaviorId);

    setState((prev) => {
      if (prev.behavior.undoStack.length === 0) return prev;
      const entry = prev.behavior.undoStack[prev.behavior.undoStack.length - 1];
      const nextUndo = prev.behavior.undoStack.slice(0, -1);

      const nextBehaviors =
        entry.target === 'class'
          ? prev.behavior.behaviors.map((b) =>
              b.id === entry.behaviorId ? { ...b, count: Math.max(0, b.count - 1) } : b
            )
          : prev.behavior.behaviors;

      const nextGroupCounts =
        entry.target !== 'class'
          ? {
              ...prev.behavior.groupCounts,
              [entry.target]: {
                ...(prev.behavior.groupCounts[entry.target] ?? {}),
                [entry.behaviorId]: Math.max(
                  0,
                  (prev.behavior.groupCounts[entry.target]?.[entry.behaviorId] ?? 0) - 1
                ),
              },
            }
          : prev.behavior.groupCounts;

      const nextLogs = [...prev.behavior.dailyLogs];
      for (let i = nextLogs.length - 1; i >= 0; i -= 1) {
        if (
          nextLogs[i].target === entry.target &&
          nextLogs[i].behaviorId === entry.behaviorId
        ) {
          nextLogs.splice(i, 1);
          break;
        }
      }

      return {
        ...prev,
        behavior: {
          ...prev.behavior,
          behaviors: nextBehaviors,
          groupCounts: nextGroupCounts,
          undoStack: nextUndo,
          dailyLogs: nextLogs,
        },
      };
    });

    playUndoSound(current.muted);
    showToast(`'${behItem?.title ?? '기대행동'}' 최근 기록을 되돌렸습니다.`, 'info');
  }, [showToast]);

  const handleChangeBehaviorMode = useCallback((mode: BehaviorMode) => {
    setState((prev) => ({
      ...prev,
      behavior: { ...prev.behavior, mode },
    }));
  }, []);

  const handleUpdateBehaviors = useCallback((behaviors: BehaviorItem[]) => {
    const fourOnly = behaviors.slice(0, 4);
    setState((prev) => {
      const nextGroupCounts = createEmptyGroupCounts(prev.behavior.groupCount, fourOnly);
      for (const groupId of Object.keys(nextGroupCounts)) {
        for (const beh of fourOnly) {
          nextGroupCounts[groupId][beh.id] = prev.behavior.groupCounts[groupId]?.[beh.id] ?? 0;
        }
      }
      return {
        ...prev,
        behavior: {
          ...prev.behavior,
          behaviors: fourOnly,
          groupCounts: nextGroupCounts,
        },
      };
    });
  }, []);

  const handleUpdateBehaviorConfig = useCallback(
    (patch: { dailyGoal?: number; rewardText?: string; groupCount?: number }) => {
      setState((prev) => {
        const nextGroupCount = patch.groupCount ?? prev.behavior.groupCount;
        const nextGroupCounts = createEmptyGroupCounts(nextGroupCount, prev.behavior.behaviors);
        for (const groupId of Object.keys(nextGroupCounts)) {
          for (const beh of prev.behavior.behaviors) {
            nextGroupCounts[groupId][beh.id] =
              prev.behavior.groupCounts[groupId]?.[beh.id] ?? 0;
          }
        }
        const validGroupIds = GROUP_META.slice(0, nextGroupCount).map((g) => g.id);
        const nextSelectedGroup = validGroupIds.includes(prev.selectedGroupId)
          ? prev.selectedGroupId
          : 'group-1';

        return {
          ...prev,
          selectedGroupId: nextSelectedGroup,
          behavior: {
            ...prev.behavior,
            dailyGoal: patch.dailyGoal ?? prev.behavior.dailyGoal,
            rewardText: patch.rewardText ?? prev.behavior.rewardText,
            groupCount: nextGroupCount,
            groupCounts: nextGroupCounts,
          },
        };
      });
    },
    []
  );

  const handleResetTodayRecords = useCallback(() => {
    setState((prev) => ({
      ...prev,
      behavior: {
        ...prev.behavior,
        behaviors: prev.behavior.behaviors.map((b) => ({ ...b, count: 0 })),
        groupCounts: createEmptyGroupCounts(prev.behavior.groupCount, prev.behavior.behaviors),
        undoStack: [],
        dailyLogs: [],
      },
    }));
  }, []);

  const handleRestoreDefaults = useCallback(() => {
    setState(createInitialDashboardState());
    setActiveDockTool(null);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {
        showToast('전체화면 전환이 브라우저에서 제한되었습니다.', 'warning');
      });
    } else {
      void document.exitFullscreen?.();
    }
  }, [showToast]);

  const handleToggleMute = useCallback(() => {
    setState((prev) => {
      const nextMuted = !prev.muted;
      showToast(nextMuted ? '모든 효과음을 음소거했습니다.' : '효과음을 켰습니다.', 'info');
      return { ...prev, muted: nextMuted };
    });
  }, [showToast]);

  // Global keyboard shortcuts with strict input/editable guard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isEditableElement(document.activeElement)) return;

      if (e.key === 'Escape') {
        if (settingsOpen) {
          setSettingsOpen(false);
        } else if (activeDockTool !== null) {
          setActiveDockTool(null);
        }
        return;
      }

      if (settingsOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleTimer();
        return;
      }

      if (e.key >= '1' && e.key <= '4') {
        const index = Number(e.key) - 1;
        const targetBeh = stateRef.current.behavior.behaviors.slice(0, 4)[index];
        if (targetBeh) {
          e.preventDefault();
          const target =
            stateRef.current.behavior.mode === 'class'
              ? 'class'
              : stateRef.current.selectedGroupId;
          handleRecordBehavior(target, targetBeh.id);
        }
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === 'z') {
        e.preventDefault();
        handleUndoBehavior();
      } else if (lower === 'm') {
        e.preventDefault();
        handleToggleMute();
      } else if (lower === 'f') {
        e.preventDefault();
        handleToggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeDockTool,
    handleRecordBehavior,
    handleToggleFullscreen,
    handleToggleMute,
    handleToggleTimer,
    handleUndoBehavior,
    settingsOpen,
  ]);

  const toggleDockTool = (tool: Exclude<DockToolId, null>) => {
    setActiveDockTool((prev) => (prev === tool ? null : tool));
  };

  const timerWarningThreshold = Math.min(
    60,
    state.timer.totalSeconds * state.timer.warningRatio
  );
  const isTimerWarning =
    !state.timer.isCompleted &&
    state.timer.remainingSeconds > 0 &&
    state.timer.remainingSeconds <= timerWarningThreshold;
  const isTimerCompleted =
    state.timer.isCompleted ||
    (state.timer.remainingSeconds === 0 && state.timer.totalSeconds > 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F3EE] text-[#181816] lg:h-screen lg:overflow-hidden">
      {/* Seamless Single-Line Header */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[#DFDDD6] bg-[#F4F3EE] px-5 sm:px-8">
        <div className="flex items-center gap-4">
          <h1 className="text-base font-bold tracking-[-0.025em] text-[#181816] sm:text-lg">
            우리 반 긍정행동
          </h1>
          <span className="hidden items-center gap-1.5 text-xs font-medium text-[#68665E] sm:inline-flex">
            <Lock className="h-3.5 w-3.5 text-[#1F5E43]" aria-hidden="true" />
            <span>개인정보 미수집, 브라우저 로컬 저장</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleMute}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              state.muted
                ? 'bg-[#FAF1E8] text-[#B85D19]'
                : 'text-[#68665E] hover:bg-[#E9E7DF] hover:text-[#181816]'
            }`}
            title="효과음 음소거 토글 (M)"
            aria-label={state.muted ? '효과음 켜기' : '효과음 음소거'}
          >
            {state.muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{state.muted ? '음소거' : '소리'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#68665E] transition-colors hover:bg-[#E9E7DF] hover:text-[#181816]"
            title="전체화면 전환 (F)"
            aria-label={isFullscreen ? '전체화면 나가기' : '전체화면'}
          >
            {isFullscreen ? (
              <Minimize className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? '창 모드' : '전체화면'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#181816] px-3 py-1.5 text-xs font-semibold text-[#FDFCFA] transition-colors hover:bg-[#2E2E2B]"
          >
            <Settings className="h-3.5 w-3.5" aria-hidden="true" />
            <span>설정</span>
          </button>
        </div>
      </header>

      {/* Restrained Editorial Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2"
        >
          <div
            className={`rounded-xl border px-5 py-2 text-sm font-semibold shadow-md ${
              toast.tone === 'warning'
                ? 'border-[#B85D19] bg-[#B85D19] text-[#FDFCFA]'
                : 'border-[#181816] bg-[#181816] text-[#FDFCFA]'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Single-Page Main Content: 4 Positive Expected Behaviors Only */}
      <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col px-5 pb-3 pt-4 sm:px-8">
        <BehaviorDashboardModule
          behavior={state.behavior}
          selectedGroupId={state.selectedGroupId}
          onChangeMode={handleChangeBehaviorMode}
          onSelectGroup={(id) =>
            setState((prev) => ({ ...prev, selectedGroupId: id }))
          }
          onRecordBehavior={handleRecordBehavior}
          onUndo={handleUndoBehavior}
        />
      </main>

      {/* Backdrop for Dock Overlays */}
      {activeDockTool !== null && (
        <button
          type="button"
          onClick={() => setActiveDockTool(null)}
          className="fixed inset-0 z-30 cursor-default bg-[#181816]/25 backdrop-blur-[1px]"
          aria-label="도구 창 닫기"
        />
      )}

      {/* Floating Overlays for Timer, Noise Meter, Schedule */}
      {activeDockTool === 'timer' && (
        <div
          role="dialog"
          aria-label="시각 타이머 창"
          className="fixed inset-x-4 bottom-24 top-16 z-40 mx-auto flex max-w-3xl flex-col"
        >
          <TimerModule
            timer={state.timer}
            isFocused
            onToggleFocus={() => setActiveDockTool(null)}
            onToggleRun={handleToggleTimer}
            onReset={handleResetTimer}
            onSelectPreset={handleSelectTimerPreset}
            onSetCustomTime={handleSetCustomTime}
            onExtendOneMinute={handleExtendOneMinute}
          />
        </div>
      )}

      {activeDockTool === 'schedule' && (
        <div
          role="dialog"
          aria-label="일정 안내판 창"
          className="fixed inset-x-4 bottom-24 top-16 z-40 mx-auto flex max-w-3xl flex-col"
        >
          <ScheduleModule
            schedule={state.schedule}
            isFocused
            onToggleFocus={() => setActiveDockTool(null)}
            onToggleStep={handleToggleStep}
            onApplyTemplate={handleApplyTemplate}
            onUpdateSchedule={handleUpdateSchedule}
          />
        </div>
      )}

      {/* Always mounted so live mic monitoring continues in the background */}
      <div
        role={activeDockTool === 'noise' ? 'dialog' : undefined}
        aria-label={activeDockTool === 'noise' ? '소음 측정기 창' : undefined}
        className={
          activeDockTool === 'noise'
            ? 'fixed inset-x-4 bottom-24 top-16 z-40 mx-auto flex max-w-3xl flex-col'
            : 'hidden'
        }
      >
        <NoiseMeterModule
          noise={state.noise}
          isFocused
          onToggleFocus={() => setActiveDockTool(null)}
          onUpdateNoise={handleUpdateNoise}
          onLiveStatusChange={setNoiseLive}
        />
      </div>

      {/* Architectural Divided Bottom Tool Strip */}
      <nav
        aria-label="교실 도구 모음"
        className="z-40 flex shrink-0 items-center justify-center px-5 pb-4 pt-1"
      >
        <div className="inline-flex items-center divide-x divide-[#DFDDD6] overflow-hidden rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] shadow-[0_2px_8px_rgba(24,24,22,0.06)]">
          {/* Timer Button */}
          <button
            type="button"
            onClick={() => toggleDockTool('timer')}
            aria-expanded={activeDockTool === 'timer'}
            className={`inline-flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeDockTool === 'timer'
                ? 'bg-[#181816] text-[#FDFCFA]'
                : 'text-[#181816] hover:bg-[#F4F3EE]'
            }`}
          >
            <Clock
              className={`h-4 w-4 ${
                activeDockTool === 'timer'
                  ? 'text-[#FDFCFA]'
                  : isTimerWarning
                    ? 'text-[#B85D19]'
                    : isTimerCompleted
                      ? 'text-[#1F5E43]'
                      : 'text-[#68665E]'
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">타이머</span>
            <span
              className={`text-sm font-bold tabular-nums ${
                activeDockTool === 'timer'
                  ? 'text-[#C6DDD0]'
                  : isTimerWarning
                    ? 'text-[#B85D19]'
                    : isTimerCompleted
                      ? 'text-[#1F5E43]'
                      : 'text-[#68665E]'
              }`}
            >
              {formatMiniTime(state.timer.remainingSeconds)}
            </span>
          </button>

          {/* Noise Meter Button */}
          <button
            type="button"
            onClick={() => toggleDockTool('noise')}
            aria-expanded={activeDockTool === 'noise'}
            className={`inline-flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeDockTool === 'noise'
                ? 'bg-[#181816] text-[#FDFCFA]'
                : 'text-[#181816] hover:bg-[#F4F3EE]'
            }`}
          >
            <Volume2
              className={`h-4 w-4 ${
                activeDockTool === 'noise' ? 'text-[#FDFCFA]' : 'text-[#68665E]'
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">소음 측정기</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  !noiseLive.isMeasuring
                    ? 'bg-[#9C9990]'
                    : noiseLive.isCaution
                      ? 'bg-[#B85D19]'
                      : 'bg-[#1F5E43]'
                }`}
                aria-hidden="true"
              />
              <span
                className={
                  activeDockTool === 'noise'
                    ? 'text-[#C6DDD0]'
                    : !noiseLive.isMeasuring
                      ? 'text-[#68665E]'
                      : noiseLive.isCaution
                        ? 'text-[#B85D19]'
                        : 'text-[#1F5E43]'
                }
              >
                {!noiseLive.isMeasuring
                  ? '대기'
                  : noiseLive.isCaution
                    ? `주의 ${noiseLive.level}`
                    : `적절 ${noiseLive.level}`}
              </span>
            </span>
          </button>

          {/* Schedule Button */}
          <button
            type="button"
            onClick={() => toggleDockTool('schedule')}
            aria-expanded={activeDockTool === 'schedule'}
            className={`inline-flex items-center gap-2.5 px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeDockTool === 'schedule'
                ? 'bg-[#181816] text-[#FDFCFA]'
                : 'text-[#181816] hover:bg-[#F4F3EE]'
            }`}
          >
            <ClipboardList
              className={`h-4 w-4 ${
                activeDockTool === 'schedule' ? 'text-[#FDFCFA]' : 'text-[#68665E]'
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">일정 안내판</span>
            <span
              className={`max-w-[130px] truncate text-sm font-medium ${
                activeDockTool === 'schedule' ? 'text-[#C6DDD0]' : 'text-[#68665E]'
              }`}
            >
              {state.schedule.nowTitle}
            </span>
          </button>
        </div>
      </nav>

      {/* Teacher Settings Slide-Over Drawer */}
      <SettingsDrawer
        isOpen={settingsOpen}
        state={state}
        onClose={() => setSettingsOpen(false)}
        onUpdateBehaviors={handleUpdateBehaviors}
        onUpdateBehaviorConfig={handleUpdateBehaviorConfig}
        onUpdateTemplates={(customTemplates) =>
          handleUpdateSchedule({ customTemplates })
        }
        onResetTodayRecords={handleResetTodayRecords}
        onImportState={(imported) => setState(imported)}
        onRestoreDefaults={handleRestoreDefaults}
        onNotify={showToast}
      />
    </div>
  );
}

export default App;
