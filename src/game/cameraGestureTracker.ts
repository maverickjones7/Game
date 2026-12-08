/**
 * Camera Motion & Gesture Tracking Engine (Argon Tennis Style)
 * Supports:
 * - Hands turned -> Steering left / right (smooth analog)
 * - Hands pulled up -> Bunny hop / Jump
 * - Hands near head -> No-Hander trick (+400 PTS)
 * - Hands crossover & return -> Barspin trick
 * - Head whipped back -> Instant Trail Restart
 * - Multi-stage webcam fallback & reliable local model loading
 * - Zero gyro jitter / zero optical twitching
 */

import { FilesetResolver, PoseLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';

export interface GestureFeedbackState {
  isActive: boolean;
  isCalibrating: boolean;
  hasWebcam: boolean;
  error: string | null;
  // Current values
  steerAngle: number; // degrees (-45 to +45)
  steerDir: 'left' | 'right' | 'straight';
  steerAmount: number; // -1 to +1
  handsY: number; // 0 (top) to 1 (bottom)
  isJumpPulling: boolean;
  isNoHanderActive: boolean;
  isCrossoverActive: boolean;
  crossoverProgress: number; // 0 to 1
  isHeadWhipping: boolean;
  isPedaling: boolean;
  // Event triggers for HUD pulse animations
  lastEvent: {
    type: 'jump' | 'barspin' | 'nohander' | 'restart' | 'crossover_start' | 'none';
    time: number;
    label: string;
  };
  fps: number;
  trackingMode: 'mediapipe' | 'optical' | 'virtual';
}

export interface CameraControlSettings {
  jumpSensitivity: number; // 0.5 to 2.0 (default 1.0)
  steerSensitivity: number; // 0.5 to 2.0 (default 1.0)
  headWhipSensitivity: number; // 0.5 to 2.0 (default 1.0)
  autoPedal: boolean; // default true for hands-free downhill
  mirror: boolean; // default true
  showSkeleton: boolean; // default true
  showHandlebarGuide: boolean; // default true
}

export const DEFAULT_CAMERA_SETTINGS: CameraControlSettings = {
  jumpSensitivity: 1.0,
  steerSensitivity: 1.0,
  headWhipSensitivity: 1.0,
  autoPedal: true,
  mirror: true,
  showSkeleton: true,
  showHandlebarGuide: true,
};

export interface TrackerCallbacks {
  onSteer?: (amount: number, dir: 'left' | 'right' | 'straight') => void;
  onJump?: () => void;
  onBarspin?: () => void;
  onNoHander?: () => void;
  onRestart?: () => void;
  onPedal?: (pedal: boolean) => void;
  onBrake?: (brake: boolean) => void;
  onFeedbackUpdate?: (state: GestureFeedbackState) => void;
}

export class CameraGestureTracker {
  private video: HTMLVideoElement | null = null;
  private attachedDomVideo: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private poseLandmarker: PoseLandmarker | null = null;
  private stream: MediaStream | null = null;
  private animFrameId: number | null = null;
  private isRunning = false;

  private settings: CameraControlSettings = { ...DEFAULT_CAMERA_SETTINGS };
  private callbacks: TrackerCallbacks = {};

  // Motion history for velocity & acceleration tracking
  private prevHandY: number | null = null;
  private prevNoseY: number | null = null;
  private prevTimestamp = 0;
  private lastDetectTimestamp = 0;
  private frameCount = 0;
  private lastFpsCalc = 0;
  private currentFps = 0;

  // Crossover state machine for Barspin:
  private crossoverState: 'NORMAL' | 'CROSSED' | 'COOLDOWN' = 'NORMAL';
  private crossedAt = 0;
  private cooldownUntil = 0;

  // Debounce timers
  private lastJumpTime = 0;
  private lastNoHanderTime = 0;
  private lastRestartTime = 0;

  // Smoothed analog steering to eliminate heading jitter
  private smoothedSteer = 0;

  // Virtual test mode state (if webcam hardware is absent or blocked)
  private isVirtualMode = false;

  // State feedback
  private feedbackState: GestureFeedbackState = {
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
  };

  constructor(callbacks: TrackerCallbacks = {}, initialSettings?: Partial<CameraControlSettings>) {
    this.callbacks = callbacks;
    if (initialSettings) {
      this.settings = { ...this.settings, ...initialSettings };
    }
  }

  public updateSettings(newSettings: Partial<CameraControlSettings>) {
    this.settings = { ...this.settings, ...newSettings };
  }

  public getSettings(): CameraControlSettings {
    return { ...this.settings };
  }

  public getFeedbackState(): GestureFeedbackState {
    return { ...this.feedbackState };
  }

  public attachCanvas(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  public attachElements(video: HTMLVideoElement | null, canvas: HTMLCanvasElement | null) {
    if (video) {
      this.attachedDomVideo = video;
      this.video = video;
    }
    if (canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
    }
  }

  public updateVirtualPointer(normX: number, _normY: number): void {
    const steer = Math.max(-1, Math.min(1, (normX - 0.5) * 2.2));
    this.feedbackState.steerAmount = steer;
    this.feedbackState.steerAngle = Math.round(steer * 35);
    const dir: 'left' | 'right' | 'straight' = steer > 0.12 ? 'right' : steer < -0.12 ? 'left' : 'straight';
    this.feedbackState.steerDir = dir;
    this.callbacks.onSteer?.(steer, dir);
    this.emitFeedback();
  }

  /**
   * Initializes webcam with multi-stage fallback to prevent "camera not detected" glitches.
   * If webcam is unavailable or permission is denied, offers virtual sensor mode.
   */
  public async start(): Promise<void> {
    if (this.isRunning) return;

    this.feedbackState.error = null;
    this.feedbackState.isCalibrating = true;
    this.emitFeedback();

    try {
      // 1. Request user webcam stream with multi-stage constraints fallback
      const stream = await this.acquireWebcamStream();
      this.stream = stream;

      // Use attached in-DOM video element or existing reference
      const video = this.attachedDomVideo || this.video || document.createElement('video');
      video.autoplay = true;
      video.playsInline = true;
      video.muted = true;
      video.setAttribute('playsinline', 'true');
      video.setAttribute('muted', 'true');
      video.srcObject = stream;

      await new Promise<void>((resolve, reject) => {
        let isResolved = false;
        const onReady = () => {
          if (isResolved) return;
          isResolved = true;
          video.play().then(() => resolve()).catch(() => resolve());
        };

        if (video.readyState >= 1) {
          onReady();
        } else {
          video.onloadedmetadata = onReady;
          video.oncanplay = onReady;
        }

        video.onerror = () => {
          if (!isResolved) {
            isResolved = true;
            reject(new Error('Failed to play webcam video.'));
          }
        };

        // Fallback timer so it never hangs
        setTimeout(() => {
          if (!isResolved) {
            isResolved = true;
            video.play().then(() => resolve()).catch(() => resolve());
          }
        }, 1200);
      });

      this.video = video;
      this.feedbackState.hasWebcam = true;
      this.isVirtualMode = false;

      // 2. Load Pose Landmarker with robust local fallback
      try {
        if (!this.poseLandmarker) {
          await this.initPoseLandmarker();
        }
        this.feedbackState.trackingMode = 'mediapipe';
      } catch (mlErr) {
        console.warn('MediaPipe pose loading warning, using gentle sensor fallback:', mlErr);
        this.feedbackState.trackingMode = 'optical';
      }

      this.isRunning = true;
      this.feedbackState.isActive = true;
      this.feedbackState.isCalibrating = false;
      this.feedbackState.error = null;
      this.emitFeedback();

      // 3. Start processing loop
      this.loop();
    } catch (err: any) {
      console.warn('Webcam acquisition notice:', err);
      let friendlyError = 'Could not access camera.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        friendlyError = 'Camera permission denied or restricted by browser iframe. Click "Open in New Tab" below for full camera access!';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        friendlyError = 'No camera found on this device. Switch to Virtual Sensor mode!';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        friendlyError = 'Camera is in use by another app or tab. Close other tabs and click retry.';
      } else if (err.message) {
        friendlyError = err.message;
      }

      this.feedbackState.error = friendlyError;
      this.feedbackState.isActive = false;
      this.feedbackState.isCalibrating = false;
      this.feedbackState.hasWebcam = false;
      this.emitFeedback();
      throw err;
    }
  }

  /**
   * Multi-stage camera constraint fallback
   */
  private async acquireWebcamStream(): Promise<MediaStream> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Webcam API is not supported in this browser environment. Use Virtual Sensor Mode.');
    }

    // Attempt 1: Standard user-facing 640x480
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });
    } catch (e1) {
      console.warn('Attempt 1 (facingMode user) fallback:', e1);
    }

    // Attempt 2: Without facingMode constraint (fixes desktop/USB webcams)
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
    } catch (e2) {
      console.warn('Attempt 2 (ideal dimensions) fallback:', e2);
    }

    // Attempt 3: Pure video true (most compatible fallback)
    return await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false,
    });
  }

  /**
   * Enables Virtual Motion Mode (for testing without a physical webcam or if permissions are blocked)
   */
  public startVirtualMode(): void {
    this.stop();
    this.isVirtualMode = true;
    this.isRunning = true;
    this.feedbackState.isActive = true;
    this.feedbackState.hasWebcam = true;
    this.feedbackState.isCalibrating = false;
    this.feedbackState.error = null;
    this.feedbackState.trackingMode = 'virtual';
    this.emitFeedback();
    this.loop();
  }

  private async initPoseLandmarker(): Promise<void> {
    let vision: any = null;

    // Resolve wasm using absolute origin URL
    const localWasmUrl = new URL('/mediapipe-wasm', window.location.href).href;
    try {
      vision = await FilesetResolver.forVisionTasks(localWasmUrl);
    } catch (wasmErr) {
      console.warn('Local wasm note, checking fallback:', wasmErr);
      try {
        vision = await FilesetResolver.forVisionTasks('/mediapipe-wasm');
      } catch (e2) {
        vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm'
        );
      }
    }

    // Load model buffer locally to bypass any fetch/CORS errors
    let modelBuffer: Uint8Array | null = null;
    try {
      const resp = await fetch('/models/pose_landmarker_lite.task');
      if (resp.ok) {
        const ab = await resp.arrayBuffer();
        modelBuffer = new Uint8Array(ab);
      }
    } catch (bufErr) {
      console.warn('Model fetch buffer note:', bufErr);
    }

    const baseOptions = modelBuffer
      ? { modelAssetBuffer: modelBuffer, delegate: 'CPU' as const }
      : { modelAssetPath: '/models/pose_landmarker_lite.task', delegate: 'CPU' as const };

    // CPU delegate is rock solid, never throws WebGL context errors, and runs fast
    try {
      this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions,
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
        minTrackingConfidence: 0.45,
      });
    } catch (cpuErr) {
      console.warn('CPU pose landmarker create note, attempting GPU:', cpuErr);
      this.poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: modelBuffer
          ? { modelAssetBuffer: modelBuffer, delegate: 'GPU' }
          : { modelAssetPath: '/models/pose_landmarker_lite.task', delegate: 'GPU' },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.4,
        minPosePresenceConfidence: 0.4,
        minTrackingConfidence: 0.4,
      });
    }
  }

  public stop(): void {
    this.isRunning = false;
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop());
      this.stream = null;
    }

    if (this.video) {
      this.video.pause();
      this.video.srcObject = null;
      // Do not nullify this.video if it's the attached DOM video element
      if (this.video !== this.attachedDomVideo) {
        this.video = null;
      }
    }

    // Zero out steering on stop to avoid stuck input
    this.smoothedSteer = 0;
    this.feedbackState.steerAmount = 0;
    this.feedbackState.steerAngle = 0;
    this.feedbackState.steerDir = 'straight';
    this.callbacks.onSteer?.(0, 'straight');

    this.feedbackState.isActive = false;
    this.feedbackState.hasWebcam = false;
    this.emitFeedback();
  }

  public calibrateNeutral(): void {
    this.smoothedSteer = 0;
    this.feedbackState.steerAmount = 0;
    this.feedbackState.steerAngle = 0;
    this.feedbackState.steerDir = 'straight';
    this.callbacks.onSteer?.(0, 'straight');
    this.feedbackState.lastEvent = {
      type: 'none',
      time: performance.now(),
      label: 'CALIBRATED TO CENTER',
    };
    this.emitFeedback();
  }

  private loop = () => {
    if (!this.isRunning) return;

    const now = performance.now();

    // Calculate FPS
    this.frameCount++;
    if (now - this.lastFpsCalc > 1000) {
      this.currentFps = Math.round((this.frameCount * 1000) / (now - this.lastFpsCalc));
      this.feedbackState.fps = this.currentFps;
      this.frameCount = 0;
      this.lastFpsCalc = now;
    }

    if (this.isVirtualMode) {
      this.processVirtualMode(now);
      this.drawVirtualOverlay();
    } else if (
      this.video &&
      this.video.readyState >= 2 &&
      !this.video.paused &&
      this.video.videoWidth > 0 &&
      this.video.videoHeight > 0
    ) {
      if (this.poseLandmarker) {
        try {
          const timestamp = Math.max(now, this.lastDetectTimestamp + 1);
          this.lastDetectTimestamp = timestamp;
          const results = this.poseLandmarker.detectForVideo(this.video, timestamp);
          if (results && results.landmarks && results.landmarks.length > 0) {
            const landmarks = results.landmarks[0];
            this.processPose(landmarks, now);
            this.drawOverlay(landmarks);
          } else {
            // No person in frame: smoothly decay steer to 0 (NEVER freak out or twitch)
            this.smoothedSteer *= 0.85;
            if (Math.abs(this.smoothedSteer) < 0.01) this.smoothedSteer = 0;
            this.feedbackState.steerAmount = this.smoothedSteer;
            this.feedbackState.steerAngle = Math.round(this.smoothedSteer * 35);
            this.feedbackState.steerDir = 'straight';
            this.callbacks.onSteer?.(0, 'straight');
            this.drawNoPersonOverlay();
          }
        } catch (err) {
          console.warn('Pose frame detect notice:', err);
          this.drawFallbackVideo();
        }
      } else {
        this.drawFallbackVideo();
      }
    }

    this.animFrameId = requestAnimationFrame(this.loop);
  };

  /**
   * Core Gesture Recognition Algorithm
   * Mirrored coordinates:
   * x = 1 - landmark.x (left hand is on left, right hand on right)
   * y = landmark.y (0 top, 1 bottom)
   */
  private processPose(landmarks: NormalizedLandmark[], now: number): void {
    const dt = this.prevTimestamp > 0 ? Math.max(0.016, (now - this.prevTimestamp) / 1000) : 0.033;
    this.prevTimestamp = now;

    // Landmarks:
    // 0: nose, 7: left ear, 8: right ear
    // 11: left shoulder, 12: right shoulder
    // 15: left wrist, 16: right wrist
    const nose = landmarks[0];
    const earL = landmarks[7];
    const earR = landmarks[8];
    const shoulderL = landmarks[11];
    const shoulderR = landmarks[12];
    const wristL = landmarks[15];
    const wristR = landmarks[16];

    // Mirrored coordinates for intuitive display & math
    const mLeftWrist = { x: 1.0 - wristL.x, y: wristL.y };
    const mRightWrist = { x: 1.0 - wristR.x, y: wristR.y };
    const mLeftShoulder = { x: 1.0 - shoulderL.x, y: shoulderL.y };
    const mRightShoulder = { x: 1.0 - shoulderR.x, y: shoulderR.y };
    const mNose = { x: 1.0 - nose.x, y: nose.y };
    const mEarL = { x: 1.0 - earL.x, y: earL.y };
    const mEarR = { x: 1.0 - earR.x, y: earR.y };

    const avgHandY = (mLeftWrist.y + mRightWrist.y) / 2;
    const avgShoulderY = (mLeftShoulder.y + mRightShoulder.y) / 2;
    const midShoulderX = (mLeftShoulder.x + mRightShoulder.x) / 2;
    const headLevelY = Math.min(mNose.y, (mEarL.y + mEarR.y) / 2);

    this.feedbackState.handsY = avgHandY;

    // ==========================================
    // 1. NO-HANDER: "when you put your hands up near your head, it does a no hander"
    // ==========================================
    const isHandsNearHead =
      mLeftWrist.y <= headLevelY + 0.12 &&
      mRightWrist.y <= headLevelY + 0.12 &&
      mLeftWrist.y < avgShoulderY - 0.05 &&
      mRightWrist.y < avgShoulderY - 0.05;

    if (isHandsNearHead) {
      this.feedbackState.isNoHanderActive = true;
      if (now - this.lastNoHanderTime > 750) {
        this.lastNoHanderTime = now;
        this.feedbackState.lastEvent = {
          type: 'nohander',
          time: now,
          label: '🙌 NO-HANDER! (+400 PTS)',
        };
        this.callbacks.onNoHander?.();
      }
    } else {
      this.feedbackState.isNoHanderActive = false;
    }

    // ==========================================
    // 2. STEERING: "when the hands are turned it turns"
    // ==========================================
    // Handlebar vector: from left wrist to right wrist
    const dx = mRightWrist.x - mLeftWrist.x;
    const dy = mRightWrist.y - mLeftWrist.y;
    const angleRad = Math.atan2(dy, dx);
    const angleDeg = (angleRad * 180) / Math.PI;

    const steerSens = this.settings.steerSensitivity;
    const normalizedTilt = (dy / 0.14) * steerSens;
    const avgHandX = (mLeftWrist.x + mRightWrist.x) / 2;
    const lateralShift = ((avgHandX - midShoulderX) / 0.12) * steerSens;

    let targetSteer = normalizedTilt * 0.75 + lateralShift * 0.35;
    // Deadzone to prevent micro-twitching near center
    if (Math.abs(targetSteer) < 0.06) {
      targetSteer = 0;
    } else {
      targetSteer = Math.sign(targetSteer) * (Math.abs(targetSteer) - 0.06) / 0.94;
    }
    targetSteer = Math.max(-1, Math.min(1, targetSteer));

    // Smooth EMA filter so steering never twitches or tweaks the gyro
    this.smoothedSteer += (targetSteer - this.smoothedSteer) * (1 - Math.exp(-9 * dt));
    const finalSteer = Math.abs(this.smoothedSteer) < 0.02 ? 0 : this.smoothedSteer;

    this.feedbackState.steerAngle = Math.round(angleDeg);
    this.feedbackState.steerAmount = finalSteer;

    const dir: 'left' | 'right' | 'straight' =
      finalSteer > 0.08 ? 'right' : finalSteer < -0.08 ? 'left' : 'straight';
    this.feedbackState.steerDir = dir;
    this.callbacks.onSteer?.(finalSteer, dir);

    // ==========================================
    // 3. JUMPING: "when the hands are pulled up it will jump"
    // ==========================================
    const jumpSens = this.settings.jumpSensitivity;
    if (this.prevHandY !== null && !isHandsNearHead) {
      const handSpeedY = (avgHandY - this.prevHandY) / dt; // negative = moving up

      const velocityThreshold = -0.48 / jumpSens;
      if (handSpeedY < velocityThreshold && now - this.lastJumpTime > 360) {
        this.lastJumpTime = now;
        this.feedbackState.isJumpPulling = true;
        this.feedbackState.lastEvent = {
          type: 'jump',
          time: now,
          label: '🐰 BUNNY HOP! (HANDS PULLED UP)',
        };
        this.callbacks.onJump?.();
      }
    }
    this.prevHandY = avgHandY;

    if (now - this.lastJumpTime > 250) {
      this.feedbackState.isJumpPulling = false;
    }

    // ==========================================
    // 4. BARSPIN: "when the hands do a crossover and return to the regular position, do a barspin"
    // ==========================================
    const handSeparation = mRightWrist.x - mLeftWrist.x;

    if (this.crossoverState === 'NORMAL') {
      if (handSeparation < -0.03 && !isHandsNearHead) {
        this.crossoverState = 'CROSSED';
        this.crossedAt = now;
        this.feedbackState.isCrossoverActive = true;
        this.feedbackState.crossoverProgress = 0.5;
        this.feedbackState.lastEvent = {
          type: 'crossover_start',
          time: now,
          label: 'CROSSOVER ACTIVE → RETURN TO UNLOCK BARSPIN!',
        };
      }
    } else if (this.crossoverState === 'CROSSED') {
      const elapsed = now - this.crossedAt;
      this.feedbackState.isCrossoverActive = true;
      this.feedbackState.crossoverProgress = Math.min(1.0, 0.5 + (elapsed / 1400) * 0.5);

      if (elapsed > 1600) {
        this.crossoverState = 'NORMAL';
        this.feedbackState.isCrossoverActive = false;
        this.feedbackState.crossoverProgress = 0;
      } else if (handSeparation > 0.05) {
        // RETURNED TO REGULAR POSITION! TRIGGER BARSPIN!
        this.crossoverState = 'COOLDOWN';
        this.cooldownUntil = now + 650;
        this.feedbackState.isCrossoverActive = false;
        this.feedbackState.crossoverProgress = 1.0;
        this.feedbackState.lastEvent = {
          type: 'barspin',
          time: now,
          label: '⚡ BARSPIN! (CROSSOVER & RETURN)',
        };
        this.callbacks.onBarspin?.();
      }
    } else if (this.crossoverState === 'COOLDOWN') {
      if (now > this.cooldownUntil) {
        this.crossoverState = 'NORMAL';
        this.feedbackState.crossoverProgress = 0;
      }
    }

    // ==========================================
    // 5. RESTART: "When you whip your head back, restart"
    // ==========================================
    const whipSens = this.settings.headWhipSensitivity;
    if (this.prevNoseY !== null) {
      const noseSpeedY = (mNose.y - this.prevNoseY) / dt;
      const avgEarY = (earL.y + earR.y) / 2;
      const headPitchDelta = mNose.y - avgEarY;

      const whipThreshold = -0.48 / whipSens;
      const isWhipMotion = noseSpeedY < whipThreshold && (mNose.y < avgShoulderY - 0.08 || headPitchDelta < 0.05);

      if (isWhipMotion && now - this.lastRestartTime > 1800) {
        this.lastRestartTime = now;
        this.feedbackState.isHeadWhipping = true;
        this.feedbackState.lastEvent = {
          type: 'restart',
          time: now,
          label: '🔄 HEAD WHIP! RESTARTING TRAIL',
        };
        this.callbacks.onRestart?.();
      }
    }
    this.prevNoseY = mNose.y;

    if (now - this.lastRestartTime > 300) {
      this.feedbackState.isHeadWhipping = false;
    }

    // ==========================================
    // 6. AUTO-PEDAL
    // ==========================================
    if (this.settings.autoPedal) {
      this.feedbackState.isPedaling = true;
      this.callbacks.onPedal?.(true);
    }

    this.emitFeedback();
  }

  private drawFallbackVideo(): void {
    if (!this.canvas || !this.ctx || !this.video) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (this.settings.mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this.video, 0, 0, w, h);
    ctx.restore();
  }

  /**
   * Virtual test mode simulation update
   */
  private processVirtualMode(now: number): void {
    const angle = Math.round((Math.sin(now * 0.002) * 20));
    this.feedbackState.steerAngle = angle;
    if (angle > 10) {
      this.feedbackState.steerDir = 'right';
      this.callbacks.onSteer?.(angle / 25, 'right');
    } else if (angle < -10) {
      this.feedbackState.steerDir = 'left';
      this.callbacks.onSteer?.(angle / 25, 'left');
    } else {
      this.feedbackState.steerDir = 'straight';
      this.callbacks.onSteer?.(0, 'straight');
    }

    if (this.settings.autoPedal) {
      this.callbacks.onPedal?.(true);
    }
    this.emitFeedback();
  }

  /**
   * Triggers a virtual gesture from UI buttons in simulation mode
   */
  public triggerVirtualGesture(type: 'jump' | 'barspin' | 'nohander' | 'restart'): void {
    const now = performance.now();
    if (type === 'jump') {
      this.feedbackState.lastEvent = { type: 'jump', time: now, label: '🐰 BUNNY HOP (SIMULATED)' };
      this.callbacks.onJump?.();
    } else if (type === 'barspin') {
      this.feedbackState.lastEvent = { type: 'barspin', time: now, label: '⚡ BARSPIN (SIMULATED)' };
      this.callbacks.onBarspin?.();
    } else if (type === 'nohander') {
      this.feedbackState.lastEvent = { type: 'nohander', time: now, label: '🙌 NO-HANDER (SIMULATED)' };
      this.callbacks.onNoHander?.();
    } else if (type === 'restart') {
      this.feedbackState.lastEvent = { type: 'restart', time: now, label: '🔄 RESTART (SIMULATED)' };
      this.callbacks.onRestart?.();
    }
    this.emitFeedback();
  }

  /**
   * Draws skeleton & handlebars overlay onto the preview canvas
   */
  private drawOverlay(landmarks: NormalizedLandmark[]): void {
    if (!this.canvas || !this.ctx || !this.video) return;

    const canvas = this.canvas;
    const ctx = this.ctx;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    const toPx = (lm: NormalizedLandmark) => {
      const xNorm = this.settings.mirror ? 1.0 - lm.x : lm.x;
      return { x: xNorm * w, y: lm.y * h };
    };

    const nose = toPx(landmarks[0]);
    const shoulderL = toPx(landmarks[11]);
    const shoulderR = toPx(landmarks[12]);
    const elbowL = toPx(landmarks[13]);
    const elbowR = toPx(landmarks[14]);
    const wristL = toPx(landmarks[15]);
    const wristR = toPx(landmarks[16]);

    // Draw Skeleton Lines if enabled
    if (this.settings.showSkeleton) {
      ctx.lineWidth = 3;
      ctx.strokeStyle = this.feedbackState.isNoHanderActive
        ? 'rgba(168, 85, 247, 0.75)'
        : 'rgba(74, 222, 128, 0.5)';
      ctx.lineCap = 'round';

      // Shoulder bar
      ctx.beginPath();
      ctx.moveTo(shoulderL.x, shoulderL.y);
      ctx.lineTo(shoulderR.x, shoulderR.y);
      ctx.stroke();

      // Left Arm
      ctx.beginPath();
      ctx.moveTo(shoulderL.x, shoulderL.y);
      ctx.lineTo(elbowL.x, elbowL.y);
      ctx.lineTo(wristL.x, wristL.y);
      ctx.stroke();

      // Right Arm
      ctx.beginPath();
      ctx.moveTo(shoulderR.x, shoulderR.y);
      ctx.lineTo(elbowR.x, elbowR.y);
      ctx.lineTo(wristR.x, wristR.y);
      ctx.stroke();

      // Head / Neck Line
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.beginPath();
      ctx.moveTo(nose.x, nose.y);
      ctx.lineTo((shoulderL.x + shoulderR.x) / 2, (shoulderL.y + shoulderR.y) / 2);
      ctx.stroke();
    }

    // ==========================================
    // VIRTUAL BICYCLE HANDLEBAR HUD
    // ==========================================
    if (this.settings.showHandlebarGuide && !this.feedbackState.isNoHanderActive) {
      const isCrossover = this.crossoverState === 'CROSSED';
      const isTurnLeft = this.feedbackState.steerDir === 'left';
      const isTurnRight = this.feedbackState.steerDir === 'right';

      let barColor = '#22c55e'; // Green when neutral
      if (isCrossover) {
        barColor = '#ec4899'; // Pink during Crossover
      } else if (isTurnLeft || isTurnRight) {
        barColor = '#f97316'; // Orange when steering
      }

      const midHandX = (wristL.x + wristR.x) / 2;
      const midHandY = (wristL.y + wristR.y) / 2;

      ctx.save();
      ctx.lineWidth = 5;
      ctx.strokeStyle = barColor;
      ctx.shadowColor = barColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(wristL.x, wristL.y);
      ctx.lineTo(wristR.x, wristR.y);
      ctx.stroke();

      // Center Stem Crosshair
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(midHandX, midHandY, 5, 0, Math.PI * 2);
      ctx.fill();

      // Left Grip
      ctx.fillStyle = isCrossover ? '#ec4899' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(wristL.x, wristL.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Right Grip
      ctx.fillStyle = isCrossover ? '#ec4899' : '#fb923c';
      ctx.beginPath();
      ctx.arc(wristR.x, wristR.y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('L', wristL.x, wristL.y);
      ctx.fillText('R', wristR.x, wristR.y);

      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${this.feedbackState.steerAngle}°`, midHandX, midHandY - 14);
      ctx.restore();
    } else if (this.feedbackState.isNoHanderActive) {
      // Glow rings around hands when near head for No-Hander!
      ctx.save();
      ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 14;

      ctx.beginPath();
      ctx.arc(wristL.x, wristL.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(wristR.x, wristR.y, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText('🙌 NO-HANDER!', w / 2, 28);
      ctx.restore();
    }

    // Head target
    ctx.save();
    const isWhipping = this.feedbackState.isHeadWhipping;
    ctx.strokeStyle = isWhipping ? '#ef4444' : 'rgba(56, 189, 248, 0.8)';
    ctx.lineWidth = isWhipping ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(nose.x, nose.y, isWhipping ? 14 : 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawVirtualOverlay(): void {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('VIRTUAL SENSOR MODE', w / 2, h / 2 - 10);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText(`STEER: ${this.feedbackState.steerAngle}° (${this.feedbackState.steerDir.toUpperCase()})`, w / 2, h / 2 + 10);
  }

  private drawNoPersonOverlay(): void {
    if (!this.canvas || !this.ctx || !this.video) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (this.settings.mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(this.video, 0, 0, w, h);
    ctx.restore();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('STEP INTO VIEW OF CAMERA', w / 2, h / 2);
  }

  private emitFeedback(): void {
    this.callbacks.onFeedbackUpdate?.({ ...this.feedbackState });
  }
}
