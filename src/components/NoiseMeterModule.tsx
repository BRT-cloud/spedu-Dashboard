import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  MicOff,
  ShieldCheck,
  Sliders,
  Volume2,
  X,
} from 'lucide-react';
import { NOISE_ZONE_PRESETS } from '../data/presets';
import { NoiseLiveStatus, NoiseState, NoiseZone } from '../types/pbs';

interface NoiseMeterModuleProps {
  noise: NoiseState;
  isFocused: boolean;
  onToggleFocus: () => void;
  onUpdateNoise: (patch: Partial<NoiseState>) => void;
  onLiveStatusChange: (status: NoiseLiveStatus) => void;
}

const ZONE_KEYS: NoiseZone[] = ['quiet', 'group', 'free'];
const HYSTERESIS_MS = 3000;
const EMA_ALPHA = 0.2;

export const NoiseMeterModule: React.FC<NoiseMeterModuleProps> = ({
  noise,
  isFocused,
  onToggleFocus,
  onUpdateNoise,
  onLiveStatusChange,
}) => {
  const [isMicActive, setIsMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [displayLevel, setDisplayLevel] = useState<number>(noise.simulatedLevel);
  const [isCaution, setIsCaution] = useState(false);
  const [exceedSeconds, setExceedSeconds] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const emaRef = useRef<number>(0);
  const exceedStartRef = useRef<number | null>(null);

  const thresholdRef = useRef(noise.threshold);
  const sensitivityRef = useRef(noise.sensitivity);
  thresholdRef.current = noise.threshold;
  sensitivityRef.current = noise.sensitivity;

  const stopMicrophone = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (ctx.state !== 'closed') {
        void ctx.close();
      }
    }
    analyserRef.current = null;
    exceedStartRef.current = null;
    setIsMicActive(false);
    setIsCaution(false);
    setExceedSeconds(0);
  }, []);

  const updateHysteresis = useCallback((currentLevel: number, threshold: number) => {
    const now = Date.now();
    if (currentLevel > threshold) {
      if (exceedStartRef.current === null) {
        exceedStartRef.current = now;
      }
      const elapsed = now - exceedStartRef.current;
      setExceedSeconds(Math.min(3, Number((elapsed / 1000).toFixed(1))));
      if (elapsed >= HYSTERESIS_MS) {
        setIsCaution(true);
      }
    } else {
      exceedStartRef.current = null;
      setExceedSeconds(0);
      setIsCaution(false);
    }
  }, []);

  const startMicrophone = useCallback(async () => {
    setMicError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('이 브라우저에서는 마이크 측정을 지원하지 않습니다. 시뮬레이션 모드를 사용해 주세요.');
      onUpdateNoise({ simulationMode: true });
      return;
    }

    try {
      stopMicrophone();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        stream.getTracks().forEach((t) => t.stop());
        setMicError('Web Audio API를 사용할 수 없어 시뮬레이션 모드로 전환합니다.');
        onUpdateNoise({ simulationMode: true });
        return;
      }

      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.3;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;
      emaRef.current = 0;
      exceedStartRef.current = null;

      onUpdateNoise({ simulationMode: false });
      setIsMicActive(true);

      const timeDomainData = new Float32Array(analyser.fftSize);
      const byteFallback = new Uint8Array(analyser.fftSize);

      const tick = () => {
        const currentAnalyser = analyserRef.current;
        if (!currentAnalyser) return;

        let sumSquares = 0;
        if (typeof currentAnalyser.getFloatTimeDomainData === 'function') {
          currentAnalyser.getFloatTimeDomainData(timeDomainData);
          for (let i = 0; i < timeDomainData.length; i += 1) {
            const sample = timeDomainData[i];
            sumSquares += sample * sample;
          }
        } else {
          currentAnalyser.getByteTimeDomainData(byteFallback);
          for (let i = 0; i < byteFallback.length; i += 1) {
            const normalized = (byteFallback[i] - 128) / 128;
            sumSquares += normalized * normalized;
          }
        }

        const rms = Math.sqrt(sumSquares / timeDomainData.length);
        const rawLevel = Math.min(
          100,
          Math.max(0, Math.pow(rms, 0.62) * 165 * sensitivityRef.current)
        );
        emaRef.current = EMA_ALPHA * rawLevel + (1 - EMA_ALPHA) * emaRef.current;
        const smoothed = Math.round(emaRef.current);

        setDisplayLevel(smoothed);
        updateHysteresis(smoothed, thresholdRef.current);

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch {
      stopMicrophone();
      setMicError('마이크 권한이 허용되지 않았거나 장치를 찾을 수 없어 시뮬레이션 테스트 모드로 전환했습니다.');
      onUpdateNoise({ simulationMode: true });
    }
  }, [onUpdateNoise, stopMicrophone, updateHysteresis]);

  // Simulation mode interval for 3-second hysteresis
  useEffect(() => {
    if (!noise.simulationMode) {
      if (!isMicActive) {
        setDisplayLevel(0);
        setIsCaution(false);
        setExceedSeconds(0);
        exceedStartRef.current = null;
      }
      return;
    }

    // Ensure mic is stopped when entering simulation mode
    if (isMicActive) {
      stopMicrophone();
    }

    setDisplayLevel(noise.simulatedLevel);
    const interval = window.setInterval(() => {
      updateHysteresis(noise.simulatedLevel, noise.threshold);
    }, 200);

    return () => window.clearInterval(interval);
  }, [
    isMicActive,
    noise.simulatedLevel,
    noise.simulationMode,
    noise.threshold,
    stopMicrophone,
    updateHysteresis,
  ]);

  // Report live status to parent for Focus Mode mini bar
  const approxDb = Math.round(30 + displayLevel * 0.65);
  const isMeasuring = isMicActive || noise.simulationMode;

  useEffect(() => {
    onLiveStatusChange({
      level: displayLevel,
      approxDb,
      isCaution,
      isMeasuring,
    });
  }, [approxDb, displayLevel, isCaution, isMeasuring, onLiveStatusChange]);

  // Always clean up audio resources on unmount
  useEffect(() => {
    return () => {
      stopMicrophone();
    };
  }, [stopMicrophone]);

  const handleSelectZone = (zone: NoiseZone) => {
    onUpdateNoise({
      zone,
      threshold: NOISE_ZONE_PRESETS[zone].threshold,
    });
  };

  // Segmented bar meter parameters (20 segments)
  const totalSegments = 20;
  const activeSegments = Math.round((displayLevel / 100) * totalSegments);

  return (
    <section
      aria-label="실시간 데시벨 소음 측정기"
      className={`flex h-full min-h-0 flex-col rounded-2xl border bg-[#FDFCFA] p-5 shadow-[0_24px_60px_rgba(24,24,22,0.14)] transition-colors ${
        isCaution ? 'border-[#D99B66]' : 'border-[#D4D1C7]'
      }`}
    >
      {/* Header */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#DFDDD6] pb-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
              isCaution
                ? 'border-[#E6C7A8] bg-[#FAF1E8] text-[#B85D19]'
                : isMeasuring
                  ? 'border-[#C6DDD0] bg-[#EEF4F0] text-[#1F5E43]'
                  : 'border-[#DFDDD6] bg-[#F4F3EE] text-[#181816]'
            }`}
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold leading-tight text-[#181816]">
              교실 목소리 크기
            </h2>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F5E43]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              녹음, 저장 안 함 (실시간 측정만)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isMicActive ? (
            <button
              type="button"
              onClick={stopMicrophone}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#8F3F38] px-3 py-1.5 text-xs font-semibold text-[#FDFCFA] transition-colors hover:bg-[#76322C]"
            >
              <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>측정 중지</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startMicrophone()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F5E43] px-3 py-1.5 text-xs font-semibold text-[#FDFCFA] transition-colors hover:bg-[#184B35]"
            >
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />
              <span>마이크 측정</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!noise.simulationMode && isMicActive) {
                stopMicrophone();
              }
              onUpdateNoise({ simulationMode: !noise.simulationMode });
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              noise.simulationMode
                ? 'border-[#181816] bg-[#181816] text-[#FDFCFA]'
                : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#68665E] hover:bg-[#F4F3EE] hover:text-[#181816]'
            }`}
            title="마이크 없이 슬라이더로 테스트"
          >
            <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
            <span>테스트</span>
          </button>

          <button
            type="button"
            onClick={onToggleFocus}
            className="rounded-lg border border-[#DFDDD6] bg-[#FDFCFA] p-1.5 text-[#68665E] transition-colors hover:bg-[#F4F3EE] hover:text-[#181816]"
            aria-label="소음 측정기 창 닫기"
            title="닫기 (Esc)"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {micError && (
        <div className="mb-3 rounded-xl border border-[#E6C7A8] bg-[#FAF1E8] px-3 py-2 text-xs font-medium text-[#B85D19]">
          {micError}
        </div>
      )}

      {/* Status Banner (Color + Icon + Text) */}
      <div
        role="status"
        aria-live="polite"
        className={`mb-3 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
          !isMeasuring
            ? 'border-[#DFDDD6] bg-[#F4F3EE] text-[#68665E]'
            : isCaution
              ? 'border-[#E6C7A8] bg-[#FAF1E8] text-[#B85D19]'
              : 'border-[#C6DDD0] bg-[#EEF4F0] text-[#1F5E43]'
        }`}
      >
        <div className="flex items-center gap-2">
          {!isMeasuring ? (
            <MicOff className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : isCaution ? (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span className={`font-semibold ${isFocused ? 'text-base sm:text-lg' : 'text-sm'}`}>
            {!isMeasuring
              ? '측정 대기 중입니다. 마이크 측정 또는 테스트 버튼을 눌러 시작하세요.'
              : isCaution
                ? '조금만 더 작은 목소리로 이야기해 볼까요?'
                : '적절한 목소리를 유지하고 있어요.'}
          </span>
        </div>

        {isMeasuring && !isCaution && exceedSeconds > 0 && (
          <span className="shrink-0 rounded-md bg-[#FAF1E8] px-2 py-0.5 text-xs font-bold tabular-nums text-[#B85D19]">
            확인 중 {exceedSeconds.toFixed(1)}초/3초
          </span>
        )}
      </div>

      {/* Pure SVG Segmented Decibel Gauge */}
      <div className="mb-3 flex flex-col gap-2">
        <div className="flex items-end justify-between">
          <div className="flex items-baseline gap-2">
            <span
              className={`font-bold tabular-nums leading-none ${
                isFocused ? 'text-5xl' : 'text-3xl'
              } ${isCaution ? 'text-[#B85D19]' : 'text-[#181816]'}`}
            >
              {isMeasuring ? displayLevel : '--'}
            </span>
            <span className="text-xs font-semibold tabular-nums text-[#68665E]">
              / 100 {isMeasuring ? `(참고 약 ${approxDb} dB)` : ''}
            </span>
          </div>
          <span className="rounded-lg border border-[#DFDDD6] bg-[#F4F3EE] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#181816]">
            기준선 {noise.threshold}
          </span>
        </div>

        <svg
          viewBox="0 0 400 46"
          className={`w-full ${isFocused ? 'h-16' : 'h-11'}`}
          role="img"
          aria-label={`현재 소음 수치 ${displayLevel}, 기준선 ${noise.threshold}`}
        >
          {/* Background track */}
          <rect x="0" y="10" width="400" height="24" rx="6" fill="#F4F3EE" />

          {/* 20 Color-coded Segments */}
          {Array.from({ length: totalSegments }, (_, idx) => {
            const segPercent = ((idx + 1) / totalSegments) * 100;
            const isLit = isMeasuring && idx < activeSegments;
            const isOverThreshold = segPercent > noise.threshold;
            const fillColor = !isLit
              ? '#E5E3DC'
              : isOverThreshold
                ? '#B85D19'
                : segPercent > noise.threshold * 0.78
                  ? '#4C7A65'
                  : '#1F5E43';
            return (
              <rect
                key={idx}
                x={4 + idx * 19.6}
                y="14"
                width="16"
                height="16"
                rx="3"
                fill={fillColor}
              />
            );
          })}

          {/* Threshold Vertical Marker */}
          <line
            x1={(noise.threshold / 100) * 400}
            y1="3"
            x2={(noise.threshold / 100) * 400}
            y2="41"
            stroke="#181816"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <polygon
            points={`${(noise.threshold / 100) * 400 - 4},2 ${(noise.threshold / 100) * 400 + 4},2 ${(noise.threshold / 100) * 400},7`}
            fill="#181816"
          />
        </svg>
      </div>

      {/* 3-Level Zone Presets */}
      <div className="mb-3 grid grid-cols-3 gap-2">
        {ZONE_KEYS.map((zoneKey) => {
          const preset = NOISE_ZONE_PRESETS[zoneKey];
          const isSelected = noise.zone === zoneKey;
          return (
            <button
              key={zoneKey}
              type="button"
              onClick={() => handleSelectZone(zoneKey)}
              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-colors ${
                isSelected
                  ? 'border-[#1F5E43] bg-[#EEF4F0] text-[#1F5E43]'
                  : 'border-[#DFDDD6] bg-[#FDFCFA] text-[#181816] hover:bg-[#F4F3EE]'
              }`}
            >
              <span className={`font-semibold ${isFocused ? 'text-sm sm:text-base' : 'text-xs xl:text-sm'}`}>
                {preset.label}
              </span>
              <span className="text-xs font-medium tabular-nums text-[#68665E]">
                기준 {preset.threshold}
              </span>
            </button>
          );
        })}
      </div>

      {/* Teacher Fine-Tuning Sliders */}
      <div className="mt-auto grid grid-cols-1 gap-3 rounded-xl border border-[#DFDDD6] bg-[#F4F3EE] px-4 py-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#181816]">
            <span>기준선 미세 조정</span>
            <span className="tabular-nums font-bold">{noise.threshold}</span>
          </div>
          <input
            type="range"
            min={15}
            max={95}
            value={noise.threshold}
            onChange={(e) => onUpdateNoise({ threshold: Number(e.target.value) })}
            className="h-2 w-full cursor-pointer accent-[#1F5E43]"
          />
        </label>

        {noise.simulationMode ? (
          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#181816]">
              <span>시뮬레이션 소음 입력</span>
              <span className="tabular-nums font-bold">{noise.simulatedLevel}</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={noise.simulatedLevel}
              onChange={(e) => onUpdateNoise({ simulatedLevel: Number(e.target.value) })}
              className="h-2 w-full cursor-pointer accent-[#181816]"
            />
          </label>
        ) : (
          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#181816]">
              <span>마이크 민감도</span>
              <span className="tabular-nums font-bold">
                {noise.sensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2.0}
              step={0.1}
              value={noise.sensitivity}
              onChange={(e) => onUpdateNoise({ sensitivity: Number(e.target.value) })}
              className="h-2 w-full cursor-pointer accent-[#1F5E43]"
            />
          </label>
        )}
      </div>
    </section>
  );
};
