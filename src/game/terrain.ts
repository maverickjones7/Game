/**
 * Terrain Rider - 3D Mountain Bike Park World
 * Features:
 * - 4 physical, interconnected downhill trails rendered simultaneously across the mountain
 * - Summit Trailhead Plaza with 4 dedicated trail runways leading through all 4 gates
 * - Interconnected junction forks and crossover bridges connecting the tracks
 * - 3D Rock Gardens, Freeride Drops, Kickers, Bridges, and Base Finish Arena
 */

import * as THREE from 'three';
import {
  TOTAL_TRAIL_LENGTH,
  TRAIL_HALF_WIDTH,
  BRIDGE_HALF_WIDTH,
  FOREST_TREES,
  TRAILHEAD_SPAWN_Z,
  TRAILHEAD_GATE_Z,
  TRAILHEAD_GATES,
  BIKE_PARK_TRACKS,
  getTrackHalfWidth,
  TRAIL_FORKS,
  isZDistInForkZone,
  getForkXBounds,
  getTrackCenterlineX,
  getTrailCenterlineX,
  getTrailElevation,
  getTerrainHeight,
  getSurfaceHeight,
  getBridgeDepression,
  getBridgeDeckOffset,
  getFeatureAtIndex,
  getBermHeight,
  getBermSide,
  getTrailCurvature,
  getActiveCourse,
  getSectionAtDist,
  getBiome,
} from './constants';

function createProceduralTexture(
  bgColor: string,
  speckles: string[],
  count: number,
  repeat: [number, number],
  radius: number = 3
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < count; i++) {
    ctx.fillStyle = speckles[i % speckles.length];
    ctx.globalAlpha = 0.2 + Math.random() * 0.5;
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * 256,
      Math.random() * 256,
      Math.random() * radius + 0.5,
      Math.random() * radius * 0.6 + 0.5,
      Math.random() * 3,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createRealisticDirtTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, '#a5653d');
  grad.addColorStop(0.18, '#8c4f2b');
  grad.addColorStop(0.36, '#64341b');
  grad.addColorStop(0.5, '#4f2812');
  grad.addColorStop(0.64, '#64341b');
  grad.addColorStop(0.82, '#8c4f2b');
  grad.addColorStop(1.0, '#a5653d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 450; i++) {
    const y = Math.random() * 512;
    const len = 35 + Math.random() * 140;
    const x = Math.random() * 512;
    const distFromCenter = Math.abs(x - 256) / 256;
    ctx.strokeStyle =
      distFromCenter < 0.35
        ? 'rgba(32, 16, 8, 0.15)'
        : 'rgba(195, 135, 95, 0.1)';
    ctx.lineWidth = 1 + Math.random() * 2.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3, (y + len) % 512);
    ctx.stroke();
  }

  // Repeating knobby tire tread marks
  ctx.fillStyle = 'rgba(25, 12, 5, 0.28)';
  for (let y = 0; y < 512; y += 14) {
    ctx.fillRect(218 + Math.sin(y * 0.04) * 3, y, 15, 4);
    ctx.fillRect(238 + Math.sin(y * 0.04) * 3, y + 6, 11, 4);
    ctx.fillRect(263 + Math.cos(y * 0.04) * 3, y + 6, 11, 4);
    ctx.fillRect(279 + Math.cos(y * 0.04) * 3, y, 15, 4);
  }

  // Embedded pebbles
  const pebbleColors = ['#696765', '#8a8885', '#555351', '#a0785c', '#b89072'];
  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const distFromCenter = Math.abs(x - 256) / 256;
    if (distFromCenter < 0.22 && Math.random() > 0.3) continue;

    const r = 0.8 + Math.random() * 3.4;
    const col = pebbleColors[Math.floor(Math.random() * pebbleColors.length)];

    ctx.fillStyle = 'rgba(12, 6, 2, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 1.2, r * 1.1, r * 0.75, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.78, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createRealisticDirtBumpMap(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#868686');
  grad.addColorStop(0.35, '#828282');
  grad.addColorStop(0.5, '#727272');
  grad.addColorStop(0.65, '#828282');
  grad.addColorStop(1, '#868686');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 850; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 3.5;
    const brightness = 150 + Math.floor(Math.random() * 80);
    ctx.fillStyle = `rgb(${brightness},${brightness},${brightness})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(60, 60, 60, 0.38)';
    ctx.beginPath();
    ctx.arc(x + 1.2, y + 1.2, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 1);
  return texture;
}

export function createWoodTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = `hsl(28, ${42 + (i % 3) * 7}%, ${36 + ((i * 7) % 5) * 3}%)`;
    ctx.fillRect(0, i * 32, 256, 30);

    ctx.fillStyle = 'rgba(45, 25, 10, 0.2)';
    for (let g = 0; g < 4; g++) {
      ctx.fillRect(0, i * 32 + 5 + g * 6, 256, 1.5);
    }

    ctx.fillStyle = 'rgba(30, 20, 15, 0.7)';
    ctx.fillRect(14, i * 32 + 13, 3, 3);
    ctx.fillRect(238, i * 32 + 13, 3, 3);

    ctx.fillStyle = 'rgba(25, 12, 5, 0.75)';
    ctx.fillRect(0, i * 32 + 30, 256, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createGateBannerTexture(
  title: string,
  subtitle: string,
  symbol: string,
  symbolBg: string,
  symbolColor: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3a2516';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = symbolBg;
  ctx.beginPath();
  ctx.arc(60, 64, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = symbolColor;
  ctx.font = 'bold 36px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 60, 65);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px "Bebas Neue", sans-serif, Impact';
  ctx.textAlign = 'left';
  ctx.fillText(title.toUpperCase(), 124, 52);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 18px "Barlow", sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 126, 92);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createTrailMapTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  // Highland park deep pine green background
  ctx.fillStyle = '#1e2c20';
  ctx.fillRect(0, 0, 512, 340);

  // Header band
  ctx.fillStyle = '#152017';
  ctx.fillRect(0, 0, 512, 58);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 22px "Bebas Neue", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HIGHLAND MOUNTAIN BIKE PARK — TRAIL NETWORK MAP', 256, 36);

  // Topographic contour lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  for (let y = 68; y < 330; y += 20) {
    ctx.beginPath();
    ctx.moveTo(15, y);
    ctx.bezierCurveTo(140, y + 10, 360, y - 10, 495, y);
    ctx.stroke();
  }

  // 1. Cat's Paw Flow (emerald green - easy left)
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 6.0;
  ctx.beginPath();
  ctx.moveTo(70, 72);
  ctx.bezierCurveTo(45, 140, 110, 220, 150, 305);
  ctx.stroke();

  // 2. Fancy Feast (cyan - mild progression)
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 5.0;
  ctx.beginPath();
  ctx.moveTo(140, 72);
  ctx.bezierCurveTo(120, 140, 175, 215, 195, 305);
  ctx.stroke();

  // 3. Hellion Premier Jump Line (blue/black)
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(215, 72);
  ctx.bezierCurveTo(190, 150, 270, 220, 240, 305);
  ctx.stroke();

  // 4. Freebird Flow Jumps (purple)
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(295, 72);
  ctx.bezierCurveTo(320, 145, 275, 220, 280, 305);
  ctx.stroke();

  // 5. Maiden Technical Downhill (amber)
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(370, 72);
  ctx.bezierCurveTo(395, 150, 340, 230, 325, 305);
  ctx.stroke();

  // 6. Tombstone Freeride (red - far right)
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(445, 72);
  ctx.bezierCurveTo(470, 160, 410, 240, 365, 305);
  ctx.stroke();

  // Crossover lines
  ctx.strokeStyle = '#e2e8f0';
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(60, 175);
  ctx.lineTo(455, 175);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CENTRAL JUNCTION FORK', 256, 168);
  ctx.fillText('HTC LOWER BASIN & BASE LODGE', 256, 324);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createChevronSignTexture(dir: 'left' | 'right'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // High-visibility safety yellow background
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);

  // Black directional chevrons
  ctx.fillStyle = '#18181b';
  const chevronCount = 3;
  const w = 42;
  const h = 76;
  const yCenter = 64;

  for (let i = 0; i < chevronCount; i++) {
    const xBase = 38 + i * 64;
    ctx.beginPath();
    if (dir === 'right') {
      ctx.moveTo(xBase, yCenter - h / 2);
      ctx.lineTo(xBase + w, yCenter);
      ctx.lineTo(xBase, yCenter + h / 2);
      ctx.lineTo(xBase + 16, yCenter + h / 2);
      ctx.lineTo(xBase + w + 16, yCenter);
      ctx.lineTo(xBase + 16, yCenter - h / 2);
    } else {
      ctx.moveTo(xBase + w, yCenter - h / 2);
      ctx.lineTo(xBase, yCenter);
      ctx.lineTo(xBase + w, yCenter + h / 2);
      ctx.lineTo(xBase + w - 16, yCenter + h / 2);
      ctx.lineTo(xBase - 16, yCenter);
      ctx.lineTo(xBase + w - 16, yCenter - h / 2);
    }
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createForkPortalBannerTexture(
  forkName: string,
  leftLabel: string | null,
  currentLabel: string,
  rightLabel: string | null
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#182026';
  ctx.fillRect(0, 0, 640, 160);

  // High-visibility amber border & header stripe
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 632, 152);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(8, 8, 624, 46);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 28px "Bebas Neue", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`◀  TRAIL FORK: ${forkName.toUpperCase()}  ▶`, 320, 32);

  // Left / Straight / Right labels
  ctx.font = 'bold 22px "Bebas Neue", Impact, sans-serif';
  ctx.fillStyle = leftLabel ? '#fbbf24' : '#64748b';
  ctx.textAlign = 'left';
  ctx.fillText(leftLabel ? `◀ ${leftLabel}` : '◀ OUTER EDGE', 24, 92);

  ctx.fillStyle = '#34d399';
  ctx.textAlign = 'center';
  ctx.fillText(`▼ ${currentLabel} ▼`, 320, 92);

  ctx.fillStyle = rightLabel ? '#fbbf24' : '#64748b';
  ctx.textAlign = 'right';
  ctx.fillText(rightLabel ? `${rightLabel} ▶` : 'OUTER EDGE ▶', 616, 92);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WIDE CROSSOVER APRON — STEER LEFT OR RIGHT TO SWITCH TRAILS', 320, 134);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createForkWarningSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 160);

  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 8;
  ctx.strokeRect(5, 5, 246, 150);

  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 34px "Bebas Neue", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TRAIL FORK', 128, 44);
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText('◀  ▲  ▶', 128, 92);
  ctx.font = 'bold 22px "Bebas Neue", Impact, sans-serif';
  ctx.fillText('AHEAD 45M', 128, 132);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export class WorldTerrain {
  public group = new THREE.Group();
  public mountainGroup = new THREE.Group();
  private disposables: { dispose: () => void }[] = [];

  constructor() {
    this.buildTerrain();
    this.buildSummitPlazaSurfacing();
    this.buildAllTrailRibbons();
    this.buildSummitTrailheadPlaza();
    this.buildTrailheadGatePortals();
    this.buildInterconnectedJunctions();
    this.buildRockGardens();
    this.buildDrops();
    this.buildKickers();
    this.buildBridges();
    this.buildSwitchbackCribWalls();
    this.buildSwitchbackChevronSigns();
    this.buildWaterBars();
    this.buildTrailsideDetail();
    this.buildFinishLineArena();
    this.buildDistantMountains();
    this.buildForest();
  }

  private buildTerrain() {
    const grassTex = createProceduralTexture(
      '#5a9e36',
      ['#46872c', '#75b844', '#3c7525', '#8fc455', '#4d7532'],
      3000,
      [1, 1],
      4.2
    );
    this.disposables.push(grassTex);

    const GRID_WIDTH = 250;
    const STEP = 1.8; // Higher resolution prevents polygon facet sag across steep switchbacks
    const cols = Math.ceil(GRID_WIDTH / STEP);
    const rows = Math.ceil((TOTAL_TRAIL_LENGTH + 120) / STEP);

    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const tempColor = new THREE.Color();

    for (let r = 0; r <= rows; r++) {
      const zDist = -30 + r * STEP;

      for (let c = 0; c <= cols; c++) {
        const x = -GRID_WIDTH / 2 + c * STEP;
        let y = getTerrainHeight(x, -zDist);

        // SUBGRADE TRAIL CORRIDOR TRENCHING:
        // Automatically lowers ground vertices beneath and flanking all 6 downhill tracks
        // and junction crossovers, eliminating any triangle chord sag or grass popping through!
        if (zDist > TRAILHEAD_GATE_Z - 4 && zDist < TOTAL_TRAIL_LENGTH + 35) {
          let bestNormDist = 999;
          for (let ti = 0; ti < BIKE_PARK_TRACKS.length; ti++) {
            const trackCfg = BIKE_PARK_TRACKS[ti];
            const tx = getTrackCenterlineX(trackCfg.index, zDist);
            const corridorHalfW = trackCfg.halfWidth + 1.25;
            const norm = Math.abs(x - tx) / corridorHalfW;
            if (norm < bestNormDist) bestNormDist = norm;
          }

          // Also check widened trail fork crossover aprons
          if (isZDistInForkZone(zDist, 10)) {
            const [fxMin, fxMax] = getForkXBounds(zDist, 8);
            if (x >= fxMin && x <= fxMax) {
              bestNormDist = 0;
            }
          }

          if (bestNormDist < 1) {
            const trenchDip = (1 - bestNormDist * bestNormDist) * 0.22;
            y -= (0.09 + trenchDip);
          } else {
            y -= 0.04;
          }
        } else if (zDist <= TRAILHEAD_GATE_Z) {
          // Summit plaza hub: keep terrain cleanly beneath the staging dirt apron
          y -= 0.06;
        } else {
          y -= 0.04;
        }

        positions.push(x, y, -zDist);
        uvs.push(x / 6, zDist / 6);

        const shade = 0.85 + 0.25 * Math.sin(x * 0.13 + zDist * 0.07) * Math.sin(zDist * 0.03);
        const isSnow = Math.floor(Math.max(0, zDist) / 450) % 2 === 1;

        if (isSnow) {
          tempColor.setRGB(0.92 * shade, 0.94 * shade, 0.98 * shade);
        } else {
          tempColor.setRGB(shade, shade, shade * 0.9);
        }

        colors.push(tempColor.r, tempColor.g, tempColor.b);
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p1 = r * (cols + 1) + c;
        const p2 = p1 + cols + 1;
        indices.push(p1, p1 + 1, p2, p1 + 1, p2 + 1, p2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: grassTex,
      vertexColors: true,
      roughness: 1,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(geo, mat);
  }

  /**
   * Dedicated Summit Trailhead Staging Apron:
   * Smooth organic gravel & dirt hub around the summit lodge, kiosk, and spawn area
   * (zDist = -4 to 10, x = -15 to +15).
   */
  private buildSummitPlazaSurfacing() {
    const dirtTex = createRealisticDirtTexture();
    const dirtBumpTex = createRealisticDirtBumpMap();
    this.disposables.push(dirtTex, dirtBumpTex);

    const HUB_X_RADIUS = 118;
    const HUB_Z_RADIUS = 11;
    const HUB_CENTER_Z = 3;
    const STEP = 2.0;
    const cols = Math.ceil((HUB_X_RADIUS * 2) / STEP);
    const rows = Math.ceil((HUB_Z_RADIUS * 2) / STEP);

    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const gridMap: number[][] = [];

    let vertIndex = 0;
    for (let r = 0; r <= rows; r++) {
      gridMap[r] = [];
      const zDist = (HUB_CENTER_Z - HUB_Z_RADIUS) + r * STEP;
      for (let c = 0; c <= cols; c++) {
        const x = -HUB_X_RADIUS + c * STEP;
        const normX = x / HUB_X_RADIUS;
        const normZ = (zDist - HUB_CENTER_Z) / HUB_Z_RADIUS;
        const inside = (normX * normX + normZ * normZ) <= 1.05;

        if (inside) {
          const y = getSurfaceHeight(x, -zDist) + 0.055;
          positions.push(x, y, -zDist);
          uvs.push(x * 0.18, zDist * 0.18);
          gridMap[r][c] = vertIndex++;
        } else {
          gridMap[r][c] = -1;
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p00 = gridMap[r][c];
        const p10 = gridMap[r][c + 1];
        const p01 = gridMap[r + 1][c];
        const p11 = gridMap[r + 1][c + 1];

        if (p00 !== -1 && p10 !== -1 && p01 !== -1) {
          indices.push(p00, p01, p10);
        }
        if (p10 !== -1 && p01 !== -1 && p11 !== -1) {
          indices.push(p10, p01, p11);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: dirtTex,
      bumpMap: dirtBumpTex,
      bumpScale: 0.045,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(geo, mat);
  }

  /**
   * Generates ALL 6 INTERCONNECTED HIGHLAND TRAILS SIMULTANEOUSLY:
   * Every track (Cat's Paw, Fancy Feast, Hellion, Freebird, Maiden DH, Tombstone)
   * starts at zDist = 4 in the staging hub, runs through its gate at zDist = 24,
   * and plunges downhill with zero clipping!
   */
  private buildAllTrailRibbons() {
    const dirtTex = createRealisticDirtTexture();
    const dirtBumpTex = createRealisticDirtBumpMap();
    this.disposables.push(dirtTex, dirtBumpTex);

    const mat = new THREE.MeshStandardMaterial({
      map: dirtTex,
      bumpMap: dirtBumpTex,
      bumpScale: 0.035,
      vertexColors: true,
      roughness: 0.90,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      depthTest: true,
      depthWrite: true,
    });
    this.disposables.push(mat);

    // Build each of the 6 Highland bike park tracks cleanly through and beyond the finish line
    BIKE_PARK_TRACKS.forEach((track) => {
      const startZ = 4.0;
      const lengthSteps = Math.ceil((TOTAL_TRAIL_LENGTH + 35 - startZ) / 0.55);
      const positions: number[] = [];
      const uvs: number[] = [];
      const colors: number[] = [];
      const indices: number[] = [];
      const tempColor = new THREE.Color();

      const widthPoints = 8;

      for (let r = 0; r <= lengthSteps; r++) {
        // Starts at zDist = 4 (staging hub) and runs through gate down to base arena
        const zDist = startZ + r * 0.55;
        const trailX = getTrackCenterlineX(track.index, zDist);
        const bermHeight = getBermHeight(zDist, track.index);
        const isSnow = Math.floor(Math.max(0, zDist) / 450) % 2 === 1;

        const halfW = track.halfWidth + 0.45 + bermHeight * 0.5;

        for (let c = 0; c <= widthPoints; c++) {
          const frac = c / widthPoints;
          const x = trailX - halfW + frac * halfW * 2;

          const centerDist = Math.abs(frac - 0.5) * 2;
          const crown = (1 - centerDist * centerDist) * 0.035;
          // Guaranteed elevation above the terrain trench (+0.09m to +0.13m)
          const y = getTerrainHeight(x, -zDist) + 0.09 + crown;

          positions.push(x, y, -zDist);
          uvs.push(frac, zDist * 0.35);

          if (isSnow) {
            if (centerDist < 0.45) {
              tempColor.setRGB(0.72, 0.68, 0.65);
            } else {
              const snowBlend = (centerDist - 0.45) / 0.55;
              tempColor.setRGB(
                0.72 + snowBlend * 0.22,
                0.68 + snowBlend * 0.25,
                0.65 + snowBlend * 0.3
              );
            }
          } else {
            if (centerDist < 0.35) {
              tempColor.setRGB(0.85, 0.83, 0.8);
            } else if (centerDist < 0.75) {
              tempColor.setRGB(1.0, 0.98, 0.96);
            } else {
              tempColor.setRGB(0.92, 0.9, 0.86);
            }
          }

          colors.push(tempColor.r, tempColor.g, tempColor.b);
        }
      }

      for (let r = 0; r < lengthSteps; r++) {
        for (let c = 0; c < widthPoints; c++) {
          const p1 = r * (widthPoints + 1) + c;
          const p2 = p1 + widthPoints + 1;
          indices.push(p1, p1 + 1, p2, p1 + 1, p2 + 1, p2);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();

      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.disposables.push(geo);
    });

    // Build wide, unmistakable Trail Fork Crossover Aprons across all 6 tracks
    TRAIL_FORKS.forEach((fork) => {
      this.buildForkApron(fork.zStart - 8, fork.zEnd + 8, mat);
    });
  }

  private buildForkApron(startZ: number, endZ: number, mat: THREE.Material) {
    const zSteps = 44;
    const xSteps = 72;
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const tempColor = new THREE.Color();

    for (let r = 0; r <= zSteps; r++) {
      const u = r / zSteps;
      const zDist = startZ + u * (endZ - startZ);
      const [fxMin, fxMax] = getForkXBounds(zDist, 7.5);
      // Taper slightly at the very front & rear edges to flare cleanly into outer tracks
      const edgeFade = Math.sin(u * Math.PI);
      const flare = 0.65 + 0.35 * Math.pow(edgeFade, 0.35);
      const xHalfSpan = ((fxMax - fxMin) * 0.5) * flare + 5.0 * (1 - flare);
      const xMid = (fxMin + fxMax) * 0.5;
      const rowMinX = Math.min(fxMin + 2, xMid - xHalfSpan);
      const rowMaxX = Math.max(fxMax - 2, xMid + xHalfSpan);

      for (let c = 0; c <= xSteps; c++) {
        const frac = c / xSteps;
        const x = rowMinX + frac * (rowMaxX - rowMinX);
        // Subtle crown along the middle of the fork apron so it pops above surrounding grass
        const apronLift = 0.105 + 0.03 * edgeFade;
        const y = getTerrainHeight(x, -zDist) + apronLift;

        positions.push(x, y, -zDist);
        uvs.push(x * 0.16, zDist * 0.25);

        // Distinct lighter golden-ochre packed gravel tone in the fork plaza + subtle amber striping near entry/exit lips
        const isBorderBand = (u > 0.04 && u < 0.09) || (u > 0.91 && u < 0.96);
        if (isBorderBand) {
          tempColor.setRGB(1.18, 0.88, 0.45);
        } else {
          tempColor.setRGB(1.06, 0.96, 0.80);
        }
        colors.push(tempColor.r, tempColor.g, tempColor.b);
      }
    }

    for (let r = 0; r < zSteps; r++) {
      for (let c = 0; c < xSteps; c++) {
        const p1 = r * (xSteps + 1) + c;
        const p2 = p1 + xSteps + 1;
        indices.push(p1, p1 + 1, p2, p1 + 1, p2 + 1, p2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.disposables.push(geo);

    // Painted bright ground chevron arrows between every pair of tracks inside the fork
    const arrowMat = new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#92400e',
      emissiveIntensity: 0.25,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });
    const arrowBarGeo = new THREE.BoxGeometry(2.6, 0.04, 0.48);
    this.disposables.push(arrowMat, arrowBarGeo);

    const zMid = (startZ + endZ) * 0.5;
    for (const zBand of [zMid - 14, zMid, zMid + 14]) {
      for (let ti = 0; ti < BIKE_PARK_TRACKS.length - 1; ti++) {
        const leftTrackX = getTrackCenterlineX(ti, zBand);
        const rightTrackX = getTrackCenterlineX(ti + 1, zBand);
        const gapMidX = (leftTrackX + rightTrackX) * 0.5;
        for (const offsetX of [-8, 0, 8]) {
          const ax = gapMidX + offsetX;
          const ay = getTerrainHeight(ax, -zBand) + 0.15;
          const bar = new THREE.Mesh(arrowBarGeo, arrowMat);
          bar.position.set(ax, ay, -zBand);
          this.group.add(bar);
        }
      }
    }
  }

  private buildSummitTrailheadPlaza() {
    const woodTex = createWoodTexture();
    this.disposables.push(woodTex);

    const timberMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.85,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: '#382314',
      roughness: 0.95,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#524f4b',
      roughness: 0.9,
      flatShading: true,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#2b3a2a',
      roughness: 0.6,
      metalness: 0.3,
    });
    this.disposables.push(timberMat, darkWoodMat, stoneMat, roofMat);

    // 1. Summit Lodge / Patrol Cabin (at x = -19, zWorld = -7)
    const cabinGroup = new THREE.Group();
    cabinGroup.position.set(-19, getSurfaceHeight(-19, -7), -7);

    const foundation = new THREE.Mesh(new THREE.BoxGeometry(7, 0.6, 6), stoneMat);
    foundation.position.set(0, 0.3, 0);
    cabinGroup.add(foundation);

    const walls = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.2, 5.6), timberMat);
    walls.position.set(0, 2.0, 0);
    walls.castShadow = true;
    cabinGroup.add(walls);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.2, 2.0, 4), roofMat);
    roof.position.set(0, 4.4, 0);
    roof.rotation.set(0, Math.PI / 4, 0);
    roof.scale.set(1.1, 1, 1.25);
    roof.castShadow = true;
    cabinGroup.add(roof);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.2, 0.8), stoneMat);
    chimney.position.set(2.2, 3.6, 1.4);
    chimney.castShadow = true;
    cabinGroup.add(chimney);

    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.15, 2.0), roofMat);
    porchRoof.position.set(0, 2.7, -3.2);
    cabinGroup.add(porchRoof);

    for (const sx of [-1.5, 1.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.4, 6), darkWoodMat);
      post.position.set(sx, 1.4, -4.0);
      cabinGroup.add(post);
    }
    this.group.add(cabinGroup);

    // 2. Summit Trail Map Kiosk (at x = 0, zWorld = -3, facing forward towards the 4 gates)
    const mapTex = createTrailMapTexture();
    this.disposables.push(mapTex);
    const mapMat = new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.5 });
    this.disposables.push(mapMat);

    const kioskGroup = new THREE.Group();
    kioskGroup.position.set(0, getSurfaceHeight(0, -3), -3);

    for (const sx of [-1.8, 1.8]) {
      const kPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.24), darkWoodMat);
      kPost.position.set(sx, 1.6, 0);
      kPost.castShadow = true;
      kioskGroup.add(kPost);
    }

    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 0.14), darkWoodMat);
    boardFrame.position.set(0, 2.1, 0);
    kioskGroup.add(boardFrame);

    const mapDisplay = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.3), mapMat);
    mapDisplay.position.set(0, 2.1, -0.08);
    mapDisplay.rotation.set(0, 0, 0); // facing forward down towards -Z
    kioskGroup.add(mapDisplay);

    const awning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 1.2), roofMat);
    awning.position.set(0, 3.4, 0);
    awning.rotation.set(-0.18, 0, 0);
    awning.castShadow = true;
    kioskGroup.add(awning);
    this.group.add(kioskGroup);

    // 3. Wooden Bike Racks
    for (const rx of [-75, -25, 25, 75]) {
      const rackGroup = new THREE.Group();
      rackGroup.position.set(rx, getSurfaceHeight(rx, -5), -5);

      const beam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 0.16), darkWoodMat);
      beam.position.set(0, 1.1, 0);
      beam.castShadow = true;
      rackGroup.add(beam);

      for (const lx of [-1.9, 1.9]) {
        for (const lz of [-0.4, 0.4]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.25, 6), darkWoodMat);
          leg.position.set(lx, 0.6, lz);
          leg.rotation.set(lz > 0 ? 0.35 : -0.35, 0, 0);
          leg.castShadow = true;
          rackGroup.add(leg);
        }
      }
      this.group.add(rackGroup);
    }

    // 4. Split-Rail Rim Fence with clear openings for all 6 trail runways
    const fenceGroup = new THREE.Group();
    const fz = -TRAILHEAD_GATE_Z;
    for (let fx = -120; fx <= 120; fx += 2.8) {
      const isPortal = TRAILHEAD_GATES.some((g) => Math.abs(fx - g.x) < 2.8);
      if (isPortal) continue;

      const fy = getSurfaceHeight(fx, fz);

      const fPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.2, 6), darkWoodMat);
      fPost.position.set(fx, fy + 0.6, fz);
      fPost.castShadow = true;
      fenceGroup.add(fPost);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 0.08), timberMat);
      rail.position.set(fx + 1.4, fy + 0.85, fz);
      fenceGroup.add(rail);

      const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.08, 0.08), timberMat);
      lowerRail.position.set(fx + 1.4, fy + 0.45, fz);
      fenceGroup.add(lowerRail);
    }

    // 5. Approach Lane Divider Fences (between the 6 runways from zWorld = -10 to -22)
    for (const divX of [-80, -40, 0, 40, 80]) {
      for (let pz = -10; pz >= -22; pz -= 3.0) {
        const py = getSurfaceHeight(divX, pz);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.1, 6), darkWoodMat);
        post.position.set(divX, py + 0.55, pz);
        post.castShadow = true;
        fenceGroup.add(post);

        const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.1), timberMat);
        r1.position.set(divX, py + 0.8, pz - 1.5);
        fenceGroup.add(r1);

        const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 3.1), timberMat);
        r2.position.set(divX, py + 0.4, pz - 1.5);
        fenceGroup.add(r2);
      }
    }
    this.group.add(fenceGroup);
  }

  /**
   * 4 Magnificent 3D Wooden Trailhead Archways / Gate Portals
   * Located at the summit rim (zWorld = -24 / zDist = 24)
   * Positioned EXACTLY centered over each track's runway!
   */
  private buildTrailheadGatePortals() {
    const postMat = new THREE.MeshStandardMaterial({ color: '#3d2514', roughness: 0.95 });
    const beamMat = new THREE.MeshStandardMaterial({ color: '#52341d', roughness: 0.9 });
    const lineMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 });
    const gatePoles = new THREE.CylinderGeometry(0.18, 0.22, 4.4, 8);
    const crossBeamGeo = new THREE.BoxGeometry(4.8, 0.4, 0.35);
    const dropLineGeo = new THREE.BoxGeometry(4.2, 0.08, 0.45);
    this.disposables.push(postMat, beamMat, lineMat, gatePoles, crossBeamGeo, dropLineGeo);

    TRAILHEAD_GATES.forEach((gate, idx) => {
      const zRim = -TRAILHEAD_GATE_Z; // -24
      // Positioned exactly at track gateX
      const gx = gate.x;
      const gy = getSurfaceHeight(gx, zRim);

      const gateGroup = new THREE.Group();
      gateGroup.position.set(gx, gy, zRim);

      const leftPost = new THREE.Mesh(gatePoles, postMat);
      leftPost.position.set(-2.2, 2.2, 0);
      leftPost.castShadow = true;
      gateGroup.add(leftPost);

      const rightPost = new THREE.Mesh(gatePoles, postMat);
      rightPost.position.set(2.2, 2.2, 0);
      rightPost.castShadow = true;
      gateGroup.add(rightPost);

      const beam = new THREE.Mesh(crossBeamGeo, beamMat);
      beam.position.set(0, 4.1, 0);
      beam.castShadow = true;
      gateGroup.add(beam);

      let symBg = '#10b981';
      let symCol = '#ffffff';
      if (gate.id.includes('cats-paw') || gate.id.includes('alpine')) symBg = '#10b981';
      if (gate.id.includes('fancy-feast') || gate.id.includes('freedom')) symBg = '#06b6d4';
      if (gate.id.includes('hellion') || gate.id.includes('aline')) symBg = '#3b82f6';
      if (gate.id.includes('freebird') || gate.id.includes('crank')) symBg = '#a855f7';
      if (gate.id.includes('maiden') || gate.id.includes('black-tusk')) symBg = '#f59e0b';
      if (gate.id.includes('tombstone')) symBg = '#ef4444';

      const bannerTex = createGateBannerTexture(
        gate.name,
        gate.level.split('/')[1] || gate.level,
        gate.symbol,
        symBg,
        symCol
      );
      this.disposables.push(bannerTex);

      const bannerMat = new THREE.MeshStandardMaterial({
        map: bannerTex,
        roughness: 0.4,
      });
      this.disposables.push(bannerMat);

      const bannerGeo = new THREE.BoxGeometry(3.8, 0.95, 0.08);
      const bannerMesh = new THREE.Mesh(bannerGeo, bannerMat);
      bannerMesh.position.set(0, 3.4, 0);
      bannerMesh.castShadow = true;
      gateGroup.add(bannerMesh);

      // Start line threshold painted on the trail bed
      const dropLine = new THREE.Mesh(dropLineGeo, lineMat);
      dropLine.position.set(0, 0.05, 0);
      gateGroup.add(dropLine);

      // Flanking trail flags on tall poles
      const flagPoleMat = new THREE.MeshStandardMaterial({ color: '#2b1b11', roughness: 0.9 });
      const flagMat = new THREE.MeshStandardMaterial({ color: symBg, roughness: 0.6, side: THREE.DoubleSide });
      this.disposables.push(flagPoleMat, flagMat);

      for (const side of [-1, 1]) {
        const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 5.2, 6), flagPoleMat);
        flagPole.position.set(side * 2.8, 2.6, 0);
        flagPole.castShadow = true;
        gateGroup.add(flagPole);

        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), flagMat);
        flag.position.set(side * 2.8 + (side > 0 ? 0.6 : -0.6), 4.8, 0);
        flag.castShadow = true;
        gateGroup.add(flag);
      }

      // Guide berm funnels flanking the gate
      const funnelGeo = new THREE.ConeGeometry(0.9, 0.65, 8);
      const funnelMat = new THREE.MeshStandardMaterial({ color: '#8a5229', roughness: 0.95 });
      for (const side of [-1, 1]) {
        const bermMarker = new THREE.Mesh(funnelGeo, funnelMat);
        bermMarker.position.set(side * 2.8, 0.32, -1.5);
        gateGroup.add(bermMarker);
      }
      this.disposables.push(funnelGeo, funnelMat);

      this.group.add(gateGroup);
    });
  }

  private buildInterconnectedJunctions() {
    const woodTex = createWoodTexture();
    const warnTex = createForkWarningSignTexture();
    this.disposables.push(woodTex, warnTex);

    const timberMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.9 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#3e2615', roughness: 0.95 });
    const archBeamMat = new THREE.MeshStandardMaterial({ color: '#2b1b11', roughness: 0.9 });
    const amberBeaconMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#d97706',
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    const warnMat = new THREE.MeshStandardMaterial({ map: warnTex, roughness: 0.4 });
    const flagMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.25,
      roughness: 0.5,
      side: THREE.DoubleSide,
    });

    const archPostGeo = new THREE.CylinderGeometry(0.18, 0.22, 4.9, 8);
    const archBeamGeo = new THREE.BoxGeometry(7.0, 0.42, 0.36);
    const portalBannerGeo = new THREE.BoxGeometry(5.8, 1.35, 0.12);
    const beaconGeo = new THREE.SphereGeometry(0.32, 10, 8);
    const flagPoleGeo = new THREE.CylinderGeometry(0.05, 0.06, 5.6, 6);
    const flagGeo = new THREE.PlaneGeometry(1.5, 0.85);
    const warnPostGeo = new THREE.CylinderGeometry(0.08, 0.09, 2.5, 6);
    const warnBoardGeo = new THREE.BoxGeometry(1.9, 1.2, 0.08);
    const totemPostGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.1, 6);
    const totemArrowGeo = new THREE.BoxGeometry(1.9, 0.4, 0.09);

    this.disposables.push(
      timberMat,
      postMat,
      archBeamMat,
      amberBeaconMat,
      warnMat,
      flagMat,
      archPostGeo,
      archBeamGeo,
      portalBannerGeo,
      beaconGeo,
      flagPoleGeo,
      flagGeo,
      warnPostGeo,
      warnBoardGeo,
      totemPostGeo,
      totemArrowGeo
    );

    TRAIL_FORKS.forEach((fork) => {
      // 1. Place Advance Warning Signs (~45m upstream) & Full Overhead Trail-Fork Portals on ALL 6 TRACKS
      BIKE_PARK_TRACKS.forEach((track, trackIdx) => {
        // Advance Warning Sign at zStart - 45m
        const zWarn = fork.zStart - 45;
        const warnTrackX = getTrackCenterlineX(trackIdx, zWarn);
        for (const side of [-1, 1]) {
          const sx = warnTrackX + side * (track.halfWidth + 2.3);
          const sy = getTerrainHeight(sx, -zWarn);
          const warnGroup = new THREE.Group();
          warnGroup.position.set(sx, sy, -zWarn);

          for (const px of [-0.55, 0.55]) {
            const post = new THREE.Mesh(warnPostGeo, postMat);
            post.position.set(px, 1.25, 0);
            post.castShadow = true;
            warnGroup.add(post);
          }

          const board = new THREE.Mesh(warnBoardGeo, warnMat);
          board.position.set(0, 2.1, 0.04);
          board.castShadow = true;
          warnGroup.add(board);

          const beacon = new THREE.Mesh(beaconGeo, amberBeaconMat);
          beacon.position.set(0, 2.95, 0.04);
          warnGroup.add(beacon);

          this.group.add(warnGroup);
        }

        // Overhead Trail Fork Portal Archway right at the fork entrance (zStart + 1m)
        const zPortal = fork.zStart + 1;
        const px = getTrackCenterlineX(trackIdx, zPortal);
        const py = getTerrainHeight(px, -zPortal);

        const portalGroup = new THREE.Group();
        portalGroup.position.set(px, py, -zPortal);

        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(archPostGeo, archBeamMat);
          post.position.set(side * 3.3, 2.45, 0);
          post.castShadow = true;
          portalGroup.add(post);

          const beacon = new THREE.Mesh(beaconGeo, amberBeaconMat);
          beacon.position.set(side * 3.3, 5.15, 0);
          portalGroup.add(beacon);

          const flagPole = new THREE.Mesh(flagPoleGeo, postMat);
          flagPole.position.set(side * 4.1, 2.8, 0);
          portalGroup.add(flagPole);

          const flag = new THREE.Mesh(flagGeo, flagMat);
          flag.position.set(side * 4.1 + side * 0.75, 5.1, 0);
          portalGroup.add(flag);
        }

        const beam = new THREE.Mesh(archBeamGeo, archBeamMat);
        beam.position.set(0, 4.7, 0);
        beam.castShadow = true;
        portalGroup.add(beam);

        const leftLabel = trackIdx > 0 ? BIKE_PARK_TRACKS[trackIdx - 1].shortName : null;
        const rightLabel = trackIdx < BIKE_PARK_TRACKS.length - 1 ? BIKE_PARK_TRACKS[trackIdx + 1].shortName : null;
        const portalTex = createForkPortalBannerTexture(fork.name, leftLabel, track.shortName, rightLabel);
        const portalMat = new THREE.MeshStandardMaterial({ map: portalTex, roughness: 0.35 });
        this.disposables.push(portalTex, portalMat);

        const banner = new THREE.Mesh(portalBannerGeo, portalMat);
        banner.position.set(0, 3.85, 0);
        banner.castShadow = true;
        portalGroup.add(banner);

        this.group.add(portalGroup);
      });

      // 2. Center-apron directional totems between adjacent tracks (well clear of riding lanes, on the far exit lip)
      for (let ti = 0; ti < BIKE_PARK_TRACKS.length - 1; ti++) {
        const zTotem = fork.zEnd + 4;
        const midX = (getTrackCenterlineX(ti, zTotem) + getTrackCenterlineX(ti + 1, zTotem)) * 0.5;
        const totemY = getTerrainHeight(midX, -zTotem);

        const totemGroup = new THREE.Group();
        totemGroup.position.set(midX, totemY, -zTotem);

        const post = new THREE.Mesh(totemPostGeo, postMat);
        post.position.set(0, 1.55, 0);
        post.castShadow = true;
        totemGroup.add(post);

        const leftArrow = new THREE.Mesh(totemArrowGeo, timberMat);
        leftArrow.position.set(-0.75, 2.6, 0);
        leftArrow.rotation.set(0, 0, 0.12);
        totemGroup.add(leftArrow);

        const rightArrow = new THREE.Mesh(totemArrowGeo, timberMat);
        rightArrow.position.set(0.75, 2.05, 0);
        rightArrow.rotation.set(0, 0, -0.12);
        totemGroup.add(rightArrow);

        const cap = new THREE.Mesh(beaconGeo, amberBeaconMat);
        cap.position.set(0, 3.25, 0);
        totemGroup.add(cap);

        this.group.add(totemGroup);
      }
    });

    // Mid-Mountain Boardwalk Section (at zDist = 1120)
    const zCross = 1120;
    const flyoverGroup = new THREE.Group();
    const plankGeo = new THREE.BoxGeometry(2.6, 0.12, 0.45);
    this.disposables.push(plankGeo);
    for (let dz = -14; dz <= 14; dz += 0.5) {
      const pz = zCross + dz;
      const px = getTrackCenterlineX(1, pz) + Math.sin(dz * 0.2) * 1.5;
      const py = getTrailElevation(pz, 1) + 0.1;

      const pMesh = new THREE.Mesh(plankGeo, timberMat);
      pMesh.position.set(px, py, -pz);
      pMesh.castShadow = true;
      pMesh.receiveShadow = true;
      flyoverGroup.add(pMesh);
    }
    this.group.add(flyoverGroup);
  }

  private buildFinishLineArena() {
    const zFinish = TOTAL_TRAIL_LENGTH;

    const archPostMat = new THREE.MeshStandardMaterial({ color: '#d95325', roughness: 0.4 });
    const archBeamMat = new THREE.MeshStandardMaterial({ color: '#1c2228', roughness: 0.5 });
    const towerGeo = new THREE.BoxGeometry(0.75, 5.4, 0.75);
    const finishBeamGeo = new THREE.BoxGeometry(7.6, 1.15, 0.56);
    const signBoardGeo = new THREE.PlaneGeometry(6.4, 0.96);
    const poleGeo = new THREE.CylinderGeometry(0.05, 0.06, 6.2, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.7 });
    this.disposables.push(archPostMat, archBeamMat, towerGeo, finishBeamGeo, signBoardGeo, poleGeo, poleMat);

    // Shared checkered ground finish line texture
    const stripCanvas = document.createElement('canvas');
    stripCanvas.width = 256;
    stripCanvas.height = 64;
    const sCtx = stripCanvas.getContext('2d')!;
    for (let x = 0; x < 256; x += 32) {
      for (let y = 0; y < 64; y += 32) {
        sCtx.fillStyle = (x + y) % 64 === 0 ? '#ffffff' : '#111827';
        sCtx.fillRect(x, y, 32, 32);
      }
    }
    const stripTex = new THREE.CanvasTexture(stripCanvas);
    stripTex.colorSpace = THREE.SRGBColorSpace;
    const stripGeo = new THREE.PlaneGeometry(TRAIL_HALF_WIDTH * 2 + 1.1, 1.0);
    const stripMat = new THREE.MeshStandardMaterial({
      map: stripTex,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });
    const flagGeo = new THREE.PlaneGeometry(1.35, 0.8);
    const flagMat = new THREE.MeshStandardMaterial({
      map: stripTex,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });
    this.disposables.push(stripTex, stripGeo, stripMat, flagGeo, flagMat);

    // Build a dedicated Finish Line Archway + Checkered Strip on EVERY ONE of the 6 trails
    BIKE_PARK_TRACKS.forEach((track) => {
      const fx = getTrackCenterlineX(track.index, zFinish);
      const nextX = getTrackCenterlineX(track.index, zFinish + 1.0);
      const fy = getSurfaceHeight(fx, -zFinish);
      const rotY = Math.atan2(-(nextX - fx), 1.0);

      const arenaGroup = new THREE.Group();
      arenaGroup.position.set(fx, fy, -zFinish);
      arenaGroup.rotation.set(0, rotY, 0);

      for (const sx of [-3.4, 3.4]) {
        const tower = new THREE.Mesh(towerGeo, archPostMat);
        tower.position.set(sx, 2.7, 0);
        tower.castShadow = true;
        arenaGroup.add(tower);

        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(sx, 3.1, 0);
        arenaGroup.add(pole);

        const flag = new THREE.Mesh(flagGeo, flagMat);
        flag.position.set(sx + (sx > 0 ? 0.68 : -0.68), 5.8, 0);
        arenaGroup.add(flag);
      }

      const finishBeam = new THREE.Mesh(finishBeamGeo, archBeamMat);
      finishBeam.position.set(0, 4.95, 0);
      finishBeam.castShadow = true;
      arenaGroup.add(finishBeam);

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#1c2228';
      ctx.fillRect(0, 0, 512, 128);
      for (let cx = 0; cx < 72; cx += 18) {
        for (let cy = 0; cy < 128; cy += 18) {
          if ((cx + cy) % 36 === 0) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(cx, cy, 18, 18);
            ctx.fillRect(512 - 72 + cx, cy, 18, 18);
          }
        }
      }
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 42px "Bebas Neue", Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ FINISH LINE ★', 256, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px "Bebas Neue", Impact, sans-serif';
      ctx.fillText(`${track.symbol} ${track.shortName}`, 256, 98);

      const finishTex = new THREE.CanvasTexture(canvas);
      finishTex.colorSpace = THREE.SRGBColorSpace;
      const signMat = new THREE.MeshStandardMaterial({ map: finishTex, roughness: 0.3 });
      this.disposables.push(finishTex, signMat);

      const frontSign = new THREE.Mesh(signBoardGeo, signMat);
      frontSign.position.set(0, 4.95, 0.30);
      arenaGroup.add(frontSign);

      const backSign = new THREE.Mesh(signBoardGeo, signMat);
      backSign.position.set(0, 4.95, -0.30);
      backSign.rotation.set(0, Math.PI, 0);
      arenaGroup.add(backSign);

      const lineMesh = new THREE.Mesh(stripGeo, stripMat);
      lineMesh.rotation.set(-Math.PI / 2, 0, 0);
      lineMesh.scale.set((track.halfWidth * 2 + 1.2) / (TRAIL_HALF_WIDTH * 2 + 1.1), 1, 1);
      lineMesh.position.set(0, 0.14, 0);
      arenaGroup.add(lineMesh);

      this.group.add(arenaGroup);
    });
  }

  private buildRockGardens() {
    const totalSegments = Math.floor(TOTAL_TRAIL_LENGTH / 90);
    const rockEntries: Array<{ seg: number; trackIdx: number }> = [];

    for (let trackIdx = 0; trackIdx < BIKE_PARK_TRACKS.length; trackIdx++) {
      for (let seg = 0; seg < totalSegments; seg++) {
        if (isZDistInForkZone(seg * 90 + 72, 14)) continue;
        if (getFeatureAtIndex(seg, trackIdx) === 'rocks') {
          rockEntries.push({ seg, trackIdx });
        }
      }
    }

    if (rockEntries.length === 0) return;

    const rockGeo = new THREE.DodecahedronGeometry(0.85, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: '#656360',
      roughness: 0.92,
      flatShading: true,
    });

    const slabGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.35, 7);
    const slabMat = new THREE.MeshStandardMaterial({
      color: '#55524f',
      roughness: 0.9,
      flatShading: true,
    });

    this.disposables.push(rockGeo, rockMat, slabGeo, slabMat);

    const ROCKS_PER_SECTION = 36;
    const totalRocks = rockEntries.length * ROCKS_PER_SECTION;

    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, totalRocks);
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;

    const slabMesh = new THREE.InstancedMesh(slabGeo, slabMat, totalRocks);
    slabMesh.castShadow = true;
    slabMesh.receiveShadow = true;

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const euler = new THREE.Euler();
    const rockColor = new THREE.Color();

    let rockCount = 0;
    let slabCount = 0;

    let seed = 42;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    rockEntries.forEach(({ seg, trackIdx }) => {
      const zStart = seg * 90 + 64;
      const zEnd = seg * 90 + 86;

      for (let i = 0; i < ROCKS_PER_SECTION; i++) {
        const tFrac = i / ROCKS_PER_SECTION;
        const zDist = zStart + tFrac * (zEnd - zStart) + (rand() - 0.5) * 1.4;
        const trailX = getTrackCenterlineX(trackIdx, zDist);

        // STRICT CLEARANCE: Place rocky granite crags flanking the mountain outside the trail, NEVER on the trail!
        const side = rand() < 0.5 ? -1 : 1;
        const xOffset = side * (getTrackHalfWidth(trackIdx) + 3.6 + rand() * 4.5);
        const x = trailX + xOffset;

        let nearAnyTrack = false;
        for (let k = 0; k < BIKE_PARK_TRACKS.length; k++) {
          if (Math.abs(x - getTrackCenterlineX(k, zDist)) < getTrackHalfWidth(k) + 2.2) {
            nearAnyTrack = true;
            break;
          }
        }
        if (nearAnyTrack) continue;

        const groundY = getTerrainHeight(x, -zDist);

        const isSlab = i % 2 === 0;

        if (isSlab) {
          if (slabCount >= totalRocks) continue;
          const scaleX = 0.7 + rand() * 0.9;
          const scaleY = 0.5 + rand() * 0.5;
          const scaleZ = 0.8 + rand() * 1.0;
          s.set(scaleX, scaleY, scaleZ);

          p.set(x, groundY + scaleY * 0.12, -zDist);
          euler.set((rand() - 0.5) * 0.25 - 0.1, rand() * Math.PI * 2, (rand() - 0.5) * 0.25, 'YXZ');
          q.setFromEuler(euler);

          slabMesh.setMatrixAt(slabCount, m.compose(p, q, s));
          rockColor.setHSL(0.08, 0.08, 0.32 + rand() * 0.14);
          slabMesh.setColorAt(slabCount, rockColor);
          slabCount++;
        } else {
          if (rockCount >= totalRocks) continue;
          const scale = 0.45 + rand() * 0.65;
          s.set(scale * (0.8 + rand() * 0.4), scale * (0.6 + rand() * 0.4), scale * (0.8 + rand() * 0.4));

          p.set(x, groundY + scale * 0.12, -zDist);
          euler.set(rand() * Math.PI, rand() * Math.PI * 2, rand() * Math.PI, 'YXZ');
          q.setFromEuler(euler);

          rockMesh.setMatrixAt(rockCount, m.compose(p, q, s));
          rockColor.setHSL(0.1, 0.06, 0.38 + rand() * 0.16);
          rockMesh.setColorAt(rockCount, rockColor);
          rockCount++;
        }
      }
    });

    rockMesh.count = rockCount;
    slabMesh.count = slabCount;

    rockMesh.instanceMatrix.needsUpdate = true;
    slabMesh.instanceMatrix.needsUpdate = true;
    if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true;
    if (slabMesh.instanceColor) slabMesh.instanceColor.needsUpdate = true;

    this.group.add(rockMesh, slabMesh);
    this.disposables.push(rockMesh, slabMesh);
  }

  private buildDrops() {
    const totalSegments = Math.floor(TOTAL_TRAIL_LENGTH / 90);
    const dropEntries: Array<{ seg: number; trackIdx: number }> = [];

    for (let trackIdx = 0; trackIdx < BIKE_PARK_TRACKS.length; trackIdx++) {
      for (let seg = 0; seg < totalSegments; seg++) {
        if (isZDistInForkZone(seg * 90 + 68, 16)) continue;
        if (getFeatureAtIndex(seg, trackIdx) === 'drop') {
          dropEntries.push({ seg, trackIdx });
        }
      }
    }

    if (dropEntries.length === 0) return;

    const woodTex = createWoodTexture();
    this.disposables.push(woodTex);

    const plankMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.88,
    });
    const logMat = new THREE.MeshStandardMaterial({
      color: '#462e1c',
      roughness: 0.95,
    });
    const lipMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.6,
    });
    this.disposables.push(plankMat, logMat, lipMat);

    const plankGeo = new THREE.BoxGeometry(2.7, 0.12, 0.46);
    const postGeo = new THREE.BoxGeometry(0.18, 1, 0.18);
    const lipGeo = new THREE.BoxGeometry(2.76, 0.16, 0.22);
    this.disposables.push(plankGeo, postGeo, lipGeo);

    dropEntries.forEach(({ seg, trackIdx }) => {
      const zStart = seg * 90 + 58;
      const zLip = seg * 90 + 74;

      for (let zDist = zStart; zDist <= zLip; zDist += 0.5) {
        const x = getTrackCenterlineX(trackIdx, zDist);
        const y = getTrailElevation(zDist, trackIdx) + 0.08;
        const nextX = getTrackCenterlineX(trackIdx, zDist + 0.5);
        const rotY = Math.atan2(-(nextX - x), -0.5) + Math.PI;

        const plank = new THREE.Mesh(plankGeo, plankMat);
        plank.position.set(x, y, -zDist);
        plank.rotation.set(0, rotY, 0);
        plank.castShadow = true;
        plank.receiveShadow = true;
        this.group.add(plank);

        if (Math.round((zDist - zStart) / 0.5) % 4 === 0) {
          for (const side of [-1, 1]) {
            const postX = x + side * 1.15;
            const groundY = getTerrainHeight(postX, -zDist);
            const height = Math.max(0.4, y - groundY);

            const post = new THREE.Mesh(postGeo, logMat);
            post.scale.set(1, height, 1);
            post.position.set(postX, groundY + height / 2, -zDist);
            post.castShadow = true;
            this.group.add(post);
          }
        }
      }

      const lipX = getTrackCenterlineX(trackIdx, zLip);
      const lipY = getTrailElevation(zLip, trackIdx) + 0.1;
      const nextX = getTrackCenterlineX(trackIdx, zLip + 0.5);
      const rotY = Math.atan2(-(nextX - lipX), -0.5) + Math.PI;

      const lip = new THREE.Mesh(lipGeo, lipMat);
      lip.position.set(lipX, lipY, -zLip);
      lip.rotation.set(0, rotY, 0);
      lip.castShadow = true;
      this.group.add(lip);
    });
  }

  private buildKickers() {
    const totalSegments = Math.floor(TOTAL_TRAIL_LENGTH / 90);
    const woodTex = createWoodTexture();
    this.disposables.push(woodTex);

    const plankMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      roughness: 0.85,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#4a2f1c',
      roughness: 0.95,
    });
    const lipMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.5,
    });
    this.disposables.push(plankMat, frameMat, lipMat);

    const slatGeo = new THREE.BoxGeometry(3.1, 0.1, 0.5);
    const frameGeo = new THREE.BoxGeometry(0.18, 1, 1);
    const lipGeo = new THREE.BoxGeometry(3.15, 0.14, 0.2);
    this.disposables.push(slatGeo, frameGeo, lipGeo);

    for (let trackIdx = 0; trackIdx < BIKE_PARK_TRACKS.length; trackIdx++) {
      for (let seg = 1; seg < totalSegments; seg++) {
        if (isZDistInForkZone(seg * 90 + 74, 16)) continue;
        if (getFeatureAtIndex(seg, trackIdx) !== 'kicker') continue;

        const zStart = seg * 90 + 71.0;
        const zEnd = seg * 90 + 77.5;
        const slats = 12;

        for (let i = 0; i < slats; i++) {
          const frac = i / slats;
          const zDist = zStart + frac * (zEnd - zStart);
          const nextZ = zStart + ((i + 1) / slats) * (zEnd - zStart);

          const x = getTrackCenterlineX(trackIdx, zDist);
          const y = getTrailElevation(zDist, trackIdx) + 0.04;
          const nextX = getTrackCenterlineX(trackIdx, nextZ);
          const nextY = getTrailElevation(nextZ, trackIdx) + 0.04;

          const delta = new THREE.Vector3(nextX - x, nextY - y, -(nextZ - zDist));
          const rotY = Math.atan2(-delta.x, -delta.z);
          const rotX = Math.atan2(delta.y, Math.hypot(delta.x, delta.z));

          const slat = new THREE.Mesh(slatGeo, plankMat);
          slat.position.set(x, y, -zDist);
          slat.rotation.set(rotX, rotY, 0, 'YXZ');
          slat.castShadow = true;
          slat.receiveShadow = true;
          this.group.add(slat);

          if (i % 3 === 0 && i > 0) {
            for (const side of [-1, 1]) {
              const legX = x + side * 1.45;
              const groundY = getTerrainHeight(legX, -zDist);
              const legH = Math.max(0.25, y - groundY);

              const leg = new THREE.Mesh(frameGeo, frameMat);
              leg.scale.set(1, legH, 0.18);
              leg.position.set(legX, groundY + legH / 2, -zDist);
              leg.castShadow = true;
              this.group.add(leg);
            }
          }
        }

        const peakX = getTrackCenterlineX(trackIdx, zEnd);
        const peakY = getTrailElevation(zEnd, trackIdx) + 0.05;
        const nextPeakX = getTrackCenterlineX(trackIdx, zEnd + 0.5);
        const lipRotY = Math.atan2(-(nextPeakX - peakX), -0.5) + Math.PI;
        const lip = new THREE.Mesh(lipGeo, lipMat);
        lip.position.set(peakX, peakY, -zEnd);
        lip.rotation.set(0, lipRotY, 0);
        lip.castShadow = true;
        this.group.add(lip);
      }
    }
  }

  private buildBridges() {
    const bridgeColor = '#8a5a32';
    const plankMat = new THREE.MeshStandardMaterial({
      color: bridgeColor,
      roughness: 0.9,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: '#5b3a1f',
      roughness: 1,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#3d7fa6',
      roughness: 0.15,
      metalness: 0.3,
      transparent: true,
      opacity: 0.85,
    });
    this.disposables.push(plankMat, postMat, waterMat);

    const plankGeo = new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2 + 0.2, 0.1, 0.48);
    const postGeo = new THREE.BoxGeometry(0.14, 1, 0.14);
    const railGeo = new THREE.BoxGeometry(0.08, 0.08, 2.3);
    const waterGeo = new THREE.PlaneGeometry(42, 7);
    this.disposables.push(plankGeo, postGeo, railGeo, waterGeo);

    const bridgeEntries: Array<{ d: number; trackIdx: number }> = [];
    for (let trackIdx = 0; trackIdx < BIKE_PARK_TRACKS.length; trackIdx++) {
      for (let t = 1; t * 90 < TOTAL_TRAIL_LENGTH; t++) {
        if (isZDistInForkZone(t * 90 + 70, 16)) continue;
        if (getFeatureAtIndex(t, trackIdx) === 'bridge') {
          bridgeEntries.push({ d: t * 90, trackIdx });
        }
      }
    }

    bridgeEntries.forEach(({ d, trackIdx }) => {
      const zStart = d + 58;
      const zEnd = d + 82;
      const zMid = (zStart + zEnd) / 2;

      for (let zDist = zStart; zDist < zEnd; zDist += 0.55) {
        const x = getTrackCenterlineX(trackIdx, zDist);
        const y = getTrailElevation(zDist, trackIdx) + Math.max(0.05, getBridgeDeckOffset(zDist, trackIdx) - 0.05);
        const nextX = getTrackCenterlineX(trackIdx, zDist + 0.5);
        const rotY = Math.atan2(-(nextX - x), -0.5) + Math.PI;

        const plank = new THREE.Mesh(plankGeo, plankMat);
        plank.position.set(x, y, -zDist);
        plank.rotation.set(0, rotY, 0);
        plank.castShadow = true;
        plank.receiveShadow = true;
        this.group.add(plank);

        if (Math.round((zDist - zStart) / 0.55) % 4 === 0) {
          for (const side of [-1, 1]) {
            const postX = x + side * (BRIDGE_HALF_WIDTH + 0.1);
            const groundY = getTerrainHeight(postX, -zDist);
            const height = y - groundY + 1;

            const post = new THREE.Mesh(postGeo, postMat);
            post.scale.set(1, Math.max(0.5, height), 1);
            post.position.set(postX, (y + groundY) / 2 + 0.5, -zDist);
            post.castShadow = true;
            this.group.add(post);

            const rail = new THREE.Mesh(railGeo, plankMat);
            rail.position.set(postX, y + 0.85, -zDist - 1.1);
            rail.rotation.set(0, rotY, 0);
            this.group.add(rail);
          }
        }
      }

      const waterY = getTrailElevation(zMid, trackIdx) - getBridgeDepression(zMid, trackIdx) + 0.45;
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.position.set(getTrackCenterlineX(trackIdx, zMid), waterY, -zMid);
      water.rotation.set(-Math.PI / 2, 0, 0);
      this.group.add(water);
    });
  }

  private buildTrailsideDetail() {
    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 1.6, 6);
    const postMat = new THREE.MeshStandardMaterial({
      color: '#4a3321',
      roughness: 0.95,
    });
    const signBoardGeo = new THREE.BoxGeometry(0.5, 0.5, 0.05);

    const greenMat = new THREE.MeshStandardMaterial({ color: '#10b981', roughness: 0.4 });
    const blueMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.4 });
    const blackMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.4 });
    const doubleBlackMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.4 });

    this.disposables.push(postGeo, postMat, signBoardGeo, greenMat, blueMat, blackMat, doubleBlackMat);

    const signDistances = [60, 600, 1200, 1800];
    const activeCourse = getActiveCourse();

    signDistances.forEach((zDist, idx) => {
      const trailX = getTrailCenterlineX(zDist);
      const signX = trailX + 4.8;
      const groundY = getTerrainHeight(signX, -zDist);

      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(signX, groundY + 0.8, -zDist);
      post.castShadow = true;
      this.group.add(post);

      let signMat = blueMat;
      if (activeCourse.difficultyClass.includes('emerald') || idx === 0) {
        signMat = greenMat;
      } else if (activeCourse.difficultyClass.includes('amber')) {
        signMat = blackMat;
      } else if (activeCourse.difficultyClass.includes('red')) {
        signMat = doubleBlackMat;
      } else {
        signMat = blueMat;
      }

      const signBoard = new THREE.Mesh(signBoardGeo, signMat);
      signBoard.position.set(signX, groundY + 1.45, -zDist);
      signBoard.rotation.set(0, 0, Math.PI / 4);
      signBoard.castShadow = true;
      this.group.add(signBoard);
    });

    const boulderGeo = new THREE.DodecahedronGeometry(1.2, 0);
    const boulderMat = new THREE.MeshStandardMaterial({
      color: '#6c6965',
      roughness: 0.95,
      flatShading: true,
    });
    this.disposables.push(boulderGeo, boulderMat);

    const BOULDER_COUNT = 75;
    const boulderMesh = new THREE.InstancedMesh(boulderGeo, boulderMat, BOULDER_COUNT);
    boulderMesh.castShadow = true;
    boulderMesh.receiveShadow = true;

    const logGeo = new THREE.CylinderGeometry(0.22, 0.28, 4.8, 6);
    const logMat = new THREE.MeshStandardMaterial({
      color: '#423122',
      roughness: 0.95,
    });
    this.disposables.push(logGeo, logMat);

    const LOG_COUNT = 45;
    const logMesh = new THREE.InstancedMesh(logGeo, logMat, LOG_COUNT);
    logMesh.castShadow = true;
    logMesh.receiveShadow = true;

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const euler = new THREE.Euler();

    let seed = 99;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    let boulderCount = 0;
    for (let i = 0; i < BOULDER_COUNT; i++) {
      const zDist = 45 + rand() * (TOTAL_TRAIL_LENGTH - 75);
      if (isZDistInForkZone(zDist, 14)) continue;
      const trackIdx = Math.floor(rand() * 6);
      const trailX = getTrackCenterlineX(trackIdx, zDist);
      const side = rand() < 0.5 ? -1 : 1;
      const offset = side * (6.5 + rand() * 8.0); // Strictly in the forest 6.5m to 14.5m away
      const x = trailX + offset;

      let nearAnyTrack = false;
      for (let k = 0; k < 6; k++) {
        if (Math.abs(x - getTrackCenterlineX(k, zDist)) < 5.8) {
          nearAnyTrack = true;
          break;
        }
      }
      if (nearAnyTrack) continue;

      const groundY = getTerrainHeight(x, -zDist);
      const scale = 0.7 + rand() * 0.9;
      s.set(scale * (0.8 + rand() * 0.4), scale * (0.6 + rand() * 0.5), scale * (0.8 + rand() * 0.4));
      p.set(x, groundY + scale * 0.35, -zDist);
      euler.set(rand() * Math.PI, rand() * Math.PI * 2, rand() * Math.PI, 'YXZ');
      q.setFromEuler(euler);

      boulderMesh.setMatrixAt(boulderCount++, m.compose(p, q, s));
    }
    boulderMesh.count = boulderCount;

    let logCount = 0;
    for (let i = 0; i < LOG_COUNT; i++) {
      const zDist = 55 + rand() * (TOTAL_TRAIL_LENGTH - 100);
      if (isZDistInForkZone(zDist, 14)) continue;
      const trackIdx = Math.floor(rand() * 6);
      const trailX = getTrackCenterlineX(trackIdx, zDist);
      const side = rand() < 0.5 ? -1 : 1;
      const offset = side * (6.8 + rand() * 7.5); // Strictly in the forest 6.8m to 14.3m away
      const x = trailX + offset;

      let nearAnyTrack = false;
      for (let k = 0; k < 6; k++) {
        if (Math.abs(x - getTrackCenterlineX(k, zDist)) < 6.0) {
          nearAnyTrack = true;
          break;
        }
      }
      if (nearAnyTrack) continue;

      const groundY = getTerrainHeight(x, -zDist);
      const scale = 0.8 + rand() * 0.5;
      s.set(scale, scale, scale);
      p.set(x, groundY + 0.22, -zDist);
      // Oriented parallel to trail along Z with subtle natural wobble, NEVER across the trail!
      euler.set(
        (rand() - 0.5) * 0.15,
        (rand() - 0.5) * 0.25,
        Math.PI / 2 + (rand() - 0.5) * 0.1,
        'YXZ'
      );
      q.setFromEuler(euler);

      logMesh.setMatrixAt(logCount++, m.compose(p, q, s));
    }
    logMesh.count = logCount;

    boulderMesh.instanceMatrix.needsUpdate = true;
    logMesh.instanceMatrix.needsUpdate = true;
    this.group.add(boulderMesh, logMesh);
    this.disposables.push(boulderMesh, logMesh);
  }

  private buildSwitchbackCribWalls() {
    const cribLogGeo = new THREE.CylinderGeometry(0.14, 0.15, 2.2, 6);
    const cribLogMat = new THREE.MeshStandardMaterial({
      color: '#422a19',
      roughness: 0.95,
      flatShading: true,
    });
    const cribPostGeo = new THREE.CylinderGeometry(0.12, 0.14, 1.8, 6);
    const cribPostMat = new THREE.MeshStandardMaterial({
      color: '#301c10',
      roughness: 0.95,
    });
    this.disposables.push(cribLogGeo, cribLogMat, cribPostGeo, cribPostMat);

    const MAX_CRIB_LOGS = 2200;
    const MAX_CRIB_POSTS = 900;
    const logMesh = new THREE.InstancedMesh(cribLogGeo, cribLogMat, MAX_CRIB_LOGS);
    logMesh.castShadow = true;
    logMesh.receiveShadow = true;

    const postMesh = new THREE.InstancedMesh(cribPostGeo, cribPostMat, MAX_CRIB_POSTS);
    postMesh.castShadow = true;
    postMesh.receiveShadow = true;

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3(1, 1, 1);
    const p = new THREE.Vector3();
    const euler = new THREE.Euler();

    let logCount = 0;
    let postCount = 0;

    // Scan all tracks for switchback apex regions
    for (let trackIdx = 0; trackIdx < BIKE_PARK_TRACKS.length; trackIdx++) {
      for (let zDist = 45; zDist < TOTAL_TRAIL_LENGTH - 80; zDist += 2.0) {
        const bermH = getBermHeight(zDist, trackIdx);
        if (bermH < 0.70) continue;

        const side = getBermSide(zDist, trackIdx);
        const trailX = getTrackCenterlineX(trackIdx, zDist);
        const nextX = getTrackCenterlineX(trackIdx, zDist + 2.0);
        const outerX = trailX + side * (getTrackHalfWidth(trackIdx) + 1.45);
        const groundY = getTerrainHeight(outerX, -zDist);

        const deltaX = nextX - trailX;
        const rotY = Math.atan2(-deltaX, -2.0) + Math.PI / 2;

        // 3 stacked horizontal logs creating the retaining crib wall
        if (logCount + 3 <= MAX_CRIB_LOGS) {
          for (let tier = 0; tier < 3; tier++) {
            const tierY = groundY + 0.15 + tier * 0.28;
            p.set(outerX, tierY, -zDist);
            euler.set(0, rotY, Math.PI / 2, 'YXZ');
            q.setFromEuler(euler);
            logMesh.setMatrixAt(logCount++, m.compose(p, q, s));
          }
        }

        // Vertical retaining post every 4 meters
        if (Math.round(zDist) % 4 === 0 && postCount < MAX_CRIB_POSTS) {
          p.set(outerX + side * 0.12, groundY + 0.85, -zDist);
          euler.set(0, rotY, 0, 'YXZ');
          q.setFromEuler(euler);
          postMesh.setMatrixAt(postCount++, m.compose(p, q, s));
        }
      }
    }

    logMesh.count = logCount;
    postMesh.count = postCount;
    logMesh.instanceMatrix.needsUpdate = true;
    postMesh.instanceMatrix.needsUpdate = true;

    this.group.add(logMesh, postMesh);
    this.disposables.push(logMesh, postMesh);
  }

  private buildSwitchbackChevronSigns() {
    const leftTex = createChevronSignTexture('left');
    const rightTex = createChevronSignTexture('right');
    this.disposables.push(leftTex, rightTex);

    const leftMat = new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.4 });
    const rightMat = new THREE.MeshStandardMaterial({ map: rightTex, roughness: 0.4 });
    const postMat = new THREE.MeshStandardMaterial({ color: '#382212', roughness: 0.95 });
    const boardGeo = new THREE.BoxGeometry(1.6, 0.85, 0.06);
    const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 2.2, 6);
    this.disposables.push(leftMat, rightMat, postMat, boardGeo, postGeo);

    // Scan for switchback entry braking zones
    for (let trackIdx = 0; trackIdx < BIKE_PARK_TRACKS.length; trackIdx++) {
      for (let zDist = 55; zDist < TOTAL_TRAIL_LENGTH - 100; zDist += 8.0) {
        if (isZDistInForkZone(zDist, 14)) continue;
        const curCurv = Math.abs(getTrailCurvature(zDist, trackIdx));
        const aheadCurv = Math.abs(getTrailCurvature(zDist + 12, trackIdx));

        // Approaching a sweeping sculpted berm entry
        if (aheadCurv > 0.0080 && curCurv < 0.0070) {
          const side = getBermSide(zDist + 12, trackIdx);
          const trailX = getTrackCenterlineX(trackIdx, zDist);
          // Positioned on the outer approach shoulder
          const signX = trailX + side * (getTrackHalfWidth(trackIdx) + 2.4);
          const groundY = getTerrainHeight(signX, -zDist);

          const signGroup = new THREE.Group();
          signGroup.position.set(signX, groundY, -zDist);

          // Dual wooden posts
          for (const sx of [-0.6, 0.6]) {
            const post = new THREE.Mesh(postGeo, postMat);
            post.position.set(sx, 1.1, 0);
            post.castShadow = true;
            signGroup.add(post);
          }

          const signMat = side > 0 ? rightMat : leftMat;
          const board = new THREE.Mesh(boardGeo, signMat);
          board.position.set(0, 1.6, 0.04);
          board.castShadow = true;
          signGroup.add(board);

          this.group.add(signGroup);
        }
      }
    }
  }

  private buildWaterBars() {
    const barGeo = new THREE.CylinderGeometry(0.12, 0.13, TRAIL_HALF_WIDTH * 2.2, 6);
    const barMat = new THREE.MeshStandardMaterial({
      color: '#4a331e',
      roughness: 0.95,
      flatShading: true,
    });
    this.disposables.push(barGeo, barMat);

    // Place water diversion bars along straightaway traverses every ~75m
    for (let trackIdx = 0; trackIdx < BIKE_PARK_TRACKS.length; trackIdx++) {
      for (let zDist = 80; zDist < TOTAL_TRAIL_LENGTH - 120; zDist += 75) {
        if (isZDistInForkZone(zDist, 14)) continue;
        const curv = Math.abs(getTrailCurvature(zDist, trackIdx));
        if (curv > 0.0015) continue; // Only on straight traverses

        const trailX = getTrackCenterlineX(trackIdx, zDist);
        const y = getTrailElevation(zDist, trackIdx) + 0.04;

        const bar = new THREE.Mesh(barGeo, barMat);
        bar.position.set(trailX, y, -zDist);
        bar.scale.set(1, getTrackHalfWidth(trackIdx) / TRAIL_HALF_WIDTH, 1);
        // Angled 40 degrees across trail to divert rainwater into side ditch
        bar.rotation.set(0, Math.PI / 4.5, Math.PI / 2);
        bar.castShadow = true;
        bar.receiveShadow = true;
        this.group.add(bar);
      }
    }
  }

  private buildDistantMountains() {
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2 + Math.sin(i * 3.7) * 0.1;
      const height = 80 + ((i * 37) % 70);
      const radius = 100 + ((i * 53) % 55);
      const isAlt = i % 2 === 0;

      const group = new THREE.Group();
      group.position.set(Math.sin(angle) * 350, -50, Math.cos(angle) * 350);

      const mountainGeo = new THREE.ConeGeometry(radius, height, 6);
      const mountainMat = new THREE.MeshBasicMaterial({
        color: isAlt ? '#7f9fb8' : '#8eadc4',
        fog: false,
      });
      const mountainMesh = new THREE.Mesh(mountainGeo, mountainMat);
      group.add(mountainMesh);

      const snowGeo = new THREE.ConeGeometry(radius * 0.3, height * 0.3, 6);
      const snowMat = new THREE.MeshBasicMaterial({
        color: '#eef4f8',
        fog: false,
      });
      const snowMesh = new THREE.Mesh(snowGeo, snowMat);
      snowMesh.position.set(0, height * 0.36, 0);
      group.add(snowMesh);

      this.mountainGroup.add(group);
      this.disposables.push(mountainGeo, mountainMat, snowGeo, snowMat);
    }
  }

  private buildForest() {
    const totalTrees = FOREST_TREES.length;

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 3, 6);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#5a3d28',
      roughness: 1,
    });
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);
    trunkMesh.castShadow = true;

    const pineGeo1 = new THREE.ConeGeometry(2, 5, 8);
    const pineMat1 = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      flatShading: true,
    });
    const pineMesh1 = new THREE.InstancedMesh(pineGeo1, pineMat1, totalTrees);
    pineMesh1.castShadow = true;

    const pineGeo2 = new THREE.ConeGeometry(2, 4.5, 8);
    const pineMat2 = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      flatShading: true,
    });
    const pineMesh2 = new THREE.InstancedMesh(pineGeo2, pineMat2, totalTrees);
    pineMesh2.castShadow = true;

    const roundGeo = new THREE.IcosahedronGeometry(2.4, 1);
    const roundMat = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      flatShading: true,
    });
    const roundMesh = new THREE.InstancedMesh(roundGeo, roundMat, totalTrees);
    roundMesh.castShadow = true;

    const pineGeo3 = new THREE.ConeGeometry(1.6, 3.8, 8);
    const pineMat3 = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      flatShading: true,
    });
    const pineMesh3 = new THREE.InstancedMesh(pineGeo3, pineMat3, totalTrees);
    pineMesh3.castShadow = true;

    this.disposables.push(trunkGeo, trunkMat, pineGeo1, pineMat1, pineGeo2, pineMat2, pineGeo3, pineMat3, roundGeo, roundMat);

    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);

    FOREST_TREES.forEach((tree, idx) => {
      const groundY = getSurfaceHeight(tree.x, tree.z);
      s.set(tree.s, tree.s, tree.s);

      p.set(tree.x, groundY + 1.5 * tree.s, tree.z);
      trunkMesh.setMatrixAt(idx, m.compose(p, q, s));

      const isPine = tree.kind < 2;
      const isShrub = tree.kind === 3;

      p.set(tree.x, groundY + 3.8 * tree.s, tree.z);
      pineMesh1.setMatrixAt(idx, isPine ? m.compose(p, q, s) : zero);

      p.set(tree.x, groundY + 5.8 * tree.s, tree.z);
      const s2 = s.clone().multiplyScalar(0.72);
      pineMesh2.setMatrixAt(idx, isPine ? m.compose(p, q, s2) : zero);

      p.set(tree.x, groundY + 7.4 * tree.s, tree.z);
      const s3 = s.clone().multiplyScalar(0.48);
      pineMesh3.setMatrixAt(idx, isPine ? m.compose(p, q, s3) : zero);

      if (isShrub) {
        // Alpine shrub / fern cluster on forest floor
        p.set(tree.x, groundY + 0.8 * tree.s, tree.z);
        const sShrub = new THREE.Vector3(tree.s * 1.3, tree.s * 0.6, tree.s * 1.3);
        roundMesh.setMatrixAt(idx, m.compose(p, q, sShrub));
      } else if (!isPine) {
        // Mountain Aspen / Birch
        p.set(tree.x, groundY + 4.6 * tree.s, tree.z);
        roundMesh.setMatrixAt(idx, m.compose(p, q, s));
      } else {
        roundMesh.setMatrixAt(idx, zero);
      }

      const hueShift = (idx * 0.618) % 1;
      c.setHSL(0.28 + hueShift * 0.06, 0.55, 0.20 + hueShift * 0.08);
      pineMesh1.setColorAt(idx, c);
      pineMesh2.setColorAt(idx, c);
      pineMesh3.setColorAt(idx, c);

      const isAutumn = idx % 9 === 0;
      if (isShrub) {
        c.setHSL(0.32 + hueShift * 0.04, 0.65, 0.28);
      } else {
        c.setHSL(isAutumn ? 0.03 + hueShift * 0.05 : 0.2 + hueShift * 0.08, 0.6, isAutumn ? 0.45 : 0.4);
      }
      roundMesh.setColorAt(idx, c);
    });

    trunkMesh.instanceMatrix.needsUpdate = true;
    pineMesh1.instanceMatrix.needsUpdate = true;
    pineMesh2.instanceMatrix.needsUpdate = true;
    pineMesh3.instanceMatrix.needsUpdate = true;
    roundMesh.instanceMatrix.needsUpdate = true;

    if (pineMesh1.instanceColor) pineMesh1.instanceColor.needsUpdate = true;
    if (pineMesh2.instanceColor) pineMesh2.instanceColor.needsUpdate = true;
    if (pineMesh3.instanceColor) pineMesh3.instanceColor.needsUpdate = true;
    if (roundMesh.instanceColor) roundMesh.instanceColor.needsUpdate = true;

    this.group.add(trunkMesh, pineMesh1, pineMesh2, pineMesh3, roundMesh);
  }

  public rebuild() {
    this.dispose();
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
    while (this.mountainGroup.children.length > 0) {
      this.mountainGroup.remove(this.mountainGroup.children[0]);
    }
    this.disposables = [];
    this.buildTerrain();
    this.buildSummitPlazaSurfacing();
    this.buildAllTrailRibbons();
    this.buildSummitTrailheadPlaza();
    this.buildTrailheadGatePortals();
    this.buildInterconnectedJunctions();
    this.buildRockGardens();
    this.buildDrops();
    this.buildKickers();
    this.buildBridges();
    this.buildSwitchbackCribWalls();
    this.buildSwitchbackChevronSigns();
    this.buildWaterBars();
    this.buildTrailsideDetail();
    this.buildFinishLineArena();
    this.buildDistantMountains();
    this.buildForest();
  }

  public dispose() {
    this.disposables.forEach((item) => item.dispose());
  }
}
