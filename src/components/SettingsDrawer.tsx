import React, { useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BEHAVIOR_COLOR_STYLES } from '../data/presets';
import {
  BehaviorColorKey,
  BehaviorItem,
  DashboardState,
  ScheduleTemplate,
} from '../types/pbs';
import { exportDailySummaryCsv } from '../utils/export';
import { exportSettingsJson, parseImportedJson } from '../utils/storage';

interface SettingsDrawerProps {
  isOpen: boolean;
  state: DashboardState;
  onClose: () => void;
  onUpdateBehaviors: (behaviors: BehaviorItem[]) => void;
  onUpdateBehaviorConfig: (patch: {
    dailyGoal?: number;
    rewardText?: string;
    groupCount?: number;
  }) => void;
  onUpdateTemplates: (templates: ScheduleTemplate[]) => void;
  onResetTodayRecords: () => void;
  onImportState: (nextState: DashboardState) => void;
  onRestoreDefaults: () => void;
  onNotify: (text: string, tone?: 'positive' | 'info' | 'warning') => void;
}

const COLOR_OPTIONS: BehaviorColorKey[] = ['sky', 'emerald', 'amber', 'violet', 'rose'];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  state,
  onClose,
  onUpdateBehaviors,
  onUpdateBehaviorConfig,
  onUpdateTemplates,
  onResetTodayRecords,
  onImportState,
  onRestoreDefaults,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  if (!isOpen) return null;

  const { behavior, schedule } = state;

  const handleBehaviorFieldChange = (
    id: string,
    field: keyof BehaviorItem,
    value: string
  ) => {
    const next = behavior.behaviors.slice(0, 4).map((item) =>
      item.id === id ? { ...item, [field]: value } : item
    );
    onUpdateBehaviors(next);
  };

  const handleTemplateChange = (
    id: string,
    patch: Partial<ScheduleTemplate>
  ) => {
    const next = schedule.customTemplates.map((tpl) =>
      tpl.id === id ? { ...tpl, ...patch } : tpl
    );
    onUpdateTemplates(next);
  };

  const handleAddTemplate = () => {
    const newTpl: ScheduleTemplate = {
      id: `tpl-${Date.now()}`,
      name: '새 루틴',
      nowTitle: '새로운 수업 활동',
      nextTitle: '정리 및 다음 활동',
      steps: ['활동 목표 확인하기', '친구와 협력하며 참여하기', '활동 마무리 정리하기'],
    };
    onUpdateTemplates([...schedule.customTemplates, newTpl]);
  };

  const handleDeleteTemplate = (id: string) => {
    if (schedule.customTemplates.length <= 1) return;
    onUpdateTemplates(schedule.customTemplates.filter((t) => t.id !== id));
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const imported = parseImportedJson(text);
      if (!imported) {
        onNotify('JSON 파일 형식을 읽을 수 없습니다. 올바른 백업 파일인지 확인해 주세요.', 'warning');
        return;
      }
      onImportState(imported);
      onNotify('백업 설정을 성공적으로 불러왔습니다.', 'positive');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="교사용 설정 및 백업 패널"
    >
      {/* Backdrop */}
      <button
        type="button"
        onClick={onClose}
        className="flex-1 cursor-default"
        aria-label="설정 패널 닫기"
      />

      {/* Drawer Panel */}
      <aside className="flex h-full w-full max-w-lg flex-col border-l border-[#DFDDD6] bg-[#F4F3EE] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#DFDDD6] bg-[#FDFCFA] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#181816] text-[#FDFCFA]">
              <Settings className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#181816]">교사 설정 및 백업</h2>
              <p className="text-xs text-[#68665E]">
                모든 변경 사항은 브라우저 로컬에 즉시 저장됩니다
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] p-2 text-[#68665E] hover:bg-[#F4F3EE] hover:text-[#181816]"
            aria-label="닫기"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="pbs-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 1. Goal, Reward & Group Settings */}
          <section className="space-y-3 rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] p-4">
            <h3 className="text-sm font-bold text-[#181816]">
              오늘 목표, 보상, 모둠 수
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold text-slate-600">오늘 목표 횟수 (5~200)</span>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={behavior.dailyGoal}
                  onChange={(e) => {
                    const val = Math.max(5, Math.min(200, Number(e.target.value) || 20));
                    onUpdateBehaviorConfig({ dailyGoal: val });
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold tabular-nums text-slate-900"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-xs font-bold text-slate-600">모둠 수 (2~6모둠)</span>
                <select
                  value={behavior.groupCount}
                  onChange={(e) =>
                    onUpdateBehaviorConfig({ groupCount: Number(e.target.value) })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-bold text-slate-900"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}모둠
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-bold text-slate-600">목표 달성 보상 문구</span>
              <input
                type="text"
                value={behavior.rewardText}
                onChange={(e) => onUpdateBehaviorConfig({ rewardText: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-900"
                placeholder="예: 🎁 우리 반 보상: 자유 놀이 5분!"
              />
            </label>
          </section>

          {/* 2. Expected Behaviors (4 fixed items) */}
          <section className="space-y-3 rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] p-4">
            <div>
              <h3 className="text-sm font-bold text-[#181816]">
                긍정 기대행동 편집 (4개)
              </h3>
              <p className="text-xs text-[#68665E]">대시보드에 표시되는 4가지 기대행동을 수정할 수 있습니다</p>
            </div>

            <div className="space-y-2.5">
              {behavior.behaviors.slice(0, 4).map((item, idx) => (
                <div
                  key={item.id}
                  className="space-y-2 rounded-lg border border-[#DFDDD6] bg-[#F4F3EE] p-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold tabular-nums text-[#68665E]">
                      키 {idx + 1}
                    </span>
                    <input
                      type="text"
                      value={item.emoji}
                      onChange={(e) =>
                        handleBehaviorFieldChange(item.id, 'emoji', e.target.value.slice(0, 4))
                      }
                      className="w-12 rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-2 py-1 text-center text-base"
                      aria-label="기호"
                    />
                    <input
                      type="text"
                      value={item.title}
                      onChange={(e) =>
                        handleBehaviorFieldChange(item.id, 'title', e.target.value)
                      }
                      className="flex-1 rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-2.5 py-1 text-sm font-bold text-[#181816]"
                      placeholder="기대행동 이름"
                    />
                    <select
                      value={item.colorKey}
                      onChange={(e) =>
                        handleBehaviorFieldChange(item.id, 'colorKey', e.target.value)
                      }
                      className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-2 py-1 text-xs font-semibold text-[#181816]"
                      aria-label="색상 선택"
                    >
                      {COLOR_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {BEHAVIOR_COLOR_STYLES[c].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      handleBehaviorFieldChange(item.id, 'description', e.target.value)
                    }
                    className="w-full rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-2.5 py-1 text-xs text-[#68665E]"
                    placeholder="학생들에게 보여줄 긍정 실천 안내 문구"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* 3. Schedule Routine Templates */}
          <section className="space-y-3 rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#181816]">
                  일정 루틴 템플릿 편집
                </h3>
                <p className="text-xs text-[#68665E]">세부 단계는 줄바꿈으로 구분합니다 (최대 4줄)</p>
              </div>
              <button
                type="button"
                onClick={handleAddTemplate}
                className="inline-flex items-center gap-1 rounded-lg bg-[#181816] px-2.5 py-1.5 text-xs font-semibold text-[#FDFCFA] hover:bg-[#2E2E2B]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>템플릿 추가</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {schedule.customTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={tpl.name}
                      onChange={(e) => handleTemplateChange(tpl.id, { name: e.target.value })}
                      className="w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
                      placeholder="버튼 이름"
                    />
                    <input
                      type="text"
                      value={tpl.nowTitle}
                      onChange={(e) =>
                        handleTemplateChange(tpl.id, { nowTitle: e.target.value })
                      }
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
                      placeholder="지금 할 일 제목"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      disabled={schedule.customTemplates.length <= 1}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      aria-label={`${tpl.name} 템플릿 삭제`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={tpl.nextTitle}
                    onChange={(e) =>
                      handleTemplateChange(tpl.id, { nextTitle: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
                    placeholder="다음 할 일 제목"
                  />
                  <textarea
                    rows={3}
                    value={tpl.steps.join('\n')}
                    onChange={(e) => {
                      const lines = e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter((s) => s.length > 0)
                        .slice(0, 4);
                      handleTemplateChange(tpl.id, {
                        steps: lines.length > 0 ? lines : ['활동 순서 확인하기'],
                      });
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-700"
                    placeholder="세부 단계를 한 줄씩 입력하세요 (최대 4줄)"
                  />
                </div>
              ))}
            </div>
          </section>

          {/* 4. Data Export, Backup & Reset */}
          <section className="space-y-2.5 rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] p-4">
            <h3 className="text-sm font-bold text-[#181816]">
              데이터 관리 및 엑셀 내보내기
            </h3>

            <button
              type="button"
              onClick={() => {
                exportDailySummaryCsv(behavior);
                onNotify('오늘 학급 긍정행동 요약 CSV를 다운로드했습니다. (엑셀 한글 호환)', 'positive');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1F5E43] px-4 py-2.5 text-sm font-semibold text-[#FDFCFA] transition-colors hover:bg-[#184B35]"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>오늘 학급 긍정행동 요약 CSV 다운로드</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  exportSettingsJson(state);
                  onNotify('설정 및 기록 JSON 백업 파일을 저장했습니다.', 'info');
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-3 py-2 text-xs font-semibold text-[#181816] hover:bg-[#F4F3EE]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>설정 JSON 내보내기</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-3 py-2 text-xs font-semibold text-[#181816] hover:bg-[#F4F3EE]"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>설정 JSON 가져오기</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileImport}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onResetTodayRecords();
                  onNotify('오늘의 긍정행동 실천 기록을 0으로 초기화했습니다.', 'info');
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E6C7A8] bg-[#FAF1E8] px-3 py-2 text-xs font-semibold text-[#B85D19] hover:bg-[#F4E4D4]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>오늘 실천 기록만 초기화</span>
              </button>

              {confirmResetAll ? (
                <button
                  type="button"
                  onClick={() => {
                    onRestoreDefaults();
                    setConfirmResetAll(false);
                    onNotify('모든 설정과 데이터를 초기 기본값으로 복원했습니다.', 'info');
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-[#8F3F38] px-3 py-2 text-xs font-semibold text-[#FDFCFA] hover:bg-[#76322C]"
                >
                  <span>정말 기본값 복원?</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E2C6C3] bg-[#FBF2F1] px-3 py-2 text-xs font-semibold text-[#8F3F38] hover:bg-[#F5E4E2]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>전체 기본값 복원</span>
                </button>
              )}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};
