/**
 * Rider Rig (Clean Ghost / Solo Bike Mode)
 * The rider / stickman figure is completely removed as requested.
 * Safe dummy rig structure preserved to maintain full API compatibility.
 */

import * as THREE from 'three';

export interface RiderRig {
  root: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  helmet: THREE.Group;
  leftArm: {
    upper: THREE.Group;
    forearm: THREE.Group;
    hand: THREE.Group;
  };
  rightArm: {
    upper: THREE.Group;
    forearm: THREE.Group;
    hand: THREE.Group;
  };
  leftLeg: {
    thigh: THREE.Group;
    shin: THREE.Group;
    foot: THREE.Group;
  };
  rightLeg: {
    thigh: THREE.Group;
    shin: THREE.Group;
    foot: THREE.Group;
  };
}

/**
 * Returns an empty rider group with zero meshes (stickman completely removed)
 */
export function createRiderFigure(): { rig: RiderRig; group: THREE.Group } {
  const group = new THREE.Group();
  group.visible = false;

  const hips = new THREE.Group();
  const torso = new THREE.Group();
  const head = new THREE.Group();
  const helmet = new THREE.Group();

  const createDummyLimb = () => ({
    upper: new THREE.Group(),
    forearm: new THREE.Group(),
    hand: new THREE.Group(),
  });

  const createDummyLeg = () => ({
    thigh: new THREE.Group(),
    shin: new THREE.Group(),
    foot: new THREE.Group(),
  });

  const rig: RiderRig = {
    root: hips,
    hips,
    torso,
    head,
    helmet,
    leftArm: createDummyLimb(),
    rightArm: createDummyLimb(),
    leftLeg: createDummyLeg(),
    rightLeg: createDummyLeg(),
  };

  return { rig, group };
}

/**
 * No-op animation updater when rider figure is removed
 */
export function updateRiderAnimation(
  rig: RiderRig,
  _pedalAngle: number,
  _isPedaling: boolean,
  _speed: number,
  _lean: number,
  _activeTrick: { id: string; t: number; dur: number } | null,
  _isFirstPerson: boolean,
  _suspensionFork: number = 0.22,
  _suspensionShock: number = 0.25,
  _isBraking: boolean = false,
  _crashed: boolean = false
) {
  if (rig.root) rig.root.visible = false;
}
