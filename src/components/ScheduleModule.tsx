import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ClipboardList,
  Edit3,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ScheduleState, ScheduleTemplate } from '../types/pbs';

interface ScheduleModuleProps {
  schedule: ScheduleState;
  isFocused: boolean;
  onToggleFocus: () => void;
  onToggleStep: (stepId: string) => void;
  onApplyTemplate: (template: ScheduleTemplate) => void;
  onUpdateSchedule: (nextSchedule: Partial<ScheduleState>) => void;
}

export const ScheduleModule: React.FC<ScheduleModuleProps> = ({
  schedule,
  isFocused,
  onToggleFocus,
  onToggleStep,
  onApplyTemplate,
  onUpdateSchedule,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftNow, setDraftNow] = useState(schedule.nowTitle);
  const [draftNext, setDraftNext] = useState(schedule.nextTitle);
  const [draftSteps, setDraftSteps] = useState<string[]>(schedule.steps.map((s) => s.text));

  const completedCount = schedule.steps.filter((s) => s.done).length;
  const totalSteps = schedule.steps.length;
  const progressPercent = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  const openEditor = () => {
    setDraftNow(schedule.nowTitle);
    setDraftNext(schedule.nextTitle);
    setDraftSteps(schedule.steps.map((s) => s.text));
    setIsEditing(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedSteps = draftSteps
      .map((text) => text.trim())
      .filter((text) => text.length > 0)
      .slice(0, 4);

    onUpdateSchedule({
      nowTitle: draftNow.trim() || schedule.nowTitle,
      nextTitle: draftNext.trim() || schedule.nextTitle,
      steps: cleanedSteps.map((text, idx) => ({
        id: schedule.steps[idx]?.id ?? `step-${Date.now()}-${idx}`,
        text,
        done: schedule.steps[idx]?.text === text ? schedule.steps[idx].done : false,
      })),
    });
    setIsEditing(false);
  };

  const handleAddDraftStep = () => {
    if (draftSteps.length >= 4) return;
    setDraftSteps((prev) => [...prev, '']);
  };

  const handleRemoveDraftStep = (index: number) => {
    setDraftSteps((prev) => prev.filter((_, idx) => idx !== index));
  };

  return (
    <section
      aria-label="지금 할 일 및 다음 할 일 안내판"
      className="flex h-full min-h-0 flex-col rounded-2xl border border-[#D4D1C7] bg-[#FDFCFA] p-5 shadow-[0_24px_60px_rgba(24,24,22,0.14)]"
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[#DFDDD6] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFDDD6] bg-[#F4F3EE] text-[#181816]">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold leading-tight text-[#181816]">
              지금 할 일과 다음 할 일
            </h2>
            <p className="text-xs text-[#68665E]">단계를 누르면 완료 표시됩니다</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (isEditing ? setIsEditing(false) : openEditor())}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              isEditing
                ? 'border-[#181816] bg-[#181816] text-[#FDFCFA]'
                : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#68665E] hover:bg-[#F4F3EE] hover:text-[#181816]'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEditing ? '취소' : '직접 수정'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] p-1.5 text-[#68665E] transition-colors hover:bg-[#F4F3EE] hover:text-[#181816]"
            aria-label="일정 안내판 창 닫기"
            title="닫기 (Esc)"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Routine Template Chips */}
      <div className="pbs-scroll mb-3 flex items-center gap-1.5 overflow-x-auto pb-1">
        {schedule.customTemplates.map((tpl) => {
          const isCurrent = tpl.nowTitle === schedule.nowTitle;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setIsEditing(false);
                onApplyTemplate(tpl);
              }}
              className={`shrink-0 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                isCurrent
                  ? 'border-[#181816] bg-[#181816] text-[#FDFCFA]'
                  : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#68665E] hover:bg-[#F4F3EE] hover:text-[#181816]'
              }`}
            >
              {tpl.name}
            </button>
          );
        })}
      </div>

      {isEditing ? (
        <form
          onSubmit={handleSaveEdit}
          className="pbs-scroll flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-xl border border-[#DFDDD6] bg-[#F4F3EE] p-3.5"
        >
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[#181816]">지금 할 일</span>
            <input
              type="text"
              value={draftNow}
              onChange={(e) => setDraftNow(e.target.value)}
              className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-3 py-1.5 text-sm font-semibold text-[#181816]"
              placeholder="예: 모둠 토의 활동"
              required
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#181816]">세부 단계 (최대 4개)</span>
              {draftSteps.length < 4 && (
                <button
                  type="button"
                  onClick={handleAddDraftStep}
                  className="inline-flex items-center gap-1 rounded-md border border-[#DFDDD6] bg-[#FDFCFA] px-2 py-0.5 text-xs font-semibold text-[#181816] hover:bg-[#F4F3EE]"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>단계 추가</span>
                </button>
              )}
            </div>
            {draftSteps.map((stepText, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <span className="w-5 text-center text-xs font-bold tabular-nums text-[#68665E]">
                  {idx + 1}.
                </span>
                <input
                  type="text"
                  value={stepText}
                  onChange={(e) =>
                    setDraftSteps((prev) =>
                      prev.map((val, i) => (i === idx ? e.target.value : val))
                    )
                  }
                  className="flex-1 rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-2.5 py-1 text-sm text-[#181816]"
                  placeholder={`단계 ${idx + 1} 내용 입력`}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDraftStep(idx)}
                  className="rounded-lg p-1 text-[#68665E] hover:bg-[#FAF1E8] hover:text-[#B85D19]"
                  aria-label={`${idx + 1}번 단계 삭제`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-[#181816]">다음 할 일</span>
            <input
              type="text"
              value={draftNext}
              onChange={(e) => setDraftNext(e.target.value)}
              className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-3 py-1.5 text-sm font-semibold text-[#181816]"
              placeholder="예: 발표 및 활동 정리"
              required
            />
          </label>

          <div className="mt-auto flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] px-3 py-1.5 text-xs font-semibold text-[#68665E] hover:text-[#181816]"
            >
              취소
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#181816] px-4 py-1.5 text-xs font-semibold text-[#FDFCFA] hover:bg-[#2E2E2B]"
            >
              저장하기
            </button>
          </div>
        </form>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {/* NOW Card */}
          <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-[#DFDDD6] bg-[#F4F3EE] p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 text-xs font-bold tracking-wide text-[#1F5E43]">
                  지금
                </span>
                <h3
                  className={`truncate font-bold text-[#181816] ${
                    isFocused ? 'text-xl sm:text-2xl' : 'text-lg xl:text-xl'
                  }`}
                >
                  {schedule.nowTitle}
                </h3>
              </div>
              <span className="shrink-0 text-xs font-bold tabular-nums text-[#1F5E43]">
                {completedCount}/{totalSteps} ({progressPercent}%)
              </span>
            </div>

            {/* Progress Bar */}
            <div
              className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-[#DFDDD6]"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-[#1F5E43] transition-[width] duration-300 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Interactive Checklist (Max 4 steps) */}
            <ul className="pbs-scroll flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
              {schedule.steps.map((step, index) => (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => onToggleStep(step.id)}
                    aria-pressed={step.done}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3.5 text-left transition-colors ${
                      isFocused ? 'py-3 text-base sm:text-lg' : 'py-2 text-sm xl:text-base'
                    } ${
                      step.done
                        ? 'border-[#C6DDD0] bg-[#EEF4F0] text-[#68665E]'
                        : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#181816] hover:border-[#9C9990]'
                    }`}
                  >
                    <span
                      className={`flex shrink-0 items-center justify-center rounded-md border transition-colors ${
                        isFocused ? 'h-6 w-6' : 'h-5 w-5'
                      } ${
                        step.done
                          ? 'border-[#1F5E43] bg-[#1F5E43] text-[#FDFCFA]'
                          : 'border-[#CFCBC0] bg-[#FDFCFA] text-transparent'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-[#9C9990]">
                      {index + 1}
                    </span>
                    <span
                      className={`flex-1 font-medium leading-snug ${
                        step.done ? 'line-through decoration-[#1F5E43]/50' : ''
                      }`}
                    >
                      {step.text}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* NEXT Preview Card */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#DFDDD6] bg-[#FDFCFA] px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#68665E]">
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                다음
              </span>
              <span
                className={`truncate font-bold text-[#181816] ${
                  isFocused ? 'text-lg' : 'text-sm xl:text-base'
                }`}
              >
                {schedule.nextTitle}
              </span>
            </div>
            <span className="shrink-0 text-xs font-medium text-[#9C9990]">미리 안내</span>
          </div>
        </div>
      )}
    </section>
  );
};
