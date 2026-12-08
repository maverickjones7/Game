/**
 * Mountain Bike Rig (GLTF Downhill Bike with Fox 40 Fork, Fox DHX2 Shock & Rider Figure)
 * Authentic Downhill Rig with 203mm Fox 40 Kashima Fork & Fox Factory DHX2 Coil Shock
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { createRiderFigure, RiderRig, updateRiderAnimation } from './rider';

export const BIKE_MODEL_URL = '/models/yt-tues.glb';
export const QS = new THREE.Vector3(0, 1.08, -0.27);
export const oC = new THREE.Vector3(0, -0.42, -0.5);
export const sC = 0.3;
export const HALF_BAR_WIDTH = 0.36;
export const WHEEL_RADIUS = 0.31;

const FORK_FILTER = /(Forks|Headset|Brakes|Wheel_F)/i;
const FRAME_FILTER = /(Frame|Damper|Seat|Drivetrain|Wheel_R)/i;

export interface BikeRig {
  bars: THREE.Group;
  frame: THREE.Group;
  wheels: THREE.Object3D[];
  hands: [THREE.Group, THREE.Group];
  cockpitKnee?: THREE.Group;
  riderRig: RiderRig;
  riderGroup: THREE.Group;
  inner: THREE.Group;
  root: THREE.Group;
  // Authentic Fox Suspension Components
  fox40Stanchions?: THREE.Group;
  fox40Lowers?: THREE.Group;
  foxDHX2Coil?: THREE.Group;
  foxDHX2Shaft?: THREE.Group;
}

/**
 * Clean cockpit view: no stickman or floating limbs
 */
export function createHand(_side: number): THREE.Group {
  return new THREE.Group();
}

/**
 * Clean cockpit view with zero obstructing leg clutter
 */
export function createCockpitKnee(): THREE.Group {
  return new THREE.Group();
}

/**
 * Authentic Fox 40 Dual-Crown Downhill Fork & Fox Factory DHX2 Coil Shock
 */
export function buildProceduralFallbackBike(): {
  bars: THREE.Group;
  frame: THREE.Group;
  wheels: THREE.Object3D[];
  fox40Stanchions: THREE.Group;
  fox40Lowers: THREE.Group;
  foxDHX2Coil: THREE.Group;
  foxDHX2Shaft: THREE.Group;
} {
  const bars = new THREE.Group();
  const frame = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  // Authentic Fox Factory Materials
  const kashimaGoldMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b', // Fox Genuine Kashima Coat
    metalness: 0.92,
    roughness: 0.12,
  });
  const foxOrangeMat = new THREE.MeshStandardMaterial({
    color: '#ea580c', // Signature Fox Factory Racing Orange
    metalness: 0.4,
    roughness: 0.35,
  });
  const stealthBlackMat = new THREE.MeshStandardMaterial({
    color: '#161719', // Matte hard-anodized alloy
    metalness: 0.6,
    roughness: 0.55,
  });
  const goldFrameMat = new THREE.MeshStandardMaterial({
    color: '#c98a28', // Anodized golden-amber / metallic bronze-yellow frame from reference
    metalness: 0.82,
    roughness: 0.28,
  });
  const blackTireMat = new THREE.MeshStandardMaterial({
    color: '#121314', // Deep matte downhill casing rubber
    roughness: 0.95,
  });
  const blueDialMat = new THREE.MeshStandardMaterial({
    color: '#2563eb', // Anodized blue compression dial
    metalness: 0.85,
    roughness: 0.25,
  });

  // Handlebars (35mm clamp, 800mm downhill bars - clean cockpit without clutter)
  const barMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.78, 14), stealthBlackMat);
  barMesh.rotation.set(0, 0, Math.PI / 2);
  bars.add(barMesh);

  // Direct-Mount Downhill Stem
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.035, 0.05), stealthBlackMat);
  stem.position.set(0, -0.015, 0.015);
  bars.add(stem);

  // Ergonomic MTB Grips and Hydraulic Brake Levers mounted directly to the handlebars
  const leverMat = new THREE.MeshStandardMaterial({
    color: '#2a2c32',
    metalness: 0.85,
    roughness: 0.25,
  });
  for (const s of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.12, 12), stealthBlackMat);
    grip.rotation.set(0, 0, Math.PI / 2);
    grip.position.set(s * 0.32, 0, 0);
    bars.add(grip);

    const brakePerch = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.03), leverMat);
    brakePerch.position.set(s * 0.24, 0, -0.022);
    bars.add(brakePerch);

    const brakeLever = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.010, 0.075), leverMat);
    brakeLever.position.set(s * 0.235, 0, -0.060);
    brakeLever.rotation.y = s * 0.22;
    bars.add(brakeLever);
  }

  // Lower Triple Clamp Crown (just above head tube)
  const lowerCrown = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.075), stealthBlackMat);
  lowerCrown.position.set(0, -0.15, -0.038);
  lowerCrown.rotation.set(0.4, 0, 0);
  bars.add(lowerCrown);

  // Fox 40 Kashima Stanchions (40mm diameter gold upper tubes)
  const fox40Stanchions = new THREE.Group();
  for (const s of [-0.088, 0.088]) {
    const stanchion = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 16), kashimaGoldMat);
    stanchion.position.set(s, -0.22, -0.13);
    stanchion.rotation.set(0.4, 0, 0);
    stanchion.castShadow = true;
    fox40Stanchions.add(stanchion);
  }
  bars.add(fox40Stanchions);

  // Fox 40 Lower Casting Assembly
  const fox40Lowers = new THREE.Group();
  for (const s of [-0.088, 0.088]) {
    // 48mm outer lower leg casting
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.42, 14), stealthBlackMat);
    leg.position.set(s, -0.48, -0.24);
    leg.rotation.set(0.4, 0, 0);
    leg.castShadow = true;
    fox40Lowers.add(leg);

    // Fox 40 Factory Decal badge on lower leg
    const decal = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, 0.049), foxOrangeMat);
    decal.position.set(s * 1.08, -0.46, -0.23);
    decal.rotation.set(0.4, 0, 0);
    fox40Lowers.add(decal);
  }

  // Signature Fox 40 Arch Bridge connecting the lowers over the front wheel
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 8, 16, Math.PI), stealthBlackMat);
  arch.position.set(0, -0.32, -0.17);
  arch.rotation.set(Math.PI / 2 + 0.4, 0, 0);
  fox40Lowers.add(arch);

  // Front MarshGuard mudguard / fender
  const fender = new THREE.Mesh(
    new THREE.CylinderGeometry(WHEEL_RADIUS + 0.015, WHEEL_RADIUS + 0.015, 0.085, 14, 1, true, -Math.PI * 0.4, Math.PI * 0.8),
    stealthBlackMat
  );
  fender.rotation.set(0, 0, Math.PI / 2);
  fender.position.set(0, -0.34, -0.32);
  fox40Lowers.add(fender);

  bars.add(fox40Lowers);

  // ==========================================
  // 2. DOWNHILL FRAME TUBES (GOLDEN-BRONZE FINISH)
  // ==========================================
  const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.58, 8), goldFrameMat);
  topTube.position.set(0, -0.15, 0.16);
  topTube.rotation.set(Math.PI / 2, 0, 0);
  frame.add(topTube);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.78, 8), goldFrameMat);
  downTube.position.set(0, -0.45, 0.09);
  downTube.rotation.set(0.55, 0, 0);
  frame.add(downTube);

  const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.62, 8), goldFrameMat);
  seatTube.position.set(0, -0.46, 0.36);
  seatTube.rotation.set(-0.25, 0, 0);
  frame.add(seatTube);

  // Rocker Linkage
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.024, 0.18), stealthBlackMat);
  rocker.position.set(0, -0.22, 0.32);
  rocker.rotation.set(0.3, 0, 0);
  frame.add(rocker);

  // ==========================================
  // 3. FOX FACTORY DHX2 COIL REAR SHOCK
  // ==========================================
  const shockGroup = new THREE.Group();
  shockGroup.position.set(0, -0.34, 0.23);
  shockGroup.rotation.set(-0.45, 0, 0);

  // Kashima Damper Body & Inner Shaft
  const foxDHX2Shaft = new THREE.Group();
  const shockShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.22, 12), kashimaGoldMat);
  foxDHX2Shaft.add(shockShaft);
  shockGroup.add(foxDHX2Shaft);

  // Fox Factory SLS Coil Spring in vivid Fox Orange
  const foxDHX2Coil = new THREE.Group();
  const coilTurns = 6;
  for (let c = 0; c < coilTurns; c++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.007, 8, 16), foxOrangeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.065 + (c / (coilTurns - 1)) * 0.13;
    foxDHX2Coil.add(ring);
  }
  shockGroup.add(foxDHX2Coil);

  // Piggyback External Reservoir with HSC/LSC Adjusters
  const reservoir = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 12), stealthBlackMat);
  reservoir.position.set(0, 0.045, 0.036);
  shockGroup.add(reservoir);

  // Blue & Orange Anodized Dial Caps
  const shockBlueDial = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10), blueDialMat);
  shockBlueDial.position.set(-0.012, 0.1, 0.036);
  shockGroup.add(shockBlueDial);

  const orangeDial = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 10), foxOrangeMat);
  orangeDial.position.set(0.012, 0.1, 0.036);
  shockGroup.add(orangeDial);

  frame.add(shockGroup);

  // Downhill Saddle
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.23), stealthBlackMat);
  saddle.position.set(0, -0.15, 0.44);
  saddle.rotation.set(-0.1, 0, 0);
  frame.add(saddle);

  // Wheels with Deep Black Downhill Tires
  const makeWheel = (zPos: number, parent: THREE.Group) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, -0.77, zPos);

    const tire = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS, 0.044, 14, 30), blackTireMat);
    tire.rotation.set(0, Math.PI / 2, 0);
    wheelGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_RADIUS - 0.038, 0.014, 6, 24), stealthBlackMat);
    rim.rotation.set(0, Math.PI / 2, 0);
    wheelGroup.add(rim);

    wheels.push(wheelGroup);
    parent.add(wheelGroup);
  };

  makeWheel(-0.45, bars); // Front Wheel mounted strictly in bars assembly
  makeWheel(0.85, frame);  // Rear Wheel mounted strictly in frame assembly

  return { bars, frame, wheels, fox40Stanchions, fox40Lowers, foxDHX2Coil, foxDHX2Shaft };
}

export class BikeModel {
  public rig: BikeRig;
  private loader = new GLTFLoader();

  constructor() {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    root.add(inner);

    // Hands mounted directly to inner at ±HALF_BAR_WIDTH
    const handLeft = new THREE.Group();
    handLeft.position.set(-HALF_BAR_WIDTH, 0, 0);
    handLeft.add(createHand(-1));

    const handRight = new THREE.Group();
    handRight.position.set(HALF_BAR_WIDTH, 0, 0);
    handRight.add(createHand(1));

    inner.add(handLeft);
    inner.add(handRight);

    // Cockpit knee visible in 1st person bottom-right corner as in reference image
    const cockpitKnee = createCockpitKnee();
    inner.add(cockpitKnee);

    // Initial procedural bike with authentic Fox 40 and Fox DHX2
    const fallback = buildProceduralFallbackBike();
    inner.add(fallback.bars);
    inner.add(fallback.frame);

    // Add Freeride Rider
    const rider = createRiderFigure();
    inner.add(rider.group);

    this.rig = {
      bars: fallback.bars,
      frame: fallback.frame,
      wheels: fallback.wheels,
      hands: [handLeft, handRight],
      cockpitKnee,
      riderRig: rider.rig,
      riderGroup: rider.group,
      inner,
      root,
      fox40Stanchions: fallback.fox40Stanchions,
      fox40Lowers: fallback.fox40Lowers,
      foxDHX2Coil: fallback.foxDHX2Coil,
      foxDHX2Shaft: fallback.foxDHX2Shaft,
    };

    // Load authentic YT-Tues GLTF model with DracoLoader
    this.loadGLTF();
  }

  private loadGLTF() {
    try {
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('/draco/');
      this.loader.setDRACOLoader(dracoLoader);
    } catch (e) {
      console.warn('Draco setup:', e);
    }

    this.loader.load(
      BIKE_MODEL_URL,
      (gltf) => {
        try {
          const barsGroup = new THREE.Group();
          const frameGroup = new THREE.Group();

          // Authentic bike materials requested:
          // 1. Black tires (matte downhill rubber)
          const blackTireMat = new THREE.MeshStandardMaterial({
            color: '#121314',
            roughness: 0.95,
            metalness: 0.05,
          });
          // 2. Fox Kashima Gold stanchions
          const kashimaGoldMat = new THREE.MeshStandardMaterial({
            color: '#f59e0b',
            metalness: 0.92,
            roughness: 0.12,
          });
          // 3. Fox Factory Racing Orange for SLS coil & accents
          const foxOrangeMat = new THREE.MeshStandardMaterial({
            color: '#ea580c',
            metalness: 0.4,
            roughness: 0.35,
          });
          // 4. Dark gloss finish for frame
          const glossyMat = new THREE.MeshStandardMaterial({
            color: '#141416',
            roughness: 0.38,
            metalness: 0.55,
          });
          // 5. Matte alloy for components
          const matteMat = new THREE.MeshStandardMaterial({
            color: '#1e2024',
            roughness: 0.72,
            metalness: 0.35,
          });

          // Single pivot groups for front and rear wheels
          const pivotF = new THREE.Group();
          const pivotR = new THREE.Group();
          pivotF.position.set(0, -0.719, -0.374);
          pivotR.position.set(0, -0.720, 0.899);

          const clonedScene = gltf.scene.clone(true);
          clonedScene.updateMatrixWorld(true);

          clonedScene.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh || /line_geometry/i.test(mesh.name) || /line_geometry/i.test(mesh.parent?.name ?? '')) {
              return;
            }

            const clonedMesh = mesh.clone();
            clonedMesh.matrixWorld.decompose(clonedMesh.position, clonedMesh.quaternion, clonedMesh.scale);
            clonedMesh.castShadow = true;

            const parentName = (mesh.parent && mesh.parent !== clonedScene ? mesh.parent.name : mesh.name) || mesh.name;
            const matName = (clonedMesh.material as THREE.Material)?.name ?? '';
            const fullName = `${parentName} ${mesh.name}`;

            // Apply custom Fox Factory materials
            if (/Tire/i.test(matName) || /Tires/i.test(fullName)) {
              clonedMesh.material = blackTireMat;
            } else if (/Kashima/i.test(matName) || /Stanchion/i.test(fullName)) {
              clonedMesh.material = kashimaGoldMat;
            } else if (/Coil|Spring/i.test(fullName) || /Coil/i.test(matName)) {
              clonedMesh.material = foxOrangeMat;
            } else if (/^(Frame|Frame_Guards|Details_Glossy)$/i.test(matName)) {
              clonedMesh.material = glossyMat;
            } else {
              clonedMesh.material = matteMat;
            }

            // Wheel F assignment
            if (/Wheel_F/i.test(fullName)) {
              const wheelCenter = new THREE.Vector3(0, 0.361, -0.644);
              clonedMesh.position.sub(wheelCenter);
              pivotF.add(clonedMesh);
              return;
            }

            // Wheel R assignment
            if (/Wheel_R/i.test(fullName)) {
              const wheelCenter = new THREE.Vector3(0, 0.360, 0.629);
              clonedMesh.position.sub(wheelCenter);
              pivotR.add(clonedMesh);
              return;
            }

            // Steerer / Bars assembly (Handlebars, Stem, Fox 40 Forks)
            clonedMesh.position.sub(QS);
            if (FORK_FILTER.test(fullName) || FORK_FILTER.test(mesh.name)) {
              barsGroup.add(clonedMesh);
            } else {
              frameGroup.add(clonedMesh);
            }
          });

          barsGroup.add(pivotF);
          frameGroup.add(pivotR);

          this.rig.inner.remove(this.rig.bars);
          this.rig.inner.remove(this.rig.frame);

          this.rig.bars = barsGroup;
          this.rig.frame = frameGroup;
          this.rig.wheels = [pivotF, pivotR];

          this.rig.inner.add(barsGroup);
          this.rig.inner.add(frameGroup);
        } catch (err) {
          console.warn('GLTF parse note:', err);
        }
      },
      undefined,
      (err) => {
        console.warn('GLTF load note:', err);
      }
    );
  }

  public updateAnimation(
    speed: number,
    lean: number,
    isPedaling: boolean,
    pedalAngle: number,
    trick: { id: string; t: number; dur: number } | null,
    isFirstPerson: boolean,
    suspensionFork: number = 0.22,
    suspensionShock: number = 0.25,
    isBraking: boolean = false,
    crashed: boolean = false
  ) {
    // 1. Dynamic Fox 40 Fork Compression Animation (203mm hydraulic stroke)
    if (this.rig.fox40Stanchions) {
      const forkCompress = (suspensionFork - 0.22) * 0.14; // displacement in meters
      this.rig.fox40Stanchions.position.set(
        0,
        -forkCompress * Math.cos(0.4),
        -forkCompress * Math.sin(0.4)
      );
    }

    // 2. Dynamic Fox DHX2 Coil Compression Animation
    if (this.rig.foxDHX2Coil) {
      const coilCompress = Math.max(0.65, Math.min(1.15, 1 - (suspensionShock - 0.25) * 0.4));
      this.rig.foxDHX2Coil.scale.set(1, coilCompress, 1);
    }
    if (this.rig.foxDHX2Shaft) {
      const shaftSlide = (suspensionShock - 0.25) * 0.05;
      this.rig.foxDHX2Shaft.position.set(0, -shaftSlide, 0);
    }

    // 3. Update Rider Figure IK Clamping & Biomechanics
    updateRiderAnimation(
      this.rig.riderRig,
      pedalAngle,
      isPedaling,
      speed,
      lean,
      trick,
      isFirstPerson,
      suspensionFork,
      suspensionShock,
      isBraking,
      crashed
    );

    // 4. Update Cockpit Knee in 1st Person POV (lower-right corner as seen in reference image)
    if (this.rig.cockpitKnee) {
      this.rig.cockpitKnee.visible = isFirstPerson;
      if (isFirstPerson) {
        const kneePedalBob = Math.sin(pedalAngle) * 0.022;
        const kneeShockDrop = (suspensionShock - 0.25) * 0.035;
        this.rig.cockpitKnee.position.set(0.24, -0.18 + kneePedalBob - kneeShockDrop, 0.22);
      }
    }
  }
}
