import { GROUP_META } from '../data/presets';
import { BehaviorState } from '../types/pbs';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatTimeKorea(timestamp: number): string {
  const date = new Date(timestamp);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function getBehaviorDisplayCounts(behaviorState: BehaviorState): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const beh of behaviorState.behaviors) {
    if (behaviorState.mode === 'class') {
      totals[beh.id] = beh.count;
    } else {
      let sum = 0;
      for (let i = 0; i < behaviorState.groupCount; i += 1) {
        const groupId = GROUP_META[i].id;
        sum += behaviorState.groupCounts[groupId]?.[beh.id] ?? 0;
      }
      totals[beh.id] = sum;
    }
  }
  return totals;
}

export function exportDailySummaryCsv(behaviorState: BehaviorState): void {
  const today = new Date().toISOString().slice(0, 10);
  const counts = getBehaviorDisplayCounts(behaviorState);
  const totalCount = Object.values(counts).reduce((acc, n) => acc + n, 0);
  const achievementRate =
    behaviorState.dailyGoal > 0
      ? Math.round((totalCount / behaviorState.dailyGoal) * 100)
      : 0;

  const lines: string[] = [];

  lines.push(['구분', '항목', '값', '비고'].map(escapeCsvCell).join(','));
  lines.push(['요약', '날짜', today, '브라우저 로컬 저장 데이터'].map(escapeCsvCell).join(','));
  lines.push(
    [
      '요약',
      '운영 모드',
      behaviorState.mode === 'class' ? '우리 반 전체' : `모둠별 (${behaviorState.groupCount}모둠)`,
      '개인정보 미수집',
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    ['요약', '총 긍정행동 실천 횟수', totalCount, `오늘 목표 ${behaviorState.dailyGoal}회`]
      .map(escapeCsvCell)
      .join(',')
  );
  lines.push(
    ['요약', '목표 달성률', `${achievementRate}%`, behaviorState.rewardText]
      .map(escapeCsvCell)
      .join(',')
  );

  lines.push('');
  lines.push(['기대행동별 집계', '기대행동', '실천 횟수', '비율(%)'].map(escapeCsvCell).join(','));

  for (const beh of behaviorState.behaviors) {
    const count = counts[beh.id] ?? 0;
    const ratio = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
    lines.push(
      ['기대행동', `${beh.emoji} ${beh.title}`, count, `${ratio}%`].map(escapeCsvCell).join(',')
    );
  }

  if (behaviorState.mode === 'group') {
    lines.push('');
    const header = [
      '모둠별 집계',
      ...behaviorState.behaviors.map((b) => `${b.emoji} ${b.title}`),
      '모둠 합계',
    ];
    lines.push(header.map(escapeCsvCell).join(','));

    for (let i = 0; i < behaviorState.groupCount; i += 1) {
      const group = GROUP_META[i];
      const rowValues = behaviorState.behaviors.map(
        (b) => behaviorState.groupCounts[group.id]?.[b.id] ?? 0
      );
      const rowSum = rowValues.reduce((acc, n) => acc + n, 0);
      lines.push(
        [`${group.icon} ${group.label}`, ...rowValues, rowSum].map(escapeCsvCell).join(',')
      );
    }
  }

  lines.push('');
  lines.push(['상세 기록', '시각', '대상', '기대행동'].map(escapeCsvCell).join(','));
  for (const log of behaviorState.dailyLogs) {
    lines.push(
      ['기록', formatTimeKorea(log.timestamp), log.targetLabel, `${log.emoji} ${log.behaviorTitle}`]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  // UTF-8 BOM (\uFEFF) ensures Korean text displays properly in Microsoft Excel
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pbs_classroom_summary_${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
