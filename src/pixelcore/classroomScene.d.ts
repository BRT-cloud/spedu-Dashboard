export interface ClassroomPixelState {
  goalRatio: number;
  isGoalReached: boolean;
  isNoiseCaution: boolean;
  praisePulse: number;
  reducedMotion: boolean;
}

export function mountClassroomPixelScene(
  canvas: HTMLCanvasElement,
  stateRef: { current: ClassroomPixelState }
): { dispose: () => void };
