import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ClipboardList,
  Edit3,
  Maximize2,
  Minimize2,
  Plus,
  Trash2,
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
      className="pixel-panel flex h-full min-h-0 flex-col bg-[#FFFDF8]/95 p-3.5"
    >
      {/* Header */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold leading-tight text-slate-900">
              지금 · 다음 할 일
            </h2>
            <p className="text-xs text-slate-500">단계를 눌러 완료 표시</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => (isEditing ? setIsEditing(false) : openEditor())}
            className={`pixel-btn inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold ${
              isEditing
                ? 'border-indigo-400 bg-indigo-50 text-indigo-900'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isEditing ? '취소' : '직접 수정'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label={isFocused ? '일정 안내판 확대 닫기' : '일정 안내판 집중 확대'}
            title={isFocused ? '4분할로 돌아가기' : '집중 확대 보기'}
          >
            {isFocused ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Routine Template Chips */}
      <div className="pbs-scroll mb-2 flex items-center gap-1.5 overflow-x-auto pb-1">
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
              className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors ${
                isCurrent
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50'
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
          className="pbs-scroll flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto rounded-xl border border-indigo-200 bg-indigo-50/40 p-3"
        >
          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-indigo-900">지금 할 일 (NOW)</span>
            <input
              type="text"
              value={draftNow}
              onChange={(e) => setDraftNow(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900"
              placeholder="예: 모둠 토의 활동"
              required
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900">세부 단계 (최대 4개)</span>
              {draftSteps.length < 4 && (
                <button
                  type="button"
                  onClick={handleAddDraftStep}
                  className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>단계 추가</span>
                </button>
              )}
            </div>
            {draftSteps.map((stepText, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <span className="w-5 text-center text-xs font-bold tabular-nums text-slate-500">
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
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-sm text-slate-900"
                  placeholder={`단계 ${idx + 1} 내용 입력`}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDraftStep(idx)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label={`${idx + 1}번 단계 삭제`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-bold text-slate-700">다음 할 일 (NEXT)</span>
            <input
              type="text"
              value={draftNext}
              onChange={(e) => setDraftNext(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-900"
              placeholder="예: 발표 및 활동 정리"
              required
            />
          </label>

          <div className="mt-auto flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              취소
            </button>
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              저장하기
            </button>
          </div>
        </form>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-2.5">
          {/* NOW Card */}
          <div className="flex min-h-0 flex-1 flex-col rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 rounded-md bg-indigo-600 px-2 py-0.5 text-xs font-extrabold tracking-wide text-white">
                  지금 (NOW)
                </span>
                <h3
                  className={`truncate font-extrabold text-slate-900 ${
                    isFocused ? 'text-2xl sm:text-3xl' : 'text-lg xl:text-xl'
                  }`}
                >
                  {schedule.nowTitle}
                </h3>
              </div>
              <span className="shrink-0 text-xs font-bold tabular-nums text-indigo-800">
                {completedCount}/{totalSteps} ({progressPercent}%)
              </span>
            </div>

            {/* Progress Bar */}
            <div
              className="mb-2.5 h-2.5 w-full overflow-hidden rounded-full bg-indigo-100"
              role="progressbar"
              aria-valuenow={progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Interactive Checklist (Max 4 steps) */}
            <ul className="pbs-scroll flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
              {schedule.steps.map((step, index) => (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => onToggleStep(step.id)}
                    aria-pressed={step.done}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 text-left transition-colors ${
                      isFocused ? 'py-3 text-lg' : 'py-2 text-sm xl:text-base'
                    } ${
                      step.done
                        ? 'border-emerald-200 bg-emerald-50/80 text-slate-500'
                        : 'border-white/90 bg-white text-slate-900 shadow-sm hover:border-indigo-200 hover:bg-indigo-50/40'
                    }`}
                  >
                    <span
                      className={`flex shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                        isFocused ? 'h-7 w-7' : 'h-5 w-5'
                      } ${
                        step.done
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <Check className={isFocused ? 'h-4 w-4' : 'h-3.5 w-3.5'} strokeWidth={3} />
                    </span>
                    <span className="shrink-0 text-xs font-bold tabular-nums text-slate-400">
                      {index + 1}
                    </span>
                    <span
                      className={`flex-1 font-semibold leading-snug ${
                        step.done ? 'line-through decoration-emerald-500/70' : ''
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
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-200 px-2 py-0.5 text-xs font-extrabold text-slate-700">
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                다음 (NEXT)
              </span>
              <span
                className={`truncate font-bold text-slate-800 ${
                  isFocused ? 'text-xl' : 'text-sm xl:text-base'
                }`}
              >
                {schedule.nextTitle}
              </span>
            </div>
            <span className="shrink-0 text-xs font-medium text-slate-500">미리 안내</span>
          </div>
        </div>
      )}
    </section>
  );
};
