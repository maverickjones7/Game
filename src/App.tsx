/**
 * Terrain Rider — Mountain Bike Game: Bike Park Edition
 * Features:
 * - Summit Trailhead Plaza free-roam with 4 physical drop-in trail gates
 * - Authentic interconnected bike park layout (Highland Mountain Bike Park)
 * - Steep downhill gravity descent, speed gauges, and high-G berm flow
 * - Interactive Park Map Modal & AI Trail Builder
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  COURSES,
  Course,
  TRAILHEAD_GATES,
  TrailheadGate,
  setActiveCourse,
  TOTAL_TRAIL_LENGTH,
  TRICK_LIST,
  UpcomingForkInfo,
} from './game/constants';
import {
  RideState,
  InputState,
  createInitialRideState,
  warpRiderToGate,
  triggerTrick,
} from './game/physics';
import { GameCanvas, CameraViewMode } from './game/GameCanvas';
import { sound } from './game/sound';
import {
  Volume2,
  VolumeX,
  Eye,
  Play,
  RotateCcw,
  Sparkles,
  MapPin,
  Map,
  X,
  Camera,
  ChevronRight,
  Zap,
} from 'lucide-react';
import { AiTrailBuilderModal } from './components/AiTrailBuilderModal';
import { CameraControlModule } from './components/CameraControlModule';

const HIGH_SCORE_KEY = 'terrainrider-best';
const VIEW_MODE_KEY = 'terrainrider-view';
const CUSTOM_TRAILS_KEY = 'terrainrider-custom-trails';
const CAM_ACTIVE_KEY = 'terrainrider-cam-active';
const TRAIL_CREW_EMAIL = 'numberthreeeeeee3@gmail.com';

export default function App() {
  const [gameState, setGameState] = useState<'intro' | 'riding' | 'paused' | 'crashed' | 'finished'>('intro');
  const [selectedCourse, setSelectedCourseState] = useState<Course>(COURSES[0]);
  const [highScore, setHighScore] = useState<number>(0);
  const highScoreRef = useRef<number>(0);
  const [currentScore, setCurrentScore] = useState<number>(0);
  const [endReason, setEndReason] = useState<string>('');
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);
  const [viewMode, setViewModeState] = useState<CameraViewMode>('third');
  const [isMuted, setIsMuted] = useState<boolean>(sound.getMuted());
  const [isTrailBuilderOpen, setIsTrailBuilderOpen] = useState<boolean>(false);
  const [isCameraControlOpen, setIsCameraControlOpen] = useState<boolean>(false);
  const [isParkMapOpen, setIsParkMapOpen] = useState<boolean>(false);
  const [customTrails, setCustomTrails] = useState<Course[]>([]);
  const [inTrailheadState, setInTrailheadState] = useState<boolean>(true);

  // Mutable refs for 60fps simulation loop
  const rideRef = useRef<RideState>(createInitialRideState());
  const inputRef = useRef<InputState>({
    pedal: false,
    brake: false,
    left: false,
    right: false,
    hop: false,
  });
  const viewModeRef = useRef<CameraViewMode>('third');

  // DOM Refs for zero-rerender HUD updates
  const scoreTextRef = useRef<HTMLDivElement>(null);
  const distanceBarRef = useRef<HTMLDivElement>(null);
  const trailThumbRef = useRef<HTMLDivElement>(null);
  const trickTextRef = useRef<HTMLDivElement>(null);
  const comboBadgeRef = useRef<HTMLDivElement>(null);
  const comboTextRef = useRef<HTMLDivElement>(null);
  const speedTextRef = useRef<HTMLDivElement>(null);
  const trailheadNoticeRef = useRef<HTMLDivElement>(null);
  const activeCourseNameRef = useRef<HTMLDivElement>(null);
  const forkPopupRef = useRef<HTMLDivElement>(null);
  const forkBadgeRef = useRef<HTMLSpanElement>(null);
  const forkTitleRef = useRef<HTMLDivElement>(null);
  const forkLeftCardRef = useRef<HTMLDivElement>(null);
  const forkRightCardRef = useRef<HTMLDivElement>(null);
  const forkLeftLabelRef = useRef<HTMLSpanElement>(null);
  const forkCenterLabelRef = useRef<HTMLSpanElement>(null);
  const forkRightLabelRef = useRef<HTMLSpanElement>(null);
  const lastForkAlertIdRef = useRef<string | null>(null);

  // Load saved high score, view preference, and custom trails
  useEffect(() => {
    const savedBest = localStorage.getItem(HIGH_SCORE_KEY);
    if (savedBest) {
      const best = Number(savedBest);
      setHighScore(best);
      highScoreRef.current = best;
    }

    const savedView = localStorage.getItem(VIEW_MODE_KEY) as CameraViewMode | null;
    if (savedView === 'third' || savedView === 'first') {
      viewModeRef.current = savedView;
      setViewModeState(savedView);
    }

    try {
      const savedTrailsRaw = localStorage.getItem(CUSTOM_TRAILS_KEY);
      if (savedTrailsRaw) {
        const parsed = JSON.parse(savedTrailsRaw);
        if (Array.isArray(parsed)) setCustomTrails(parsed);
      }
    } catch (e) {
      console.warn('Failed loading custom trails:', e);
    }
  }, []);

  const toggleViewMode = useCallback(() => {
    const nextView: CameraViewMode = viewModeRef.current === 'first' ? 'third' : 'first';
    viewModeRef.current = nextView;
    setViewModeState(nextView);
    localStorage.setItem(VIEW_MODE_KEY, nextView);
  }, []);

  const toggleSoundMute = useCallback(() => {
    const muted = sound.toggleMute();
    setIsMuted(muted);
  }, []);

  const selectCourse = (course: Course) => {
    setSelectedCourseState(course);
    setActiveCourse(course);
  };

  const handleSaveCustomTrail = useCallback((course: Course) => {
    setCustomTrails((prev) => {
      const filtered = prev.filter((c) => c.id !== course.id);
      const next = [course, ...filtered];
      localStorage.setItem(CUSTOM_TRAILS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const startRide = useCallback(() => {
    sound.init();
    rideRef.current = createInitialRideState();
    inputRef.current = {
      pedal: false,
      brake: false,
      left: false,
      right: false,
      hop: false,
      steer: 0,
    };
    lastForkAlertIdRef.current = null;
    if (forkPopupRef.current) {
      forkPopupRef.current.style.opacity = '0';
      forkPopupRef.current.style.transform = 'translateY(-12px)';
    }
    setInTrailheadState(true);
    setGameState('riding');
  }, []);

  const handleWarpToGate = useCallback((gateIndex: number) => {
    sound.init();
    warpRiderToGate(rideRef.current, gateIndex);
    inputRef.current = {
      pedal: false,
      brake: false,
      left: false,
      right: false,
      hop: false,
      steer: 0,
    };
    const gate = TRAILHEAD_GATES[gateIndex];
    if (gate) {
      const course = COURSES.find((c) => c.id === gate.targetCourseId);
      if (course) {
        selectCourse(course);
      }
    }
    setInTrailheadState(true);
    setGameState('riding');
  }, []);

  const handleSelectAndRideCustomTrail = useCallback(
    (course: Course) => {
      handleSaveCustomTrail(course);
      selectCourse(course);
      startRide();
    },
    [handleSaveCustomTrail, startRide]
  );

  const resumeRide = useCallback(() => {
    setGameState('riding');
  }, []);

  const handleCameraSteer = useCallback((amount: number) => {
    inputRef.current.steer = -amount;
  }, []);

  const handleCameraJump = useCallback(() => {
    setGameState((current) => {
      if (current === 'intro' || current === 'crashed' || current === 'finished') {
        startRide();
        return 'riding';
      }
      return current;
    });

    inputRef.current.hop = true;
    setTimeout(() => {
      inputRef.current.hop = false;
    }, 220);
  }, [startRide]);

  const handleCameraNoHander = useCallback(() => {
    triggerTrick(rideRef.current, 5, true);
  }, []);

  const handleCameraBarspin = useCallback(() => {
    triggerTrick(rideRef.current, 1, true);
  }, []);

  const handleCameraRestart = useCallback(() => {
    startRide();
  }, [startRide]);

  const handleCameraPedal = useCallback((pedal: boolean) => {
    inputRef.current.pedal = pedal;
  }, []);

  const toggleCameraControl = useCallback(() => {
    setIsCameraControlOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(CAM_ACTIVE_KEY, next ? 'true' : 'false');
      } catch {}
      return next;
    });
  }, []);

  const handleScoreUpdate = useCallback(
    (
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
    ) => {
      if (scoreTextRef.current) {
        scoreTextRef.current.textContent = `${score}`;
      }
      const pct = Math.min(100, (distance / TOTAL_TRAIL_LENGTH) * 100);
      if (distanceBarRef.current) {
        distanceBarRef.current.style.width = `${pct}%`;
      }
      if (trailThumbRef.current) {
        trailThumbRef.current.style.left = `${pct}%`;
      }
      if (speedTextRef.current) {
        const mph = Math.max(0, Math.round(speed * 2.237));
        speedTextRef.current.textContent = `${mph}`;
      }
      if (activeCourseNameRef.current) {
        activeCourseNameRef.current.textContent = inTrailhead ? 'SUMMIT TRAILHEAD HUB' : activeGateName;
      }
      if (trailheadNoticeRef.current) {
        trailheadNoticeRef.current.style.opacity = inTrailhead ? '1' : '0';
        trailheadNoticeRef.current.style.pointerEvents = inTrailhead ? 'auto' : 'none';
      }
      if (trickTextRef.current) {
        trickTextRef.current.textContent = trick;
        trickTextRef.current.style.opacity = trickVisible ? '1' : '0';
        if (trick.includes('BERM') || trick.includes('SWITCHBACK') || trick.includes('PUMP')) {
          trickTextRef.current.style.color = '#fbbf24';
          trickTextRef.current.style.textShadow = '0 0 18px rgba(251, 191, 36, 0.85), 0 2px 8px rgba(0,0,0,0.8)';
        } else {
          trickTextRef.current.style.color = '#f97316';
          trickTextRef.current.style.textShadow = '0 2px 8px rgba(0,0,0,0.6)';
        }
      }
      if (comboBadgeRef.current) {
        if (comboMultiplier >= 2) {
          comboBadgeRef.current.style.opacity = '1';
          comboBadgeRef.current.style.transform = 'scale(1)';
          if (comboTextRef.current) {
            comboTextRef.current.textContent = activeComboText || `COMBO x${comboMultiplier}`;
          }
        } else {
          comboBadgeRef.current.style.opacity = '0';
          comboBadgeRef.current.style.transform = 'scale(0.85)';
        }
      }

      if (forkPopupRef.current) {
        if (upcomingFork) {
          forkPopupRef.current.style.opacity = '1';
          forkPopupRef.current.style.transform = 'translateY(0px)';

          if (lastForkAlertIdRef.current !== upcomingFork.fork.id) {
            lastForkAlertIdRef.current = upcomingFork.fork.id;
            sound.playMilestone();
          }

          if (forkBadgeRef.current) {
            if (upcomingFork.inZone) {
              forkBadgeRef.current.textContent = 'IN FORK · STEER ◀ ▶';
              forkBadgeRef.current.className =
                'shrink-0 px-2 py-0.5 rounded-full text-[9px] md:text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500 text-slate-950';
            } else {
              forkBadgeRef.current.textContent = `FORK · ${upcomingFork.metersAhead}M`;
              forkBadgeRef.current.className =
                'shrink-0 px-2 py-0.5 rounded-full text-[9px] md:text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-400 text-slate-950';
            }
          }
          if (forkTitleRef.current) {
            forkTitleRef.current.textContent = upcomingFork.fork.name;
          }
          if (forkLeftLabelRef.current) {
            forkLeftLabelRef.current.textContent = upcomingFork.leftTrack
              ? `◀ ${upcomingFork.leftTrack.shortName}`
              : '◀ EDGE';
          }
          if (forkLeftCardRef.current) {
            forkLeftCardRef.current.style.opacity = upcomingFork.leftTrack ? '1' : '0.4';
          }
          if (forkCenterLabelRef.current) {
            forkCenterLabelRef.current.textContent = `▲ ${upcomingFork.currentTrack.shortName}`;
          }
          if (forkRightLabelRef.current) {
            forkRightLabelRef.current.textContent = upcomingFork.rightTrack
              ? `${upcomingFork.rightTrack.shortName} ▶`
              : 'EDGE ▶';
          }
          if (forkRightCardRef.current) {
            forkRightCardRef.current.style.opacity = upcomingFork.rightTrack ? '1' : '0.4';
          }
        } else {
          lastForkAlertIdRef.current = null;
          forkPopupRef.current.style.opacity = '0';
          forkPopupRef.current.style.transform = 'translateY(-12px)';
        }
      }

      if (score > highScoreRef.current) {
        highScoreRef.current = score;
        setHighScore(score);
        localStorage.setItem(HIGH_SCORE_KEY, String(score));
      }
    },
    []
  );

  const handleRideFinished = useCallback(
    (finalScore: number, crashed: boolean, reason: string) => {
      setCurrentScore(finalScore);
      setEndReason(reason || (crashed ? 'WIPEOUT' : 'TRAIL CONQUERED!'));

      setHighScore((prev) => {
        const nextBest = Math.max(prev, finalScore);
        highScoreRef.current = nextBest;
        localStorage.setItem(HIGH_SCORE_KEY, String(nextBest));
        return nextBest;
      });

      setGameState(crashed ? 'crashed' : 'finished');
    },
    []
  );

  const handleCopyEmail = useCallback(() => {
    try {
      navigator.clipboard?.writeText(TRAIL_CREW_EMAIL);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2400);
    } catch {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2400);
    }
  }, []);

  // Keyboard controls listener
  useEffect(() => {
    type KeyAction = 'pedal' | 'brake' | 'left' | 'right' | 'hop';
    const KEY_MAP: Record<string, KeyAction> = {
      KeyW: 'pedal',
      ArrowUp: 'pedal',
      ShiftLeft: 'brake',
      ShiftRight: 'brake',
      KeyS: 'brake',
      ArrowDown: 'brake',
      KeyA: 'left',
      ArrowLeft: 'left',
      KeyD: 'right',
      ArrowRight: 'right',
      Space: 'hop',
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyT' && !e.repeat) {
        setIsTrailBuilderOpen((prev) => !prev);
        e.preventDefault();
        return;
      }

      if (e.code === 'KeyM' && !e.repeat && !e.shiftKey) {
        setIsParkMapOpen((prev) => !prev);
        e.preventDefault();
        return;
      }

      if (e.code === 'KeyR' && !e.repeat) {
        e.preventDefault();
        startRide();
        return;
      }

      if (e.code === 'KeyU' && !e.repeat) {
        toggleSoundMute();
        return;
      }

      if (e.code === 'KeyC' && !e.repeat) {
        toggleViewMode();
        return;
      }

      if (e.code === 'KeyV' && !e.repeat) {
        toggleCameraControl();
        e.preventDefault();
        return;
      }

      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) {
        if (gameState === 'riding') {
          setGameState('paused');
          e.preventDefault();
          return;
        } else if (gameState === 'paused') {
          setGameState('riding');
          e.preventDefault();
          return;
        }
      }

      if (
        (e.code === 'Enter' || e.code === 'Space') &&
        (gameState === 'intro' || gameState === 'crashed' || gameState === 'finished')
      ) {
        e.preventDefault();
        startRide();
        return;
      }

      const numMatch = /^(?:Digit|Numpad)([1-5])$/.exec(e.code);
      if (numMatch && gameState === 'riding' && !e.repeat) {
        e.preventDefault();
        const num = Number(numMatch[1]);
        triggerTrick(rideRef.current, num);
        return;
      }

      const action = KEY_MAP[e.code];
      if (action) {
        inputRef.current[action] = true;
        e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const action = KEY_MAP[e.code];
      if (action) {
        inputRef.current[action] = false;
        e.preventDefault();
      }
    };

    const handleBlur = () => {
      inputRef.current = {
        pedal: false,
        brake: false,
        left: false,
        right: false,
        hop: false,
      };
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [gameState, startRide, toggleViewMode, toggleSoundMute, toggleCameraControl]);

  const makeTouchHandler = (key: 'pedal' | 'brake' | 'left' | 'right' | 'hop') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      inputRef.current[key] = true;
    },
    onPointerUp: () => {
      inputRef.current[key] = false;
    },
    onPointerLeave: () => {
      inputRef.current[key] = false;
    },
    onPointerCancel: () => {
      inputRef.current[key] = false;
    },
  });

  return (
    <div
      data-game="true"
      className="relative h-screen w-screen overflow-hidden bg-[#7fbde8] select-none touch-none font-sans"
    >
      {/* 3D WebGL Canvas Layer */}
      <GameCanvas
        rideRef={rideRef}
        inputRef={inputRef}
        viewModeRef={viewModeRef}
        course={selectedCourse}
        onScoreUpdate={handleScoreUpdate}
        onRideFinished={handleRideFinished}
        gameState={gameState}
      />

      {/* Top Header HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-3 md:p-6 z-10 gap-2">
        {/* Left: Score & Speedometer */}
        <div className="shrink-0 min-w-[80px] md:min-w-[130px] flex items-start gap-4">
          <div>
            <div className="font-display text-xs md:text-sm tracking-[0.22em] text-[#1c2228]/80">
              TERRAIN RIDER
            </div>
            <div
              ref={scoreTextRef}
              className="font-display text-5xl md:text-7xl text-[#1c2228] tabular-nums leading-none tracking-tight -mt-0.5 drop-shadow-xs"
            >
              0
            </div>
          </div>

          {/* Real-time Downhill Speedometer */}
          <div className="hidden sm:block pt-1 border-l border-[#1c2228]/15 pl-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#1c2228]/70 flex items-center gap-1 font-bold">
              <span>SPEED</span>
              <span className="text-[9px] text-[#d95325]">▼ DH</span>
            </div>
            <div className="flex items-baseline gap-1 mt-0.5">
              <span
                ref={speedTextRef}
                className="font-display text-3xl md:text-4xl text-[#1c2228] tabular-nums leading-none"
              >
                0
              </span>
              <span className="text-[10px] font-mono font-bold text-[#1c2228]/60">MPH</span>
            </div>
          </div>
        </div>

        {/* Center: Course Name Banner & Trail Progress Bar */}
        <div className="flex-1 max-w-[240px] sm:max-w-[340px] md:max-w-[420px] flex flex-col items-center pt-0.5">
          <div className="flex flex-col items-center w-full">
            <div
              ref={activeCourseNameRef}
              className="font-display text-[11px] md:text-sm tracking-[0.2em] text-[#1c2228] font-bold uppercase truncate max-w-full drop-shadow-xs text-center"
            >
              SUMMIT TRAILHEAD HUB
            </div>

            {/* Trail Progress Track with Orange Rider Marker */}
            <div className="relative mt-1.5 w-full h-2 rounded-full bg-[#1c2228]/20 backdrop-blur-xs shadow-inner">
              <div
                ref={distanceBarRef}
                className="h-full rounded-full bg-[#d95325] transition-all duration-75"
                style={{ width: '0%' }}
              />
              <span className="absolute left-[18.5%] top-1/2 -translate-y-1/2 w-1 h-3 rounded-xs bg-amber-400 border border-[#1c2228]/50" title="Central Junction Fork (445m)" />
              <span className="absolute left-[49.8%] top-1/2 -translate-y-1/2 w-1 h-3 rounded-xs bg-amber-400 border border-[#1c2228]/50" title="Mid-Mountain Crossover Fork (1195m)" />
              <span className="absolute left-[75%] top-1/2 -translate-y-1/2 w-0.5 h-1.5 bg-[#1c2228]/40" title="HTC Lower Basin" />
              <span className="absolute right-2 -top-3.5 text-[8px] md:text-[9px] font-mono font-bold text-[#1c2228]/70">
                BASE ARENA
              </span>
              <div
                ref={trailThumbRef}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 md:w-5 md:h-5 rounded-md bg-[#d95325] border border-white shadow-md flex items-center justify-center text-white transition-all duration-75"
                style={{ left: '0%' }}
              >
                <svg viewBox="0 0 20 20" className="w-2.5 h-2.5 md:w-3 md:h-3 fill-current">
                  <path d="M10 2a6 6 0 0 0-6 6c0 2.5 1.5 4.6 3.6 5.5l-.6 2.5 3-.8 3 .8-.6-2.5C14.5 12.6 16 10.5 16 8a6 6 0 0 0-6-6zm0 2a4 4 0 0 1 4 4c0 1.2-.5 2.2-1.4 3H7.4C6.5 10.2 6 9.2 6 8a4 4 0 0 1 4-4z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Best Score & Quick Controls */}
        <div className="shrink-0 text-right flex flex-col items-end">
          <div className="font-display text-xs md:text-sm tracking-widest text-[#1c2228]/70">
            BEST
          </div>
          <div className="font-display text-2xl md:text-3xl text-[#1c2228] tabular-nums -mt-0.5">
            {highScore}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 mt-1.5">
            <button
              type="button"
              onClick={() => setIsParkMapOpen(true)}
              className="ctrl !h-7 md:!h-8 !w-auto px-2 md:px-2.5 !text-[10px] md:!text-xs gap-1 shadow-xs active:scale-95 bg-white/90 hover:bg-white text-emerald-800 border-emerald-300 font-bold cursor-pointer"
              title="View Interconnected Bike Park Map (M)"
            >
              <Map className="w-3 h-3 text-emerald-600" />
              <span className="hidden sm:inline">PARK MAP</span>
              <span className="sm:hidden">MAP</span>
            </button>
            <button
              type="button"
              onClick={toggleCameraControl}
              className={`ctrl !h-7 md:!h-8 !w-auto px-2 md:px-2.5 !text-[10px] md:!text-xs gap-1.5 shadow-xs active:scale-95 cursor-pointer transition-all ${
                isCameraControlOpen
                  ? '!bg-[#131b23] !text-emerald-400 !border-emerald-500/60 shadow-[0_0_12px_rgba(52,211,153,0.35)]'
                  : 'bg-white/90 hover:bg-white text-[#1c2228] border-black/10'
              }`}
              title="Toggle Argon Webcam Controls (V)"
            >
              <Camera className={`w-3 h-3 ${isCameraControlOpen ? 'text-emerald-400 animate-pulse' : ''}`} />
              <span className="hidden sm:inline">CAM (V)</span>
              <span className="sm:hidden">CAM</span>
            </button>
            <button
              type="button"
              onClick={() => setIsTrailBuilderOpen(true)}
              className="ctrl !h-7 md:!h-8 !w-auto px-2 md:px-2.5 !text-[10px] md:!text-xs gap-1 shadow-xs active:scale-95 bg-white/90 hover:bg-white text-[#d95325] border-[#d95325]/40 font-bold cursor-pointer"
              title="AI Trail Builder (T)"
            >
              <Sparkles className="w-3 h-3 fill-current" />
              <span className="hidden sm:inline">AI TRAILS (T)</span>
              <span className="sm:hidden">AI</span>
            </button>
            <button
              type="button"
              onClick={startRide}
              className="ctrl !h-7 md:!h-8 !w-auto px-2 md:px-2.5 !text-[10px] md:!text-xs gap-1 shadow-xs active:scale-95 bg-white/80 hover:bg-white text-red-700 border-red-200 cursor-pointer"
              title="Reset Run (R)"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">RESET (R)</span>
              <span className="sm:hidden">R</span>
            </button>
            <button
              type="button"
              onClick={toggleViewMode}
              className="ctrl !h-7 md:!h-8 !w-auto px-2 md:px-2.5 !text-[10px] md:!text-xs gap-1 shadow-xs active:scale-95 bg-white/80 hover:bg-white cursor-pointer"
              title="Switch Camera View (C)"
            >
              <Eye className="w-3 h-3" />
              <span>{viewMode === 'first' ? '3RD' : '1ST'}</span>
            </button>
            <button
              type="button"
              onClick={toggleSoundMute}
              className="ctrl !h-7 md:!h-8 !w-7 md:!w-8 shadow-xs active:scale-95 bg-white/80 hover:bg-white cursor-pointer"
              title={isMuted ? 'Unmute Audio (U)' : 'Mute Audio (U)'}
            >
              {isMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
            </button>
          </div>
        </div>
      </div>

      {/* Compact Upcoming Trail Fork On-Screen Popup */}
      {gameState === 'riding' && (
        <div
          ref={forkPopupRef}
          className="pointer-events-none absolute inset-x-0 top-[50px] md:top-[58px] flex justify-center px-3 z-20 transition-all duration-200"
          style={{ opacity: 0, transform: 'translateY(-10px)' }}
        >
          <div className="bg-[#131a21]/85 text-white rounded-xl px-2.5 py-1.5 shadow-lg border border-amber-400/75 backdrop-blur-sm max-w-[340px] w-full">
            <div className="flex items-center justify-between gap-2">
              <span
                ref={forkBadgeRef}
                className="shrink-0 px-2 py-0.5 rounded-full text-[9px] md:text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-400 text-slate-950"
              >
                FORK · 120M
              </span>
              <div
                ref={forkTitleRef}
                className="font-display text-sm md:text-base tracking-wider text-white truncate"
              >
                CENTRAL JUNCTION FORK
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1 mt-1 text-[10px] font-mono font-bold">
              <div
                ref={forkLeftCardRef}
                className="rounded-md bg-white/10 border border-amber-400/35 px-1.5 py-0.5 text-left truncate text-amber-200"
              >
                <span ref={forkLeftLabelRef}>◀ FANCY FEAST</span>
              </div>

              <div className="rounded-md bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-center truncate text-emerald-200">
                <span ref={forkCenterLabelRef}>▲ HELLION</span>
              </div>

              <div
                ref={forkRightCardRef}
                className="rounded-md bg-white/10 border border-amber-400/35 px-1.5 py-0.5 text-right truncate text-amber-200"
              >
                <span ref={forkRightLabelRef}>FREEBIRD ▶</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summit Trailhead Hub Interactive Guide & Drop-In Dock */}
      {gameState === 'riding' && (
        <div
          ref={trailheadNoticeRef}
          className="absolute inset-x-0 bottom-6 sm:bottom-8 flex flex-col items-center px-4 z-20 pointer-events-auto transition-opacity duration-300"
        >
          <div className="bg-[#1c2228]/90 text-white rounded-2xl p-3 sm:p-4 shadow-2xl border border-white/15 max-w-xl w-full backdrop-blur-md text-center">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 mb-2">
              <div className="flex items-center gap-2 text-left">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                <span className="font-display text-lg tracking-wide text-amber-300">
                  SUMMIT TRAILHEAD · EL. 2,180M
                </span>
              </div>
              <span className="text-[11px] font-mono text-white/70 uppercase">
                PEDAL & STEER INTO ANY GATE TO DROP IN
              </span>
            </div>

            {/* Quick Gate Portals: Ride or Click to Warp */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-left">
              {TRAILHEAD_GATES.map((gate, idx) => (
                <button
                  key={gate.id}
                  type="button"
                  onClick={() => handleWarpToGate(idx)}
                  className={`p-2 rounded-xl border transition-all cursor-pointer text-left ${gate.symbolClass} hover:scale-[1.03] active:scale-95 shadow-md`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold">{gate.symbol}</span>
                    <span className="text-[9px] font-mono font-bold uppercase opacity-80">GATE {idx + 1}</span>
                  </div>
                  <div className="font-display text-sm font-bold text-white truncate mt-0.5">
                    {gate.shortName}
                  </div>
                  <div className="text-[9px] text-white/80 leading-tight line-clamp-1 mt-0.5">
                    {gate.level.split('/')[1] || gate.level}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live Mid-Air Combo Multiplier Notification Badge */}
      <div
        ref={comboBadgeRef}
        className="pointer-events-none absolute inset-x-0 top-[20%] flex justify-center transition-all duration-150 z-20"
        style={{ opacity: 0, transform: 'scale(0.85)' }}
      >
        <div className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#1c2228]/90 text-amber-400 shadow-2xl border-2 border-amber-400/80 backdrop-blur-sm">
          <span className="text-xl">★</span>
          <span
            ref={comboTextRef}
            className="font-display text-4xl md:text-5xl tracking-wider text-amber-400 drop-shadow-[0_2px_10px_rgba(251,191,36,0.5)]"
          >
            COMBO x2
          </span>
          <span className="text-xl">★</span>
        </div>
      </div>

      {/* Center Trick Notification Text */}
      <div
        ref={trickTextRef}
        className="pointer-events-none absolute inset-x-0 top-1/3 text-center font-display text-4xl md:text-5xl text-[#d95325] drop-shadow-md transition-opacity duration-200 z-10"
        style={{ opacity: 0 }}
      >
        TRICK
      </div>

      {/* Mobile On-Screen Controls */}
      {gameState === 'riding' && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-0 flex justify-between items-end p-4 md:hidden z-10">
          <div className="flex gap-3">
            <button
              type="button"
              className="ctrl active:scale-95 text-lg"
              {...makeTouchHandler('left')}
              aria-label="Steer Left"
            >
              ◀
            </button>
            <button
              type="button"
              className="ctrl active:scale-95 text-lg"
              {...makeTouchHandler('right')}
              aria-label="Steer Right"
            >
              ▶
            </button>
          </div>

          <div className="flex items-end gap-2.5">
            <button
              type="button"
              className="ctrl !h-12 !w-12 !text-xs font-bold"
              {...makeTouchHandler('brake')}
              aria-label="Brake"
            >
              BRAKE
            </button>
            <button
              type="button"
              className="ctrl !h-12 !w-12 !text-xs font-bold"
              {...makeTouchHandler('hop')}
              aria-label="Bunny Hop"
            >
              HOP
            </button>

            <div className="flex flex-col gap-1">
              {TRICK_LIST.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className="ctrl !h-6 !w-7 !text-[10px] font-bold"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    triggerTrick(rideRef.current, t.key);
                  }}
                >
                  {t.key}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="ctrl ctrl-go !h-14 !w-14 !text-sm font-bold"
              {...makeTouchHandler('pedal')}
              aria-label="Pedal"
            >
              PEDAL
            </button>
          </div>
        </div>
      )}

      {/* Title Screen Overlay */}
      {gameState === 'intro' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1c2228]/55 p-6 z-20 backdrop-blur-xs">
          <div className="panel max-w-lg w-full text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center justify-center">
              <svg
                viewBox="0 0 100 48"
                className="w-24 h-12 text-[#d95325] stroke-current fill-none stroke-[2.5] stroke-linecap-round stroke-linejoin-round mb-1"
              >
                <circle cx="20" cy="34" r="10" />
                <circle cx="80" cy="34" r="10" />
                <polyline points="20,34 42,34 56,18 36,18 20,34" />
                <polyline points="42,34 50,14" />
                <line x1="44" y1="14" x2="55" y2="14" />
                <polyline points="80,34 68,14 62,14" />
                <line x1="58" y1="12" x2="74" y2="12" />
              </svg>
              <h1 className="font-display text-5xl md:text-6xl leading-none text-[#1c2228] tracking-wide">
                TERRAIN RIDER
              </h1>
              <div className="inline-flex items-center gap-2 mt-1 px-3 py-1 rounded-full bg-[#1c2228]/10 text-xs font-mono font-bold text-[#1c2228]">
                <span>HIGHLAND MOUNTAIN BIKE PARK · NORTHFIELD, NH</span>
                <span>•</span>
                <span>SUMMIT TRAILHEAD HUB</span>
              </div>
            </div>

            <p className="mt-3 text-sm text-[#5a6874] leading-relaxed">
              Spawn atop the mountain summit plaza, cruise around the trail map kiosk, and choose your line by riding right into any of the 6 interconnected downhill gates!
            </p>

            {/* The 6 Physical Trail Gates */}
            <div className="mt-4 text-left">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-[#1c2228]/80 uppercase tracking-wider block">
                  Summit Trailhead Gates:
                </label>
                <button
                  type="button"
                  onClick={() => setIsParkMapOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                >
                  <Map className="w-3.5 h-3.5" />
                  <span>VIEW BIKE PARK MAP</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TRAILHEAD_GATES.map((gate, idx) => {
                  const isSelected = selectedCourse.id === gate.targetCourseId;
                  return (
                    <button
                      key={gate.id}
                      type="button"
                      onClick={() => handleWarpToGate(idx)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer relative shadow-xs ${
                        isSelected
                          ? 'border-[#d95325] bg-[#d95325]/10 ring-2 ring-[#d95325]/30'
                          : 'border-black/10 bg-white/70 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-base font-bold ${gate.difficultyClass}`}>{gate.symbol}</span>
                        <span className="text-[10px] font-mono text-[#5a6874] font-bold">GATE {idx + 1}</span>
                      </div>
                      <div className="font-display text-sm text-[#1c2228] leading-tight truncate mt-1">
                        {gate.shortName}
                      </div>
                      <div className={`text-[10px] font-semibold mt-0.5 line-clamp-1 ${gate.difficultyClass}`}>
                        {gate.level.split('/')[1] || gate.level}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Control Hint & Pro Tips */}
            <div className="mt-4 p-2.5 rounded-lg bg-black/5 text-[11px] sm:text-xs text-[#1c2228]/85 font-mono text-left space-y-1">
              <div><span className="font-bold text-[#d95325]">CONTROLS:</span> W/Up Pedal · Shift (or S/Down) Hydraulic Brake · A/D Steer · Space Hop · 1-5 Air Tricks</div>
              <div className="text-[10px] text-[#5a6874]"><span className="font-bold text-amber-700">PRO TIPS:</span> Carve high on sculpted berms to carry speed through corners. Smooth machine-groomed clay flow across all Highland trails!</div>
            </div>

            {/* Primary Start CTA */}
            <button
              type="button"
              className="btn-ride mt-4 w-full gap-2 shadow-lg"
              onClick={startRide}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>ENTER TRAILHEAD SUMMIT (SPACE / ENTER)</span>
            </button>
          </div>
        </div>
      )}

      {/* Interconnected Bike Park Map Modal */}
      {isParkMapOpen && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1c2228]/70 p-4 md:p-6 z-40 backdrop-blur-xs">
          <div className="panel max-w-2xl w-full text-center relative border border-black/15 shadow-2xl animate-in fade-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setIsParkMapOpen(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-black/5 cursor-pointer text-[#1c2228]/70"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center justify-center gap-2 text-[#d95325]">
              <Map className="w-6 h-6" />
              <h2 className="font-display text-3xl md:text-4xl text-[#1c2228]">
                HIGHLAND MOUNTAIN BIKE PARK — TRAIL NETWORK
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#5a6874]">
              All downhill trails originate from the Summit Trailhead Hub and interconnect down the mountain to the HTC Base Lodge.
            </p>

            {/* Network Map Diagram */}
            <div className="mt-4 p-4 rounded-xl bg-[#1c281e] text-white text-left font-mono border border-emerald-900/60 shadow-inner">
              <div className="text-center font-bold text-amber-300 text-xs border-b border-white/10 pb-2">
                SUMMIT TRAILHEAD HUB (EL. 2,180M)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-center py-3 text-[11px] border-b border-white/10">
                <div className="text-emerald-400 font-bold">● CAT'S PAW <span className="block text-[9px] text-emerald-300/80">EASY</span></div>
                <div className="text-cyan-400 font-bold">●■ FANCY FEAST <span className="block text-[9px] text-cyan-300/80">MILD</span></div>
                <div className="text-blue-400 font-bold">■ HELLION <span className="block text-[9px] text-blue-300/80">MODERATE</span></div>
                <div className="text-purple-400 font-bold">■◆ FREEBIRD <span className="block text-[9px] text-purple-300/80">HARD</span></div>
                <div className="text-amber-400 font-bold">◆ MAIDEN DH <span className="block text-[9px] text-amber-300/80">VERY HARD</span></div>
                <div className="text-red-400 font-bold">◆◆◆ TOMBSTONE <span className="block text-[9px] text-red-300/80">EXTREME</span></div>
              </div>

              {/* Junction Points */}
              <div className="py-2.5 text-center text-xs text-white/80 border-b border-white/10 flex items-center justify-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>480M: CENTRAL JUNCTION FORK (Left / Right Line Splits)</span>
              </div>
              <div className="py-2.5 text-center text-xs text-white/80 border-b border-white/10 flex items-center justify-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-400" />
                <span>1,120M: MID-MOUNTAIN TIMBER BRIDGE (Trail Link Crossover)</span>
              </div>
              <div className="py-2.5 text-center text-xs text-white/80 border-b border-white/10 flex items-center justify-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-400" />
                <span>1,800M: HTC LOWER FLIGHT BASIN (Highland Training Center Slopestyle)</span>
              </div>
              <div className="pt-2.5 text-center text-xs text-emerald-300 font-bold flex items-center justify-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>2,370M: HIGHLAND BASE LODGE & ARENA</span>
              </div>
            </div>

            {/* Quick Drop-in Buttons */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {TRAILHEAD_GATES.map((gate, idx) => (
                <button
                  key={gate.id}
                  type="button"
                  onClick={() => {
                    setIsParkMapOpen(false);
                    handleWarpToGate(idx);
                  }}
                  className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${gate.symbolClass} hover:scale-[1.02]`}
                >
                  <div className="font-bold text-xs">{gate.symbol} {gate.shortName}</div>
                  <div className="text-[10px] text-white/80 truncate mt-0.5">Drop in directly →</div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsParkMapOpen(false)}
              className="btn-ride mt-4 w-full !text-base !py-2.5"
            >
              CLOSE MAP
            </button>
          </div>
        </div>
      )}

      {/* Pause Modal Overlay */}
      {gameState === 'paused' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1c2228]/60 p-6 z-20">
          <div className="panel max-w-sm w-full text-center">
            <h2 className="font-display text-4xl text-[#1c2228]">RUN PAUSED</h2>
            <p className="mt-2 text-sm text-[#5a6874]">
              Catch your breath before hitting the next kicker.
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                className="btn-ride w-full"
                onClick={resumeRide}
              >
                RESUME RUN (ESC)
              </button>
              <button
                type="button"
                className="ctrl !h-10 !w-full !rounded-xl !text-sm text-[#1c2228]"
                onClick={startRide}
              >
                RESTART AT SUMMIT TRAILHEAD (R)
              </button>
              <button
                type="button"
                className="ctrl !h-10 !w-full !rounded-xl !text-sm text-[#1c2228] bg-white hover:bg-slate-50"
                onClick={() => setGameState('intro')}
              >
                MORE TRAILS
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Wipeout / Fail / Trail Complete Endgame Overlay */}
      {(gameState === 'crashed' || gameState === 'finished') && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1c2228]/70 p-4 md:p-6 z-30 backdrop-blur-xs">
          <div className="panel max-w-md w-full text-center animate-in fade-in zoom-in-95 duration-200 border border-black/15 shadow-2xl">
            <h2
              className={`font-display text-5xl md:text-6xl leading-none ${
                gameState === 'crashed' ? 'text-red-600' : 'text-emerald-600'
              }`}
            >
              {gameState === 'crashed' ? 'WIPEOUT' : 'TRAIL COMPLETE!'}
            </h2>

            <div className="mt-2 text-xs font-mono uppercase tracking-wider text-[#5a6874] font-bold">
              {endReason}
            </div>

            <div className="mt-4 p-4 rounded-xl bg-black/5 border border-black/5">
              <div className="grid grid-cols-2 gap-2 text-center divide-x divide-black/10">
                <div>
                  <div className="text-[11px] text-[#5a6874] uppercase font-bold tracking-wider">
                    Run Score
                  </div>
                  <div className="font-display text-4xl text-[#d95325] mt-0.5 tabular-nums">
                    {currentScore} PTS
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5a6874] uppercase font-bold tracking-wider">
                    Best Score
                  </div>
                  <div className="font-display text-4xl text-[#1c2228] mt-0.5 tabular-nums">
                    {highScore} PTS
                  </div>
                </div>
              </div>

              {currentScore >= highScore && currentScore > 0 && (
                <div className="text-xs font-bold text-amber-600 mt-2 uppercase tracking-wide bg-amber-500/10 py-1 px-2 rounded-md">
                  ★ NEW ALL-TIME BEST! ★
                </div>
              )}
            </div>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                className="btn-ride w-full gap-2 shadow-md hover:shadow-lg text-lg md:text-xl py-3 cursor-pointer"
                onClick={startRide}
              >
                <RotateCcw className="w-5 h-5" />
                <span>RESTART AT SUMMIT TRAILHEAD (R)</span>
              </button>

              <button
                type="button"
                className="ctrl !h-12 !w-full !rounded-xl !text-sm text-[#1c2228] bg-white hover:bg-slate-50 border-black/10 font-bold flex items-center justify-center gap-2 cursor-pointer"
                onClick={() => setGameState('intro')}
              >
                <span>CHOOSE ANOTHER TRAIL GATE</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Trail Builder Modal */}
      <AiTrailBuilderModal
        isOpen={isTrailBuilderOpen}
        onClose={() => setIsTrailBuilderOpen(false)}
        onSelectAndRideTrail={handleSelectAndRideCustomTrail}
        savedCustomTrails={customTrails}
        onSaveCustomTrail={handleSaveCustomTrail}
      />

      {/* Argon Camera Gesture Controls */}
      <CameraControlModule
        isOpen={isCameraControlOpen}
        onToggleOpen={() => setIsCameraControlOpen((prev) => !prev)}
        onSteer={handleCameraSteer}
        onJump={handleCameraJump}
        onPedal={handleCameraPedal}
        onNoHander={handleCameraNoHander}
        onBarspin={handleCameraBarspin}
        onRestart={handleCameraRestart}
      />
    </div>
  );
}
