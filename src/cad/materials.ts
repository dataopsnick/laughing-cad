import * as THREE from 'three';
import type { PartRole } from './emblemBabel';

export type FinishId = 'cobalt_steel' | 'brass_obsidian' | 'billet_cnc' | 'sla_resin' | 'cad_brep';

export interface FinishPreset {
  id: FinishId;
  label: string;
  swatchBase: string;
  swatchRelief: string;
}

export const FINISH_PRESETS: readonly FinishPreset[] = [
  { id: 'cobalt_steel', label: 'Cobalt & Steel', swatchBase: '#cfd8e3', swatchRelief: '#1e7ec8' },
  { id: 'brass_obsidian', label: 'Brass & Obsidian', swatchBase: '#1d222b', swatchRelief: '#d4a64a' },
  { id: 'billet_cnc', label: 'Milled Aluminum', swatchBase: '#b8c2cf', swatchRelief: '#e5ebf2' },
  { id: 'sla_resin', label: 'Matte Resin', swatchBase: '#d8d4ca', swatchRelief: '#b5afa2' },
  { id: 'cad_brep', label: 'B-Rep Shells', swatchBase: '#64748b', swatchRelief: '#0ea5e9' },
];

export interface ProceduralTextureBundle {
  brushedBump: THREE.CanvasTexture;
  brushedRoughness: THREE.CanvasTexture;
  metrologyFloor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureBundle {
  // 1. Subtle radial brushed metal bump & roughness maps (linear space)
  const brushedCanvas = document.createElement('canvas');
  brushedCanvas.width = 512;
  brushedCanvas.height = 512;
  const bCtx = brushedCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Deterministic brushed machining streaks
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let y = 0; y < 512; y++) {
    const shade = Math.floor(110 + rand() * 36);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(0, y, 512, 1);
  }
  for (let i = 0; i < 600; i++) {
    const y = rand() * 512;
    const x = rand() * 512;
    const w = 40 + rand() * 140;
    const v = Math.floor(96 + rand() * 64);
    bCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    bCtx.fillRect(x, y, w, 1);
  }

  const brushedBump = new THREE.CanvasTexture(brushedCanvas);
  brushedBump.wrapS = THREE.RepeatWrapping;
  brushedBump.wrapT = THREE.RepeatWrapping;
  brushedBump.repeat.set(2, 2);
  brushedBump.anisotropy = maxAnisotropy;

  const brushedRoughness = new THREE.CanvasTexture(brushedCanvas);
  brushedRoughness.wrapS = THREE.RepeatWrapping;
  brushedRoughness.wrapT = THREE.RepeatWrapping;
  brushedRoughness.repeat.set(2, 2);
  brushedRoughness.anisotropy = maxAnisotropy;

  // 2. Metrology inspection plinth dial texture (sRGB)
  const dialSize = 1024;
  const dialCanvas = document.createElement('canvas');
  dialCanvas.width = dialSize;
  dialCanvas.height = dialSize;
  const dCtx = dialCanvas.getContext('2d')!;
  dCtx.clearRect(0, 0, dialSize, dialSize);

  const cx = dialSize / 2;
  const cy = dialSize / 2;
  // Canvas maps 160 mm x 160 mm world square -> 6.4 px/mm
  const pxPerMm = dialSize / 160;

  // Subtle concentric measurement rings (R = 35.2, 50, 55, 65, 75 mm)
  const rings = [
    { r: 35.2, alpha: 0.14, dash: [4, 6] },
    { r: 50.0, alpha: 0.26, dash: [] },
    { r: 55.0, alpha: 0.2, dash: [6, 6] },
    { r: 65.0, alpha: 0.14, dash: [] },
    { r: 74.0, alpha: 0.1, dash: [2, 6] },
  ];

  for (const ring of rings) {
    dCtx.save();
    dCtx.beginPath();
    dCtx.arc(cx, cy, ring.r * pxPerMm, 0, Math.PI * 2);
    dCtx.setLineDash(ring.dash);
    dCtx.strokeStyle = `rgba(148, 163, 184, ${ring.alpha})`;
    dCtx.lineWidth = ring.r === 50 ? 1.6 : 1.1;
    dCtx.stroke();
    dCtx.restore();
  }

  // Degree ticks around R = 65 mm
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (-deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const r0 = 65 * pxPerMm;
    const r1 = (isMajor ? 70.5 : isMid ? 68.5 : 67.0) * pxPerMm;
    dCtx.beginPath();
    dCtx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    dCtx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    dCtx.strokeStyle = isMajor ? 'rgba(148, 163, 184, 0.34)' : 'rgba(148, 163, 184, 0.15)';
    dCtx.lineWidth = isMajor ? 1.5 : 1;
    dCtx.stroke();
  }

  // Crosshair axes
  dCtx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  dCtx.lineWidth = 1;
  dCtx.beginPath();
  dCtx.moveTo(cx - 76 * pxPerMm, cy);
  dCtx.lineTo(cx + 76 * pxPerMm, cy);
  dCtx.moveTo(cx, cy - 76 * pxPerMm);
  dCtx.lineTo(cx, cy + 76 * pxPerMm);
  dCtx.stroke();

  // Subtle calibration labels
  dCtx.fillStyle = 'rgba(148, 163, 184, 0.44)';
  dCtx.font = '500 13px monospace';
  dCtx.textAlign = 'center';
  dCtx.textBaseline = 'middle';
  dCtx.fillText('Ø100 mm', cx, cy + 52.8 * pxPerMm);
  dCtx.fillText('+55 mm', cx + 59.5 * pxPerMm, cy - 11.75 * pxPerMm);
  dCtx.fillText('0°', cx + 73.5 * pxPerMm, cy);
  dCtx.fillText('90°', cx, cy - 73.5 * pxPerMm);
  dCtx.fillText('180°', cx - 73.5 * pxPerMm, cy);
  dCtx.fillText('270°', cx, cy + 73.5 * pxPerMm);

  const metrologyFloor = new THREE.CanvasTexture(dialCanvas);
  metrologyFloor.colorSpace = THREE.SRGBColorSpace;
  metrologyFloor.anisotropy = maxAnisotropy;

  // 3. Soft radial contact shadow texture
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 512;
  shCanvas.height = 512;
  const sCtx = shCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(256, 256, 70, 256, 256, 250);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.58, 'rgba(0, 0, 0, 0.42)');
  grad.addColorStop(0.82, 'rgba(0, 0, 0, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 512, 512);

  const contactShadow = new THREE.CanvasTexture(shCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    brushedBump,
    brushedRoughness,
    metrologyFloor,
    contactShadow,
    dispose: () => {
      brushedBump.dispose();
      brushedRoughness.dispose();
      metrologyFloor.dispose();
      contactShadow.dispose();
    },
  };
}

export function createPartMaterial(
  finish: FinishId,
  role: PartRole,
  cadColor: string,
  textures: ProceduralTextureBundle
): THREE.MeshPhysicalMaterial {
  const isBase = role === 'base';

  if (finish === 'cad_brep') {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(cadColor),
      metalness: isBase ? 0.22 : 0.14,
      roughness: isBase ? 0.56 : 0.3,
      clearcoat: isBase ? 0.05 : 0.25,
      clearcoatRoughness: 0.22,
    });
  }

  if (finish === 'cobalt_steel') {
    if (isBase) {
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#d2dbe6'),
        metalness: 0.86,
        roughness: 0.36,
        roughnessMap: textures.brushedRoughness,
        bumpMap: textures.brushedBump,
        bumpScale: 0.06,
        clearcoat: 0.12,
        clearcoatRoughness: 0.35,
      });
    }
    const reliefHex =
      role === 'cap'
        ? '#1a79c4'
        : role === 'quote'
          ? '#1e85d6'
          : role === 'face'
            ? '#166eb5'
            : '#1874be';
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(reliefHex),
      metalness: 0.42,
      roughness: 0.22,
      clearcoat: 0.68,
      clearcoatRoughness: 0.16,
      bumpMap: textures.brushedBump,
      bumpScale: 0.025,
    });
  }

  if (finish === 'brass_obsidian') {
    if (isBase) {
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#1c2028'),
        metalness: 0.26,
        roughness: 0.68,
        bumpMap: textures.brushedBump,
        bumpScale: 0.05,
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(role === 'quote' ? '#dfb55c' : '#cfa042'),
      metalness: 0.92,
      roughness: 0.24,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.04,
      clearcoat: 0.22,
      clearcoatRoughness: 0.2,
    });
  }

  if (finish === 'billet_cnc') {
    if (isBase) {
      return new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#adb8c6'),
        metalness: 0.84,
        roughness: 0.48,
        roughnessMap: textures.brushedRoughness,
        bumpMap: textures.brushedBump,
        bumpScale: 0.08,
      });
    }
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(role === 'cap' ? '#eef3f9' : '#dde4ed'),
      metalness: 0.94,
      roughness: 0.17,
      roughnessMap: textures.brushedRoughness,
      bumpMap: textures.brushedBump,
      bumpScale: 0.03,
      clearcoat: 0.18,
    });
  }

  // sla_resin
  if (isBase) {
    return new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d9d4c9'),
      metalness: 0.03,
      roughness: 0.72,
    });
  }
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(role === 'quote' ? '#b3aca0' : '#c2bcb0'),
    metalness: 0.05,
    roughness: 0.42,
    clearcoat: 0.08,
    clearcoatRoughness: 0.45,
  });
}
