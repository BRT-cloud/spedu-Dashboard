export type NoiseZone = 'quiet' | 'group' | 'free';

export type BehaviorMode = 'class' | 'group';

export type BehaviorColorKey = 'sky' | 'emerald' | 'amber' | 'violet' | 'rose';

export type FocusModuleId = 'timer' | 'noise' | 'schedule' | 'behavior' | null;

export interface TimerState {
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  isCompleted: boolean;
  warningRatio: number;
}

export interface NoiseState {
  zone: NoiseZone;
  threshold: number;
  sensitivity: number;
  simulationMode: boolean;
  simulatedLevel: number;
}

export interface NoiseLiveStatus {
  level: number;
  approxDb: number;
  isCaution: boolean;
  isMeasuring: boolean;
}

export interface ScheduleStep {
  id: string;
  text: string;
  done: boolean;
}

export interface ScheduleTemplate {
  id: string;
  name: string;
  nowTitle: string;
  nextTitle: string;
  steps: string[];
}

export interface ScheduleState {
  nowTitle: string;
  nextTitle: string;
  steps: ScheduleStep[];
  customTemplates: ScheduleTemplate[];
}

export interface BehaviorItem {
  id: string;
  title: string;
  description: string;
  emoji: string;
  colorKey: BehaviorColorKey;
  count: number;
}

export interface UndoEntry {
  target: 'class' | string;
  behaviorId: string;
  timestamp: number;
}

export interface DailyLogEntry {
  id: string;
  timestamp: number;
  target: 'class' | string;
  targetLabel: string;
  behaviorId: string;
  behaviorTitle: string;
  emoji: string;
}

export interface BehaviorState {
  mode: BehaviorMode;
  groupCount: number;
  dailyGoal: number;
  rewardText: string;
  behaviors: BehaviorItem[];
  groupCounts: Record<string, Record<string, number>>;
  undoStack: UndoEntry[];
  dailyLogs: DailyLogEntry[];
}

export interface DashboardState {
  version: number;
  muted: boolean;
  selectedGroupId: string;
  timer: TimerState;
  noise: NoiseState;
  schedule: ScheduleState;
  behavior: BehaviorState;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'positive' | 'info' | 'warning';
}
