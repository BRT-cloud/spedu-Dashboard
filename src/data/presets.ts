import {
  BehaviorColorKey,
  BehaviorItem,
  DailyLogEntry,
  DashboardState,
  NoiseZone,
  ScheduleTemplate,
} from '../types/pbs';

export const CURRENT_STORAGE_VERSION = 1;

export interface BehaviorColorStyle {
  label: string;
  cardBg: string;
  cardBorder: string;
  cardHover: string;
  badgeBg: string;
  badgeText: string;
  barFill: string;
  ringFocus: string;
}

export const BEHAVIOR_COLOR_STYLES: Record<BehaviorColorKey, BehaviorColorStyle> = {
  sky: {
    label: '하늘',
    cardBg: 'bg-sky-50/90',
    cardBorder: 'border-sky-200',
    cardHover: 'hover:bg-sky-100/80 hover:border-sky-300',
    badgeBg: 'bg-sky-600',
    badgeText: 'text-sky-900',
    barFill: '#0284C7',
    ringFocus: 'focus-visible:ring-sky-500',
  },
  emerald: {
    label: '초록',
    cardBg: 'bg-emerald-50/90',
    cardBorder: 'border-emerald-200',
    cardHover: 'hover:bg-emerald-100/80 hover:border-emerald-300',
    badgeBg: 'bg-emerald-600',
    badgeText: 'text-emerald-900',
    barFill: '#059669',
    ringFocus: 'focus-visible:ring-emerald-500',
  },
  amber: {
    label: '노랑',
    cardBg: 'bg-amber-50/90',
    cardBorder: 'border-amber-200',
    cardHover: 'hover:bg-amber-100/80 hover:border-amber-300',
    badgeBg: 'bg-amber-600',
    badgeText: 'text-amber-900',
    barFill: '#D97706',
    ringFocus: 'focus-visible:ring-amber-500',
  },
  violet: {
    label: '보라',
    cardBg: 'bg-violet-50/90',
    cardBorder: 'border-violet-200',
    cardHover: 'hover:bg-violet-100/80 hover:border-violet-300',
    badgeBg: 'bg-violet-600',
    badgeText: 'text-violet-900',
    barFill: '#7C3AED',
    ringFocus: 'focus-visible:ring-violet-500',
  },
  rose: {
    label: '분홍',
    cardBg: 'bg-rose-50/90',
    cardBorder: 'border-rose-200',
    cardHover: 'hover:bg-rose-100/80 hover:border-rose-300',
    badgeBg: 'bg-rose-600',
    badgeText: 'text-rose-900',
    barFill: '#E11D48',
    ringFocus: 'focus-visible:ring-rose-500',
  },
};

export const GROUP_META: { id: string; label: string; icon: string }[] = [
  { id: 'group-1', label: '1모둠', icon: '🌱' },
  { id: 'group-2', label: '2모둠', icon: '🌿' },
  { id: 'group-3', label: '3모둠', icon: '🌻' },
  { id: 'group-4', label: '4모둠', icon: '🌊' },
  { id: 'group-5', label: '5모둠', icon: '☁️' },
  { id: 'group-6', label: '6모둠', icon: '⭐' },
];

export const NOISE_ZONE_PRESETS: Record<
  NoiseZone,
  { label: string; emoji: string; threshold: number; description: string }
> = {
  quiet: {
    label: '조용한 집중',
    emoji: '🤫',
    threshold: 35,
    description: '혼자 읽고 쓰며 집중하는 시간',
  },
  group: {
    label: '모둠 토의',
    emoji: '💬',
    threshold: 60,
    description: '모둠 친구에게만 들리는 목소리',
  },
  free: {
    label: '자유·발표',
    emoji: '🎉',
    threshold: 82,
    description: '활발하게 발표하고 소통하는 시간',
  },
};

export const DEFAULT_BEHAVIORS: BehaviorItem[] = [
  {
    id: 'beh-listen',
    title: '경청하기',
    description: '친구가 말할 때 눈으로 바라보며 듣기',
    emoji: '👂',
    colorKey: 'sky',
    count: 3,
  },
  {
    id: 'beh-care',
    title: '배려하기',
    description: '도움이 필요한 친구에게 다정한 말 건네기',
    emoji: '🤝',
    colorKey: 'emerald',
    count: 2,
  },
  {
    id: 'beh-safety',
    title: '질서·안전',
    description: '복도와 교실에서 걸어 다니기',
    emoji: '🛡️',
    colorKey: 'amber',
    count: 1,
  },
  {
    id: 'beh-challenge',
    title: '도전하기',
    description: '끝까지 포기하지 않고 해보기',
    emoji: '✨',
    colorKey: 'violet',
    count: 2,
  },
];

export const DEFAULT_SCHEDULE_TEMPLATES: ScheduleTemplate[] = [
  {
    id: 'tpl-morning',
    name: '아침 자습',
    nowTitle: '아침 독서와 하루 준비',
    nextTitle: '1교시 수업 시작',
    steps: [
      '가방 정리하고 알림장 확인하기',
      '오늘 읽을 책 골라 조용히 읽기',
      '수업 준비물 책상 위에 올려두기',
    ],
  },
  {
    id: 'tpl-group',
    name: '모둠 토의',
    nowTitle: '모둠 토의 활동',
    nextTitle: '발표 및 활동 정리',
    steps: [
      '오늘 토의 주제 함께 확인하기',
      '모둠 친구 의견 끝까지 경청하기',
      '우리 모둠 생각 한 문장으로 정리하기',
    ],
  },
  {
    id: 'tpl-individual',
    name: '개별 학습',
    nowTitle: '스스로 해보는 개별 학습',
    nextTitle: '짝과 풀이 나누기',
    steps: [
      '학습지 이름 쓰고 문제 천천히 읽기',
      '어려운 문제는 손 들어 도움 요청하기',
      '다 푼 뒤 한 번 더 스스로 확인하기',
    ],
  },
  {
    id: 'tpl-present',
    name: '발표·정리',
    nowTitle: '발표 듣고 배움 정리하기',
    nextTitle: '쉬는 시간',
    steps: [
      '발표하는 친구 바라보며 박수 보내기',
      '새롭게 알게 된 점 한 가지 말해보기',
      '책상 위 학습 도구 제자리에 정리하기',
    ],
  },
  {
    id: 'tpl-dismissal',
    name: '쉬는 시간·하교 준비',
    nowTitle: '쉬는 시간 및 하교 준비',
    nextTitle: '안전하게 귀가하기',
    steps: [
      '화장실 다녀오고 물 한 모금 마시기',
      '내일 준비물과 알림장 챙기기',
      '의자 밀어 넣고 주변 깔끔히 정리하기',
    ],
  },
];

export function createEmptyGroupCounts(
  groupCount: number,
  behaviors: BehaviorItem[]
): Record<string, Record<string, number>> {
  const result: Record<string, Record<string, number>> = {};
  for (let i = 0; i < Math.max(2, Math.min(6, groupCount)); i += 1) {
    const groupId = GROUP_META[i].id;
    result[groupId] = {};
    for (const behavior of behaviors) {
      result[groupId][behavior.id] = 0;
    }
  }
  return result;
}

function createInitialDemoLogs(behaviors: BehaviorItem[]): DailyLogEntry[] {
  const now = Date.now();
  const logs: DailyLogEntry[] = [];
  let offsetMinutes = 25;

  for (const behavior of behaviors) {
    for (let i = 0; i < behavior.count; i += 1) {
      logs.push({
        id: `demo-log-${behavior.id}-${i}`,
        timestamp: now - offsetMinutes * 60 * 1000,
        target: 'class',
        targetLabel: '우리 반 전체',
        behaviorId: behavior.id,
        behaviorTitle: behavior.title,
        emoji: behavior.emoji,
      });
      offsetMinutes = Math.max(1, offsetMinutes - 3);
    }
  }

  return logs.sort((a, b) => a.timestamp - b.timestamp);
}

export function createInitialDashboardState(): DashboardState {
  const behaviors = DEFAULT_BEHAVIORS.map((item) => ({ ...item }));
  const groupTemplate = DEFAULT_SCHEDULE_TEMPLATES[1]; // 모둠 토의

  return {
    version: CURRENT_STORAGE_VERSION,
    muted: false,
    selectedGroupId: 'group-1',
    timer: {
      totalSeconds: 600,
      remainingSeconds: 600,
      isRunning: false,
      isCompleted: false,
      warningRatio: 0.15,
    },
    noise: {
      zone: 'group',
      threshold: NOISE_ZONE_PRESETS.group.threshold,
      sensitivity: 1.0,
      simulationMode: false,
      simulatedLevel: 28,
    },
    schedule: {
      nowTitle: groupTemplate.nowTitle,
      nextTitle: groupTemplate.nextTitle,
      steps: groupTemplate.steps.map((text, index) => ({
        id: `step-init-${index + 1}`,
        text,
        done: index === 0,
      })),
      customTemplates: DEFAULT_SCHEDULE_TEMPLATES.map((tpl) => ({
        ...tpl,
        steps: [...tpl.steps],
      })),
    },
    behavior: {
      mode: 'class',
      groupCount: 4,
      dailyGoal: 20,
      rewardText: '🎁 우리 반 보상: 자유 놀이 5분!',
      behaviors,
      groupCounts: createEmptyGroupCounts(4, behaviors),
      undoStack: [],
      dailyLogs: createInitialDemoLogs(behaviors),
    },
  };
}
