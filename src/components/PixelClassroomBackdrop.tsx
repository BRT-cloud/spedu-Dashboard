import React, { useEffect, useRef, useState } from 'react';
import {
  ClassroomPixelState,
  mountClassroomPixelScene,
} from '../pixelcore/classroomScene';

interface PixelClassroomBackdropProps {
  goalRatio: number;
  isGoalReached: boolean;
  isNoiseCaution: boolean;
  praisePulse: number;
}

export const PixelClassroomBackdrop: React.FC<PixelClassroomBackdropProps> = ({
  goalRatio,
  isGoalReached,
  isNoiseCaution,
  praisePulse,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const stateRef = useRef<ClassroomPixelState>({
    goalRatio,
    isGoalReached,
    isNoiseCaution,
    praisePulse,
    reducedMotion,
  });

  stateRef.current = {
    goalRatio,
    isGoalReached,
    isNoiseCaution,
    praisePulse,
    reducedMotion,
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let scene: { dispose: () => void } | null = null;
    try {
      scene = mountClassroomPixelScene(canvas, stateRef);
      setWebglFailed(false);
    } catch {
      setWebglFailed(true);
    }

    return () => {
      if (scene) {
        scene.dispose();
        scene = null;
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-[#DCEEFB] via-[#EFF7E9] to-[#E6D4B8]"
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#C7E4F8]"
    >
      <canvas
        ref={canvasRef}
        className="pixel-canvas h-full w-full object-cover"
      />
    </div>
  );
};
