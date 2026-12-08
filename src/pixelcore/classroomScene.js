// @ts-check
import {
  setFrame,
  layerStack,
  bakeScene,
  skyGradient,
  paintSurface,
  shapeRect,
  shapePoly,
  shapeEllipse,
  shapeOp,
  shapeEdge,
  formFlat,
  formPlane,
  formRound,
  formRelief,
  patternOf,
  bakeOcclusion,
  bakeRim,
  keyLight,
  rampFrom,
  mixRamps,
  buildPalette,
  registerPalette,
  hexToLinear,
  createWind,
  createLife,
  createField,
  createWarp,
  createCloudDrift,
  createPlane,
  loopParticles,
  periodicEnv,
  createRenderer,
  createLoop,
  STEP,
  OCC_CAST,
  Z,
  hash2,
} from './engine/pixelcore.js';

const W = 480;
const H = 270;
const LOOP_T = 12;
const MAX_SPARKS = 24;

/**
 * Mounts the live WebGL2 pixelcore sunlit classroom scene onto the canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {{ current: {
 *   goalRatio: number,
 *   isGoalReached: boolean,
 *   isNoiseCaution: boolean,
 *   praisePulse: number,
 *   reducedMotion: boolean,
 * } }} stateRef
 * @returns {{ dispose: () => void }}
 */
export function mountClassroomPixelScene(canvas, stateRef) {
  canvas.width = W;
  canvas.height = H;

  const S = setFrame(W, H);
  const px = S.px;

  // ---- 1. Pastel Classroom Palette (under 256 colors) ----
  const SKY = rampFrom([0x7ab0df, 0xa1ccf0, 0xc7e4f8, 0xe6f4fd, 0xf8fcff], 7);
  const CLOUD = rampFrom([0xdbeaf4, 0xeef6fc, 0xffffff], 3);
  const HILLS = rampFrom([0x497369, 0x699883, 0x8fba9c, 0xb6d8b6, 0xd8edd1], 6);
  const WOOD = rampFrom([0x543421, 0x7c4f31, 0xa87049, 0xca9466, 0xe7bc90], 7);
  const WALL = rampFrom([0xc6beac, 0xddd6c6, 0xefe9db, 0xfaf6ec, 0xfffdf8], 6);
  const LEAF = rampFrom([0x274f3b, 0x3d7754, 0x5c9f6d, 0x85c486, 0xb8e0a0], 6);
  const CLAY = rampFrom([0x733628, 0x9e5039, 0xc66d4d, 0xe1916e], 5);
  const GOLD = rampFrom([0x824f14, 0xbd791e, 0xeaa934, 0xffd25e, 0xfff2ab], 6);

  const LANTERN_COLOR = hexToLinear(0xffc966);
  const AMBER_CUE_COLOR = hexToLinear(0xf59e0b);
  const SUN_COLOR = hexToLinear(0xfff4dd);

  const LANTERN_LIT = mixRamps(
    [WOOD.slice(2, 6), WALL.slice(1, 5)],
    [0.35, 0.7, 1].map((u) => LANTERN_COLOR.map((c) => c * u * 1.1)),
    { fill: [0.22, 0.21, 0.2], steps: 6 }
  );

  const PALETTE_NAME = 'classroom_pbs_v1';
  registerPalette(
    PALETTE_NAME,
    buildPalette({
      ramps: [SKY, CLOUD, HILLS, WOOD, WALL, LEAF, CLAY, GOLD, ...LANTERN_LIT],
    })
  );

  // ---- 2. Layer Stack & Environment ----
  const STACK = layerStack({
    planes: [
      { name: 'far', z: 0.9, parallax: 0.3 },
      { name: 'mid', z: 0.76, parallax: 0.65 },
    ],
    play: 'SURFACE',
    near: 0,
    sky: true,
    haze: { preset: 'day', color: 0xe6f1f8, daylight: false },
    light: {
      cookie: false,
      shafts: { intensity: 0.3, levels: 3, sky: 0.1 },
      shadows: { shadowLength: 32, shadowStrength: 0.55 },
    },
    quiet: true,
  });

  const KEY = keyLight({
    azimuth: 132,
    elevation: 44,
    color: SUN_COLOR,
    intensity: 1.05,
    face: 0.92,
    length: 30,
  });

  const baseEnv = STACK.apply({
    palette: PALETTE_NAME,
    sky: {
      top: hexToLinear(SKY[0]),
      bottom: hexToLinear(SKY[4]),
      gain: 1.0,
    },
    ambient: {
      near: [0.34, 0.33, 0.31],
      far: [0.42, 0.43, 0.44],
      form: 0.45,
    },
    sun: KEY.sun,
    occlusion: { fill: 0.55, key: 0.25 },
    bloom: { enabled: true, intensity: 1.15, radius: 8, halo: 0, threshold: 0.96 },
    lights: { dither: 0.02, wobble: 0.25, breath: 0.02, breathPeriod: 4.0 },
    grade: { exposure: 1.02, contrast: 1.0, saturation: 1.0, dither: 0.025 },
    litClamp: 0.96,
  });

  const ENV = periodicEnv(baseEnv, LOOP_T);

  // ---- 3. Lantern Anchors along the Upper Window Beam ----
  const LANTERNS = [
    { x: 112, y: 27 },
    { x: 176, y: 25 },
    { x: 240, y: 24 },
    { x: 304, y: 25 },
    { x: 368, y: 27 },
  ];

  // ---- 4. Procedural Bake Stages (Primitives Only) ----
  const baked = bakeScene({
    seed: 104,
    view: [W, H],
    size: [W, H],
    layers: STACK.layers,
    stages: [
      {
        name: 'sky',
        paint(ctx) {
          const skyLayer = ctx.layers.sky;
          if (!skyLayer) return;
          skyGradient(skyLayer, 0, 0, skyLayer.w, skyLayer.h, SKY, {
            seed: 12,
            seam: 5,
            warp: 4,
            glow: { x: 88, y: 42, r: 96, ry: 72, steps: 2, toward: 'bright' },
          });
        },
      },
      {
        name: 'schoolyard',
        paint(ctx) {
          const far = ctx.layers.far;
          if (!far) return;

          // Far rolling hills
          const farHill = shapeEdge(
            shapePoly([
              [0, 178],
              [96, 152],
              [195, 166],
              [310, 148],
              [420, 162],
              [W, 154],
              [W, H],
              [0, H],
            ]),
            { kind: 'wobble', amp: 2, seed: 3 }
          );
          paintSurface(
            far,
            farHill,
            formRelief({ shape: farHill, round: 0.4, bulge: 0.35 }),
            {
              ramp: HILLS,
              body: 3,
              pattern: patternOf('clumps', { cell: [20, 14], seed: 3 }),
              detail: 0.45,
            },
            { z: 0.895 }
          );

          // Nearer green hill band
          const nearHill = shapeEdge(
            shapePoly([
              [0, 198],
              [120, 184],
              [250, 194],
              [380, 180],
              [W, 190],
              [W, H],
              [0, H],
            ]),
            { kind: 'wobble', amp: 2, seed: 8 }
          );
          paintSurface(
            far,
            nearHill,
            formRelief({ shape: nearHill, round: 0.5, bulge: 0.4 }),
            {
              ramp: HILLS,
              body: 2,
              pattern: patternOf('clumps', { cell: [16, 12], seed: 9 }),
              detail: 0.6,
            },
            { z: 0.885 }
          );

          // Distant sunlit trees outside the window
          const treeSpots = [
            { cx: 56, cy: 174, rx: 22, ry: 18 },
            { cx: 148, cy: 168, rx: 18, ry: 15 },
            { cx: 334, cy: 166, rx: 20, ry: 16 },
            { cx: 428, cy: 172, rx: 24, ry: 19 },
          ];
          for (let i = 0; i < treeSpots.length; i += 1) {
            const t = treeSpots[i];
            const crown = shapeEdge(shapeEllipse(t.cx, t.cy, t.rx, t.ry), {
              kind: 'scallop',
              amp: 2,
              seed: 20 + i,
            });
            paintSurface(
              far,
              crown,
              formRound({
                of: 'dome',
                box: [t.cx - t.rx, t.cy - t.ry, t.rx * 2, t.ry * 2],
                bands: 4,
              }),
              {
                ramp: HILLS,
                body: 2,
                pattern: patternOf('clumps', { cell: [9, 8], seed: 31 + i }),
                detail: 0.65,
              },
              { z: 0.875 }
            );
          }

          bakeRim(far, {
            dir: KEY.sun.dir,
            color: 0xf4fae8,
            width: 1,
            flank: 4,
            steps: 2,
            amount: 0.45,
          });
        },
      },
      {
        name: 'classroom_frame',
        paint(ctx) {
          const mid = ctx.layers.mid;
          if (!mid) return;

          const wallMat = {
            ramp: WALL,
            body: 3,
            pattern: patternOf('panels', { cell: [44, 44], seed: 4 }),
            wear: 0.12,
            occ: 0,
            seed: 4,
          };

          const woodFrameMat = {
            ramp: WOOD,
            body: 3,
            pattern: patternOf('boards', { cell: [32, 10], seed: 7 }),
            wear: 0.18,
            occ: 0,
            seed: 7,
          };

          // Left & right plaster wall columns
          paintSurface(mid, shapeRect(0, 0, 32, H), formFlat(), wallMat, { z: 0.76 });
          paintSurface(mid, shapeRect(W - 32, 0, 32, H), formFlat(), wallMat, { z: 0.76 });
          // Top plaster beam
          paintSurface(mid, shapeRect(32, 0, W - 64, 14), formFlat(), wallMat, { z: 0.76 });

          // Wooden window frame trim (left, right, top, mullions)
          paintSurface(
            mid,
            shapeRect(32, 14, 10, H - 56),
            formPlane({ origin: [32, 14], yaw: -16 }),
            woodFrameMat,
            { z: 0.74 }
          );
          paintSurface(
            mid,
            shapeRect(W - 42, 14, 10, H - 56),
            formPlane({ origin: [W - 42, 14], yaw: 16 }),
            woodFrameMat,
            { z: 0.74 }
          );
          paintSurface(
            mid,
            shapeRect(32, 12, W - 64, 10),
            formPlane({ origin: [32, 12], pitch: -24 }),
            woodFrameMat,
            { z: 0.73 }
          );

          // Slim window mullions dividing the panoramic view cleanly
          const mullionXs = [156, 320];
          for (let i = 0; i < mullionXs.length; i += 1) {
            const mx = mullionXs[i];
            paintSurface(
              mid,
              shapeRect(mx, 22, 6, H - 64),
              formFlat({ origin: [mx, 22] }),
              {
                ramp: WOOD,
                body: 2,
                pattern: patternOf('boards', { cell: [6, 26], seed: 40 + i }),
                occ: 0,
              },
              { z: 0.745 }
            );
          }

          bakeOcclusion(mid, { reach: 3 });
        },
      },
      {
        name: 'sill_and_props',
        paint(ctx) {
          const play = ctx.layers.surface;
          if (!play) return;

          const woodTopMat = {
            ramp: WOOD,
            body: 4,
            pattern: patternOf('boards', { cell: [48, 12], seed: 19 }),
            wear: 0.15,
            occ: 255,
            light: { gloss: 0.15 },
            seed: 19,
          };

          const woodFrontMat = {
            ramp: WOOD,
            body: 2,
            pattern: patternOf('boards', { cell: [48, 14], seed: 21 }),
            wear: 0.2,
            occ: 255,
            seed: 21,
          };

          // Bottom classroom oak sill (tilted top bevel + vertical apron)
          const sillTopY = H - px(38);
          const sillFrontY = H - px(24);
          paintSurface(
            play,
            shapeRect(0, sillTopY, W, sillFrontY - sillTopY),
            formPlane({ origin: [0, sillTopY], pitch: 44 }),
            woodTopMat,
            { z: Z.SURFACE }
          );
          paintSurface(
            play,
            shapeRect(0, sillFrontY, W, H - sillFrontY),
            formFlat({ origin: [0, sillFrontY] }),
            woodFrontMat,
            { z: Z.SURFACE - 0.01 }
          );

          // Left & right terracotta potted plants on the sill
          const plantSpots = [
            { cx: 52, baseY: sillTopY + 5, seed: 51 },
            { cx: W - 52, baseY: sillTopY + 5, seed: 73 },
          ];
          for (let i = 0; i < plantSpots.length; i += 1) {
            const pt = plantSpots[i];
            const potW = 24;
            const potH = 18;
            const potX = pt.cx - potW / 2;
            const potY = pt.baseY - potH;

            // Terracotta pot body
            const potBody = shapePoly([
              [potX + 1, potY + 3],
              [potX + potW - 1, potY + 3],
              [potX + potW - 4, potY + potH],
              [potX + 4, potY + potH],
            ]);
            paintSurface(
              play,
              potBody,
              formRound({ of: 'cylinder', box: [potX, potY, potW, potH], bands: 4 }),
              { ramp: CLAY, body: 2, occ: OCC_CAST, seed: pt.seed },
              { z: Z.PROP }
            );

            // Pot rim lip
            paintSurface(
              play,
              shapeRect(potX - 1, potY, potW + 2, 4),
              formRound({ of: 'cylinder', box: [potX - 1, potY, potW + 2, 4], bands: 4 }),
              { ramp: CLAY, body: 3, occ: OCC_CAST, seed: pt.seed + 1 },
              { z: Z.PROP - 0.005 }
            );

            // Leafy canopy (warped gently by scene wind)
            const leafA = shapeEdge(shapeEllipse(pt.cx - 4, potY - 8, 13, 10), {
              kind: 'scallop',
              amp: 2,
              seed: pt.seed + 2,
            });
            const leafB = shapeEdge(shapeEllipse(pt.cx + 5, potY - 12, 11, 9), {
              kind: 'scallop',
              amp: 2,
              seed: pt.seed + 3,
            });
            const canopy = shapeOp(leafA, leafB, 'or');
            paintSurface(
              play,
              canopy,
              formRelief({ shape: canopy, round: 0.7, bulge: 0.6 }),
              {
                ramp: LEAF,
                body: 2,
                pattern: patternOf('clumps', { cell: [6, 5], seed: pt.seed }),
                occ: 0,
              },
              { z: Z.PROP - 0.01 }
            );
          }

          // Hanging lantern cords & unlit brass housings along the top window beam
          for (let i = 0; i < LANTERNS.length; i += 1) {
            const lan = LANTERNS[i];
            paintSurface(
              play,
              shapeRect(lan.x - 1, 14, 2, lan.y - 17),
              formFlat(),
              { ramp: WOOD, body: 1, occ: 0 },
              { z: Z.PROP }
            );
            const cap = shapeRect(lan.x - 4, lan.y - 4, 8, 3);
            paintSurface(
              play,
              cap,
              formRound({ of: 'cylinder', box: [lan.x - 4, lan.y - 4, 8, 3], bands: 3 }),
              { ramp: GOLD, body: 1, occ: 0 },
              { z: Z.PROP - 0.005 }
            );
            const bulb = shapeEllipse(lan.x, lan.y + 1, 5, 5);
            paintSurface(
              play,
              bulb,
              formRound({ of: 'sphere', box: [lan.x - 5, lan.y - 4, 10, 10], bands: 3 }),
              { ramp: GOLD, body: 2, occ: 0 },
              { z: Z.PROP - 0.008 }
            );
          }

          bakeOcclusion(play, { reach: 4 });
        },
      },
    ],
  });

  // ---- 5. Living Motion Kits ----
  const wind = createWind({ x: 6, gust: 8, seed: 7, loop: LOOP_T });
  const life = createLife({ wind, view: [W, H], seed: 7, loop: LOOP_T, layers: STACK });
  const air = life.add(createField('wind', { amp: 2, hz: 6 }));

  const farPlaneDef = STACK.planes.find((p) => p.name === 'far');
  if (baked.buffers.far && farPlaneDef) {
    life.add(
      createCloudDrift({
        plane: createPlane({
          layer: baked.buffers.far,
          parallax: farPlaneDef.parallax,
          z: 0.915,
        }),
        x: 0,
        y: 22,
        w: W,
        h: 72,
        count: 6,
        speed: 3,
        kind: 'wisp',
        colors: [CLOUD[0], CLOUD[1], CLOUD[2]],
        seed: 17,
      })
    );
  }

  // Gentle wind sway on both potted plant canopies
  const sillTopY = H - px(38);
  if (baked.buffers.surface) {
    life.add(
      createWarp({
        layer: baked.buffers.surface,
        name: 'surface',
        x: 30,
        y: sillTopY - 40,
        w: 44,
        h: 24,
        z: [Z.PROP - 0.02, Z.PROP - 0.006],
        field: air,
        axis: 'rows',
        pin: 'bottom',
        amp: 2,
        hz: 6,
        heal: true,
      })
    );
    life.add(
      createWarp({
        layer: baked.buffers.surface,
        name: 'surface',
        x: W - 74,
        y: sillTopY - 40,
        w: 44,
        h: 24,
        z: [Z.PROP - 0.02, Z.PROP - 0.006],
        field: air,
        axis: 'rows',
        pin: 'bottom',
        amp: 2,
        hz: 6,
        heal: true,
      })
    );
  }

  const motes = loopParticles({ count: 18, life: 4, T: LOOP_T, seed: 29 });

  // Pre-allocated praise sparkle buffer (x, y, vx, vy, age, life)
  const sparks = new Float32Array(MAX_SPARKS * 6);
  let sparkCursor = 0;
  let lastPraisePulse = stateRef.current.praisePulse;

  function spawnPraiseBurst(seedOffset) {
    for (let i = 0; i < 10; i += 1) {
      const idx = sparkCursor * 6;
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      const r1 = hash2(i, seedOffset, 91);
      const r2 = hash2(i + 17, seedOffset, 137);
      sparks[idx] = 88 + r1 * (W - 176);
      sparks[idx + 1] = sillTopY - 12 - r2 * 36;
      sparks[idx + 2] = (hash2(i, seedOffset + 3, 211) - 0.5) * 14;
      sparks[idx + 3] = -18 - r2 * 20;
      sparks[idx + 4] = 0.001; // > 0 means active
      sparks[idx + 5] = 1.1 + r1 * 0.45;
    }
  }

  // ---- 6. WebGL2 Renderer + Fixed-Timestep Loop ----
  const renderer = createRenderer(canvas, {
    width: W,
    height: H,
    depth: STACK.depth,
    autoResize: false,
  });
  renderer.setEnvironment(ENV);
  renderer.preloadPalette(PALETTE_NAME);
  renderer.setLayers(baked.layers);
  renderer.setAutoQuality({ floor: 'med', ceil: 'high' });

  const cam = { x: 0, y: 0 };
  let simTime = 0;
  let lastReducedSig = '';

  function drawFrame(t) {
    const pbs = stateRef.current;

    renderer.begin(cam, t);
    life.draw(renderer.batch, 0, cam);
    life.draw(renderer.batch, 1);

    // Rising golden star-motes scaled gently by daily goal progress
    const activeMotes = Math.round(3 + Math.min(1, Math.max(0, pbs.goalRatio)) * 15);
    renderer.fx.style({ blend: 'add', lit: false, gain: 1, z: 0, air: true });
    motes.each(t, (i, age, r1, r2) => {
      if (i >= activeMotes) return;
      const mx = Math.round(52 + r1 * (W - 104) + Math.sin((age + r2) * Math.PI * 2) * 3);
      const my = Math.round(sillTopY - 16 - age * 145);
      const alpha = age < 0.2 ? age / 0.2 : age > 0.75 ? (1 - age) / 0.25 : 1;
      const size = pbs.isGoalReached && i % 3 === 0 ? 2 : 1;
      renderer.fx.point(mx, my, size, GOLD[4], alpha * 0.65);
    });

    // Praise +1 calm sparkle burst
    renderer.fx.style({ blend: 'add', lit: false, gain: 1, z: 0, air: false });
    for (let i = 0; i < MAX_SPARKS; i += 1) {
      const idx = i * 6;
      const age = sparks[idx + 4];
      if (age <= 0) continue;
      const lifeSec = sparks[idx + 5];
      const u = age / lifeSec;
      if (u >= 1) {
        sparks[idx + 4] = 0;
        continue;
      }
      const alpha = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
      renderer.fx.point(Math.round(sparks[idx]), Math.round(sparks[idx + 1]), 2, GOLD[4], alpha * 0.9);
    }

    // Progressive illumination of the 5 star-lanterns along the upper window frame
    const litCount = pbs.isGoalReached
      ? LANTERNS.length
      : Math.floor(Math.min(1, Math.max(0, pbs.goalRatio)) * LANTERNS.length + 0.01);

    for (let i = 0; i < LANTERNS.length; i += 1) {
      const lan = LANTERNS[i];
      const isLit = i < litCount;
      if (isLit) {
        renderer.fx.glow(lan.x, lan.y + 1, 14, GOLD[4], 0.48, 2);
        renderer.fx.point(lan.x, lan.y + 1, 3, GOLD[4], 0.95);
        renderer.addLight({
          name: `star_lantern_${i + 1}`,
          x: lan.x,
          y: lan.y + 4,
          color: LANTERN_COLOR,
          intensity: pbs.isGoalReached ? 0.95 : 0.75,
          radius: 95,
          kind: 'point',
          soft: true,
          gi: 0.35,
        });
      }
    }

    // Calm amber sill glow when noise threshold caution is active (no flashing)
    if (pbs.isNoiseCaution) {
      renderer.addLight({
        name: 'noise_caution_amber',
        x: W / 2,
        y: sillTopY - 8,
        color: AMBER_CUE_COLOR,
        intensity: 0.45,
        radius: 130,
        kind: 'point',
        soft: true,
        aspect: 0.4,
        gi: 0.2,
      });
    }

    life.lights(renderer);
    renderer.end();
  }

  let settledFirst = false;

  const loop = createLoop({
    update(dt) {
      const pbs = stateRef.current;

      if (pbs.praisePulse !== lastPraisePulse) {
        lastPraisePulse = pbs.praisePulse;
        if (!pbs.reducedMotion) {
          spawnPraiseBurst(lastPraisePulse);
        }
      }

      if (pbs.reducedMotion) {
        const sig = `${Math.round(pbs.goalRatio * 20)}:${pbs.isGoalReached ? 1 : 0}:${pbs.isNoiseCaution ? 1 : 0}`;
        if (sig !== lastReducedSig) {
          lastReducedSig = sig;
          life.update(0, cam);
          drawFrame(0);
        }
        return;
      }

      simTime += dt;
      life.update(dt, cam);

      for (let i = 0; i < MAX_SPARKS; i += 1) {
        const idx = i * 6;
        if (sparks[idx + 4] <= 0) continue;
        sparks[idx] += sparks[idx + 2] * dt;
        sparks[idx + 1] += sparks[idx + 3] * dt;
        sparks[idx + 4] += dt;
      }
    },
    render() {
      const pbs = stateRef.current;
      if (pbs.reducedMotion && settledFirst) {
        return;
      }
      drawFrame(pbs.reducedMotion ? 0 : simTime);
      if (!settledFirst) {
        settledFirst = true;
        if (typeof renderer.finishLight === 'function') {
          renderer.finishLight();
        }
      }
    },
  });

  // Initial synchronous frame so the backdrop appears immediately
  life.update(0, cam);
  drawFrame(0);
  if (typeof renderer.finishLight === 'function') {
    renderer.finishLight();
    drawFrame(0);
  }
  loop.resetAccumulator();
  loop.start();

  return {
    dispose() {
      loop.stop();
      renderer.dispose();
    },
  };
}
