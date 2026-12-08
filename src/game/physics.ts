/**
 * Terrain Rider - Physics Simulation, Kinematics, Collision, and Tricks
 * Interconnected Bike Park Mountain Physics:
 * - Summit Trailhead Plaza free-roam & gate drop-in detection
 * - Steep downhill gravity acceleration & backside pump flow
 * - Fox 40 / DHX2 hydraulic suspension
 */

import {
  AIR_DRAG,
  DIRT_ROLL_RESISTANCE,
  SNOW_ROLL_RESISTANCE,
  GRASS_ROLL_PENALTY,
  BASE_STEER_RATE,
  BASE_SLOPE,
  TRAIL_HALF_WIDTH,
  TOTAL_TRAIL_LENGTH,
  TRAILHEAD_SPAWN_Z,
  TRAILHEAD_GATE_Z,
  TRAILHEAD_DROPIN_Z,
  TRAILHEAD_GATES,
  BIKE_PARK_TRACKS,
  getTrackHalfWidth,
  getTrackCenterlineX,
  getClosestTrailIndex,
  COURSES,
  setActiveCourse,
  getActiveCourse,
  MAX_FLIP_RATE,
  MIN_AIR_FOR_PITCH,
  MAX_SPEED_MPS,
  GRAVITY,
  getBiome,
  getSurfaceHeight,
  isBridgeAt,
  getTrailCenterlineX,
  getTrailDerivative,
  isOnTrail,
  getBermElevation,
  getBermSide,
  getBermHeight,
  getTrailCurvature,
  getBaseTerrainElevation,
  getTrailElevation,
  getFeatureAtIndex,
  getNearbyTrees,
  getBrakingBumps,
  TRICK_LIST,
} from './constants';
import { sound } from './sound';

export interface InputState {
  pedal: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  hop: boolean;
  steer?: number; // Analog steer from -1.0 (hard left) to +1.0 (hard right)
}

export interface ActiveTrick {
  id: string;
  t: number;
  dur: number;
}

export interface ActiveWhip {
  t: number;
  dir: number;
}

export interface GameEvent {
  type: 'jump' | 'land' | 'crash' | 'milestone' | 'finish' | 'dropin';
  air?: number;
  bonus?: number;
  tricks?: string[];
  m?: number;
  trailName?: string;
  trailSymbol?: string;
}

export interface RideState {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  vy: number;
  time: number;
  grounded: boolean;
  air: number;
  airBonus: number;
  crashed: boolean;
  finished: boolean;
  hopHeld: boolean;
  lean: number;
  lastTrick: string;
  trickTime: number;
  trick: ActiveTrick | null;
  combo: string[];
  flip: number;
  flipVel: number;
  spin: number;
  spinVel: number;
  steerHold: number;
  steerLock: boolean;
  pitchLock: boolean;
  whip: ActiveWhip | null;
  whips: number;
  nextMilestone: number;
  events: GameEvent[];
  flipsLanded: number;
  spinsLanded: number;
  // Combo multiplier system
  comboMultiplier: number;
  activeComboText: string;
  // Visual polish fields
  crashSlideTime: number;
  cameraShake: number;
  hitstop: number;
  // Summit Trailhead & Drop-in state
  hasDroppedIn: boolean;
  activeGateName: string;
  // Fox 40 & Fox DHX2 hydraulic suspension simulation
  suspensionFork: number; // 0.0 (extended) to 1.0 (bottomed out at 203mm)
  suspensionShock: number; // 0.0 (extended) to 1.0 (bottomed out coil)
  suspensionVelFork: number;
  suspensionVelShock: number;
  // Dynamic Berm Lean
  bermLean: number;
}

export function createInitialRideState(): RideState {
  // Spawn in the center of the Summit Trailhead Staging Plaza facing forward down towards the 4 gates (-Z)
  const initX = 0;
  const initZ = -TRAILHEAD_SPAWN_Z; // -8 (zDist = 8, 16m before the gates at zWorld = -24)
  const initY = getSurfaceHeight(initX, initZ);

  return {
    x: initX,
    y: initY,
    z: initZ,
    heading: 0, // Facing directly forward down towards the 4 mountain gates (-Z)
    speed: 0, // Player takes control at the summit hub
    vy: 0,
    time: 0,
    grounded: true,
    air: 0,
    airBonus: 0,
    crashed: false,
    finished: false,
    hopHeld: false,
    lean: 0,
    lastTrick: '',
    trickTime: 0,
    trick: null,
    combo: [],
    flip: 0,
    flipVel: 0,
    spin: 0,
    spinVel: 0,
    steerHold: 0,
    steerLock: false,
    pitchLock: false,
    whip: null,
    whips: 0,
    nextMilestone: 500,
    events: [],
    flipsLanded: 0,
    spinsLanded: 0,
    comboMultiplier: 1,
    activeComboText: '',
    crashSlideTime: 0,
    cameraShake: 0,
    hitstop: 0,
    hasDroppedIn: false,
    activeGateName: 'TRAILHEAD SUMMIT',
    suspensionFork: 0.22, // 22% initial static rider sag on Fox 40
    suspensionShock: 0.25, // 25% initial coil sag on Fox DHX2
    suspensionVelFork: 0,
    suspensionVelShock: 0,
    bermLean: 0,
  };
}

export function warpRiderToGate(ride: RideState, gateIndex: number) {
  const gate = TRAILHEAD_GATES[gateIndex] || TRAILHEAD_GATES[2];
  ride.x = gate.x;
  ride.z = -14; // 10m before the gate archway (at zWorld = -24), aligned on that gate's runway
  ride.y = getSurfaceHeight(ride.x, ride.z);
  ride.heading = 0;
  ride.speed = 3.5;
  ride.vy = 0;
  ride.time = 0;
  ride.grounded = true;
  ride.air = 0;
  ride.airBonus = 0;
  ride.crashed = false;
  ride.finished = false;
  ride.hopHeld = false;
  ride.lean = 0;
  ride.lastTrick = '';
  ride.trickTime = 0;
  ride.trick = null;
  ride.combo = [];
  ride.flip = 0;
  ride.flipVel = 0;
  ride.spin = 0;
  ride.spinVel = 0;
  ride.steerHold = 0;
  ride.steerLock = false;
  ride.pitchLock = false;
  ride.whip = null;
  ride.whips = 0;
  ride.nextMilestone = 500;
  ride.events = [];
  ride.flipsLanded = 0;
  ride.spinsLanded = 0;
  ride.comboMultiplier = 1;
  ride.activeComboText = '';
  ride.crashSlideTime = 0;
  ride.cameraShake = 0;
  ride.hitstop = 0;
  ride.hasDroppedIn = false;
  ride.activeGateName = gate.shortName;
  ride.suspensionFork = 0.22;
  ride.suspensionShock = 0.25;
  ride.suspensionVelFork = 0;
  ride.suspensionVelShock = 0;
  ride.bermLean = 0;

  const targetCourse = COURSES.find((c) => c.id === gate.targetCourseId) || COURSES[0];
  setActiveCourse(targetCourse);
}

export const getDistanceTraveled = (ride: RideState): number => Math.max(0, -ride.z);
export const getTotalScore = (ride: RideState): number =>
  Math.floor(getDistanceTraveled(ride)) + ride.airBonus;

const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const snapToRotation = (angle: number, factor: number) => {
  const nearest = Math.round(angle / (Math.PI * 2)) * Math.PI * 2;
  return nearest + (angle - nearest) * factor;
};

export function triggerTrick(ride: RideState, key: number, allowPopHopIfGrounded = false): boolean {
  const def = TRICK_LIST.find((t) => t.key === key);
  if (!def || ride.trick || ride.crashed || ride.finished) {
    return false;
  }

  if (ride.grounded || ride.air < 0.25) {
    if (allowPopHopIfGrounded) {
      ride.grounded = false;
      const baseDownhillVy = -BASE_SLOPE * Math.max(0, ride.speed);
      ride.vy = Math.max(ride.vy, baseDownhillVy + 4.8);
      ride.air = 0.35;
      sound.playHop();
    } else {
      return false;
    }
  }

  ride.trick = { id: def.id, t: 0, dur: def.dur };
  ride.lastTrick = def.name;
  ride.trickTime = 0.8;
  sound.playTrick();
  return true;
}

export function triggerCrash(ride: RideState, reason: string) {
  if (ride.crashed) return;
  ride.crashed = true;
  ride.lastTrick = reason;
  ride.trickTime = 2.5;
  ride.cameraShake = 0.45;
  ride.hitstop = 0.06; // 60ms hitstop
  sound.playCrash();
  ride.events.push({ type: 'crash' });
}

function evaluateLanding(ride: RideState, impactVel: number) {
  const tricksCompleted: string[] = [];

  // Finish or bail active trick
  if (ride.trick) {
    if (ride.trick.t / ride.trick.dur >= 0.85) {
      ride.combo.push(ride.trick.id);
    } else {
      triggerCrash(ride, 'BAILED ON LANDING');
    }
    ride.trick = null;
  }

  // Check pitch/flip orientation
  const pitchErr = Math.abs(wrapAngle(ride.flip));
  const spinErr = Math.abs(wrapAngle(ride.spin));

  if (pitchErr > 1.25) {
    triggerCrash(ride, ride.flip > 0 ? 'LOOPED OUT' : 'OVER THE BARS');
  }
  if (spinErr > 1.3) {
    triggerCrash(ride, 'SIDEWAYS LANDING');
  }

  const isSketchy = !ride.crashed && (pitchErr > 0.79 || spinErr > 0.61);
  if (isSketchy) {
    ride.speed *= 0.7;
  }

  if (ride.whip && ride.air > 0.8 && ride.whip.t > 0.2 && ride.whip.t < 0.4) {
    triggerCrash(ride, 'WHIP NOT CAUGHT');
  }

  let bonusPoints = ride.air > 0.6 ? Math.round(ride.air * 40) * 5 : 0;

  if (!ride.crashed) {
    const fullFlips = Math.round(Math.abs(ride.flip) / (Math.PI * 2));
    const fullSpins = Math.round(Math.abs(ride.spin) / (Math.PI * 2));

    for (let i = 0; i < fullFlips; i++) {
      tricksCompleted.push(ride.flip > 0 ? 'BACKFLIP' : 'FRONTFLIP');
    }
    for (let i = 0; i < fullSpins; i++) {
      tricksCompleted.push('360');
    }
    for (let i = 0; i < ride.whips; i++) {
      tricksCompleted.push('WHIP');
    }
    for (const trickId of ride.combo) {
      const trickDef = TRICK_LIST.find((t) => t.id === trickId);
      if (trickDef) tricksCompleted.push(trickDef.name);
    }

    const tricksScore =
      fullFlips * 800 +
      fullSpins * 500 +
      ride.whips * 250 +
      ride.combo.reduce((acc, tid) => {
        const found = TRICK_LIST.find((t) => t.id === tid);
        return acc + (found ? found.pts : 0);
      }, 0);

    const comboMult = tricksCompleted.length >= 2 ? Math.min(4, tricksCompleted.length) : 1;
    const multipliedScore = Math.round(tricksScore * comboMult);
    bonusPoints += multipliedScore;

    ride.flipsLanded += fullFlips;
    ride.spinsLanded += fullSpins;

    if (isSketchy) {
      ride.lastTrick = 'SKETCHY!';
      ride.trickTime = 1.0;
    }

    if (bonusPoints > 0) {
      ride.airBonus += bonusPoints;
      const label = tricksCompleted.length
        ? `${comboMult > 1 ? `COMBO x${comboMult}! ` : ''}${tricksCompleted.join(' + ')}`
        : `AIR ${ride.air.toFixed(1)}s`;
      ride.lastTrick = `${label} +${bonusPoints}`;
      ride.trickTime = comboMult > 1 ? 2.2 : 1.6;
    }

    // Clean landing transition pump flow reward
    const isCleanLanding = !isSketchy && impactVel > -18 && ride.air > 0.35;
    if (isCleanLanding) {
      ride.speed = Math.min(MAX_SPEED_MPS, ride.speed + 3.2);
      sound.playPump();
      if (!ride.lastTrick) {
        ride.lastTrick = 'FLOW PUMP! +SPEED';
        ride.trickTime = 1.3;
      }
    } else if (impactVel < -21) {
      ride.speed *= impactVel < -35 ? 0.5 : 0.75;
      ride.lastTrick = 'CASED IT!';
      ride.trickTime = 1.6;
    }

    if (ride.air > 0.25) {
      sound.playLand(impactVel);
      ride.cameraShake = Math.min(0.32, Math.abs(impactVel) * 0.016);
    }
  }

  if (ride.air > 0.25) {
    ride.events.push({
      type: 'land',
      air: ride.air,
      bonus: ride.crashed ? 0 : bonusPoints,
      tricks: tricksCompleted,
    });
  }

  ride.trick = null;
  ride.combo = [];
  ride.comboMultiplier = 1;
  ride.activeComboText = '';
  ride.whip = null;
  ride.whips = 0;
  ride.flip = 0;
  ride.flipVel = 0;
  ride.spin = 0;
  ride.spinVel = 0;
}

export function updatePhysics(ride: RideState, input: InputState, dt: number) {
  if (dt <= 0.0001) return;

  if (ride.hitstop > 0) {
    ride.hitstop = Math.max(0, ride.hitstop - dt);
    return;
  }

  if (ride.cameraShake > 0) {
    ride.cameraShake = Math.max(0, ride.cameraShake - dt * 2);
  }

  if (ride.crashed) {
    ride.crashSlideTime += dt;
    if (ride.speed !== 0) {
      ride.speed *= Math.exp(-3.5 * dt);
      if (Math.abs(ride.speed) < 0.1) ride.speed = 0;
      const forwardX = -Math.sin(ride.heading);
      const forwardZ = -Math.cos(ride.heading);
      ride.x += forwardX * ride.speed * dt;
      ride.z += forwardZ * ride.speed * dt;
      const groundY = getSurfaceHeight(ride.x, ride.z, ride.y);
      ride.y = groundY;
    }
    return;
  }

  if (ride.finished) return;

  ride.time += dt;
  ride.trickTime = Math.max(0, ride.trickTime - dt);

  const forwardX = -Math.sin(ride.heading);
  const forwardZ = -Math.cos(ride.heading);

  const currentHeight = getSurfaceHeight(ride.x, ride.z, ride.y);
  const nextHeight = getSurfaceHeight(ride.x + forwardX * 0.5, ride.z + forwardZ * 0.5, ride.y);
  const groundSlope = (nextHeight - currentHeight) / 0.5;

  const rawKeySteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const steerInput =
    rawKeySteer !== 0
      ? rawKeySteer
      : typeof input.steer === 'number'
      ? input.steer
      : 0;

  const distance = getDistanceTraveled(ride);
  const isSnowBiome = getBiome(distance) === 'snow';

  // Smooth lean
  ride.lean += (steerInput - ride.lean) * (1 - Math.exp(-8 * dt));

  // --- TRAILHEAD SUMMIT HUB DROP-IN DETECTION ---
  const zDist = -ride.z;
  if (!ride.hasDroppedIn) {
    if (zDist >= TRAILHEAD_GATE_Z) {
      // Find the closest gate to rider's lateral X position
      let closestGate = TRAILHEAD_GATES[2]; // default Hellion Jump Line
      let minDist = 999;
      for (const gate of TRAILHEAD_GATES) {
        const d = Math.abs(ride.x - gate.x);
        if (d < minDist) {
          minDist = d;
          closestGate = gate;
        }
      }

      const targetCourse = COURSES.find((c) => c.id === closestGate.targetCourseId) || COURSES[0];
      setActiveCourse(targetCourse);
      ride.hasDroppedIn = true;
      ride.activeGateName = closestGate.shortName;
      ride.lastTrick = `⚡ DROPPING IN: ${closestGate.shortName}!`;
      ride.trickTime = 2.4;
      ride.speed = Math.max(ride.speed, 9.5); // Fast downhill roll-in rush!
      sound.playMilestone();
      ride.events.push({
        type: 'dropin',
        trailName: closestGate.name,
        trailSymbol: closestGate.symbol,
      });
    }
  } else if (distance > TRAILHEAD_GATE_Z + 15) {
    // Dynamic line tracking when transferring between tracks at junctions
    const closestIdx = getClosestTrailIndex(ride.x, distance);
    const closestTrack = BIKE_PARK_TRACKS[closestIdx];
    if (closestTrack && closestTrack.shortName !== ride.activeGateName) {
      const trackCenter = getTrackCenterlineX(closestIdx, distance);
      if (Math.abs(ride.x - trackCenter) < getTrackHalfWidth(closestTrack.index)) {
        ride.activeGateName = closestTrack.shortName;
        const targetCourse = COURSES.find((c) => c.id === closestTrack.id);
        if (targetCourse) setActiveCourse(targetCourse);
      }
    }
  }

  // Active track, lateral offsets, and berm calculations always match the physical trail beneath the bike
  const currentTrackIdx = getClosestTrailIndex(ride.x, distance);
  const activeTrackCfg = BIKE_PARK_TRACKS[currentTrackIdx] || BIKE_PARK_TRACKS[2];
  const trailX = getTrackCenterlineX(currentTrackIdx, distance);
  const xOffset = ride.x - trailX;
  const bermElevation = getBermElevation(xOffset, distance, currentTrackIdx);
  const bermSide = getBermSide(distance, currentTrackIdx);
  const relBerm = xOffset * bermSide;
  const bermPeak = getTrackHalfWidth(currentTrackIdx) + 1.2;
  const isOverBermLip = relBerm >= bermPeak;

  if (ride.grounded || (ride.y - currentHeight < 0.25 && ride.air < 0.35)) {
    const surfaceGrip = 1.0;

    // Authentic Downhill Gravity Pull scaled by track grade/difficulty:
    // Cat's Paw (0.78x) is mellow & forgiving; Tombstone (1.26x) rockets downhill!
    const effectiveSlope = Math.min(0.04, groundSlope);
    let acceleration = -26 * activeTrackCfg.gravityScale * Math.sin(Math.atan(effectiveSlope));

    if (input.pedal) {
      // Powerful pedals from a stop, smooth cadence at speed
      acceleration += 8.5 * (ride.speed < 14 ? 1.7 : 0.95);
      if (Math.random() < 0.08) sound.playPedalClick();
    }

    // Downhill flow pumping on backsides
    const isPumping = (input.hop || (input.pedal && groundSlope < -0.12)) && ride.speed > 3 && !input.brake;
    if (isPumping && groundSlope < -0.08) {
      acceleration += 5.5;
    }

    const rollResistance = isSnowBiome ? SNOW_ROLL_RESISTANCE : DIRT_ROLL_RESISTANCE;
    const offTrailPenalty = isOnTrail(ride.x, ride.z)
      ? 0
      : GRASS_ROLL_PENALTY * (isSnowBiome ? 0.6 : 1.0) * Math.sign(ride.speed);

    // Berm banking centrifugal guidance, lean, & acceleration on current track
    let bermSpeedBoost = 0;

    if (bermElevation > 0.04 && !input.brake) {
      if (!isOverBermLip) {
        if (Math.abs(steerInput) < 0.1) {
          const trailTangent = getTrailDerivative(distance, currentTrackIdx);
          const targetHeading = Math.atan2(-trailTangent, 1);
          const headingDiff = wrapAngle(targetHeading - ride.heading);
          ride.heading += headingDiff * Math.min(0.4, bermElevation * 0.5) * dt * 1.4;
        }
        bermSpeedBoost = Math.min(4.2, bermElevation * 2.4);

        // Track berm bank for visual camber roll without overriding steering lean
        const targetBermLean = bermSide * Math.min(0.55, 0.25 + bermElevation * 0.25);
        ride.bermLean += (targetBermLean - ride.bermLean) * (1 - Math.exp(-9.5 * dt));

        if (ride.speed > 7 && Math.random() < 0.10) {
          sound.playBermRoost();
        }
        if (!ride.lastTrick && bermElevation > 0.16 && ride.speed > 8) {
          ride.lastTrick = 'SWITCHBACK CARVE! ⚡ +120';
          ride.trickTime = 1.0;
          ride.airBonus += 120;
        }
      } else {
        // Going over the lip onto the backside shoulder: smoothly release berm lean without snapping heading
        ride.bermLean += (0 - ride.bermLean) * (1 - Math.exp(-8 * dt));
      }
    } else {
      ride.bermLean += (0 - ride.bermLean) * (1 - Math.exp(-6 * dt));
    }

    const effectiveRoll = bermElevation > 0.04 ? rollResistance * 0.18 : rollResistance;
    const totalDrag =
      AIR_DRAG * ride.speed * Math.abs(ride.speed) +
      effectiveRoll * Math.sign(ride.speed) +
      offTrailPenalty;

    if (input.brake) {
      // 4-Piston Hydraulic Downhill Brakes: 40 m/s² deceleration
      const brakePower = 40 * surfaceGrip;

      if (ride.speed > 0) {
        ride.speed = Math.max(0, ride.speed - brakePower * dt);
      } else if (ride.speed < 0) {
        ride.speed = Math.min(0, ride.speed + brakePower * dt);
      }

      if (Math.abs(ride.speed) < 0.3) {
        ride.speed = 0;
      }
    } else {
      ride.speed += (acceleration + bermSpeedBoost - totalDrag) * dt;

      if (Math.abs(ride.speed) < 0.3 && !input.pedal && groundSlope >= 0) {
        ride.speed *= 0.9;
      }
    }

    // Max downhill speed capped at 50 MPH global limit
    ride.speed = Math.max(-2, Math.min(MAX_SPEED_MPS, ride.speed));

    // In the trailhead plaza before dropping in, cap speed so player has full control
    if (!ride.hasDroppedIn && zDist < TRAILHEAD_DROPIN_Z) {
      ride.speed = Math.min(14, ride.speed);
    }

    const bermBoost = 1 + Math.min(0.15, bermElevation * 0.15);

    // Planted, speed-stabilized downhill steering on rails
    const steerAgility = !ride.hasDroppedIn
      ? 1.15
      : 0.42 + 0.30 * Math.min(1, 10 / (Math.abs(ride.speed) + 2));

    ride.heading +=
      steerInput *
      BASE_STEER_RATE *
      surfaceGrip *
      bermBoost *
      dt *
      steerAgility;
  } else {
    // In air: pitch (flips) and yaw (spins, whips)
    if (!input.brake && !input.pedal) {
      ride.pitchLock = false;
    }

    const hasMinAir = ride.air >= MIN_AIR_FOR_PITCH;
    const pitchInput =
      ride.pitchLock || !hasMinAir ? 0 : (input.brake ? 1 : 0) - (input.pedal ? 1 : 0);

    ride.flipVel += pitchInput * 13.5 * dt;
    ride.flipVel =
      Math.max(-8.0, Math.min(MAX_FLIP_RATE, ride.flipVel)) *
      Math.exp(-(pitchInput ? 0.2 : 1.2) * dt);

    if (!pitchInput) {
      const snapDamp = Math.exp(-6 * dt);
      ride.flip = snapToRotation(ride.flip, snapDamp);
      ride.flipVel *= snapDamp;
    }
    ride.flip += ride.flipVel * dt;

    ride.whip = null;
    ride.spinVel = 0;
    const snapDamp = Math.exp(-10 * dt);
    ride.spin = snapToRotation(ride.spin, snapDamp);
  }

  // Update position
  ride.x += forwardX * ride.speed * dt;
  ride.z += forwardZ * ride.speed * dt;

  const effectiveGround = getSurfaceHeight(ride.x, ride.z, ride.y);

  // Berm Lip Safety:
  // Going over the lip of a berm MUST NOT send you flying into space!
  const isBermLipOverrun = isOverBermLip && bermElevation > 0.01;

  if (ride.grounded) {
    const isHopTriggered = input.hop && !ride.hopHeld;

    const verticalDrop = ride.y - effectiveGround;
    const slopeVy = (effectiveGround - ride.y) / dt;

    const onBridge = isBridgeAt(ride.x, ride.z);
    const currentFeat = getFeatureAtIndex(Math.floor(distance / 90), currentTrackIdx);
    const isJumpFeature =
      currentFeat === 'kicker' ||
      currentFeat === 'tabletop' ||
      currentFeat === 'gap' ||
      currentFeat === 'stepup' ||
      currentFeat === 'stepdown' ||
      currentFeat === 'drop';

    const segOffset = distance - Math.floor(distance / 90) * 90;
    const isAtFeatureLip = isJumpFeature && segOffset >= 63 && segOffset <= 81;
    const baseDownhillVy = -BASE_SLOPE * Math.max(0, ride.speed);
    const maxRelLaunch = 5.2 + activeTrackCfg.featureScale * 2.0; // Realistic hangtime launch cap relative to slope
    const relUpVy = ride.vy - baseDownhillVy;
    const lipSeparationVy = ride.vy - groundSlope * ride.speed;

    // True jump lips (framerate-independent):
    // 1) Rolling off an abrupt ledge / drop cliff at speed
    // 2) Ramp lip takeoff: cresting an actual jump/drop feature lip where ground falls away beneath trajectory
    const isLedgeDrop =
      !isBermLipOverrun &&
      ride.speed > 3.5 &&
      (verticalDrop > 0.35 || (isAtFeatureLip && lipSeparationVy > 4.2 && groundSlope < -0.45));
    const isRampTakeoff =
      !isBermLipOverrun &&
      !onBridge &&
      isAtFeatureLip &&
      ride.speed > 3.5 &&
      relUpVy > 1.8 &&
      lipSeparationVy > 2.2 &&
      groundSlope < 0.08;

    if (isHopTriggered || isLedgeDrop || isRampTakeoff) {
      ride.grounded = false;
      ride.air = 0;
      ride.pitchLock = input.pedal || input.brake;
      ride.steerHold = 0;
      ride.steerLock = !!steerInput;

      if (isHopTriggered) {
        // Player bunny hop: crisp pop relative to slope (~0.98s hangtime under 9.8 m/s^2 gravity)
        const slopeRef = Math.max(baseDownhillVy, Math.min(ride.vy, baseDownhillVy + maxRelLaunch));
        const hopBoost = relUpVy > 2.0 ? 1.8 : 4.8;
        ride.vy = Math.min(baseDownhillVy + maxRelLaunch + 1.0, slopeRef + hopBoost);
        sound.playHop();
        ride.events.push({ type: 'jump' });
      } else if (isRampTakeoff) {
        // Controlled ramp launch anchored to mountain slope
        const clampedRel = Math.min(maxRelLaunch, Math.max(4.4, relUpVy * 0.85));
        ride.vy = baseDownhillVy + clampedRel;
        ride.events.push({ type: 'jump' });
      } else if (isLedgeDrop) {
        // Rolling smoothly off a drop ledge under natural gravity
        ride.vy = Math.max(baseDownhillVy - 1.5, Math.min(baseDownhillVy + 1.2, slopeVy));
        ride.events.push({ type: 'jump' });
      }
    } else {
      // Never teleport upward instantaneously across a sudden vertical discontinuity
      if (effectiveGround - ride.y > 0.65) {
        ride.y += 0.65;
      } else {
        ride.y = effectiveGround;
      }
      // Over the lip of a berm: clamp vertical launch to zero and decelerate safely on the shoulder
      if (isBermLipOverrun) {
        ride.vy = Math.min(0, slopeVy);
        ride.speed = Math.max(0, ride.speed - 14.0 * dt);
      } else {
        ride.vy = Math.max(-18.0, Math.min(slopeVy, baseDownhillVy + maxRelLaunch));
      }

      let targetFork = 0.22;
      let targetShock = 0.25;

      // Realistic hydraulic downhill brake dive (front fork loads up, rear extends slightly)
      if (input.brake) {
        targetFork += 0.22;
        targetShock -= 0.10;
      }

      // Authentic centrifugal compression under switchback berm G-forces
      if (bermElevation > 0.04) {
        const gForce = Math.min(0.55, bermElevation * 0.42);
        targetFork += gForce * 0.46;
        targetShock += gForce * 0.54;
        if (gForce > 0.25 && Math.random() < 0.07) {
          sound.playSuspensionCompress(gForce);
        }
      }

      // High-frequency washboard braking bump chatter
      const bumpH = getBrakingBumps(distance, currentTrackIdx);
      if (Math.abs(bumpH) > 0.012 && Math.abs(ride.speed) > 3.5) {
        targetFork += bumpH * 2.2;
        if (Math.random() < 0.12) {
          sound.playTrailChatter();
        }
      }

      const chatter = Math.max(-0.08, Math.min(0.12, groundSlope * 0.15));
      targetFork = Math.min(0.92, Math.max(0.10, targetFork + chatter));
      targetShock = Math.min(0.94, Math.max(0.12, targetShock - chatter * 0.3));

      const springK = 125;
      const damperC = 26; // Critically damped downhill suspension

      const accFork = springK * (targetFork - ride.suspensionFork) - damperC * ride.suspensionVelFork;
      ride.suspensionVelFork += accFork * dt;
      ride.suspensionVelFork *= Math.exp(-10 * dt);
      ride.suspensionFork = Math.min(0.96, Math.max(0.05, ride.suspensionFork + ride.suspensionVelFork * dt));

      const accShock = springK * (targetShock - ride.suspensionShock) - damperC * ride.suspensionVelShock;
      ride.suspensionVelShock += accShock * dt;
      ride.suspensionVelShock *= Math.exp(-10 * dt);
      ride.suspensionShock = Math.min(0.98, Math.max(0.06, ride.suspensionShock + ride.suspensionVelShock * dt));
    }
  }

  if (!ride.grounded) {
    if (isBermLipOverrun && ride.vy > 0) {
      ride.vy = 0; // Cancel any upward velocity if going over the lip
    }
    ride.vy -= GRAVITY * dt;
    ride.y += ride.vy * dt;
    ride.air += dt;

    const targetMidAirFork = 0.06;
    const targetMidAirShock = 0.08;
    ride.suspensionFork += (targetMidAirFork - ride.suspensionFork) * (1 - Math.exp(-6 * dt));
    ride.suspensionShock += (targetMidAirShock - ride.suspensionShock) * (1 - Math.exp(-6 * dt));

    if (ride.trick) {
      ride.trick.t += dt;
      if (ride.trick.t >= ride.trick.dur) {
        ride.combo.push(ride.trick.id);
        ride.trick = null;
      }
    }

    const currentFlips = Math.floor(Math.abs(ride.flip) / (Math.PI * 1.8));
    const currentSpins = Math.floor(Math.abs(ride.spin) / (Math.PI * 1.8));
    const currentChain = ride.combo.length + (ride.trick ? 1 : 0) + ride.whips + currentFlips + currentSpins;
    if (currentChain >= 2) {
      ride.comboMultiplier = Math.min(4, currentChain);
      ride.activeComboText = `COMBO x${ride.comboMultiplier}`;
    } else {
      ride.comboMultiplier = 1;
      ride.activeComboText = '';
    }

    if (ride.y <= effectiveGround) {
      ride.y = effectiveGround;
      ride.grounded = true;
      const groundSlopeAhead =
        (getSurfaceHeight(ride.x + forwardX * 0.5, ride.z + forwardZ * 0.5) -
          effectiveGround) /
        0.5;
      const impactVel = ride.vy - groundSlopeAhead * ride.speed;

      const impactAbsorption = Math.min(0.7, Math.abs(impactVel) * 0.045);
      ride.suspensionFork = Math.min(0.96, 0.35 + impactAbsorption);
      ride.suspensionShock = Math.min(0.98, 0.40 + impactAbsorption * 0.95);
      ride.suspensionVelFork = 0;
      ride.suspensionVelShock = 0;

      evaluateLanding(ride, impactVel);
      ride.vy = 0;
    }
  }

  // Tree collision check (only if rider has veered off the trail into the forest)
  if (zDist > TRAILHEAD_DROPIN_Z + 2 && !isOnTrail(ride.x, ride.z)) {
    const nearbyTrees = getNearbyTrees(ride.z);
    for (let i = 0; i < nearbyTrees.length; i++) {
      const tree = nearbyTrees[i];
      if (Math.abs(tree.z - ride.z) > 1.2) continue;

      const dx = tree.x - ride.x;
      const dz = tree.z - ride.z;
      const hitRadius = 0.45 * tree.s + 0.35;

      if (dx * dx + dz * dz < hitRadius * hitRadius) {
        const treeBaseY = getSurfaceHeight(tree.x, tree.z);
        if (ride.y < treeBaseY + 6 * tree.s) {
          triggerCrash(ride, 'TREE COLLISION!');
          break;
        }
      }
    }
  }

  ride.hopHeld = input.hop;

  // Milestone triggers
  if (distance >= ride.nextMilestone) {
    sound.playMilestone();
    ride.events.push({ type: 'milestone', m: ride.nextMilestone });
    ride.nextMilestone += 500;
  }

  // Finish course trigger
  if (distance >= TOTAL_TRAIL_LENGTH && !ride.finished) {
    ride.finished = true;
    sound.playFinish();
    ride.events.push({ type: 'finish' });
  }
}
