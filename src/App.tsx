import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  ClipboardList,
  Image,
  LayoutGrid,
  Maximize,
  Minimize,
  Settings,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BehaviorDashboardModule } from './components/BehaviorDashboardModule';
import { NoiseMeterModule } from './components/NoiseMeterModule';
import { PixelClassroomBackdrop } from './components/PixelClassroomBackdrop';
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
  FocusModuleId,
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

type LayoutMode = 'behavior-full' | 'grid';
type DockToolId = 'timer' | 'noise' | 'schedule' | null;

export function App(): React.ReactElement {
  const [state, setState] = useState<DashboardState>(() => loadDashboardState());
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('behavior-full');
  const [activeDockTool, setActiveDockTool] = useState<DockToolId>(null);
  const [pixelBackdropEnabled, setPixelBackdropEnabled] = useState(true);
  const [praisePulse, setPraisePulse] = useState(0);
  const [focusModule, setFocusModule] = useState<FocusModuleId>(null);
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
        showToast('⏰ 시간이 끝났어요! 다음 활동을 준비해요', 'info');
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
    showToast('⏱️ 타이머가 1분 연장되었어요', 'info');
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
      showToast(`📋 '${template.name}' 일정 루틴을 불러왔어요`, 'info');
    },
    [showToast]
  );

  const handleUpdateSchedule = useCallback((patch: Partial<ScheduleState>) => {
    setState((prev) => ({
      ...prev,
      schedule: { ...prev.schedule, ...patch },
    }));
  }, []);

  // Behavior actions
  const handleRecordBehavior = useCallback(
    (target: 'class' | string, behaviorId: string) => {
      const current = stateRef.current;
      const behItem = current.behavior.behaviors.find((b) => b.id === behaviorId);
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
        showToast(`🎉 목표 달성! ${current.behavior.rewardText}`, 'positive');
      } else {
        playBehaviorPositiveSound(current.muted);
        showToast(`✨ ${targetLabel} '${behItem.title}' 실천 +1!`, 'positive');
      }
      setPraisePulse((n) => n + 1);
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

      // Remove most recent matching daily log entry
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
    showToast(`↩️ '${behItem?.title ?? '기대행동'}' 최근 기록을 되돌렸어요`, 'info');
  }, [showToast]);

  const handleChangeBehaviorMode = useCallback((mode: BehaviorMode) => {
    setState((prev) => ({
      ...prev,
      behavior: { ...prev.behavior, mode },
    }));
  }, []);

  const handleUpdateBehaviors = useCallback((behaviors: BehaviorItem[]) => {
    setState((prev) => {
      const nextGroupCounts = createEmptyGroupCounts(prev.behavior.groupCount, behaviors);
      for (const groupId of Object.keys(nextGroupCounts)) {
        for (const beh of behaviors) {
          nextGroupCounts[groupId][beh.id] = prev.behavior.groupCounts[groupId]?.[beh.id] ?? 0;
        }
      }
      return {
        ...prev,
        behavior: {
          ...prev.behavior,
          behaviors,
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
    setFocusModule(null);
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
      showToast(nextMuted ? '🔇 모든 효과음을 음소거했어요' : '🔊 효과음을 켰어요', 'info');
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
        } else if (focusModule !== null) {
          setFocusModule(null);
        }
        return;
      }

      if (settingsOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleToggleTimer();
        return;
      }

      if (e.key >= '1' && e.key <= '5') {
        const index = Number(e.key) - 1;
        const targetBeh = stateRef.current.behavior.behaviors[index];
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
    focusModule,
    handleRecordBehavior,
    handleToggleFullscreen,
    handleToggleMute,
    handleToggleTimer,
    handleUndoBehavior,
    settingsOpen,
  ]);

  const totalBehaviorCount = useMemo(() => {
    const counts = getBehaviorDisplayCounts(state.behavior);
    return Object.values(counts).reduce((sum, n) => sum + n, 0);
  }, [state.behavior]);

  const toggleFocus = (id: Exclude<FocusModuleId, null>) => {
    setFocusModule((prev) => (prev === id ? null : id));
  };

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

  const goalRatio =
    state.behavior.dailyGoal > 0
      ? Math.min(1, totalBehaviorCount / state.behavior.dailyGoal)
      : 0;
  const isGoalReached =
    state.behavior.dailyGoal > 0 && totalBehaviorCount >= state.behavior.dailyGoal;

  return (
    <div className="relative flex min-h-screen flex-col bg-[#F8FAFC] text-slate-900 lg:h-screen lg:overflow-hidden">
      {pixelBackdropEnabled && (
        <PixelClassroomBackdrop
          goalRatio={goalRatio}
          isGoalReached={isGoalReached}
          isNoiseCaution={noiseLive.isMeasuring && noiseLive.isCaution}
          praisePulse={praisePulse}
        />
      )}

      {/* Top Header */}
      <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-slate-800 bg-[#FFFDF8]/95 px-4 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white">
              🌱
            </span>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
              우리 반 긍정행동 대시보드
            </h1>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
            🔒 개인정보 미수집 · 브라우저 로컬 저장
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPixelBackdropEnabled((prev) => !prev)}
            className={`pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold ${
              pixelBackdropEnabled
                ? 'border-emerald-700 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
            }`}
            title="pixelcore 실시간 픽셀아트 배경 켜기/끄기"
            aria-pressed={pixelBackdropEnabled}
          >
            <Image className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">픽셀 배경</span>
          </button>

          {layoutMode === 'behavior-full' ? (
            <button
              type="button"
              onClick={() => {
                setLayoutMode('grid');
                setActiveDockTool(null);
                setFocusModule(null);
              }}
              className="pixel-btn inline-flex items-center gap-1.5 border-indigo-400 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-900 hover:bg-indigo-100"
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              <span>4분할 보기</span>
            </button>
          ) : (
            <>
              {focusModule !== null && (
                <button
                  type="button"
                  onClick={() => setFocusModule(null)}
                  className="pixel-btn inline-flex items-center gap-1.5 border-indigo-400 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-900 hover:bg-indigo-100"
                >
                  <LayoutGrid className="h-4 w-4" aria-hidden="true" />
                  <span>4분할 보기</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setLayoutMode('behavior-full');
                  setFocusModule(null);
                }}
                className="pixel-btn inline-flex items-center gap-1.5 border-amber-500 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-950 hover:bg-amber-100"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>긍정행동 전체화면</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleToggleMute}
            className={`pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold ${
              state.muted
                ? 'border-amber-500 bg-amber-50 text-amber-900'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="효과음 음소거 토글 (M)"
            aria-label={state.muted ? '효과음 켜기' : '효과음 음소거'}
          >
            {state.muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{state.muted ? '음소거' : '소리 켜짐'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="pixel-btn inline-flex items-center gap-1 border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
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
            className="pixel-btn inline-flex items-center gap-1.5 border-slate-950 bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>교사 설정</span>
          </button>
        </div>
      </header>

      {/* Non-intrusive Top Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2"
        >
          <div
            className={`pixel-panel px-5 py-2 text-sm font-extrabold ${
              toast.tone === 'positive'
                ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                : toast.tone === 'warning'
                  ? 'border-amber-700 bg-amber-50 text-amber-950'
                  : 'border-slate-700 bg-white text-slate-900'
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      {/* Main Content Area: Full-Screen Behaviors + Bottom Dock OR 2x2 Bento Grid */}
      {layoutMode === 'behavior-full' ? (
        <>
          <main className="relative z-10 flex min-h-0 flex-1 flex-col p-3 pb-2">
            <BehaviorDashboardModule
              behavior={state.behavior}
              selectedGroupId={state.selectedGroupId}
              isFocused
              hideFocusToggle
              onToggleFocus={() => {}}
              onChangeMode={handleChangeBehaviorMode}
              onSelectGroup={(id) =>
                setState((prev) => ({ ...prev, selectedGroupId: id }))
              }
              onRecordBehavior={handleRecordBehavior}
              onUndo={handleUndoBehavior}
            />
          </main>

          {/* Backdrop when a dock tool overlay is open */}
          {activeDockTool !== null && (
            <button
              type="button"
              onClick={() => setActiveDockTool(null)}
              className="fixed inset-0 z-30 cursor-default bg-slate-900/30 backdrop-blur-[1px]"
              aria-label="도구 창 닫기"
            />
          )}

          {/* Floating Tool Overlays above the bottom icon dock */}
          {activeDockTool === 'timer' && (
            <div
              role="dialog"
              aria-label="시각 타이머 창"
              className="fixed inset-x-4 bottom-24 top-16 z-40 mx-auto flex max-w-4xl flex-col"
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
              className="fixed inset-x-4 bottom-24 top-16 z-40 mx-auto flex max-w-4xl flex-col"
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

          {/* Always mounted in behavior-full mode so live mic monitoring persists */}
          <div
            role={activeDockTool === 'noise' ? 'dialog' : undefined}
            aria-label={activeDockTool === 'noise' ? '소음 측정기 창' : undefined}
            className={
              activeDockTool === 'noise'
                ? 'fixed inset-x-4 bottom-24 top-16 z-40 mx-auto flex max-w-4xl flex-col'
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

          {/* Bottom Icon Dock: Timer, Noise Meter, Schedule */}
          <nav
            aria-label="교실 도구 모음"
            className="relative z-40 flex shrink-0 items-center justify-center px-3 pb-3 pt-1"
          >
            <div className="pixel-dock inline-flex flex-wrap items-center justify-center gap-2 bg-[#FFFDF8]/95 px-3 py-2 sm:gap-3">
              {/* 1. Timer Dock Button */}
              <button
                type="button"
                onClick={() => toggleDockTool('timer')}
                aria-expanded={activeDockTool === 'timer'}
                className={`pixel-btn inline-flex items-center gap-2.5 px-3 py-1.5 ${
                  activeDockTool === 'timer'
                    ? 'border-slate-950 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/70'
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    activeDockTool === 'timer'
                      ? 'bg-white/15 text-white'
                      : isTimerCompleted
                        ? 'bg-emerald-100 text-emerald-700'
                        : isTimerWarning
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col items-start text-left">
                  <span className="text-xs font-bold leading-tight">타이머</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                      activeDockTool === 'timer'
                        ? 'bg-white/20 text-white'
                        : isTimerWarning
                          ? 'bg-amber-100 text-amber-900'
                          : isTimerCompleted
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-slate-100 text-slate-900'
                    }`}
                  >
                    {formatMiniTime(state.timer.remainingSeconds)}
                  </span>
                </div>
              </button>

              {/* 2. Noise Meter Dock Button */}
              <button
                type="button"
                onClick={() => toggleDockTool('noise')}
                aria-expanded={activeDockTool === 'noise'}
                className={`pixel-btn inline-flex items-center gap-2.5 px-3 py-1.5 ${
                  activeDockTool === 'noise'
                    ? 'border-slate-950 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/70'
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    activeDockTool === 'noise'
                      ? 'bg-white/15 text-white'
                      : !noiseLive.isMeasuring
                        ? 'bg-slate-100 text-slate-600'
                        : noiseLive.isCaution
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col items-start text-left">
                  <span className="text-xs font-bold leading-tight">소음 측정기</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                      activeDockTool === 'noise'
                        ? 'bg-white/20 text-white'
                        : !noiseLive.isMeasuring
                          ? 'bg-slate-100 text-slate-600'
                          : noiseLive.isCaution
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-900'
                    }`}
                  >
                    {!noiseLive.isMeasuring
                      ? '대기'
                      : noiseLive.isCaution
                        ? `주의 🤫 ${noiseLive.level}`
                        : `적절 👍 ${noiseLive.level}`}
                  </span>
                </div>
              </button>

              {/* 3. Schedule Dock Button */}
              <button
                type="button"
                onClick={() => toggleDockTool('schedule')}
                aria-expanded={activeDockTool === 'schedule'}
                className={`pixel-btn inline-flex items-center gap-2.5 px-3 py-1.5 ${
                  activeDockTool === 'schedule'
                    ? 'border-slate-950 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-400 hover:bg-indigo-50/70'
                }`}
              >
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    activeDockTool === 'schedule'
                      ? 'bg-white/15 text-white'
                      : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  <ClipboardList className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col items-start text-left">
                  <span className="text-xs font-bold leading-tight">일정 안내판</span>
                  <span
                    className={`max-w-[110px] truncate rounded-md px-1.5 py-0.5 text-xs font-extrabold ${
                      activeDockTool === 'schedule'
                        ? 'bg-white/20 text-white'
                        : 'bg-indigo-50 text-indigo-900'
                    }`}
                  >
                    {state.schedule.nowTitle}
                  </span>
                </div>
              </button>
            </div>
          </nav>
        </>
      ) : (
        <main className="relative z-10 flex min-h-0 flex-1 flex-col gap-3 p-3">
          {focusModule !== null ? (
            <>
              {/* Compact Mini Summary Bar for the other 3 modules */}
              <div className="grid shrink-0 grid-cols-1 gap-2 sm:grid-cols-3">
                {focusModule !== 'timer' && (
                  <button
                    type="button"
                    onClick={() => setFocusModule(null)}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FFFDF8] px-3.5 py-2 text-left shadow-sm hover:border-sky-300 hover:bg-sky-50/40"
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-sky-600" aria-hidden="true" />
                      <span className="text-xs font-bold text-slate-500">남은 시간</span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums text-slate-900">
                      {formatMiniTime(state.timer.remainingSeconds)}
                    </span>
                  </button>
                )}

                {focusModule !== 'noise' && (
                  <button
                    type="button"
                    onClick={() => setFocusModule(null)}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FFFDF8] px-3.5 py-2 text-left shadow-sm hover:border-emerald-300 hover:bg-emerald-50/40"
                  >
                    <div className="flex items-center gap-2">
                      <Volume2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span className="text-xs font-bold text-slate-500">목소리 상태</span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${
                        !noiseLive.isMeasuring
                          ? 'bg-slate-100 text-slate-600'
                          : noiseLive.isCaution
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-emerald-100 text-emerald-900'
                      }`}
                    >
                      {!noiseLive.isMeasuring
                        ? '대기 중'
                        : noiseLive.isCaution
                          ? `주의 🤫 (${noiseLive.level})`
                          : `적절 👍 (${noiseLive.level})`}
                    </span>
                  </button>
                )}

                {focusModule !== 'schedule' && (
                  <button
                    type="button"
                    onClick={() => setFocusModule(null)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#FFFDF8] px-3.5 py-2 text-left shadow-sm hover:border-indigo-300 hover:bg-indigo-50/40"
                  >
                    <div className="flex shrink-0 items-center gap-2">
                      <ClipboardList className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                      <span className="text-xs font-bold text-slate-500">지금 할 일</span>
                    </div>
                    <span className="truncate text-sm font-extrabold text-slate-900">
                      {state.schedule.nowTitle}
                    </span>
                  </button>
                )}

                {focusModule !== 'behavior' && (
                  <button
                    type="button"
                    onClick={() => setFocusModule(null)}
                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#FFFDF8] px-3.5 py-2 text-left shadow-sm hover:border-amber-300 hover:bg-amber-50/40"
                  >
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                      <span className="text-xs font-bold text-slate-500">총 기대행동</span>
                    </div>
                    <span className="text-base font-extrabold tabular-nums text-slate-900">
                      {totalBehaviorCount} / {state.behavior.dailyGoal}
                    </span>
                  </button>
                )}
              </div>

              {/* Expanded Focused Module (80%+ area) */}
              <div className="min-h-0 flex-1">
                {focusModule === 'timer' && (
                  <TimerModule
                    timer={state.timer}
                    isFocused
                    onToggleFocus={() => setFocusModule(null)}
                    onToggleRun={handleToggleTimer}
                    onReset={handleResetTimer}
                    onSelectPreset={handleSelectTimerPreset}
                    onSetCustomTime={handleSetCustomTime}
                    onExtendOneMinute={handleExtendOneMinute}
                  />
                )}
                {focusModule === 'noise' && (
                  <NoiseMeterModule
                    noise={state.noise}
                    isFocused
                    onToggleFocus={() => setFocusModule(null)}
                    onUpdateNoise={handleUpdateNoise}
                    onLiveStatusChange={setNoiseLive}
                  />
                )}
                {focusModule === 'schedule' && (
                  <ScheduleModule
                    schedule={state.schedule}
                    isFocused
                    onToggleFocus={() => setFocusModule(null)}
                    onToggleStep={handleToggleStep}
                    onApplyTemplate={handleApplyTemplate}
                    onUpdateSchedule={handleUpdateSchedule}
                  />
                )}
                {focusModule === 'behavior' && (
                  <BehaviorDashboardModule
                    behavior={state.behavior}
                    selectedGroupId={state.selectedGroupId}
                    isFocused
                    onToggleFocus={() => setFocusModule(null)}
                    onChangeMode={handleChangeBehaviorMode}
                    onSelectGroup={(id) =>
                      setState((prev) => ({ ...prev, selectedGroupId: id }))
                    }
                    onRecordBehavior={handleRecordBehavior}
                    onUndo={handleUndoBehavior}
                  />
                )}
              </div>
            </>
          ) : (
            /* Standard 16:9 Balanced 2x2 Bento Grid */
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-2 lg:grid-rows-2">
              <TimerModule
                timer={state.timer}
                isFocused={false}
                onToggleFocus={() => toggleFocus('timer')}
                onToggleRun={handleToggleTimer}
                onReset={handleResetTimer}
                onSelectPreset={handleSelectTimerPreset}
                onSetCustomTime={handleSetCustomTime}
                onExtendOneMinute={handleExtendOneMinute}
              />

              <NoiseMeterModule
                noise={state.noise}
                isFocused={false}
                onToggleFocus={() => toggleFocus('noise')}
                onUpdateNoise={handleUpdateNoise}
                onLiveStatusChange={setNoiseLive}
              />

              <ScheduleModule
                schedule={state.schedule}
                isFocused={false}
                onToggleFocus={() => toggleFocus('schedule')}
                onToggleStep={handleToggleStep}
                onApplyTemplate={handleApplyTemplate}
                onUpdateSchedule={handleUpdateSchedule}
              />

              <BehaviorDashboardModule
                behavior={state.behavior}
                selectedGroupId={state.selectedGroupId}
                isFocused={false}
                onToggleFocus={() => toggleFocus('behavior')}
                onChangeMode={handleChangeBehaviorMode}
                onSelectGroup={(id) =>
                  setState((prev) => ({ ...prev, selectedGroupId: id }))
                }
                onRecordBehavior={handleRecordBehavior}
                onUndo={handleUndoBehavior}
              />
            </div>
          )}
        </main>
      )}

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
