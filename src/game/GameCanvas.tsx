/**
 * Three.js WebGL Engine for Terrain Rider — Bike Park Edition
 * Runs in an isolated container without React re-renders interfering with the 60fps game loop.
 * Features:
 * - Dynamic Summit Trailhead camera framing
 * - Real-time gate drop-in effects
 * - Downhill speed sensation & FOV widening
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  TOTAL_TRAIL_LENGTH,
  TRAILHEAD_SPAWN_Z,
  TRAILHEAD_GATE_Z,
  TRAILHEAD_DROPIN_Z,
  getSurfaceHeight,
  getBiome,
  getFeatureAtIndex,
  getTrailCurvature,
  getBermHeight,
  getBermSide,
  getClosestTrailIndex,
  getUpcomingTrailFork,
  UpcomingForkInfo,
  isOnTrail,
} from './constants';
import {
  RideState,
  InputState,
  updatePhysics,
  getDistanceTraveled,
  getTotalScore,
} from './physics';
import { WorldTerrain } from './terrain';
import { BikeModel, QS, oC, sC, HALF_BAR_WIDTH, WHEEL_RADIUS } from './bike';
import { ParticleSystem } from './particles';
import { sound } from './sound';
import { Course } from './constants';

export type CameraViewMode = 'first' | 'third';

interface GameCanvasProps {
  rideRef: React.MutableRefObject<RideState>;
  inputRef: React.MutableRefObject<InputState>;
  viewModeRef: React.MutableRefObject<CameraViewMode>;
  course: Course;
  onScoreUpdate: (
    score: number,
    distance: number,
    trick: string,
    trickVisible: boolean,
    comboMultiplier: number,
    activeComboText: string,
    speed: number,
    inTrailhead: boolean,
    activeGateName: string,
    heading?: number,
    upcomingFork?: UpcomingForkInfo | null
  ) => void;
  onRideFinished: (finalScore: number, crashed: boolean, reason: string) => void;
  gameState: 'intro' | 'riding' | 'paused' | 'crashed' | 'finished';
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  rideRef,
  inputRef,
  viewModeRef,
  course,
  onScoreUpdate,
  onRideFinished,
  gameState,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const courseRef = useRef(course);
  courseRef.current = course;
  const onRideFinishedRef = useRef(onRideFinished);
  onRideFinishedRef.current = onRideFinished;
  const onScoreUpdateRef = useRef(onScoreUpdate);
  onScoreUpdateRef.current = onScoreUpdate;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#7fbde8');
    scene.fog = new THREE.Fog('#a9d2ee', 40, 240);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(72, aspect, 0.05, 650);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Lighting rig
    const hemiLight = new THREE.HemisphereLight('#cfe8ff', '#557a2c', 0.95);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#fff1d6', 2.8);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -45;
    dirLight.shadow.camera.right = 45;
    dirLight.shadow.camera.top = 45;
    dirLight.shadow.camera.bottom = -45;
    dirLight.shadow.bias = -0.0006;
    scene.add(dirLight);
    scene.add(dirLight.target);

    // Build World Elements
    const terrain = new WorldTerrain();
    scene.add(terrain.group);
    scene.add(terrain.mountainGroup);

    const bike = new BikeModel();
    scene.add(bike.rig.root);

    const particles = new ParticleSystem();
    scene.add(particles.mesh);

    const cameraPosSpring = new THREE.Vector3();
    let camHeading = rideRef.current.heading;
    let cameraSpringNeedsSnap = true;
    let lastRideX = rideRef.current.x;
    let lastRideZ = rideRef.current.z;
    let prevGameState = gameStateRef.current;
    const pitchRef = { current: 0 };
    const rollRef = { current: 0 };
    let pedalAngle = 0;
    let activeCourseId = courseRef.current.id;

    let prevTime = performance.now();
    let animId = 0;
    let endedNotified = false;

    const onResize = () => {
      if (!container || container.clientWidth === 0) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    const tick = (now: number) => {
      if (activeCourseId !== courseRef.current.id) {
        activeCourseId = courseRef.current.id;
        // All 6 Highland tracks are built simultaneously; only rebuild for custom AI trails
        if (courseRef.current.gateIndex === undefined) {
          terrain.rebuild();
        }
      }

      const rawDt = (now - prevTime) / 1000;
      prevTime = now;
      const dt = Math.max(0.001, Math.min(rawDt, 0.05));

      const ride = rideRef.current;
      const input = inputRef.current;
      const isRiding = gameStateRef.current === 'riding';
      const isPaused = gameStateRef.current === 'paused';

      // Detect reset / warp / intro exit so chase camera snaps cleanly without lerping through terrain
      const riderJumped = Math.hypot(ride.x - lastRideX, ride.z - lastRideZ) > 6;
      if (prevGameState === 'intro' && gameStateRef.current !== 'intro') {
        cameraSpringNeedsSnap = true;
      } else if (riderJumped && gameStateRef.current !== 'intro') {
        cameraSpringNeedsSnap = true;
      }
      prevGameState = gameStateRef.current;

      if (isRiding && !isPaused) {
        const substeps = 4;
        const subDt = dt / substeps;
        for (let i = 0; i < substeps; i++) {
          updatePhysics(ride, input, subDt);
        }

        while (ride.events.length > 0) {
          const ev = ride.events.shift();
          if (!ev) break;
          if (ev.type === 'jump') {
            particles.emitBurst(ride.x, ride.y + 0.1, ride.z, 8, 0xc8743f, 1.2);
          } else if (ev.type === 'land') {
            const isSnow = getBiome(getDistanceTraveled(ride)) === 'snow';
            particles.emitBurst(
              ride.x,
              ride.y + 0.1,
              ride.z,
              14,
              isSnow ? 0xeef4f8 : 0x8a5a32,
              1.6
            );
          } else if (ev.type === 'dropin') {
            particles.emitBurst(ride.x, ride.y + 0.3, ride.z, 30, 0x10b981, 2.4);
          } else if (ev.type === 'crash') {
            particles.emitBurst(ride.x, ride.y + 0.3, ride.z, 30, 0x4a2e18, 2.5);
          }
        }

        const distance = getDistanceTraveled(ride);
        const isSnow = getBiome(distance) === 'snow';
        const isBraking = input.brake && ride.grounded;

        // Particle trail from rear wheel (+ intense brake skid roost & berm carve roost)
        if (ride.grounded && Math.abs(ride.speed) > 1.8) {
          const rearX = ride.x + Math.sin(ride.heading) * 0.48;
          const rearZ = ride.z + Math.cos(ride.heading) * 0.48;

          // 1. Subtle berm tire carve spray (only when deeply banked on a sculpted berm)
          if (Math.abs(ride.speed) > 7.5 && Math.abs(ride.bermLean || 0) > 0.32) {
            const roostSide = (ride.bermLean || 0) > 0 ? 1 : -1;
            const rightX = Math.cos(ride.heading);
            const rightZ = -Math.sin(ride.heading);
            if (Math.random() < 0.55) {
              particles.emit(
                rearX + rightX * roostSide * 0.18,
                ride.y + 0.08,
                rearZ + rightZ * roostSide * 0.18,
                rightX * roostSide * (1.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.5,
                Math.random() * 1.4 + 0.5,
                rightZ * roostSide * (1.2 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.5,
                isSnow ? 0xeaf2f8 : 0x7c4722,
                0.7,
                0.4
              );
            }
          }

          // 2. Braking & rolling rear-wheel dirt spray
          if (isBraking && Math.abs(ride.speed) > 2.5) {
            for (let k = 0; k < 2; k++) {
              particles.emit(
                rearX + (Math.random() - 0.5) * 0.25,
                ride.y + 0.08,
                rearZ + (Math.random() - 0.5) * 0.25,
                (Math.random() - 0.5) * 2.2,
                Math.random() * 2.4 + 0.4,
                (Math.random() - 0.5) * 2.2,
                isSnow ? 0xf0f6fa : 0x8b5226,
                0.7,
                0.45
              );
            }
          } else if (Math.random() < 0.65) {
            particles.emit(
              rearX + (Math.random() - 0.5) * 0.2,
              ride.y + 0.05,
              rearZ + (Math.random() - 0.5) * 0.2,
              (Math.random() - 0.5) * 0.8,
              Math.random() * 1.5,
              (Math.random() - 0.5) * 0.8,
              isSnow ? 0xf0f6fa : 0xaa6633,
              0.6,
              0.35
            );
          }
        }

        const seg = Math.floor(distance / 90);
        const isBridge = getFeatureAtIndex(seg) === 'bridge';
        sound.updateRolling(ride.speed, ride.grounded, isSnow, isBridge);
        sound.updateBraking(isBraking, ride.speed, isSnow);

        if (!ride.crashed && !ride.finished) {
          endedNotified = false;
        } else if ((ride.finished || (ride.crashed && ride.crashSlideTime >= 0.42)) && !endedNotified) {
          endedNotified = true;
          onRideFinishedRef.current(getTotalScore(ride), ride.crashed, ride.lastTrick);
        }
      } else if (gameStateRef.current === 'intro') {
        // Grand cinematic sweeping orbit of the Summit Trailhead Hub
        const time = now * 0.00035;
        ride.x = 0;
        ride.z = -TRAILHEAD_SPAWN_Z; // -8
        ride.y = getSurfaceHeight(ride.x, ride.z);
        ride.heading = 0;
        ride.speed = 0;
        endedNotified = false;

        // Cinematic orbit camera showing the expansive 6-gate summit plaza, lodge, and peaks
        const camOrbitRadius = 38;
        const camX = Math.sin(time) * camOrbitRadius;
        const camZ = -14 + Math.cos(time) * 16;
        const camY = getSurfaceHeight(camX, camZ) + 8.5;

        camera.position.set(camX, camY, camZ);
        camera.lookAt(0, getSurfaceHeight(0, -TRAILHEAD_GATE_Z) + 2.5, -TRAILHEAD_GATE_Z);
      }

      particles.update(dt);

      const fwdX = -Math.sin(ride.heading);
      const fwdZ = -Math.cos(ride.heading);
      const rightX = Math.cos(ride.heading);
      const rightZ = -Math.sin(ride.heading);

      // Wheelbase ground pitch alignment
      const wheelbase = 0.75;
      const frontY = getSurfaceHeight(ride.x + fwdX * wheelbase, ride.z + fwdZ * wheelbase);
      const rearY = getSurfaceHeight(ride.x - fwdX * wheelbase, ride.z - fwdZ * wheelbase);
      const rawGroundPitch = Math.atan2(frontY - rearY, wheelbase * 2);
      const groundPitch = Math.max(-0.55, Math.min(0.55, rawGroundPitch));

      const targetPitch = ride.grounded ? groundPitch : 0;
      pitchRef.current += (targetPitch - pitchRef.current) * (1 - Math.exp(-8 * dt));

      // Berm carving & lateral terrain camber (keep sample width inside bridge/trail deck)
      const sampleDist = 0.75;
      const heightLeft = getSurfaceHeight(ride.x - rightX * sampleDist, ride.z - rightZ * sampleDist, ride.y);
      const heightRight = getSurfaceHeight(ride.x + rightX * sampleDist, ride.z + rightZ * sampleDist, ride.y);
      const lateralSlope = (heightRight - heightLeft) / (sampleDist * 2);
      const bermCamberAngle = Math.atan(lateralSlope);

      const distance = getDistanceTraveled(ride);
      const trackIdx = getClosestTrailIndex(ride.x, distance);
      const bermHt = getBermHeight(distance, trackIdx);
      const isCarvingBerm = Math.abs(bermCamberAngle) > 0.10 || bermHt > 0.25 || Math.abs(ride.bermLean || 0) > 0.15;

      const curvature = Math.max(-0.02, Math.min(0.02, getTrailCurvature(distance, trackIdx)));
      const centrifugalRoll = -Math.atan((Math.min(26, Math.abs(ride.speed)) ** 2 * curvature) / 9.8);
      const speedFactor = Math.min(1.0, Math.abs(ride.speed) / 10);
      const steerLean = Math.max(-0.36, Math.min(0.36, ride.lean * 0.32 * speedFactor));

      let targetRoll = 0;
      if (ride.crashed) {
        targetRoll = 0.85;
      } else if (ride.grounded) {
        if (isCarvingBerm) {
          const dynamicBermRoll =
            bermCamberAngle * 0.65 +
            (ride.bermLean || 0) * 0.35 +
            centrifugalRoll * 0.25 +
            steerLean * 0.25;
          targetRoll = Math.max(-0.58, Math.min(0.58, dynamicBermRoll));
        } else {
          targetRoll = bermCamberAngle * 0.45 + centrifugalRoll * 0.2 + steerLean * 0.55;
          targetRoll = Math.max(-0.38, Math.min(0.38, targetRoll));
        }
      } else {
        // Floating / in air
        targetRoll = steerLean * 0.75;
      }
      const rollLerpSpeed = isCarvingBerm ? 12 : 10;
      rollRef.current += (targetRoll - rollRef.current) * (1 - Math.exp(-rollLerpSpeed * dt));

      const rig = bike.rig;
      const C = rig.root;
      const w = rig.inner;
      const viewMode = viewModeRef.current;
      const isFirstPerson = viewMode === 'first' && gameStateRef.current !== 'intro';

      if (gameStateRef.current !== 'intro') {
        // Dynamic FOV widening with intense downhill speed
        const baseFov = isFirstPerson ? 86 : 72;
        const speedFovBoost = isFirstPerson
          ? Math.min(16, Math.abs(ride.speed) * 0.48)
          : Math.min(10, Math.abs(ride.speed) * 0.28);
        camera.fov = baseFov + speedFovBoost;
        camera.updateProjectionMatrix();
      }

      const trick = ride.trick;
      const E = trick ? trick.t / trick.dur : 0;
      const D = Math.sin(E * Math.PI);
      const O = E < 0.08 ? 0 : E > 0.92 ? 1 : (E - 0.08) / 0.84;
      const whipAngle = ride.whip
        ? Math.sin(Math.min(1, ride.whip.t / 0.55) * Math.PI) * 1.4 * ride.whip.dir
        : 0;

      if (ride.speed > 0.5 && input.pedal) {
        pedalAngle += (ride.speed / WHEEL_RADIUS) * dt * 0.8;
      }

      if (rig.riderGroup) rig.riderGroup.visible = false;
      if (rig.riderRig?.root) rig.riderRig.root.visible = false;
      if (rig.hands && rig.hands[0]) rig.hands[0].visible = false;
      if (rig.hands && rig.hands[1]) rig.hands[1].visible = false;

      const isBraking = !!(input.brake && ride.grounded);

      bike.updateAnimation(
        ride.speed,
        ride.lean,
        input.pedal && ride.speed > 0.5,
        pedalAngle,
        trick,
        isFirstPerson,
        ride.suspensionFork,
        ride.suspensionShock,
        isBraking,
        ride.crashed
      );

      const elapsedTime = now * 0.001;
      const headbobAmount = ride.grounded
        ? Math.min(1, Math.abs(ride.speed) / 25) * 0.02
        : 0;

      if (gameStateRef.current !== 'intro') {
        if (!isFirstPerson) {
          // --- 3RD PERSON CAMERA ---
          const onTrail = isOnTrail(ride.x, ride.z);
          const trailSurfaceOffset = onTrail ? 0.095 : 0.0;
          const suspensionDrop = (ride.suspensionShock - 0.25) * 0.04;
          C.position.set(ride.x, ride.y + trailSurfaceOffset - suspensionDrop, ride.z);
          C.rotation.set(
            pitchRef.current + ride.flip,
            ride.heading + ride.spin,
            rollRef.current,
            'YXZ'
          );

          w.position.copy(QS);
          w.rotation.set(0, 0, 0);

          // In trailhead hub, camera is positioned slightly higher to showcase the gates ahead
          const isAtTrailhead = !ride.hasDroppedIn && -ride.z < TRAILHEAD_DROPIN_Z;
          const camDistBehind = isAtTrailhead ? 2.9 : 2.65;
          const camHeight = isAtTrailhead ? 1.6 : 1.42;

          const desiredCamY = ride.y + camHeight;
          camHeading = ride.heading;
          if (cameraSpringNeedsSnap) {
            cameraPosSpring.set(
              ride.x - fwdX * camDistBehind,
              desiredCamY,
              ride.z - fwdZ * camDistBehind
            );
            cameraSpringNeedsSnap = false;
          } else {
            cameraPosSpring.x = ride.x - fwdX * camDistBehind;
            cameraPosSpring.z = ride.z - fwdZ * camDistBehind;
            cameraPosSpring.y += (desiredCamY - cameraPosSpring.y) * (1 - Math.exp(-16 * dt));
          }

          const groundClearance = getSurfaceHeight(cameraPosSpring.x, cameraPosSpring.z) + 0.55;
          if (cameraPosSpring.y < groundClearance) {
            cameraPosSpring.y = groundClearance;
          }

          camera.position.copy(cameraPosSpring);

          // Look straight ahead down the bike's travel line (zero sideways drift skew)
          const lookAheadDist = Math.min(6.2, 3.4 + Math.abs(ride.speed) * 0.12);
          const lookTargetX = ride.x + fwdX * lookAheadDist;
          const lookTargetZ = ride.z + fwdZ * lookAheadDist;
          camera.lookAt(lookTargetX, ride.y + 1.05, lookTargetZ);

          // Apply subtle camera bank strictly around local view axis (preserves lookAt heading cleanly)
          const camRoll = isCarvingBerm ? -rollRef.current * 0.12 : -rollRef.current * 0.05;
          camera.rotateZ(camRoll);
        } else {
          // --- 1ST PERSON CAMERA ---
          cameraSpringNeedsSnap = false;
          camHeading = ride.heading;
          const isTailwhip = trick?.id === 'tailwhip';
          const tailwhipCamPitch = isTailwhip ? -D * 0.28 : 0;
          const tailwhipCamRoll = isTailwhip ? Math.sin(O * Math.PI * 2) * 0.12 : 0;
          const forkCompressionDrop = (ride.suspensionFork - 0.22) * 0.06;

          camera.position.set(
            ride.x,
            ride.y + 1.48 - forkCompressionDrop + Math.sin(elapsedTime * 31) * headbobAmount,
            ride.z
          );
          camera.rotation.set(
            pitchRef.current + ride.flip - 0.22 + tailwhipCamPitch + Math.sin(elapsedTime * 23) * headbobAmount * 0.4,
            ride.heading + ride.spin,
            rollRef.current * 0.45 + tailwhipCamRoll,
            'YXZ'
          );

          cameraPosSpring.copy(camera.position);

          C.position.copy(camera.position);
          C.quaternion.copy(camera.quaternion);

          if (isTailwhip) {
            w.position.set(oC.x, oC.y - D * 0.06, oC.z - D * 0.12);
            w.rotation.set(sC + D * 0.08, 0, 0);
          } else {
            w.position.set(oC.x, oC.y - 0.04, oC.z - 0.02);
            w.rotation.set(sC + 0.05, 0, 0);
          }
        }

      }

      // Spin Wheels
      for (let i = 0; i < rig.wheels.length; i++) {
        rig.wheels[i].rotation.x -=
          ((ride.grounded ? ride.speed : ride.speed * 0.98) / WHEEL_RADIUS) * dt;
      }

      let barRotY = ride.lean * 0.14;
      let frameRotY = whipAngle;
      let framePitch = 0;
      let frameRoll = 0;
      const defaultHandPos = (side: number) =>
        new THREE.Vector3((side ? 1 : -1) * HALF_BAR_WIDTH, 0, 0);
      const targetHands = [defaultHandPos(0), defaultHandPos(1)];
      const targetHandRot = [0, 0];

      if (trick) {
        switch (trick.id) {
          case 'barspin':
            barRotY = O * Math.PI * 2;
            for (const s of [0, 1]) {
              const sign = s ? 1 : -1;
              let caught = false;
              for (const r of [-1, 1]) {
                const rx = r * HALF_BAR_WIDTH * Math.cos(barRotY);
                const rz = -r * HALF_BAR_WIDTH * Math.sin(barRotY);
                if (rx * sign > 0.16) {
                  targetHands[s].set(rx, 0, rz);
                  targetHandRot[s] = barRotY + (r === sign ? 0 : Math.PI);
                  caught = true;
                  break;
                }
              }
              if (!caught) {
                targetHands[s].set(sign * 0.3, 0.12, 0.12);
              }
            }
            if (E < 0.08 || E > 0.92) {
              targetHands[0].copy(defaultHandPos(0));
              targetHands[1].copy(defaultHandPos(1));
              targetHandRot[0] = targetHandRot[1] = 0;
            }
            break;
          case 'tailwhip':
            barRotY = 0;
            frameRotY = O * Math.PI * 2;
            if (isFirstPerson) {
              framePitch = Math.sin(O * Math.PI) * -0.48;
              frameRoll = Math.sin(O * Math.PI * 2) * 0.18;
            } else {
              framePitch = Math.sin(O * Math.PI) * -0.15;
              frameRoll = Math.sin(O * Math.PI * 2) * 0.22;
            }
            targetHands[0].copy(defaultHandPos(0));
            targetHands[1].copy(defaultHandPos(1));
            targetHandRot[0] = 0;
            targetHandRot[1] = 0;
            break;
          case 'tbog':
            barRotY = (D * Math.PI) / 2;
            targetHands[1].set(HALF_BAR_WIDTH, -0.2 * D, 0.35 * D);
            break;
          case 'superman':
            w.position.z -= D * 0.25;
            w.rotation.x += D * 0.35;
            targetHands[0].y = targetHands[1].y = 0;
            break;
          case 'nohander':
            targetHands[0].set(-0.36 - D * 0.35, D * 0.2, D * 0.15);
            targetHands[1].set(HALF_BAR_WIDTH + D * 0.35, D * 0.2, D * 0.15);
            break;
        }
      }

      if (rig.bars) rig.bars.rotation.y = barRotY;
      if (rig.frame) {
        rig.frame.rotation.set(framePitch, frameRotY, frameRoll, 'YXZ');
      }

      rig.hands.forEach((hand, idx) => {
        if (hand) {
          hand.position.lerp(targetHands[idx], 1 - Math.exp(-30 * dt));
          hand.rotation.y = targetHandRot[idx];
        }
      });

      dirLight.position.set(ride.x + 30, ride.y + 50, ride.z + 20);
      dirLight.target.position.set(ride.x, ride.y, ride.z - 15);
      terrain.mountainGroup.position.set(ride.x, ride.y * 0.2, ride.z);

      // Notify HUD
      const inTrailhead = !ride.hasDroppedIn && -ride.z < TRAILHEAD_DROPIN_Z;
      const dist = getDistanceTraveled(ride);
      const currentTrackIdx = getClosestTrailIndex(ride.x, dist);
      const upcomingFork = !inTrailhead ? getUpcomingTrailFork(dist, currentTrackIdx) : null;
      onScoreUpdate(
        getTotalScore(ride),
        dist,
        ride.lastTrick,
        ride.trickTime > 0,
        ride.comboMultiplier,
        ride.activeComboText,
        ride.speed,
        inTrailhead,
        ride.activeGateName,
        ride.heading,
        upcomingFork
      );

      lastRideX = ride.x;
      lastRideZ = ride.z;
      renderer.render(scene, camera);
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      terrain.dispose();
      particles.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full overflow-hidden select-none"
      style={{ touchAction: 'none' }}
    />
  );
};
