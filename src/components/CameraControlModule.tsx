/**
 * Camera Control Module (Argon Tennis Style)
 * Interactive Webcam Motion HUD for Terrain Rider
 * - Hands turn: steer left / right with live angle readout
 * - Hands pulled up: bunny hop / jump
 * - Hands near head: no-hander trick
 * - Hands crossover & return: barspin trick
 * - Whip head back: instant trail restart
 * - Fixed "camera not detected" with multi-stage fallback & virtual sensor mode
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Camera,
  CameraOff,
  Minimize2,
  Maximize2,
  Sliders,
  RotateCcw,
  Sparkles,
  Zap,
  Info,
  Check,
  AlertCircle,
  HelpCircle,
  Crosshair,
  Volume2,
  Gamepad2,
  RefreshCw,
} from 'lucide-react';
import {
  CameraGestureTracker,
  GestureFeedbackState,
  CameraControlSettings,
  DEFAULT_CAMERA_SETTINGS,
} from '../game/cameraGestureTracker';

interface CameraControlModuleProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  onSteer: (amount: number, dir: 'left' | 'right' | 'straight') => void;
  onJump: () => void;
  onBarspin: () => void;
  onNoHander: () => void;
  onRestart: () => void;
  onPedal?: (pedal: boolean) => void;
}

export const CameraControlModule: React.FC<CameraControlModuleProps> = ({
  isOpen,
  onToggleOpen,
  onSteer,
  onJump,
  onBarspin,
  onNoHander,
  onRestart,
  onPedal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackerRef = useRef<CameraGestureTracker | null>(null);

  const [feedback, setFeedback] = useState<GestureFeedbackState>({
    isActive: false,
    isCalibrating: false,
    hasWebcam: false,
    error: null,
    steerAngle: 0,
    steerDir: 'straight',
    steerAmount: 0,
    handsY: 0.6,
    isJumpPulling: false,
    isNoHanderActive: false,
    isCrossoverActive: false,
    crossoverProgress: 0,
    isHeadWhipping: false,
    isPedaling: false,
    lastEvent: { type: 'none', time: 0, label: '' },
    fps: 0,
    trackingMode: 'mediapipe',
  });

  const [settings, setSettings] = useState<CameraControlSettings>(() => {
    try {
      const saved = localStorage.getItem('terrainrider-cam-settings');
      if (saved) return { ...DEFAULT_CAMERA_SETTINGS, ...JSON.parse(saved) };
    } catch {}
    return { ...DEFAULT_CAMERA_SETTINGS };
  });

  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showGuide, setShowGuide] = useState<boolean>(false);
  const [activeBanner, setActiveBanner] = useState<{ text: string; color: string; id: number } | null>(null);

  // Initialize tracker once
  useEffect(() => {
    const tracker = new CameraGestureTracker(
      {
        onSteer: (amount, dir) => {
          onSteer(amount, dir);
        },
        onJump: () => {
          triggerToast('🐰 BUNNY HOP! (HANDS UP)', 'bg-emerald-500');
          onJump();
        },
        onNoHander: () => {
          triggerToast('🙌 NO-HANDER! (HANDS NEAR HEAD)', 'bg-purple-600');
          onNoHander();
        },
        onBarspin: () => {
          triggerToast('⚡ BARSPIN! (HAND CROSSOVER)', 'bg-pink-500');
          onBarspin();
        },
        onRestart: () => {
          triggerToast('🔄 HEAD WHIP -> RESTARTING TRAIL', 'bg-amber-500');
          onRestart();
        },
        onPedal: (pedal) => {
          onPedal?.(pedal);
        },
        onFeedbackUpdate: (state) => {
          setFeedback(state);
        },
      },
      settings
    );

    trackerRef.current = tracker;

    return () => {
      tracker.stop();
      trackerRef.current = null;
    };
  }, [onSteer, onJump, onBarspin, onNoHander, onRestart, onPedal]);

  // Connect video and canvas elements when available
  useEffect(() => {
    if (trackerRef.current) {
      trackerRef.current.attachElements(videoRef.current, canvasRef.current);
    }
  }, [isOpen, isMinimized]);

  // Start or Stop tracking when module open state changes
  useEffect(() => {
    const tracker = trackerRef.current;
    if (!tracker) return;

    if (isOpen) {
      tracker.start().catch((err) => {
        console.warn('Camera tracker initial start notice:', err?.message || err);
      });
    } else {
      tracker.stop();
    }
  }, [isOpen]);

  // Update tracker settings
  const handleUpdateSetting = useCallback(
    <K extends keyof CameraControlSettings>(key: K, val: CameraControlSettings[K]) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: val };
        trackerRef.current?.updateSettings(next);
        try {
          localStorage.setItem('terrainrider-cam-settings', JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    []
  );

  const triggerToast = (text: string, color: string) => {
    setActiveBanner({ text, color, id: Date.now() });
    setTimeout(() => {
      setActiveBanner((curr) => (curr && curr.text === text ? null : curr));
    }, 1800);
  };

  const handleCalibrate = () => {
    trackerRef.current?.calibrateNeutral();
    triggerToast('🎯 CALIBRATED NEUTRAL POSE', 'bg-sky-500');
  };

  const handleRetryCamera = () => {
    trackerRef.current?.start().catch((err) => {
      console.warn('Retry camera notice:', err?.message || err);
    });
  };

  const handleSwitchToVirtual = () => {
    trackerRef.current?.startVirtualMode();
    triggerToast('🎮 VIRTUAL SENSOR MODE ACTIVATED', 'bg-indigo-600');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed z-40 transition-all select-none">
      {/* Dynamic Pop-up Toast for Detected Gestures */}
      {activeBanner && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 pointer-events-none animate-in fade-in slide-in-from-top-4 duration-150">
          <div
            className={`px-5 py-2 rounded-full text-white font-display text-2xl tracking-wide shadow-2xl border border-white/20 flex items-center gap-2 ${activeBanner.color}`}
          >
            <Sparkles className="w-5 h-5 fill-current animate-spin" />
            <span>{activeBanner.text}</span>
          </div>
        </div>
      )}

      {/* Main Floating Module Window */}
      <div
        className={`fixed bottom-4 right-4 md:bottom-6 md:right-6 bg-[#131b23]/95 backdrop-blur-md rounded-2xl border border-white/15 shadow-2xl text-white overflow-hidden transition-all duration-200 ${
          isMinimized ? 'w-64 h-14' : 'w-72 sm:w-80 md:w-96'
        }`}
      >
        {/* Module Header Bar */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-black/40 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                feedback.isActive
                  ? feedback.trackingMode === 'virtual'
                    ? 'bg-indigo-400 animate-pulse shadow-[0_0_8px_#818cf8]'
                    : 'bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]'
                  : feedback.error
                  ? 'bg-amber-400'
                  : 'bg-amber-400'
              }`}
            />
            <span className="font-display text-sm tracking-wider uppercase text-slate-100 flex items-center gap-1.5">
              <span>CAMERA CONTROL</span>
              <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold ${
                feedback.trackingMode === 'virtual'
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'bg-sky-500/20 text-sky-300'
              }`}>
                {feedback.trackingMode === 'virtual' ? 'VIRTUAL' : 'ARGON'}
              </span>
            </span>
            {feedback.fps > 0 && !isMinimized && (
              <span className="text-[10px] font-mono text-slate-400">{feedback.fps} FPS</span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowGuide((prev) => !prev)}
              className={`p-1 rounded hover:bg-white/10 transition-colors ${
                showGuide ? 'text-amber-400' : 'text-slate-400'
              }`}
              title="Camera gesture guide"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`p-1 rounded hover:bg-white/10 transition-colors ${
                showSettings ? 'text-sky-400' : 'text-slate-400'
              }`}
              title="Settings"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized((prev) => !prev)}
              className="p-1 rounded hover:bg-white/10 text-slate-400 transition-colors"
              title={isMinimized ? 'Expand' : 'Minimize'}
            >
              {isMinimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onToggleOpen}
              className="p-1 rounded hover:bg-red-500/20 text-slate-400 hover:text-red-400 transition-colors"
              title="Turn camera controls off"
            >
              <CameraOff className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Minimized Pill View */}
        {isMinimized ? (
          <div className="flex items-center justify-between px-3.5 py-2 text-xs font-mono">
            <span className="truncate text-slate-300">
              {feedback.steerDir === 'left'
                ? '◀ STEER LEFT'
                : feedback.steerDir === 'right'
                ? 'STEER RIGHT ▶'
                : 'STRAIGHT (0°)'}
            </span>
            <span className="text-emerald-400 font-bold">{feedback.steerAngle}°</span>
          </div>
        ) : (
          <div>
            {/* Camera Viewport: Real In-DOM Video + Neon Canvas Overlay */}
            <div
              className="relative aspect-4/3 w-full bg-black/90 overflow-hidden flex items-center justify-center cursor-crosshair"
              onPointerMove={(e) => {
                if (feedback.trackingMode === 'virtual' || !feedback.hasWebcam) {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                  trackerRef.current?.updateVirtualPointer(normX, normY);
                }
              }}
              onPointerDown={() => {
                if (feedback.trackingMode === 'virtual' || !feedback.hasWebcam) {
                  trackerRef.current?.triggerVirtualGesture('jump');
                }
              }}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="absolute inset-0 w-full h-full object-cover"
                style={{ transform: settings.mirror ? 'scaleX(-1)' : 'none' }}
              />
              <canvas
                ref={canvasRef}
                width={320}
                height={240}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />

              {/* Loading / Calibrating Spinner */}
              {feedback.isCalibrating && !feedback.error && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center p-4 text-center">
                  <div className="w-8 h-8 rounded-full border-2 border-sky-400 border-t-transparent animate-spin mb-2" />
                  <div className="font-display text-lg tracking-wide text-sky-300">
                    CONNECTING WEBCAM...
                  </div>
                  <div className="text-[11px] text-slate-300 max-w-[200px] mt-1">
                    Hold hands in front of you like bike handlebars!
                  </div>
                </div>
              )}

              {/* Fixed Friendly Permission & Connection Helper Overlay */}
              {feedback.error && (
                <div className="absolute inset-0 bg-[#0c1219]/92 backdrop-blur-xs flex flex-col items-center justify-center p-4 text-center animate-in fade-in duration-150">
                  <div className="w-9 h-9 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 mb-1.5 border border-amber-500/30">
                    <Camera className="w-4 h-4" />
                  </div>
                  <div className="font-display text-base tracking-wide text-slate-100">
                    CAMERA ACCESS NOTICE
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1 max-w-[240px] leading-tight">
                    {feedback.error}
                  </div>

                  <div className="mt-3 flex flex-col gap-1.5 w-full max-w-[220px]">
                    <button
                      type="button"
                      onClick={handleRetryCamera}
                      className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>ALLOW / CONNECT WEBCAM</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.open(window.location.href, '_blank')}
                      className="w-full py-1 px-3 rounded-lg bg-sky-600/30 hover:bg-sky-600/40 text-sky-200 font-mono font-bold text-[11px] flex items-center justify-center gap-1.5 border border-sky-400/30 active:scale-95 transition-all cursor-pointer"
                      title="Open game in standalone tab for direct unrestricted camera access"
                    >
                      <span>🚀 OPEN IN NEW TAB</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSwitchToVirtual}
                      className="w-full py-1.5 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-300 font-mono font-bold text-xs flex items-center justify-center gap-1.5 border border-indigo-400/30 active:scale-95 transition-all cursor-pointer"
                    >
                      <Gamepad2 className="w-3.5 h-3.5 text-indigo-400" />
                      <span>VIRTUAL SENSOR MODE</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Overlaid Live Status Badges on Viewport */}
              {feedback.isActive && (
                <div className="absolute top-2 inset-x-2 flex items-center justify-between pointer-events-none">
                  {/* Left: Steering Badge */}
                  <div
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 border shadow-xs ${
                      feedback.steerDir === 'left'
                        ? 'bg-orange-500/90 text-white border-orange-300 animate-pulse'
                        : feedback.steerDir === 'right'
                        ? 'bg-orange-500/90 text-white border-orange-300 animate-pulse'
                        : 'bg-black/60 text-slate-300 border-white/10'
                    }`}
                  >
                    <span>
                      {feedback.steerDir === 'left'
                        ? '◀ LEFT'
                        : feedback.steerDir === 'right'
                        ? 'RIGHT ▶'
                        : 'STRAIGHT'}
                    </span>
                    <span>{feedback.steerAngle}°</span>
                  </div>

                  {/* Right: Active Gesture Pulse Indicator */}
                  {feedback.isNoHanderActive ? (
                    <div className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-purple-600 text-white border border-purple-300 animate-bounce shadow-md">
                      🙌 NO-HANDER (+400 PTS)
                    </div>
                  ) : feedback.isCrossoverActive ? (
                    <div className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-pink-500 text-white border border-pink-300 animate-bounce shadow-md">
                      CROSSOVER! RETURN FOR BARSPIN
                    </div>
                  ) : feedback.isJumpPulling ? (
                    <div className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500 text-white border border-emerald-300 animate-pulse shadow-md">
                      🐰 HOP TRIGGERED!
                    </div>
                  ) : feedback.isHeadWhipping ? (
                    <div className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-500 text-white border border-red-300 animate-pulse shadow-md">
                      🔄 RESTARTING!
                    </div>
                  ) : (
                    <div className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-black/60 text-emerald-400 border border-emerald-500/30">
                      ● LIVE SENSORS
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Gesture Quick Bar with Visual Status Indicators (including NO-HANDER) */}
            <div className="grid grid-cols-5 gap-1 p-2 bg-black/40 text-center text-[9px] font-mono border-t border-b border-white/5">
              {/* Steer */}
              <div
                className={`p-1 rounded flex flex-col items-center justify-center ${
                  feedback.steerDir !== 'straight' ? 'bg-orange-500/20 text-orange-300' : 'text-slate-400'
                }`}
              >
                <span className="font-bold">TURN</span>
                <span className="text-[8px] text-slate-400">STEER {feedback.steerAngle}°</span>
              </div>

              {/* Hop */}
              <div
                className={`p-1 rounded flex flex-col items-center justify-center ${
                  feedback.isJumpPulling ? 'bg-emerald-500/30 text-emerald-300 scale-105' : 'text-slate-400'
                }`}
              >
                <span className="font-bold">PULL UP</span>
                <span className="text-[8px] text-slate-400">HOP</span>
              </div>

              {/* No-Hander (Hands near head) */}
              <div
                className={`p-1 rounded flex flex-col items-center justify-center ${
                  feedback.isNoHanderActive ? 'bg-purple-600/40 text-purple-200 scale-105' : 'text-slate-400'
                }`}
              >
                <span className="font-bold text-purple-400">TO HEAD</span>
                <span className="text-[8px] text-purple-300">NO-HANDER</span>
              </div>

              {/* Barspin */}
              <div
                className={`p-1 rounded flex flex-col items-center justify-center ${
                  feedback.isCrossoverActive ? 'bg-pink-500/30 text-pink-300 scale-105' : 'text-slate-400'
                }`}
              >
                <span className="font-bold">CROSSOVER</span>
                <span className="text-[8px] text-slate-400">BARSPIN</span>
              </div>

              {/* Whip Restart */}
              <div
                className={`p-1 rounded flex flex-col items-center justify-center ${
                  feedback.isHeadWhipping ? 'bg-red-500/30 text-red-300 scale-105' : 'text-slate-400'
                }`}
              >
                <span className="font-bold">WHIP HEAD</span>
                <span className="text-[8px] text-slate-400">RESTART</span>
              </div>
            </div>

            {/* Virtual Simulation Action Trigger Buttons (when in virtual mode) */}
            {feedback.trackingMode === 'virtual' && (
              <div className="p-2 bg-indigo-950/60 border-b border-indigo-500/20 flex items-center justify-between gap-1 text-[10px] font-mono">
                <span className="text-indigo-300 font-bold shrink-0">TEST GESTURE:</span>
                <div className="flex gap-1 flex-1 justify-end">
                  <button
                    type="button"
                    onClick={() => trackerRef.current?.triggerVirtualGesture('jump')}
                    className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/30"
                  >
                    🐰 HOP
                  </button>
                  <button
                    type="button"
                    onClick={() => trackerRef.current?.triggerVirtualGesture('nohander')}
                    className="px-2 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-400/30 font-bold"
                  >
                    🙌 NO-HAND
                  </button>
                  <button
                    type="button"
                    onClick={() => trackerRef.current?.triggerVirtualGesture('barspin')}
                    className="px-2 py-0.5 rounded bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 border border-pink-400/30"
                  >
                    ⚡ BARSPIN
                  </button>
                  <button
                    type="button"
                    onClick={() => trackerRef.current?.triggerVirtualGesture('restart')}
                    className="px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/30"
                  >
                    🔄 RESTART
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Action Footer */}
            <div className="p-2.5 flex items-center justify-between gap-2 bg-[#10171e]">
              <button
                type="button"
                onClick={handleCalibrate}
                className="flex-1 py-1 px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-mono font-bold text-sky-300 flex items-center justify-center gap-1.5 transition-all active:scale-95 border border-sky-400/20"
                title="Calibrate resting hands and head level"
              >
                <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                <span>CALIBRATE (CENTER)</span>
              </button>

              <button
                type="button"
                onClick={() => handleUpdateSetting('autoPedal', !settings.autoPedal)}
                className={`py-1 px-2 rounded-lg text-xs font-mono font-bold flex items-center gap-1 border transition-all ${
                  settings.autoPedal
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-white/5 border-white/10 text-slate-400'
                }`}
                title="Continuous downhill auto-pedaling"
              >
                <span>AUTO-PEDAL:</span>
                <span>{settings.autoPedal ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {/* Settings Accordion */}
            {showSettings && (
              <div className="p-3 bg-black/60 border-t border-white/10 space-y-2.5 text-xs font-mono animate-in slide-in-from-top-2 duration-150">
                <div className="font-bold text-slate-200 text-[11px] uppercase tracking-wider flex items-center justify-between">
                  <span>Sensitivity Adjustments</span>
                  <span className="text-sky-400 text-[10px]">ARGON SENSORS</span>
                </div>

                {/* Jump Sensitivity */}
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Pull-Up Jump Sensitivity</span>
                    <span className="text-emerald-400">{settings.jumpSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={settings.jumpSensitivity}
                    onChange={(e) => handleUpdateSetting('jumpSensitivity', Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                  />
                </div>

                {/* Steer Sensitivity */}
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Hand Turn Steer Sensitivity</span>
                    <span className="text-orange-400">{settings.steerSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={settings.steerSensitivity}
                    onChange={(e) => handleUpdateSetting('steerSensitivity', Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-orange-500"
                  />
                </div>

                {/* Head Whip Sensitivity */}
                <div>
                  <div className="flex justify-between text-slate-300 mb-1">
                    <span>Head Whip Restart Sensitivity</span>
                    <span className="text-amber-400">{settings.headWhipSensitivity.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={settings.headWhipSensitivity}
                    onChange={(e) => handleUpdateSetting('headWhipSensitivity', Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                </div>

                <div className="pt-1 flex items-center justify-between text-[11px] text-slate-400">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.showHandlebarGuide}
                      onChange={(e) => handleUpdateSetting('showHandlebarGuide', e.target.checked)}
                      className="rounded accent-emerald-500"
                    />
                    <span>Handlebar Guide</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.showSkeleton}
                      onChange={(e) => handleUpdateSetting('showSkeleton', e.target.checked)}
                      className="rounded accent-emerald-500"
                    />
                    <span>Skeleton Overlay</span>
                  </label>
                </div>
              </div>
            )}

            {/* Gesture Guide Accordion */}
            {showGuide && (
              <div className="p-3 bg-black/70 border-t border-white/10 space-y-2 text-xs font-sans animate-in slide-in-from-top-2 duration-150">
                <div className="font-display text-sm tracking-wide text-amber-400">
                  ARGON CAMERA GESTURE GUIDE
                </div>
                <div className="space-y-1.5 text-slate-300 text-[11px] leading-relaxed">
                  <div className="flex items-start gap-1.5">
                    <span className="text-orange-400 font-bold">1. Turn Hands:</span>
                    <span>Tilt or turn hands like bike handlebars to carve left or right.</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-emerald-400 font-bold">2. Pull Hands Up:</span>
                    <span>Pull both hands up abruptly to launch a bunny hop jump over kickers and gaps.</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-purple-400 font-bold">3. Hands Near Head:</span>
                    <span>Raise both hands up near your ears/temples to throw an epic NO-HANDER (+400 PTS)!</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-pink-400 font-bold">4. Hand Crossover:</span>
                    <span>Cross your arms/hands over each other and quickly return to normal to spin a BARSPIN!</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-amber-400 font-bold">5. Head Whip Back:</span>
                    <span>Snap or whip your head back to instantly reset / restart the run.</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
