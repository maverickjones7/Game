/**
 * Terrain Rider - Game Constants, Course Configurations, and Procedural Math
 * Complete Highland Mountain Bike Park Layout (Northfield, NH):
 * - Based on HB Bikes' Highland tour (Breeding Ground for Pros)
 * - 6 Interconnected physical downhill tracks: Cat's Paw, Fancy Feast, Hellion, Freebird, Maiden DH, Tombstone
 * - Machine-sculpted, butter-smooth packed dirt flow with zero washboard chatter
 * - Summit Trailhead Hub with dedicated runways leading into all 6 gates
 * - Central Junction forks and crossover boardwalks
 */

export const AIR_DRAG = 0.020;
export const DIRT_ROLL_RESISTANCE = 0.14; // Highland's hard-packed machine-groomed clay: buttery smooth rolling!
export const SNOW_ROLL_RESISTANCE = 0.16;
export const GRASS_ROLL_PENALTY = 2.0;
export const BASE_STEER_RATE = 1.45;
export const TRAIL_HALF_WIDTH = 2.7;
export const TOTAL_TRAIL_LENGTH = 2400;
export const BASE_SLOPE = 0.30;
export const MAX_FLIP_RATE = 8.0;
export const MIN_AIR_FOR_PITCH = 0.32;
export const BRIDGE_HALF_WIDTH = 1.6;
export const MAX_SPEED_MPH = 50;
export const MAX_SPEED_MPS = MAX_SPEED_MPH / 2.237; // 50 MPH global speed limit (~22.35 m/s)
export const GRAVITY = 9.8; // Realistic Earth gravity (m/s^2)

// Summit Trailhead Hub Dimensions (in zDist space = -zWorld)
export const TRAILHEAD_SPAWN_Z = 8;  // zWorld = -8 (staging plaza where rider spawns)
export const TRAILHEAD_GATE_Z = 24;  // zWorld = -24 (where the 6 gate archways stand)
export const TRAILHEAD_DROPIN_Z = 26; // zWorld = -26 (passing through gates and dropping over the roll-in lip)

export type Biome = 'forest' | 'snow';

export const getBiome = (dist: number): Biome => {
  return Math.floor(Math.max(0, dist) / 450) % 2 ? 'snow' : 'forest';
};

export interface TrailSection {
  name: string;
  features: string[];
}

export const TRAIL_SECTIONS: Record<string, TrailSection> = {
  cats_paw: {
    name: "Cat's Paw Progression Flow",
    features: ['flow', 'tabletop', 'flow', 'tabletop', 'flow'],
  },
  fancy_feast: {
    name: "Fancy Feast Smooth Rollers",
    features: ['flow', 'tabletop', 'bridge', 'flow', 'tabletop'],
  },
  hellion: {
    name: "Hellion Pro Jump Line",
    features: ['tabletop', 'kicker', 'stepdown', 'tabletop', 'stepup'],
  },
  freebird: {
    name: "Freebird Rhythm Jumps",
    features: ['tabletop', 'kicker', 'tabletop', 'stepdown', 'kicker', 'flow'],
  },
  maiden: {
    name: "Maiden Technical Downhill",
    features: ['rocks', 'drop', 'rocks', 'stepdown', 'rocks'],
  },
  tombstone: {
    name: "Tombstone Freeride Drops",
    features: ['drop', 'gap', 'kicker', 'drop', 'stepdown', 'gap'],
  },
  central_junction: {
    name: "Central Junction Fork",
    features: ['flow', 'tabletop', 'flow'],
  },
  crossover_bridge: {
    name: "Mid-Mountain Boardwalk Crossover",
    features: ['bridge', 'kicker', 'bridge'],
  },
  htc_basin: {
    name: "HTC Lower Flight Basin",
    features: ['stepdown', 'tabletop', 'kicker', 'flow'],
  },
  finish_arena: {
    name: "Highland Base Finish Arena",
    features: ['tabletop', 'kicker', 'flow'],
  },
  // Legacy aliases for backward compatibility
  alpine_ridge: {
    name: "Cat's Paw Progression Flow",
    features: ['flow', 'tabletop', 'flow', 'tabletop', 'flow'],
  },
  freedom: {
    name: "Fancy Feast Smooth Rollers",
    features: ['flow', 'tabletop', 'bridge', 'flow', 'tabletop'],
  },
  aline: {
    name: "Hellion Pro Jump Line",
    features: ['tabletop', 'kicker', 'stepdown', 'tabletop', 'stepup'],
  },
  crank_it_up: {
    name: "Freebird Rhythm Jumps",
    features: ['tabletop', 'kicker', 'tabletop', 'stepdown', 'kicker', 'flow'],
  },
  black_tusk: {
    name: "Maiden Technical Downhill",
    features: ['rocks', 'drop', 'rocks', 'stepdown', 'rocks'],
  },
  timber_junction: {
    name: "Central Junction Fork",
    features: ['flow', 'tabletop', 'flow'],
  },
  canyon_gully: {
    name: "HTC Lower Flight Basin",
    features: ['stepdown', 'tabletop', 'kicker', 'flow'],
  },
};

export interface TrailheadGate {
  id: string;
  name: string;
  shortName: string;
  level: string;
  symbol: string;
  symbolClass: string;
  difficultyClass: string;
  x: number; // Lateral X position at the Trailhead Summit rim (zDist = 24)
  description: string;
  targetCourseId: string;
}

export const TRAILHEAD_GATES: TrailheadGate[] = [
  {
    id: 'gate-cats-paw',
    name: "Cat's Paw Flow",
    shortName: "CAT'S PAW",
    level: 'Green Circle / Easy Flow',
    symbol: '●',
    symbolClass: 'text-emerald-400 bg-emerald-950/70 border-emerald-500',
    difficultyClass: 'text-emerald-400',
    x: -100.0,
    description: "Highland's easiest beginner flow trail. Extra-wide forgiving tread, mellow speed, gentle sweeping turns, and low-consequence rollers.",
    targetCourseId: 'cats_paw',
  },
  {
    id: 'gate-fancy-feast',
    name: 'Fancy Feast',
    shortName: 'FANCY FEAST',
    level: 'Green-Blue / Mild Progression',
    symbol: '●■',
    symbolClass: 'text-cyan-400 bg-cyan-950/70 border-cyan-500',
    difficultyClass: 'text-cyan-400',
    x: -60.0,
    description: 'Approachable progression flow trail. Wide sculpted berms, playful beginner tabletops, timber bridges, and smooth flow.',
    targetCourseId: 'fancy_feast',
  },
  {
    id: 'gate-hellion',
    name: 'Hellion Jump Line',
    shortName: 'HELLION',
    level: 'Blue Square / Moderate Jumps',
    symbol: '■',
    symbolClass: 'text-blue-400 bg-blue-950/70 border-blue-500',
    difficultyClass: 'text-blue-400',
    x: -20.0,
    description: "Highland's signature intermediate jump line! Machine-sculpted tabletops, crisp kickers, smooth high-speed berms, and flowing airtime.",
    targetCourseId: 'hellion',
  },
  {
    id: 'gate-freebird',
    name: 'Freebird Flow Jumps',
    shortName: 'FREEBIRD',
    level: 'Blue-Black / Hard Jumps',
    symbol: '■◆',
    symbolClass: 'text-purple-400 bg-purple-950/70 border-purple-500',
    difficultyClass: 'text-purple-400',
    x: 20.0,
    description: 'Fast advanced jump line. Bigger kickers, floaty step-ups, deeper carved corners, and faster downhill momentum.',
    targetCourseId: 'freebird',
  },
  {
    id: 'gate-maiden',
    name: 'Maiden Downhill',
    shortName: 'MAIDEN DH',
    level: 'Black Diamond / Very Hard Tech',
    symbol: '◆',
    symbolClass: 'text-amber-400 bg-amber-950/70 border-amber-500',
    difficultyClass: 'text-amber-400',
    x: 60.0,
    description: "Highland's demanding technical downhill chute. Narrow granite corridors, tall timber drops, step-downs, and sharp banked turns.",
    targetCourseId: 'maiden',
  },
  {
    id: 'gate-tombstone',
    name: 'Tombstone Freeride',
    shortName: 'TOMBSTONE',
    level: 'Triple Black / Extreme Pro',
    symbol: '◆◆◆',
    symbolClass: 'text-red-400 bg-red-950/70 border-red-500',
    difficultyClass: 'text-red-400',
    x: 100.0,
    description: "Highland's most extreme freeride descent. Blistering speed, narrow forest chutes, massive cliff drops, and huge canyon gaps.",
    targetCourseId: 'tombstone',
  },
];

export interface BikeParkTrack {
  id: string;
  index: number;
  name: string;
  shortName: string;
  gateX: number;
  level: string;
  symbol: string;
  twist: number;
  lateralBias: number;
  halfWidth: number;
  waveAmpScale: number;
  waveFreqScale: number;
  featureScale: number;
  gravityScale: number;
  maxSpeed: number;
  treeClearance: number;
  features: string[];
}

export const BIKE_PARK_TRACKS: BikeParkTrack[] = [
  {
    id: 'cats_paw',
    index: 0,
    name: "Cat's Paw Flow",
    shortName: "CAT'S PAW",
    gateX: -100.0,
    level: 'Green Circle / Easy Flow',
    symbol: '●',
    twist: 0.85,
    lateralBias: -100.0,
    halfWidth: 3.55,
    waveAmpScale: 0.72,
    waveFreqScale: 0.85,
    featureScale: 0.58,
    gravityScale: 0.78,
    maxSpeed: MAX_SPEED_MPS, // 50 MPH max speed
    treeClearance: 7.4,
    features: ['flow', 'bridge', 'flow', 'tabletop', 'flow', 'bridge'],
  },
  {
    id: 'fancy_feast',
    index: 1,
    name: 'Fancy Feast',
    shortName: 'FANCY FEAST',
    gateX: -60.0,
    level: 'Green-Blue / Mild Progression',
    symbol: '●■',
    twist: 0.94,
    lateralBias: -60.0,
    halfWidth: 3.20,
    waveAmpScale: 0.84,
    waveFreqScale: 0.92,
    featureScale: 0.78,
    gravityScale: 0.88,
    maxSpeed: MAX_SPEED_MPS, // 50 MPH max speed
    treeClearance: 6.7,
    features: ['flow', 'tabletop', 'bridge', 'tabletop', 'stepup', 'flow'],
  },
  {
    id: 'hellion',
    index: 2,
    name: 'Hellion Jump Line',
    shortName: 'HELLION',
    gateX: -20.0,
    level: 'Blue Square / Moderate Jumps',
    symbol: '■',
    twist: 1.00,
    lateralBias: -20.0,
    halfWidth: 2.85,
    waveAmpScale: 0.95,
    waveFreqScale: 0.98,
    featureScale: 1.00,
    gravityScale: 1.00,
    maxSpeed: MAX_SPEED_MPS, // 50 MPH max speed
    treeClearance: 6.0,
    features: ['tabletop', 'kicker', 'flow', 'tabletop', 'stepup', 'kicker'],
  },
  {
    id: 'freebird',
    index: 3,
    name: 'Freebird Flow Jumps',
    shortName: 'FREEBIRD',
    gateX: 20.0,
    level: 'Blue-Black / Hard Jumps',
    symbol: '■◆',
    twist: 1.08,
    lateralBias: 20.0,
    halfWidth: 2.55,
    waveAmpScale: 1.06,
    waveFreqScale: 1.05,
    featureScale: 1.18,
    gravityScale: 1.08,
    maxSpeed: MAX_SPEED_MPS, // 50 MPH max speed
    treeClearance: 5.4,
    features: ['tabletop', 'kicker', 'stepdown', 'kicker', 'stepup', 'gap'],
  },
  {
    id: 'maiden',
    index: 4,
    name: 'Maiden Downhill',
    shortName: 'MAIDEN DH',
    gateX: 60.0,
    level: 'Black Diamond / Very Hard Tech',
    symbol: '◆',
    twist: 1.15,
    lateralBias: 60.0,
    halfWidth: 2.25,
    waveAmpScale: 1.15,
    waveFreqScale: 1.12,
    featureScale: 1.34,
    gravityScale: 1.16,
    maxSpeed: MAX_SPEED_MPS, // 50 MPH max speed
    treeClearance: 4.8,
    features: ['rocks', 'drop', 'rocks', 'stepdown', 'drop', 'kicker', 'rocks'],
  },
  {
    id: 'tombstone',
    index: 5,
    name: 'Tombstone Freeride',
    shortName: 'TOMBSTONE',
    gateX: 100.0,
    level: 'Triple Black / Extreme Pro',
    symbol: '◆◆◆',
    twist: 1.24,
    lateralBias: 100.0,
    halfWidth: 2.00,
    waveAmpScale: 1.24,
    waveFreqScale: 1.18,
    featureScale: 1.52,
    gravityScale: 1.26,
    maxSpeed: MAX_SPEED_MPS, // 50 MPH (Extreme)
    treeClearance: 4.3,
    features: ['drop', 'gap', 'kicker', 'drop', 'gap', 'stepdown', 'drop'],
  },
];

export function getTrackHalfWidth(trackIndex = 2): number {
  return (BIKE_PARK_TRACKS[trackIndex] || BIKE_PARK_TRACKS[2]).halfWidth;
}

export interface TrailForkZone {
  id: string;
  name: string;
  subtitle: string;
  zStart: number;
  zEnd: number;
  zCenter: number;
  announceDistance: number;
}

export const TRAIL_FORKS: TrailForkZone[] = [
  {
    id: 'central_junction',
    name: 'CENTRAL JUNCTION FORK',
    subtitle: 'SWITCH LINES ACROSS LOWER FLOW TRAILS',
    zStart: 445,
    zEnd: 535,
    zCenter: 490,
    announceDistance: 135,
  },
  {
    id: 'mid_mountain_crossover',
    name: 'MID-MOUNTAIN CROSSOVER FORK',
    subtitle: 'TRANSFER BETWEEN HTC JUMP & TECH LINES',
    zStart: 1195,
    zEnd: 1285,
    zCenter: 1240,
    announceDistance: 135,
  },
];

export interface UpcomingForkInfo {
  fork: TrailForkZone;
  metersAhead: number;
  inZone: boolean;
  currentTrack: BikeParkTrack;
  leftTrack: BikeParkTrack | null;
  rightTrack: BikeParkTrack | null;
}

export function getForkBlendFactor(zDist: number): number {
  let maxFactor = 0;
  for (let i = 0; i < TRAIL_FORKS.length; i++) {
    const fork = TRAIL_FORKS[i];
    const fadeInStart = fork.zStart - 16;
    const fadeInEnd = fork.zStart + 4;
    const fadeOutStart = fork.zEnd - 4;
    const fadeOutEnd = fork.zEnd + 16;

    if (zDist <= fadeInStart || zDist >= fadeOutEnd) continue;

    let f = 1.0;
    if (zDist < fadeInEnd) {
      const u = (zDist - fadeInStart) / (fadeInEnd - fadeInStart);
      f = u * u * (3 - 2 * u);
    } else if (zDist > fadeOutStart) {
      const u = 1 - (zDist - fadeOutStart) / (fadeOutEnd - fadeOutStart);
      f = u * u * (3 - 2 * u);
    }
    if (f > maxFactor) maxFactor = f;
  }
  return maxFactor;
}

export function isZDistInForkZone(zDist: number, margin = 10): boolean {
  for (let i = 0; i < TRAIL_FORKS.length; i++) {
    const fork = TRAIL_FORKS[i];
    if (zDist >= fork.zStart - margin && zDist <= fork.zEnd + margin) {
      return true;
    }
  }
  return false;
}

export interface Course {
  id: string;
  name: string;
  level: string;
  symbol?: string;
  difficultyClass: string;
  twist: number;
  lateralBias?: number;
  sections: TrailSection[];
  description?: string;
  gateIndex?: number;
}

export const COURSES: Course[] = [
  {
    id: 'hellion',
    name: "Hellion Jump Line → Central Junction → HTC Basin",
    level: "Blue Square / Moderate Jumps",
    symbol: "■",
    difficultyClass: "text-blue-400",
    twist: 1.00,
    lateralBias: -20.0,
    gateIndex: 2,
    sections: [
      TRAIL_SECTIONS.hellion,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Highland's signature intermediate jump line! Machine-sculpted tabletops, crisp kickers, and flowing berms.",
  },
  {
    id: 'cats_paw',
    name: "Cat's Paw Flow → Central Junction → Lower Basin",
    level: "Green Circle / Easy Flow",
    symbol: "●",
    difficultyClass: "text-emerald-400",
    twist: 0.85,
    lateralBias: -100.0,
    gateIndex: 0,
    sections: [
      TRAIL_SECTIONS.cats_paw,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Highland's easiest beginner flow trail. Extra-wide forgiving tread, mellow speed, and gentle rollers.",
  },
  {
    id: 'fancy_feast',
    name: "Fancy Feast → Central Ridge → Meadow Bridges",
    level: "Green-Blue / Mild Progression",
    symbol: "●■",
    difficultyClass: "text-cyan-400",
    twist: 0.94,
    lateralBias: -60.0,
    gateIndex: 1,
    sections: [
      TRAIL_SECTIONS.fancy_feast,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Approachable progression flow trail. Wide sculpted berms, playful tabletops, and smooth timber bridges.",
  },
  {
    id: 'freebird',
    name: "Freebird → Rhythm Jumps → Hip Turns",
    level: "Blue-Black / Hard Jumps",
    symbol: "■◆",
    difficultyClass: "text-purple-400",
    twist: 1.08,
    lateralBias: 20.0,
    gateIndex: 3,
    sections: [
      TRAIL_SECTIONS.freebird,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Fast advanced jump line. Bigger kickers, floaty step-ups, deeper carved corners, and faster downhill speed.",
  },
  {
    id: 'maiden',
    name: "Maiden Downhill → Granite Slabs → Drop Zone",
    level: "Black Diamond / Very Hard Tech",
    symbol: "◆",
    difficultyClass: "text-amber-400",
    twist: 1.15,
    lateralBias: 60.0,
    gateIndex: 4,
    sections: [
      TRAIL_SECTIONS.maiden,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.maiden,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Highland's demanding technical downhill chute. Narrow granite rock lines, tall drops, and sharp turns.",
  },
  {
    id: 'tombstone',
    name: "Tombstone Freeride → HTC Drop Zone → Big Air",
    level: "Triple Black / Extreme Pro",
    symbol: "◆◆◆",
    difficultyClass: "text-red-400",
    twist: 1.24,
    lateralBias: 100.0,
    gateIndex: 5,
    sections: [
      TRAIL_SECTIONS.tombstone,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.tombstone,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Highland's most extreme freeride descent. Blistering speed, narrow chutes, massive cliff drops, and canyon gaps.",
  },
  // Backward-compatible legacy aliases:
  {
    id: 'aline',
    name: "Hellion Jump Line → Central Junction → HTC Basin",
    level: "Black Diamond / Premier Jump Line",
    symbol: "◆",
    difficultyClass: "text-blue-400",
    twist: 1.02,
    lateralBias: -20.0,
    gateIndex: 2,
    sections: [
      TRAIL_SECTIONS.hellion,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Highland's world-famous premier jump line featured in HB Bikes video! Perfectly sculpted high-speed tabletops, hip transfers, and butter berms.",
  },
  {
    id: 'alpine_ridge',
    name: "Cat's Paw Flow → Central Junction → Lower Basin",
    level: "Blue Square / Highland Flow",
    symbol: "■",
    difficultyClass: "text-cyan-400",
    twist: 1.08,
    lateralBias: -100.0,
    gateIndex: 0,
    sections: [
      TRAIL_SECTIONS.cats_paw,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Highland's signature progression flow trail. Sculpted velvet-smooth berms, pump rollers, and wide timber bridges.",
  },
  {
    id: 'freedom',
    name: "Fancy Feast → Central Ridge → Meadow Bridges",
    level: "Green Circle / Smooth Flow",
    symbol: "●",
    difficultyClass: "text-emerald-400",
    twist: 1.12,
    lateralBias: -60.0,
    gateIndex: 1,
    sections: [
      TRAIL_SECTIONS.fancy_feast,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Super smooth, beginner-friendly flow trail. Playful tabletop rollers, wide banked turns, and pure effortless flow.",
  },
  {
    id: 'crank_it_up',
    name: "Freebird → Rhythm Jumps → Hip Turns",
    level: "Blue / Black / Progression Jumps",
    symbol: "■◆",
    difficultyClass: "text-purple-400",
    twist: 1.00,
    lateralBias: 20.0,
    gateIndex: 3,
    sections: [
      TRAIL_SECTIONS.freebird,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.crossover_bridge,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Fast progressive jump line. Floaty step-ups, sculpted hip transitions, and butter-smooth rhythm rollers.",
  },
  {
    id: 'black_tusk',
    name: "Maiden Downhill → Granite Slabs → Drop Zone",
    level: "Black Diamond / Tech Downhill",
    symbol: "◆",
    difficultyClass: "text-amber-400",
    twist: 0.96,
    lateralBias: 60.0,
    gateIndex: 4,
    sections: [
      TRAIL_SECTIONS.maiden,
      TRAIL_SECTIONS.central_junction,
      TRAIL_SECTIONS.maiden,
      TRAIL_SECTIONS.htc_basin,
      TRAIL_SECTIONS.finish_arena,
    ],
    description: "Highland's premier technical downhill line. Smooth granite rock slabs, precision line choices, and fast banked chutes.",
  },
];

let activeCourse: Course = COURSES[0];

export function setActiveCourse(course: Course) {
  activeCourse = course;
}

export function getActiveCourse(): Course {
  return activeCourse;
}

export const getSectionAtDist = (dist: number): TrailSection => {
  const sections = activeCourse.sections;
  return sections[Math.min(sections.length - 1, Math.floor(Math.max(0, dist) / 500))];
};

export function getTrackFeature(trackIndex: number, seg: number): string {
  const track = BIKE_PARK_TRACKS[trackIndex] || BIKE_PARK_TRACKS[1];
  if (track && track.features && track.features.length > 0) {
    return track.features[seg % track.features.length];
  }
  const sec = getSectionAtDist(seg * 90 + 70);
  return sec.features[seg % sec.features.length] ?? 'flow';
}

export const getFeatureAtIndex = (index: number, trackIndex = 1): string => {
  return getTrackFeature(trackIndex, index);
};

const clamp01 = (v: number, min: number, max: number) =>
  Math.min(1, Math.max(0, (v - min) / (max - min)));

export function getFeatureHeight(feature: string, t: number): number {
  switch (feature) {
    case 'kicker':
      // Smooth takeoff ramp with landing slope
      if (t >= 70 && t <= 78) {
        return Math.pow((t - 70) / 8, 1.8) * 1.6;
      }
      if (t > 78 && t <= 83) {
        return 1.6 * Math.pow((83 - t) / 5, 2.0);
      }
      return 0;

    case 'tabletop':
      if (t < 64 || t > 83) return 0;
      if (t < 70) return 1.35 * Math.pow((t - 64) / 6, 1.6);
      if (t <= 75) return 1.35;
      return 1.35 * Math.pow((83 - t) / 8, 1.6);

    case 'gap':
      if (t >= 67 && t <= 73) return Math.pow((t - 67) / 6, 1.7) * 1.65;
      if (t > 73 && t < 79) return -0.4 * Math.sin(((t - 73) / 6) * Math.PI);
      if (t >= 79 && t <= 85) return 1.25 * Math.pow((85 - t) / 6, 1.6);
      return 0;

    case 'drop':
      if (t < 58 || t > 83) return 0;
      if (t < 66) return 1.5 * clamp01(t, 58, 66);
      if (t <= 74) return 1.5;
      return 1.5 * Math.pow((83 - t) / 9, 1.7);

    case 'stepdown':
      if (t < 62 || t > 83) return 0;
      if (t < 68) return 1.25 * clamp01(t, 62, 68);
      if (t <= 73) return 1.25;
      return 1.25 * Math.pow((83 - t) / 10, 1.6);

    case 'stepup':
      if (t < 64 || t > 83) return 0;
      if (t < 69) return 1.15 * Math.pow((t - 64) / 5, 1.5);
      if (t <= 74) return 1.15;
      return 1.15 * Math.pow((83 - t) / 9, 1.5);

    case 'rocks':
      return t > 64 && t < 86
        ? Math.sin(((t - 64) / 22) * Math.PI) * 0.08
        : 0;

    case 'flow':
      if (t >= 50 && t <= 86) {
        const rollerPhase = (t - 50) * 0.55;
        const envelope = Math.sin(((t - 50) / 36) * Math.PI);
        return Math.sin(rollerPhase) * 0.75 * envelope;
      }
      return 0;

    case 'bridge':
    default:
      return 0;
  }
}

export function getBridgeDepression(zDist: number, trackIndex = 1): number {
  if (zDist < 40) return 0;
  const seg = Math.floor(zDist / 90);
  if (isZDistInForkZone(seg * 90 + 70, 16)) return 0;
  const forkDamp = 1 - getForkBlendFactor(zDist);
  if (forkDamp <= 0.001) return 0;
  const offset = zDist - seg * 90;
  return getFeatureAtIndex(seg, trackIndex) !== 'bridge' || offset <= 58 || offset >= 82
    ? 0
    : 2.8 * Math.sin(((offset - 58) / 24) * Math.PI) * forkDamp;
}

export function getBridgeDeckOffset(zDist: number, trackIndex = 1): number {
  if (getBridgeDepression(zDist, trackIndex) <= 0) return 0;
  const seg = Math.floor(zDist / 90);
  const offset = zDist - seg * 90;
  const rampLen = 2.8;
  let ramp = 1.0;
  if (offset < 58 + rampLen) {
    const u = Math.max(0, (offset - 58) / rampLen);
    ramp = u * u * (3 - 2 * u);
  } else if (offset > 82 - rampLen) {
    const u = Math.max(0, (82 - offset) / rampLen);
    ramp = u * u * (3 - 2 * u);
  }
  return 0.15 * ramp;
}

/**
 * Computes Highland-style flowing trail curves across the mountain face:
 * - Long, fast straightaways and jump corridors interspersed with occasional wide, sweeping sculpted berms
 * - Eliminates relentless micro-chicanes and tight 30m switchbacks so riding feels fast, fluid, and authentic
 */
export function getSwitchbackWave(dz: number, trackIndex: number): number {
  if (dz <= 0) return 0;

  const track = BIKE_PARK_TRACKS[trackIndex] || BIKE_PARK_TRACKS[2];
  // Stagger phase offsets gently across tracks while keeping adjacent tracks well separated
  const phase = trackIndex * 1.15;

  // 1. Primary sweeping bike-park corner wave scaled progressively by track difficulty
  const sweepFreq = 0.030 * track.waveFreqScale;
  const sweepPhase = dz * sweepFreq + phase;
  const primaryFlow = Math.sin(sweepPhase) + 0.16 * Math.sin(sweepPhase * 3.0);

  // 2. Long valley ridge contour (~340m wavelength) for organic downhill flow
  const ridgeFreq = 0.0185 * (0.9 + 0.1 * track.waveFreqScale);
  const ridgeCurve = Math.sin(dz * ridgeFreq + phase * 0.6) * 0.45;

  // Smooth amplitude modulation scaled progressively from gentle (Cat's Paw) to aggressive (Tombstone)
  const zoneEnvelope = 0.78 + 0.22 * Math.cos((dz - 180) * 0.0055);
  const baseAmplitude = 9.2 * zoneEnvelope;

  return (primaryFlow * baseAmplitude + ridgeCurve * 3.2) * track.waveAmpScale;
}

/**
 * Computes the centerline X coordinate for any track (0, 1, 2, 3, 4, 5) at any distance.
 * At the Summit Hub (zDist <= 24):
 * Fans out smoothly from the central spawn staging hub (zDist = 8, x = 0)
 * directly into each gate archway at gateX (-100, -60, -20, +20, +60, +100)!
 */
export function getTrackCenterlineX(trackIndex: number, zDist: number): number {
  const track = BIKE_PARK_TRACKS[trackIndex] || BIKE_PARK_TRACKS[2];
  const gateX = track.gateX;

  // 1. Trailhead Summit Hub & Runways:
  if (zDist <= 6) {
    const u = Math.max(0, zDist) / 6;
    const smooth = u * u * (3 - 2 * u);
    return gateX * (0.35 + 0.65 * smooth);
  }

  // Through the gates (zDist = 6 to 32):
  if (zDist <= 32) {
    return gateX;
  }

  // 2. Downhill Mountain Descent (zDist > 32):
  const dz = zDist - 32;
  const blend = Math.min(1.0, dz / 40);
  const smoothBlend = blend * blend * (3 - 2 * blend);

  const trackWave = getSwitchbackWave(dz, trackIndex);

  // Gentle convergence into the Base Finish Arena (zDist >= 2240m)
  // Damps lateral wave cleanly to zero alongside gateX convergence so tracks NEVER cross over each other
  let convergence = 1.0;
  let waveDamp = 1.0;
  if (zDist >= 2240) {
    const p = Math.min(1, (zDist - 2240) / 130);
    const sp = p * p * (3 - 2 * p);
    convergence = 1.0 - 0.55 * sp;
    waveDamp = 1.0 - 0.85 * sp;
  }

  return (gateX * convergence) + trackWave * smoothBlend * waveDamp;
}

export function getTrailCenterlineX(zDist: number, courseOrTrack?: number | Course): number {
  if (typeof courseOrTrack === 'number') {
    return getTrackCenterlineX(courseOrTrack, zDist);
  }
  const course = courseOrTrack || activeCourse;
  const trackIdx = course.gateIndex ?? 2;
  return getTrackCenterlineX(trackIdx, zDist);
}

export function getClosestTrailIndex(x: number, zDist: number): number {
  let closestIdx = 2;
  let minDist = 9999;
  for (let i = 0; i < BIKE_PARK_TRACKS.length; i++) {
    const tx = getTrackCenterlineX(i, zDist);
    const d = Math.abs(x - tx);
    if (d < minDist) {
      minDist = d;
      closestIdx = i;
    }
  }
  return closestIdx;
}

export function getTrailDerivative(zDist: number, trackIndex = 1): number {
  if (zDist <= 32) return 0;
  const eps = 0.4;
  return (getTrackCenterlineX(trackIndex, zDist + eps) - getTrackCenterlineX(trackIndex, zDist - eps)) / (2 * eps);
}

export const getTrailTangent = getTrailDerivative;

export function getTrailCurvature(zDist: number, trackIndex = 1): number {
  if (zDist <= 35) return 0;
  const eps = 0.4;
  const d1 = getTrailDerivative(zDist + eps, trackIndex);
  const d0 = getTrailDerivative(zDist - eps, trackIndex);
  return (d1 - d0) / (2 * eps);
}

// Highland sculpted flow berms: smooth 1.65m banked walls strictly at genuine corner apexes
export const BERM_MAX_HEIGHT = 1.65;

export function getBermHeight(zDist: number, trackIndex = 1): number {
  if (zDist < 74 || zDist > TOTAL_TRAIL_LENGTH - 120) return 0;
  const forkDamp = 1 - getForkBlendFactor(zDist);
  if (forkDamp <= 0.01) return 0;

  const curvature = Math.abs(getTrailCurvature(zDist, trackIndex));
  const minCurv = 0.0048;
  const maxCurv = 0.0125;
  if (curvature <= minCurv) return 0;

  const entryFade = zDist < 94 ? (zDist - 74) / 20 : 1.0;

  // Smoothly flatten berms across jump takeoffs, landings, and wooden bridges
  const seg = Math.floor(zDist / 90);
  const offset = zDist - seg * 90;
  const feat = getFeatureAtIndex(seg, trackIndex);
  let featureFlatten = 1.0;
  if (feat !== 'flow' && feat !== 'rocks' && offset >= 54 && offset <= 88) {
    const u = Math.sin(((offset - 54) / 34) * Math.PI);
    featureFlatten = Math.max(0, 1.0 - u * 1.15);
  }

  const t = Math.min(1, (curvature - minCurv) / (maxCurv - minCurv));
  const smooth = t * t * (3 - 2 * t);
  return smooth * BERM_MAX_HEIGHT * featureFlatten * entryFade * forkDamp;
}

export const getBermSide = (zDist: number, trackIndex = 1): number =>
  getTrailCurvature(zDist, trackIndex) < 0 ? 1 : -1;

export function getBermElevation(xOffset: number, zDist: number, trackIndex = 1): number {
  const height = getBermHeight(zDist, trackIndex);
  if (height <= 0.02) return 0;
  const side = getBermSide(zDist, trackIndex);
  const rel = xOffset * side;

  if (rel <= 0) return 0;

  const trackHalfW = getTrackHalfWidth(trackIndex);
  const bowlStart = trackHalfW * 0.12;
  const peak = trackHalfW + 1.45;
  const outer = trackHalfW + 6.2; // Wide, gradual shoulder taper into natural slope

  if (rel <= bowlStart) {
    const p = rel / bowlStart;
    return height * 0.04 * (p * p);
  }

  if (rel < peak) {
    const u = (rel - bowlStart) / (peak - bowlStart);
    return height * Math.pow(u, 1.30);
  }

  if (rel < outer) {
    // Gradual taper down to natural mountain grade
    const u = (rel - peak) / (outer - peak);
    return height * 0.5 * (1 + Math.cos(u * Math.PI));
  }

  return 0;
}

/**
 * Butter-smooth trail surface (Highland Mountain Bike Park machine-groomed clay):
 * Eliminates washboard braking bumps to ensure buttery smooth riding down all flow trails.
 */
export function getBrakingBumps(_zDist: number, _trackIndex = 1): number {
  return 0;
}

export function getBaseTerrainElevation(x: number, zDist: number): number {
  const mountainCrossProfile =
    Math.sin(x * 0.018) * 5.5 + Math.cos(x * 0.04) * 2.5;
  const longValleyRoll = Math.sin(Math.max(0, zDist) * 0.0045) * 2.5;

  if (zDist < 0) {
    return 1.2;
  }
  if (zDist <= TRAILHEAD_GATE_Z) {
    // Level alpine summit hub with subtle forward slope
    const u = zDist / TRAILHEAD_GATE_Z;
    return 1.2 - u * 0.8;
  }

  // Downhill Mountain Descent:
  const downhillDist = zDist - TRAILHEAD_GATE_Z;
  const downhillDescent = -downhillDist * BASE_SLOPE;
  const crossFrac = Math.min(1.0, Math.max(0, downhillDist / 40));
  const smoothCross = crossFrac * crossFrac * (3 - 2 * crossFrac);

  return 0.4 + downhillDescent + (mountainCrossProfile + longValleyRoll) * smoothCross;
}

export function getTrailElevation(zDist: number, trackIndex = 1): number {
  const track = BIKE_PARK_TRACKS[trackIndex] || BIKE_PARK_TRACKS[2];
  const base = getBaseTerrainElevation(getTrackCenterlineX(trackIndex, zDist), zDist);
  const seg = Math.floor(zDist / 90);
  const offset = zDist - seg * 90;
  const forkDamp = 1 - getForkBlendFactor(zDist);
  const featureH =
    zDist > 30
      ? getFeatureHeight(getFeatureAtIndex(seg, trackIndex), offset) * track.featureScale * forkDamp
      : 0;
  const brakingBumps = getBrakingBumps(zDist, trackIndex);
  return base + featureH + brakingBumps;
}

export function getForkXBounds(zDist: number, pad = 7): [number, number] {
  const leftX = getTrackCenterlineX(0, zDist) - pad;
  const rightX = getTrackCenterlineX(BIKE_PARK_TRACKS.length - 1, zDist) + pad;
  return [Math.min(-112, leftX), Math.max(112, rightX)];
}

export function getUpcomingTrailFork(distance: number, currentTrackIdx: number): UpcomingForkInfo | null {
  if (distance <= TRAILHEAD_DROPIN_Z + 12) return null;
  for (let i = 0; i < TRAIL_FORKS.length; i++) {
    const fork = TRAIL_FORKS[i];
    if (distance >= fork.zStart - fork.announceDistance && distance <= fork.zEnd) {
      const inZone = distance >= fork.zStart && distance <= fork.zEnd;
      const metersAhead = inZone ? 0 : Math.max(1, Math.round(fork.zStart - distance));
      const safeIdx = Math.max(0, Math.min(BIKE_PARK_TRACKS.length - 1, currentTrackIdx));
      return {
        fork,
        metersAhead,
        inZone,
        currentTrack: BIKE_PARK_TRACKS[safeIdx],
        leftTrack: safeIdx > 0 ? BIKE_PARK_TRACKS[safeIdx - 1] : null,
        rightTrack: safeIdx < BIKE_PARK_TRACKS.length - 1 ? BIKE_PARK_TRACKS[safeIdx + 1] : null,
      };
    }
  }
  return null;
}

/**
 * Multitrack Terrain Elevation:
 * Properly carves out sculpted trail beds and berms for ALL 6 WIDELY SPREAD INTERCONNECTED TRACKS!
 */
export function getTerrainHeight(x: number, zWorld: number): number {
  const zDist = -zWorld;

  // 1. Summit Trailhead Hub Plaza:
  if (zDist <= TRAILHEAD_GATE_Z) {
    const plazaWidth = 118;
    const distFromPlaza = Math.max(0, Math.abs(x) - plazaWidth);
    const dropoff = distFromPlaza > 0 ? -Math.pow(distFromPlaza, 1.5) * 0.5 : 0;
    const basePlaza = getBaseTerrainElevation(x, zDist);
    return basePlaza + dropoff;
  }

  // 2. Downhill Multi-track terrain carving:
  let closestTrack = 2;
  let minDist = 9999;
  for (let i = 0; i < BIKE_PARK_TRACKS.length; i++) {
    const tx = getTrackCenterlineX(i, zDist);
    const d = Math.abs(x - tx);
    if (d < minDist) {
      minDist = d;
      closestTrack = i;
    }
  }

  const trailX = getTrackCenterlineX(closestTrack, zDist);
  const dx = x - trailX;
  const trackHalfW = getTrackHalfWidth(closestTrack);
  const t = Math.min(1, Math.max(0, (Math.abs(dx) - trackHalfW) / 5.5));
  let smooth = t * t * (3 - 2 * t);

  // Inside widened fork zones, smoothly flatten across all 6 tracks into one broad open mountain apron
  const forkFactor = getForkBlendFactor(zDist);
  if (forkFactor > 0) {
    const [fxMin, fxMax] = getForkXBounds(zDist, 10);
    if (x >= fxMin && x <= fxMax) {
      smooth = smooth + (1 - smooth) * forkFactor;
    }
  }

  return (
    getTrailElevation(zDist, closestTrack) * (1 - smooth) +
    getBaseTerrainElevation(x, zDist) * smooth +
    getBermElevation(dx, zDist, closestTrack) -
    getBridgeDepression(zDist, closestTrack) * (1 - smooth)
  );
}

export function isBridgeAt(x: number, zWorld: number): boolean {
  const zDist = -zWorld;
  const closestTrack = getClosestTrailIndex(x, zDist);
  return (
    getBridgeDepression(zDist, closestTrack) > 0 &&
    Math.abs(x - getTrackCenterlineX(closestTrack, zDist)) <= BRIDGE_HALF_WIDTH + 0.15
  );
}

export function getSurfaceHeight(x: number, zWorld: number, currentY?: number): number {
  const zDist = -zWorld;
  const closestTrack = getClosestTrailIndex(x, zDist);
  if (
    getBridgeDepression(zDist, closestTrack) > 0 &&
    Math.abs(x - getTrackCenterlineX(closestTrack, zDist)) <= BRIDGE_HALF_WIDTH + 0.15
  ) {
    const deckY = getTrailElevation(zDist, closestTrack) + getBridgeDeckOffset(zDist, closestTrack);
    // Prevent sudden vertical upward teleport if rider is already down in the creek bed under the bridge
    if (currentY === undefined || currentY >= deckY - 0.65) {
      return deckY;
    }
  }
  return getTerrainHeight(x, zWorld);
}

export const isOnTrail = (x: number, zWorld: number): boolean => {
  const zDist = -zWorld;
  if (zDist <= TRAILHEAD_GATE_Z) {
    return Math.abs(x) < 118;
  }
  for (let i = 0; i < BIKE_PARK_TRACKS.length; i++) {
    const tx = getTrackCenterlineX(i, zDist);
    const halfW = getTrackHalfWidth(i);
    if (Math.abs(x - tx) < halfW + 2.0) {
      return true;
    }
  }
  // Widened Interconnecting Trail Fork Aprons:
  if (isZDistInForkZone(zDist, 8)) {
    const [fxMin, fxMax] = getForkXBounds(zDist, 8);
    if (x >= fxMin && x <= fxMax) {
      return true;
    }
  }
  return false;
};

export interface TreeData {
  x: number;
  z: number;
  s: number;
  kind: number;
}

export function generateForestTrees(): TreeData[] {
  let seed = 37;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const trees: TreeData[] = [];

  // Generate a lush, dense mountain forest framing all 6 downhill tracks
  for (let i = 0; i < 6800; i++) {
    const dist = rand() * 2480 - 20;

    // Keep Trailhead Summit Hub and Gate runways completely clear
    if (dist < TRAILHEAD_GATE_Z + 12 && Math.abs(dist) < 30) {
      const side = rand() < 0.5 ? -1 : 1;
      const offset = 120 + rand() * 35;
      trees.push({
        x: side * offset,
        z: -dist,
        s: 0.9 + rand() * 1.2,
        kind: Math.floor(rand() * 4),
      });
      continue;
    }

    let x = 0;
    if (rand() < 0.65) {
      // Cluster along the forest buffers flanking the 6 tracks
      const trackIdx = Math.floor(rand() * 6);
      const tx = getTrackCenterlineX(trackIdx, dist);
      const side = rand() < 0.5 ? -1 : 1;
      const offset = 7.0 + Math.pow(rand(), 1.4) * 30;
      x = tx + side * offset;
    } else {
      // Broad mountain forest fill across the outer ridges and peaks
      x = (rand() - 0.5) * 260;
    }

    // STRICT TRAIL CORRIDOR SAFETY:
    // Check multiple offsets along dist so sweeping curves stay clear while harder tracks feel tighter & treed!
    let onAnyTrack = false;
    for (let j = 0; j < 6; j++) {
      const baseClearance = BIKE_PARK_TRACKS[j].treeClearance;
      for (const dOff of [-3.5, 0, 3.5]) {
        const tx = getTrackCenterlineX(j, dist + dOff);
        const bermHt = getBermHeight(dist + dOff, j);
        const minClearance = bermHt > 0.05 ? baseClearance + 1.5 : baseClearance;
        if (Math.abs(x - tx) < minClearance) {
          onAnyTrack = true;
          break;
        }
      }
      if (onAnyTrack) break;
    }

    // Keep widened trail fork meadows completely clear of trees
    if (isZDistInForkZone(dist, 16) && Math.abs(x) < 126) onAnyTrack = true;

    // Keep Summit Hub and Finish Arena completely clear
    if (dist < TRAILHEAD_GATE_Z + 12 && Math.abs(x) < 122) onAnyTrack = true;
    if (dist >= 2250 && Math.abs(x) < 68) onAnyTrack = true;

    if (onAnyTrack) continue;

    const isSnow = getBiome(dist) === 'snow';
    const kind = isSnow ? Math.floor(rand() * 2) : Math.floor(rand() * 4);

    trees.push({
      x,
      z: -dist,
      s: 0.85 + rand() * 1.25,
      kind,
    });
  }
  return trees;
}

export const FOREST_TREES = generateForestTrees();

const TREE_GRID_BUCKET_SIZE = 10;
const TREE_SPATIAL_GRID: Map<number, TreeData[]> = new Map();

for (const tree of FOREST_TREES) {
  const bucketKey = Math.floor(tree.z / TREE_GRID_BUCKET_SIZE);
  let bucket = TREE_SPATIAL_GRID.get(bucketKey);
  if (!bucket) {
    bucket = [];
    TREE_SPATIAL_GRID.set(bucketKey, bucket);
  }
  bucket.push(tree);
}

export function getNearbyTrees(zWorld: number): TreeData[] {
  const centerBucket = Math.floor(zWorld / TREE_GRID_BUCKET_SIZE);
  const result: TreeData[] = [];
  for (let b = centerBucket - 1; b <= centerBucket + 1; b++) {
    const bucket = TREE_SPATIAL_GRID.get(b);
    if (bucket) {
      for (let i = 0; i < bucket.length; i++) {
        result.push(bucket[i]);
      }
    }
  }
  return result;
}

export interface TrickDef {
  key: number;
  id: string;
  name: string;
  dur: number;
  pts: number;
}

export const TRICK_LIST: TrickDef[] = [
  { key: 1, id: 'barspin', name: 'BARSPIN', dur: 0.45, pts: 300 },
  { key: 2, id: 'tbog', name: 'T-BOG', dur: 0.55, pts: 350 },
  { key: 3, id: 'tailwhip', name: 'TAILWHIP', dur: 0.6, pts: 500 },
  { key: 4, id: 'superman', name: 'SUPERMAN', dur: 0.75, pts: 600 },
  { key: 5, id: 'nohander', name: 'NO-HANDER', dur: 0.5, pts: 400 },
];
