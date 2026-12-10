import {
  CURRENT_STORAGE_VERSION,
  DEFAULT_BEHAVIORS,
  DEFAULT_SCHEDULE_TEMPLATES,
  GROUP_META,
  createEmptyGroupCounts,
  createInitialDashboardState,
} from '../data/presets';
import {
  BehaviorColorKey,
  BehaviorItem,
  DashboardState,
  NoiseZone,
  ScheduleStep,
  ScheduleTemplate,
} from '../types/pbs';

export const STORAGE_KEY = 'pbs_classroom_dashboard_v1';

const VALID_COLOR_KEYS: BehaviorColorKey[] = ['sky', 'emerald', 'amber', 'violet', 'rose'];
const VALID_NOISE_ZONES: NoiseZone[] = ['quiet', 'group', 'free'];

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

function sanitizeBehaviors(raw: unknown): BehaviorItem[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_BEHAVIORS.map((item) => ({ ...item }));
  }

  const parsed: BehaviorItem[] = [];
  for (let i = 0; i < raw.length && parsed.length < 4; i += 1) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '';
    if (!title) continue;

    const colorKey = VALID_COLOR_KEYS.includes(obj.colorKey as BehaviorColorKey)
      ? (obj.colorKey as BehaviorColorKey)
      : VALID_COLOR_KEYS[parsed.length % VALID_COLOR_KEYS.length];

    parsed.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `beh-${i + 1}`,
      title,
      description: typeof obj.description === 'string' ? obj.description.trim() : '',
      emoji: typeof obj.emoji === 'string' && obj.emoji.trim() ? obj.emoji.trim() : '⭐',
      colorKey,
      count: Math.max(0, Math.floor(typeof obj.count === 'number' ? obj.count : 0)),
    });
  }

  if (parsed.length === 0) {
    return DEFAULT_BEHAVIORS.map((item) => ({ ...item }));
  }

  for (const fallback of DEFAULT_BEHAVIORS) {
    if (parsed.length >= 4) break;
    if (!parsed.some((item) => item.id === fallback.id)) {
      parsed.push({ ...fallback, count: 0 });
    }
  }

  return parsed.slice(0, 4);
}

function sanitizeSteps(raw: unknown): ScheduleStep[] {
  if (!Array.isArray(raw)) {
    return createInitialDashboardState().schedule.steps;
  }

  const steps: ScheduleStep[] = [];
  for (let i = 0; i < raw.length && steps.length < 4; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.text !== 'string' || !obj.text.trim()) continue;
    steps.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : `step-${i + 1}`,
      text: obj.text.trim(),
      done: Boolean(obj.done),
    });
  }
  return steps;
}

function sanitizeTemplates(raw: unknown): ScheduleTemplate[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_SCHEDULE_TEMPLATES.map((tpl) => ({ ...tpl, steps: [...tpl.steps] }));
  }

  const templates: ScheduleTemplate[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim() : '';
    const nowTitle = typeof obj.nowTitle === 'string' ? obj.nowTitle.trim() : '';
    const nextTitle = typeof obj.nextTitle === 'string' ? obj.nextTitle.trim() : '';
    const rawSteps = Array.isArray(obj.steps)
      ? obj.steps
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .map((s) => s.trim())
          .slice(0, 4)
      : [];

    if (!name || !nowTitle) continue;
    templates.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id : `tpl-custom-${i + 1}`,
      name,
      nowTitle,
      nextTitle: nextTitle || '다음 활동 준비',
      steps: rawSteps.length > 0 ? rawSteps : ['활동 순서 확인하기'],
    });
  }

  if (templates.length === 0) {
    return DEFAULT_SCHEDULE_TEMPLATES.map((tpl) => ({ ...tpl, steps: [...tpl.steps] }));
  }
  return templates;
}

export function normalizeDashboardState(raw: unknown): DashboardState {
  const fallback = createInitialDashboardState();
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const data = raw as Record<string, unknown>;
  const rawTimer = (data.timer && typeof data.timer === 'object' ? data.timer : {}) as Record<
    string,
    unknown
  >;
  const rawNoise = (data.noise && typeof data.noise === 'object' ? data.noise : {}) as Record<
    string,
    unknown
  >;
  const rawSchedule = (
    data.schedule && typeof data.schedule === 'object' ? data.schedule : {}
  ) as Record<string, unknown>;
  const rawBehavior = (
    data.behavior && typeof data.behavior === 'object' ? data.behavior : {}
  ) as Record<string, unknown>;

  const totalSeconds = Math.floor(clamp(Number(rawTimer.totalSeconds), 10, 7200, 600));
  const remainingSeconds = Math.floor(
    clamp(Number(rawTimer.remainingSeconds), 0, totalSeconds, totalSeconds)
  );

  const behaviors = sanitizeBehaviors(rawBehavior.behaviors);
  const groupCount = Math.floor(clamp(Number(rawBehavior.groupCount), 2, 6, 4));
  const baseGroupCounts = createEmptyGroupCounts(groupCount, behaviors);

  if (rawBehavior.groupCounts && typeof rawBehavior.groupCounts === 'object') {
    const incomingGroups = rawBehavior.groupCounts as Record<string, unknown>;
    for (let i = 0; i < groupCount; i += 1) {
      const groupId = GROUP_META[i].id;
      const groupRow = incomingGroups[groupId];
      if (groupRow && typeof groupRow === 'object') {
        const groupMap = groupRow as Record<string, unknown>;
        for (const beh of behaviors) {
          baseGroupCounts[groupId][beh.id] = Math.max(
            0,
            Math.floor(typeof groupMap[beh.id] === 'number' ? Number(groupMap[beh.id]) : 0)
          );
        }
      }
    }
  }

  const validGroupIds = GROUP_META.slice(0, groupCount).map((g) => g.id);
  const selectedGroupId =
    typeof data.selectedGroupId === 'string' && validGroupIds.includes(data.selectedGroupId)
      ? data.selectedGroupId
      : 'group-1';

  const undoStack = Array.isArray(rawBehavior.undoStack)
    ? rawBehavior.undoStack
        .filter((entry): entry is DashboardState['behavior']['undoStack'][number] => {
          if (!entry || typeof entry !== 'object') return false;
          const e = entry as Record<string, unknown>;
          return (
            typeof e.target === 'string' &&
            typeof e.behaviorId === 'string' &&
            typeof e.timestamp === 'number'
          );
        })
        .slice(-10)
    : [];

  const dailyLogs = Array.isArray(rawBehavior.dailyLogs)
    ? rawBehavior.dailyLogs.filter(
        (entry): entry is DashboardState['behavior']['dailyLogs'][number] => {
          if (!entry || typeof entry !== 'object') return false;
          const e = entry as Record<string, unknown>;
          return (
            typeof e.id === 'string' &&
            typeof e.timestamp === 'number' &&
            typeof e.target === 'string' &&
            typeof e.behaviorId === 'string' &&
            typeof e.behaviorTitle === 'string'
          );
        }
      )
    : [];

  return {
    version: CURRENT_STORAGE_VERSION,
    muted: Boolean(data.muted),
    selectedGroupId,
    timer: {
      totalSeconds,
      remainingSeconds,
      isRunning: false, // Always start paused safely on page reload
      isCompleted: remainingSeconds === 0 && Boolean(rawTimer.isCompleted),
      warningRatio: clamp(Number(rawTimer.warningRatio), 0.05, 0.5, 0.15),
    },
    noise: {
      zone: VALID_NOISE_ZONES.includes(rawNoise.zone as NoiseZone)
        ? (rawNoise.zone as NoiseZone)
        : 'group',
      threshold: Math.floor(clamp(Number(rawNoise.threshold), 10, 95, 60)),
      sensitivity: Number(clamp(Number(rawNoise.sensitivity), 0.5, 2.0, 1.0).toFixed(2)),
      simulationMode: Boolean(rawNoise.simulationMode),
      simulatedLevel: Math.floor(clamp(Number(rawNoise.simulatedLevel), 0, 100, 28)),
    },
    schedule: {
      nowTitle:
        typeof rawSchedule.nowTitle === 'string' && rawSchedule.nowTitle.trim()
          ? rawSchedule.nowTitle.trim()
          : fallback.schedule.nowTitle,
      nextTitle:
        typeof rawSchedule.nextTitle === 'string' && rawSchedule.nextTitle.trim()
          ? rawSchedule.nextTitle.trim()
          : fallback.schedule.nextTitle,
      steps: sanitizeSteps(rawSchedule.steps),
      customTemplates: sanitizeTemplates(rawSchedule.customTemplates),
    },
    behavior: {
      mode: rawBehavior.mode === 'group' ? 'group' : 'class',
      groupCount,
      dailyGoal: Math.floor(clamp(Number(rawBehavior.dailyGoal), 5, 200, 20)),
      rewardText:
        typeof rawBehavior.rewardText === 'string' && rawBehavior.rewardText.trim()
          ? rawBehavior.rewardText.trim()
          : fallback.behavior.rewardText,
      behaviors,
      groupCounts: baseGroupCounts,
      undoStack,
      dailyLogs,
    },
  };
}

export function loadDashboardState(): DashboardState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialDashboardState();
    }
    const parsed: unknown = JSON.parse(raw);
    return normalizeDashboardState(parsed);
  } catch {
    // Recover gracefully if localStorage is corrupted or blocked
    return createInitialDashboardState();
  }
}

export function saveDashboardState(state: DashboardState): boolean {
  try {
    const payload = JSON.stringify({
      ...state,
      version: CURRENT_STORAGE_VERSION,
    });
    window.localStorage.setItem(STORAGE_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export function exportSettingsJson(state: DashboardState): void {
  const today = new Date().toISOString().slice(0, 10);
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pbs_classroom_backup_${today}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseImportedJson(rawText: string): DashboardState | null {
  try {
    const parsed: unknown = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    return normalizeDashboardState(parsed);
  } catch {
    return null;
  }
}
