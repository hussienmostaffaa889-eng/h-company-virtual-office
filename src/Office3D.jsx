import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const STATUS_COLOR = { available: 0x4ade80, busy: 0xfbbf24, away: 0x94a3b8 };
const OFFSETS = [
  [-1.35, -0.9], [1.35, -0.9], [-1.35, 0.75], [1.35, 0.75], [0, -0.1], [0, 1.2],
];

function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6B5D4C';
  ctx.fillRect(0, 0, 1024, 1024);
  const plank = 128;
  for (let i = 0; i < 8; i++) {
    const y = i * plank;
    const off = (i % 2 ? 256 : 0);
    for (let j = -1; j < 3; j++) {
      const x = off + j * 512;
      const v = 0.84 + Math.random() * 0.26;
      const col = new THREE.Color(0x8a7a66).multiplyScalar(v);
      ctx.fillStyle = '#' + col.getHexString();
      ctx.fillRect(x + 2, y + 3, 508, plank - 6);
      for (let k = 0; k < 22; k++) {
        const gy = y + 8 + Math.random() * (plank - 16);
        ctx.strokeStyle = 'rgba(96,80,63,' + (0.05 + Math.random() * 0.08).toFixed(3) + ')';
        ctx.lineWidth = 1 + Math.random() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + 160, gy + (Math.random() - 0.5) * 7, x + 340, gy + (Math.random() - 0.5) * 7, x + 512, gy);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2.2);
  tex.anisotropy = 8;
  if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLabel(text, { w = 512, h = 128, font = 52, color = '#f4f8ff', bg = 'rgba(9,13,18,0.82)', worldW = 2.4 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  const r = 28;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(w, 0, w, h, r);
  ctx.arcTo(w, h, 0, h, r);
  ctx.arcTo(0, h, 0, 0, r);
  ctx.arcTo(0, 0, w, 0, r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = `600 ${font}px "Segoe UI", Tahoma, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2, w - 36);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(worldW, (worldW * h) / w, 1);
  return sprite;
}

function labelTexture(text, { w = 512, h = 128, font = 52, color = '#f4f8ff', bg = 'rgba(8,12,17,0.9)' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  const r = 26;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.arcTo(w, 0, w, h, r);
  ctx.arcTo(w, h, 0, h, r);
  ctx.arcTo(0, h, 0, 0, r);
  ctx.arcTo(0, 0, w, 0, r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = `600 ${font}px "Segoe UI", Tahoma, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + 2, w - 36);
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

function makeSign(text, opts = {}) {
  const tex = labelTexture(text, opts);
  const g = new THREE.Group();
  const plateMat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.48), plateMat);
  plate.position.y = 1.12;
  plate.rotation.x = -0.22;
  plate.castShadow = false;
  g.add(plate);
  const standMat = new THREE.MeshStandardMaterial({ color: 0x2b323a, roughness: 0.7, metalness: 0.25 });
  const stand = mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.06, 8), standMat, 0, 0.53, 0);
  stand.castShadow = false;
  g.add(stand);
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.045, 14), standMat, 0, 0.022, 0));
  return g;
}

function boardTexture(tasks, lang) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0f1720');
  grad.addColorStop(1, '#0b1219');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);
  const cols = [
    { key: 'new', label: lang === 'ar' ? 'جديدة' : 'NEW', color: '#60a5fa' },
    { key: 'in_progress', label: lang === 'ar' ? 'تنفيذ' : 'IN PROGRESS', color: '#fbbf24' },
    { key: 'review', label: lang === 'ar' ? 'مراجعة' : 'REVIEW', color: '#c084fc' },
    { key: 'done', label: lang === 'ar' ? 'مكتملة' : 'DONE', color: '#4ade80' },
  ];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8eef6';
  ctx.font = '700 34px "Segoe UI", Tahoma, sans-serif';
  ctx.fillText(lang === 'ar' ? 'لوحة المهام' : 'TASK BOARD', 512, 46);
  cols.forEach((col, i) => {
    const x = 32 + i * 244;
    ctx.fillStyle = col.color;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(x, 74, 220, 404);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 74, 220, 404);
    ctx.fillStyle = col.color;
    ctx.font = '700 22px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(col.label, x + 110, 104);
    ctx.font = '700 78px "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(String(tasks.filter((t) => t.status === col.key).length), x + 110, 192);
    ctx.textAlign = 'start';
    ctx.font = '500 20px "Segoe UI", Tahoma, sans-serif';
    ctx.fillStyle = '#d7e3f2';
    tasks.filter((t) => t.status === col.key).slice(0, 4).forEach((t, j) => {
      const line = t.title.length > 24 ? t.title.slice(0, 23) + '…' : t.title;
      ctx.fillText(line, x + 14, 244 + j * 36);
    });
    ctx.textAlign = 'center';
  });
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}


function whiteboardTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e9edf1';
  ctx.fillRect(0, 0, 512, 288);
  ctx.strokeStyle = 'rgba(70,90,120,0.75)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(48, 240); ctx.lineTo(300, 240); ctx.moveTo(48, 240); ctx.lineTo(48, 60); ctx.stroke();
  ctx.strokeStyle = 'rgba(190,80,70,0.8)';
  ctx.beginPath(); ctx.moveTo(60, 210); ctx.lineTo(120, 180); ctx.lineTo(175, 195); ctx.lineTo(235, 120); ctx.lineTo(290, 92); ctx.stroke();
  ctx.strokeStyle = 'rgba(70,90,120,0.55)';
  ctx.lineWidth = 3;
  [70, 96, 122].forEach((y, i) => { ctx.beginPath(); ctx.moveTo(340, y); ctx.lineTo(340 + 120 - i * 24, y); ctx.stroke(); });
  ctx.beginPath(); ctx.arc(400, 200, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(376, 224); ctx.lineTo(452, 168); ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function printArtTexture(base) {
  const c = document.createElement('canvas');
  c.width = 200; c.height = 260;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(base);
  const g = ctx.createLinearGradient(0, 0, 200, 260);
  g.addColorStop(0, '#' + col.clone().multiplyScalar(1.25).getHexString());
  g.addColorStop(1, '#' + col.clone().multiplyScalar(0.7).getHexString());
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 200, 260);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.arc(140, 80, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(24, 168, 120, 14);
  ctx.fillRect(24, 196, 84, 14);
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#0a0e15');
  g.addColorStop(0.5, '#141b25');
  g.addColorStop(1, '#1d2531');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const rugTexCache = {};
function rugTexture() {
  // neutral weave: multiplies the material colour, adds fabric grain + inset border
  if (rugTexCache.t) return rugTexCache.t;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) {
    const v = 205 + Math.floor(Math.random() * 50);
    ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 228, 228);
  ctx.strokeStyle = 'rgba(120,120,120,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(30, 30, 196, 196);
  const t = new THREE.CanvasTexture(c);
  if ('colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
  rugTexCache.t = t;
  return t;
}

let blobTexCache = null;
function blobTexture() {
  if (blobTexCache) return blobTexCache;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.42)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.24)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  blobTexCache = new THREE.CanvasTexture(c);
  return blobTexCache;
}

function addBlob(parent, w, d, y = 0.014) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.renderOrder = 3;
  m.material.polygonOffset = true;
  m.material.polygonOffsetFactor = -4;
  parent.add(m);
  return m;
}

let poolTexCache = null;
function poolTexture() {
  if (poolTexCache) return poolTexCache;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,214,160,0.55)');
  g.addColorStop(0.45, 'rgba(255,206,150,0.22)');
  g.addColorStop(1, 'rgba(255,200,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  poolTexCache = new THREE.CanvasTexture(c);
  return poolTexCache;
}

let screenTexCache = null;
function screenTextures() {
  if (screenTexCache) return screenTexCache;
  const make = (kind) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = kind === 'design' ? '#f3f1ee' : '#0d1520';
    ctx.fillRect(0, 0, 256, 160);
    if (kind === 'code') {
      const cols = ['#7dd3fc', '#c084fc', '#fbbf24', '#4ade80', '#94a3b8'];
      for (let i = 0; i < 11; i++) {
        ctx.fillStyle = cols[i % cols.length];
        ctx.globalAlpha = 0.85;
        const w = 40 + Math.random() * 120;
        ctx.fillRect(14 + (i % 3) * 12, 14 + i * 13, w, 5);
      }
    } else if (kind === 'chat') {
      const bubbles = [['#2563eb', 16, 30, 120], ['#334155', 96, 58, 140], ['#2563eb', 16, 88, 100], ['#334155', 76, 116, 160]];
      bubbles.forEach(([col, x, y, w]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(x, y, w, 20, 8) : ctx.rect(x, y, w, 20);
        ctx.fill();
      });
    } else if (kind === 'design') {
      ctx.fillStyle = '#e2e0dc';
      ctx.fillRect(12, 12, 150, 136);
      ctx.fillStyle = '#c9c5bf';
      ctx.fillRect(24, 24, 60, 40);
      ctx.fillStyle = '#2f6feb';
      ctx.fillRect(24, 74, 126, 8);
      ctx.fillStyle = '#9aa0a6';
      ctx.fillRect(24, 90, 96, 6);
      ctx.fillStyle = '#111418';
      ctx.fillRect(176, 12, 68, 136);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(184, 24, 24, 24);
    } else {
      const bars = [30, 62, 48, 88, 70, 104];
      bars.forEach((h, i) => {
        ctx.fillStyle = i % 2 ? '#38bdf8' : '#6366f1';
        ctx.fillRect(20 + i * 38, 130 - h, 24, h);
      });
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(12, 12, 232, 8);
    }
    const tex = new THREE.CanvasTexture(c);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  screenTexCache = ['code', 'chat', 'dashboard', 'design'].map(make);
  return screenTexCache;
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function buildDesk(accent) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.75, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2b3138, roughness: 0.7, metalness: 0.2 });
  const top = mesh(new THREE.BoxGeometry(2.0, 0.08, 1.0), woodMat, 0, 0.74, 0);
  g.add(top);
  [[-0.9, -0.4], [0.9, -0.4], [-0.9, 0.4], [0.9, 0.4]].forEach(([x, z]) => {
    g.add(mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), darkMat, x, 0.37, z));
  });
  // monitor
  const texes = screenTextures();
  const pick = texes[Math.floor(Math.random() * texes.length)];
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.36),
    new THREE.MeshBasicMaterial({ map: pick, toneMapped: false })
  );
  screen.position.set(0, 1.02, -0.18);
  g.add(screen);
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.42, 0.03), darkMat, 0, 1.02, -0.21));
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.16, 0.06), darkMat, 0, 0.86, -0.21));
  // keyboard + clutter
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.03, 0.16), darkMat, 0, 0.79, 0.16));
  const mugMat = new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.6 });
  g.add(mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.1, 12), mugMat, 0.66, 0.83, 0.2));
  if (Math.random() > 0.45) {
    g.add(mesh(new THREE.BoxGeometry(0.24, 0.03, 0.32), new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.9 }), -0.62, 0.8, 0.16));
    g.add(mesh(new THREE.BoxGeometry(0.24, 0.03, 0.32), new THREE.MeshStandardMaterial({ color: 0xd8d3c7, roughness: 0.9 }), -0.6, 0.83, 0.14));
  }
  addBlob(g, 2.5, 1.5, 0.012);
  return g;
}

function buildChair(accent) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x2f363e, roughness: 0.85, metalness: 0.15 });
  const accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(accent), roughness: 0.85 });
  const seat = mesh(new THREE.BoxGeometry(0.46, 0.13, 0.46), accentMat, 0, 0.46, 0);
  g.add(seat);
  const back = mesh(new THREE.BoxGeometry(0.46, 0.58, 0.11), accentMat, 0, 0.79, -0.2);
  back.rotation.x = -0.12;
  g.add(back);
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.06, 0.38), mat, -0.24, 0.63, 0.02));
  g.add(mesh(new THREE.BoxGeometry(0.07, 0.06, 0.38), mat, 0.24, 0.63, 0.02));
  g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8), mat, 0, 0.24, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 14), mat, 0, 0.03, 0));
  addBlob(g, 1.0, 1.0, 0.012);
  return g;
}

function buildPerson(member) {
  const g = new THREE.Group();
  const cloth = new THREE.Color(member.color || '#7f8fa6');
  const skin = new THREE.MeshStandardMaterial({ color: 0xf0cdb4, roughness: 0.85 });
  const clothMat = new THREE.MeshStandardMaterial({ color: cloth, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2b323c, roughness: 0.9 });

  const legs = mesh(new THREE.BoxGeometry(0.34, 0.62, 0.24), darkMat, 0, 0.31, 0);
  g.add(legs);

  const torso = mesh(new THREE.BoxGeometry(0.44, 0.56, 0.28), clothMat, 0, 0.9, 0);
  g.add(torso);

  const armGeo = new THREE.BoxGeometry(0.11, 0.5, 0.13);
  const armL = mesh(armGeo, clothMat, -0.27, 0.9, 0);
  const armR = mesh(armGeo, clothMat, 0.27, 0.9, 0);
  armL.geometry.translate(0, -0.2, 0);
  armR.geometry = armGeo.clone();
  armR.geometry.translate(0, -0.2, 0);
  armL.position.set(-0.27, 1.08, 0);
  armR.position.set(0.27, 1.08, 0);
  g.add(armL, armR);

  const head = mesh(new THREE.SphereGeometry(0.2, 16, 12), skin, 0, 1.36, 0);
  g.add(head);
  const hair = mesh(new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.95 }), 0, 1.38, 0);
  g.add(hair);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.52, 28),
    new THREE.MeshBasicMaterial({ color: STATUS_COLOR[member.status] || 0x94a3b8, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  g.add(ring);

  addBlob(g, 1.1, 1.1, 0.03);
  g.userData.arms = [armL, armR];
  g.userData.torso = torso;
  g.userData.baseY = 0;
  return g;
}

export default function Office3D({ members, departments, tasks, lang, onSelectMember, onSelectDept, onError }) {
  const hostRef = useRef(null);
  const apiRef = useRef(null);
  const cbRef = useRef({ onSelectMember, onSelectDept, onError });
  cbRef.current = { onSelectMember, onSelectDept, onError };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      cbRef.current.onError && cbRef.current.onError(err);
      return;
    }
    const isSmall = host.clientWidth < 900;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.setClearColor(0x10141d, 1);
    renderer.shadowMap.enabled = !isSmall;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping) renderer.toneMapping = THREE.ACESFilmicToneMapping;
    if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = skyTexture();
    scene.fog = new THREE.Fog(0x121924, 44, 92);

    const aspect0 = host.clientWidth / Math.max(1, host.clientHeight);
    const portrait = aspect0 < 1;
    const camera = new THREE.PerspectiveCamera(portrait ? 58 : 38, aspect0, 0.1, 220);
    const overview = {
      pos: portrait ? new THREE.Vector3(0, 29.4, 17) : new THREE.Vector3(0, 15, 21.5),
      target: portrait ? new THREE.Vector3(0, 0.5, 0) : new THREE.Vector3(0, 0.9, -0.8),
    };
    camera.position.copy(overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(overview.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = 1.36;
    controls.minDistance = 5;
    controls.maxDistance = 72;
    controls.zoomSpeed = 0.9;
    controls.update();

    scene.add(new THREE.HemisphereLight(0x3a4358, 0x1a1712, 0.55));
    const key = new THREE.DirectionalLight(0xffe3c0, 2.6);
    key.position.set(11, 16, 9);
    key.castShadow = !isSmall;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -15;
    key.shadow.camera.right = 15;
    key.shadow.camera.top = 15;
    key.shadow.camera.bottom = -15;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 55;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x9dc0ff, 0.35);
    rim.position.set(-11, 8, -9);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0xffe9cf, 0.25);
    fill.position.set(-4, 6, 12);
    scene.add(fill);

    // Floor
    const floorMat = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.85, metalness: 0.05 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 19), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x1c2331, roughness: 0.96 });
    const wainMat = new THREE.MeshStandardMaterial({ color: 0x12161f, roughness: 0.9 });
    const back = mesh(new THREE.BoxGeometry(26, 3.3, 0.3), wallMat, 0, 1.65, -9.65);
    scene.add(back);
    const wain = mesh(new THREE.BoxGeometry(26, 0.12, 0.16), wainMat, 0, 0.06, -9.44);
    scene.add(wain);
    const left = mesh(new THREE.BoxGeometry(0.3, 3.3, 19), wallMat, -13, 1.65, 0);
    scene.add(left);
    const right = mesh(new THREE.BoxGeometry(0.3, 3.3, 19), wallMat, 13, 1.65, 0);
    scene.add(right);
    const leftWain = mesh(new THREE.BoxGeometry(0.16, 0.12, 19), wainMat, -12.84, 0.06, 0);
    scene.add(leftWain);
    const rightWain = mesh(new THREE.BoxGeometry(0.16, 0.12, 19), wainMat, 12.84, 0.06, 0);
    scene.add(rightWain);

    // Ground beyond the room so it is not a cut-out box in a void
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshStandardMaterial({ color: 0x1a222d, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    scene.add(ground);

    // Wall top caps
    const capMat = new THREE.MeshStandardMaterial({ color: 0x2c3646, roughness: 0.85 });
    scene.add(mesh(new THREE.BoxGeometry(26.5, 0.14, 0.42), capMat, 0, 3.34, -9.65));
    scene.add(mesh(new THREE.BoxGeometry(0.42, 0.14, 19.4), capMat, -13, 3.34, 0));
    scene.add(mesh(new THREE.BoxGeometry(0.42, 0.14, 19.4), capMat, 13, 3.34, 0));

    // Ceiling: closes the room so the pendant rods land on something
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(26.4, 19.4),
      new THREE.MeshStandardMaterial({ color: 0x11161f, roughness: 1 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.42;
    scene.add(ceiling);

    // Pendant lights
    const rodMat = new THREE.MeshStandardMaterial({ color: 0x22282f, roughness: 0.6, metalness: 0.4 });
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.5, metalness: 0.3, emissive: new THREE.Color(0xffdcae), emissiveIntensity: 0.1, side: THREE.DoubleSide });
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4e0, emissive: new THREE.Color(0xffe6bd), emissiveIntensity: 1.4, roughness: 0.5 });
    [[-6.5, -4.2], [0.5, -4.2], [7.4, -4.8], [-6.5, 2.6], [6.5, 2.6], [0, 7.0]].forEach(([x, z]) => {
      const rod = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.0, 6), rodMat, x, 2.95, z);
      rod.castShadow = false;
      scene.add(rod);
      const shade = mesh(new THREE.ConeGeometry(0.36, 0.26, 18, 1, true), shadeMat, x, 2.58, z);
      scene.add(shade);
      const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), bulbMat);
      bulb.rotation.x = Math.PI / 2;
      bulb.position.set(x, 2.4, z);
      scene.add(bulb);
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 5.2),
        new THREE.MeshBasicMaterial({
          map: poolTexture(), transparent: true, opacity: 0.3,
          depthWrite: false, blending: THREE.AdditiveBlending,
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, 0.022, z);
      pool.renderOrder = 2;
      scene.add(pool);
      if (!isSmall) {
        const glow = new THREE.PointLight(0xffd9a0, 14, 9, 2);
        glow.position.set(x, 2.6, z);
        scene.add(glow);
      }
    });

    // Reception counter
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x4c5563, roughness: 0.7 });
    const counterTopMat = new THREE.MeshStandardMaterial({ color: 0x6b7482, roughness: 0.5, metalness: 0.15 });
    const counter = mesh(new THREE.BoxGeometry(4.2, 1.0, 0.9), counterMat, 0, 0.5, 7.0);
    scene.add(counter);
    const counterTop = mesh(new THREE.BoxGeometry(4.5, 0.1, 1.1), counterTopMat, 0, 1.04, 7.0);
    scene.add(counterTop);
    const sideCounter = mesh(new THREE.BoxGeometry(0.9, 1.0, 2.4), counterMat, 1.85, 0.5, 8.1);
    scene.add(sideCounter);
    const plantPot = mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.32, 10), new THREE.MeshStandardMaterial({ color: 0x6d5b4b, roughness: 0.9 }), -2.9, 0.16, 7.4);
    scene.add(plantPot);
    const plant = mesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: 0x3f7a4d, roughness: 0.9 }), -2.9, 0.72, 7.4);
    scene.add(plant);

    // Meeting table + chairs
    const tableTop = mesh(new THREE.BoxGeometry(3.6, 0.12, 1.8), new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.6 }), 7.4, 0.78, -4.8);
    scene.add(tableTop);
    [[-1.5, -0.7], [1.5, -0.7], [-1.5, 0.7], [1.5, 0.7]].forEach(([dx, dz]) => {
      scene.add(mesh(new THREE.BoxGeometry(0.1, 0.78, 0.1), new THREE.MeshStandardMaterial({ color: 0x3a3229, roughness: 0.8 }), 7.4 + dx, 0.39, -4.8 + dz));
    });
    [[-0.9, -1.45], [0.9, -1.45], [-0.9, 1.45], [0.9, 1.45], [-2.05, 0], [2.05, 0]].forEach(([dx, dz]) => {
      const ch = buildChair('#8b95a3');
      ch.position.set(7.4 + dx, 0, -4.8 + dz);
      ch.rotation.y = dz < 0 ? 0 : Math.PI;
      scene.add(ch);
    });

    // Clutter on the meeting table: laptop, papers, mugs
    const lapMat = new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.45, metalness: 0.45 });
    const lapBase = mesh(new THREE.BoxGeometry(0.44, 0.02, 0.3), lapMat, 7.05, 0.845, -4.8);
    scene.add(lapBase);
    const lapScreen = mesh(new THREE.BoxGeometry(0.44, 0.27, 0.02), lapMat, 7.05, 0.97, -4.95);
    lapScreen.rotation.x = -0.22;
    scene.add(lapScreen);
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xece7dc, roughness: 0.9 });
    [[6.5, -4.55, 0.2], [7.9, -5.05, -0.35], [7.6, -4.6, 0.5]].forEach(([px, pz, rot]) => {
      const sheet = mesh(new THREE.BoxGeometry(0.3, 0.012, 0.22), paperMat, px, 0.847, pz);
      sheet.rotation.y = rot;
      scene.add(sheet);
    });
    const mugMat2 = new THREE.MeshStandardMaterial({ color: 0xdfd8cb, roughness: 0.6 });
    [[6.72, -5.02], [8.05, -4.58]].forEach(([px, pz]) => {
      scene.add(mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.1, 12), mugMat2, px, 0.9, pz));
    });

    // Bookshelf on the right wall
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3c, roughness: 0.82 });
    const shelf = new THREE.Group();
    shelf.position.set(12.32, 0, -1.4);
    shelf.add(mesh(new THREE.BoxGeometry(0.4, 2.1, 0.1), shelfMat, 0, 1.05, -1.0));
    shelf.add(mesh(new THREE.BoxGeometry(0.4, 2.1, 0.1), shelfMat, 0, 1.05, 1.0));
    [0.06, 0.72, 1.38, 2.04].forEach((y) => shelf.add(mesh(new THREE.BoxGeometry(0.4, 0.06, 2.0), shelfMat, 0, y, 0)));
    shelf.add(mesh(new THREE.BoxGeometry(0.06, 2.1, 2.0), shelfMat, 0.2, 1.05, 0));
    const bookCols = [0x8a5a44, 0x4a6a8a, 0x7a8a4a, 0x8a4a6a, 0xb08a52];
    [0.12, 0.78, 1.44].forEach((y, i) => {
      for (let k = 0; k < 7; k++) {
        const h = 0.24 + ((k * 7 + i * 3) % 5) * 0.022;
        shelf.add(mesh(
          new THREE.BoxGeometry(0.26, h, 0.07),
          new THREE.MeshStandardMaterial({ color: bookCols[(k + i) % bookCols.length], roughness: 0.85 }),
          0, y + h / 2, -0.82 + k * 0.125
        ));
      }
    });
    scene.add(shelf);

    // Reception counter clutter: monitor, papers, small plant
    const recScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.3),
      new THREE.MeshBasicMaterial({ map: screenTextures()[1], toneMapped: false })
    );
    recScreen.position.set(-0.6, 1.32, 6.62);
    recScreen.rotation.y = Math.PI;
    scene.add(recScreen);
    scene.add(mesh(new THREE.BoxGeometry(0.56, 0.34, 0.03), new THREE.MeshStandardMaterial({ color: 0x22282f, roughness: 0.6 }), -0.6, 1.32, 6.65));
    scene.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0x22282f, roughness: 0.6 }), -0.6, 1.15, 6.65));
    const recPaper = mesh(new THREE.BoxGeometry(0.3, 0.014, 0.22), paperMat, 0.9, 1.1, 6.9);
    recPaper.rotation.y = 0.3;
    scene.add(recPaper);
    scene.add(mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x8a7460, roughness: 0.9 }), 1.5, 1.11, 6.75));
    scene.add(mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshStandardMaterial({ color: 0x3f7a4d, roughness: 0.9 }), 1.5, 1.26, 6.75));

    // Lounge corner by reception: two armchairs, a low table, and corner plants
    const loungeMat = new THREE.MeshStandardMaterial({ color: 0x54677b, roughness: 0.92 });
    const seatGeo = new THREE.BoxGeometry(0.9, 0.4, 0.85);
    const backGeo = new THREE.BoxGeometry(0.9, 0.55, 0.16);
    [[-5.2, 6.0, 0.4], [-3.2, 6.0, -0.4]].forEach(([x, z, rot]) => {
      const chairG = new THREE.Group();
      chairG.position.set(x, 0, z);
      chairG.rotation.y = rot;
      chairG.add(mesh(seatGeo, loungeMat, 0, 0.3, 0));
      chairG.add(mesh(backGeo, loungeMat, 0, 0.68, -0.35));
      [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]].forEach(([dx, dz]) => {
        chairG.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.3, 6), new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.7 }), dx, 0.15, dz));
      });
      scene.add(chairG);
    });
    scene.add(mesh(new THREE.BoxGeometry(1.0, 0.08, 0.6), new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.7 }), -4.2, 0.42, 6.0));
    scene.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.42, 8), new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.7 }), -4.2, 0.21, 6.0));

    const plantMat = new THREE.MeshStandardMaterial({ color: 0x3d7a4f, roughness: 0.95 });
    const potMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3d, roughness: 0.9 });
    [[-11.6, -8.0, 0.5], [11.6, 6.4, 0.6], [-11.6, 4.0, 0.45]].forEach(([x, z, sc]) => {
      scene.add(mesh(new THREE.CylinderGeometry(0.26 * sc, 0.22 * sc, 0.4 * sc, 10), potMat, x, 0.2 * sc, z));
      scene.add(mesh(new THREE.IcosahedronGeometry(0.55 * sc, 0), plantMat, x, 0.85 * sc, z));
      scene.add(mesh(new THREE.IcosahedronGeometry(0.4 * sc, 0), plantMat, x + 0.12, 1.25 * sc, z - 0.1));
    });

    // Rug under the meeting table
    const meetRug = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 3.6), new THREE.MeshStandardMaterial({ color: 0x33414d, roughness: 1 }));
    meetRug.rotation.x = -Math.PI / 2;
    meetRug.position.set(7.4, 0.018, -4.8);
    meetRug.receiveShadow = true;
    scene.add(meetRug);

    // Wall detail: whiteboard, two framed prints, credenza on the left wall
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x22282f, roughness: 0.7 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.85 });
    const board = mesh(new THREE.BoxGeometry(3.1, 1.8, 0.06), whiteMat, -9.4, 1.85, -9.44);
    scene.add(board);
    const boardFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.94, 1.64),
      new THREE.MeshStandardMaterial({ map: whiteboardTexture(), roughness: 0.85 })
    );
    boardFace.position.set(-9.4, 1.85, -9.405);
    scene.add(boardFace);
    const boardFrame = mesh(new THREE.BoxGeometry(3.24, 1.94, 0.03), frameMat, -9.4, 1.85, -9.47);
    scene.add(boardFrame);
    [[9.2, 0x2f4a63], [10.6, 0x4a3a30]].forEach(([x, col]) => {
      const print = mesh(new THREE.BoxGeometry(1.0, 1.3, 0.05), new THREE.MeshStandardMaterial({ map: printArtTexture(col), roughness: 0.85 }), x, 2.0, -9.45);
      scene.add(print);
      const pf = mesh(new THREE.BoxGeometry(1.12, 1.42, 0.03), frameMat, x, 2.0, -9.48);
      scene.add(pf);
    });
    const credenza = mesh(new THREE.BoxGeometry(0.55, 0.85, 3.2), new THREE.MeshStandardMaterial({ color: 0x3a424c, roughness: 0.75 }), -12.4, 0.43, -1.6);
    scene.add(credenza);
    const coffee = mesh(new THREE.BoxGeometry(0.4, 0.55, 0.4), new THREE.MeshStandardMaterial({ color: 0x1f242a, roughness: 0.5, metalness: 0.3 }), -12.4, 1.13, -0.7);
    scene.add(coffee);
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 3.6),
      new THREE.MeshStandardMaterial({ color: 0x2b3a46, roughness: 1 })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.015, 7.2);
    rug.receiveShadow = true;
    scene.add(rug);

    // Wall screen for the task board
    const bezel = mesh(new THREE.BoxGeometry(7.9, 3.5, 0.14), new THREE.MeshStandardMaterial({ color: 0x151b22, roughness: 0.6, metalness: 0.3 }), 0, 1.95, -9.44);
    scene.add(bezel);
    const boardMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 3.1), boardMat);
    boardMesh.position.set(0, 1.95, -9.36);
    scene.add(boardMesh);

    const dynamic = new THREE.Group();
    scene.add(dynamic);

    // On a portrait screen the room is turned a quarter turn so its long side runs
    // up the screen; a phone then fills far more of the frame with the same whole floor.
    const root = new THREE.Group();
    if (portrait) root.rotation.y = Math.PI / 2;
    while (scene.children.length) root.add(scene.children[0]);
    scene.add(root);
    function worldOf(v) {
      const p = v.clone();
      return root.localToWorld(p);
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pickables = [];
    let hovered = null;
    let downPos = null;
    let focusAnim = null;

    function setPointer(ev) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    }

    function hitTest() {
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, true);
      if (!hits.length) return null;
      let obj = hits[0].object;
      while (obj && !obj.userData.memberId && !obj.userData.deptId) obj = obj.parent;
      return obj || null;
    }

    function focusOn(position, distance = 9) {
      const shift = 0;
      focusAnim = {
        t: 0,
        fromPos: camera.position.clone(),
        fromTarget: controls.target.clone(),
        toTarget: new THREE.Vector3(position.x + shift * 0.6, 1.1, position.z),
        toPos: new THREE.Vector3(position.x + shift + distance * 0.15, 9.8, position.z + distance * 0.9),
      };
    }

    function resetView() {
      focusAnim = {
        t: 0,
        fromPos: camera.position.clone(),
        fromTarget: controls.target.clone(),
        toTarget: overview.target.clone(),
        toPos: overview.pos.clone(),
      };
    }

    function onPointerDown(ev) {
      downPos = { x: ev.clientX, y: ev.clientY };
      focusAnim = null;
    }

    function onPointerUp(ev) {
      if (!downPos) return;
      const moved = Math.hypot(ev.clientX - downPos.x, ev.clientY - downPos.y);
      downPos = null;
      if (moved > 8) return;
      setPointer(ev);
      const obj = hitTest();
      if (!obj) {
        resetView();
        return;
      }
      if (obj.userData.memberId) {
        const person = dynamic.children.find((c) => c.userData.memberId === obj.userData.memberId);
        if (person) focusOn(worldOf(person.position), 11);
        cbRef.current.onSelectMember && cbRef.current.onSelectMember(obj.userData.memberId);
      } else if (obj.userData.deptId) {
        const dept = (obj.userData.dept || {});
        focusOn(worldOf(new THREE.Vector3(dept.x || 0, 0, dept.z || 0)), 11);
        cbRef.current.onSelectDept && cbRef.current.onSelectDept(obj.userData.deptId);
      }
    }

    function onPointerMove(ev) {
      setPointer(ev);
      const obj = hitTest();
      const next = obj ? obj.userData.memberId || obj.userData.deptId : null;
      renderer.domElement.style.cursor = next ? 'pointer' : 'grab';
      if (next !== hovered) {
        hovered = next;
        dynamic.traverse((child) => {
          if (child.userData.isPerson) {
            const active = child.userData.memberId === hovered;
            child.userData.hovered = active;
          }
        });
      }
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    function disposeGroup(group) {
      while (group.children.length) {
        const c = group.children.pop();
        c.traverse((n) => {
          if (n.geometry) n.geometry.dispose();
          if (n.material) {
            const mats = Array.isArray(n.material) ? n.material : [n.material];
            mats.forEach((m) => {
              if (m.map && m.map !== blobTexCache && m.map !== poolTexCache && m.map !== rugTexCache.t) m.map.dispose();
              m.dispose();
            });
          }
        });
      }
    }

    function rebuild({ members: mems, departments: depts, tasks: tks, lang: language }) {
      disposeGroup(dynamic);
      pickables = [];

      (depts || []).forEach((dept) => {
        const rugCol = new THREE.Color(0x2b323c).lerp(new THREE.Color(dept.color), 0.22);
        const zone = new THREE.Mesh(
          new THREE.PlaneGeometry(dept.w + 0.6, dept.d + 0.6),
          new THREE.MeshStandardMaterial({ color: rugCol, map: rugTexture(), roughness: 1, metalness: 0 })
        );
        zone.rotation.x = -Math.PI / 2;
        zone.position.set(dept.x, 0.016, dept.z);
        zone.userData.deptId = dept.id;
        zone.userData.dept = dept;
        zone.receiveShadow = true;
        dynamic.add(zone);
        pickables.push(zone);

        // desks + chairs (two workstations per zone)
        [-1.35, 1.35].forEach((dx) => {
          const desk = buildDesk(dept.color);
          desk.position.set(dept.x + dx + (Math.random() - 0.5) * 0.08, 0, dept.z - 0.55 + (Math.random() - 0.5) * 0.06);
          desk.rotation.y = (Math.random() - 0.5) * 0.12;
          dynamic.add(desk);
          const chair = buildChair(dept.color);
          chair.position.set(dept.x + dx + (Math.random() - 0.5) * 0.22, 0, dept.z + 0.55 + (Math.random() - 0.5) * 0.14);
          chair.rotation.y = Math.PI + (Math.random() - 0.5) * 0.5;
          dynamic.add(chair);
        });

        const sign = makeSign(language === 'ar' ? dept.nameAr || dept.nameEn : dept.nameEn || dept.nameAr, {
          h: 110, font: 52, bg: 'rgba(8,12,17,0.88)', color: '#f4f8ff',
        });
        sign.position.set(dept.x + dept.w / 2 - 0.62, 0, dept.z - dept.d / 2 + 0.18);
        sign.rotation.y = -0.18;
        dynamic.add(sign);
      });

      const byDept = {};
      (mems || []).forEach((m) => {
        byDept[m.deptId] = byDept[m.deptId] || [];
        byDept[m.deptId].push(m);
      });

      (mems || []).forEach((m) => {
        const dept = (depts || []).find((d) => d.id === m.deptId);
        const idx = dept ? byDept[m.deptId].indexOf(m) : 0;
        const off = OFFSETS[idx % OFFSETS.length];
        const person = buildPerson(m);
        person.position.set(dept ? dept.x + off[0] : (idx - 1) * 1.8, 0, dept ? dept.z + 1.45 + off[1] * 0.25 : 5.0);
        person.userData.memberId = m.id;
        person.userData.isPerson = true;
        person.userData.phase = Math.random() * Math.PI * 2;
        person.traverse((n) => { n.userData.memberId = m.id; });

        const label = makeLabel(
          (language === 'ar' ? m.nameAr || m.nameEn : m.nameEn || m.nameAr).replace(' (demo)', ''),
          { worldW: 1.9, h: 96, font: 42, bg: 'rgba(8,12,17,0.85)' }
        );
        label.position.set(0, 1.95, 0);
        person.add(label);

        dynamic.add(person);
        pickables.push(person);
      });

      const recLabel = makeLabel(language === 'ar' ? 'الاستقبال' : 'Reception', { worldW: 2.0, h: 110, font: 46, bg: 'rgba(8,12,17,0.86)' });
      recLabel.position.set(0, 1.45, 7.15);
      dynamic.add(recLabel);
      const meetLabel = makeLabel(language === 'ar' ? 'غرفة الاجتماعات' : 'Meeting room', { worldW: 3.0, bg: 'rgba(8,12,17,0.86)' });
      meetLabel.position.set(7.4, 1.75, -4.8);
      dynamic.add(meetLabel);

      if (boardMesh.material.map) boardMesh.material.map.dispose();
      boardMesh.material.map = boardTexture(tks || [], language || 'en');
      boardMesh.material.needsUpdate = true;
    }

    apiRef.current = { rebuild };

    function resize() {
      if (!host.clientWidth || !host.clientHeight) return;
      renderer.setSize(host.clientWidth, host.clientHeight, false);
      camera.aspect = host.clientWidth / host.clientHeight;
      camera.updateProjectionMatrix();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const clock = new THREE.Clock();
    let raf = 0;
    function loop() {
      raf = requestAnimationFrame(loop);
      const t = clock.getElapsedTime();

      dynamic.children.forEach((child) => {
        if (!child.userData.isPerson) return;
        const phase = child.userData.phase || 0;
        child.position.y = Math.sin(t * 1.3 + phase) * 0.02;
        const arms = child.userData.arms;
        if (arms) {
          arms[0].rotation.x = Math.sin(t * 1.1 + phase) * 0.09;
          arms[1].rotation.x = Math.sin(t * 1.1 + phase + Math.PI) * 0.09;
        }
        const targetScale = child.userData.hovered ? 1.06 : 1;
        child.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.15);
      });

      if (focusAnim) {
        focusAnim.t = Math.min(1, focusAnim.t + 0.045);
        const e = 1 - Math.pow(1 - focusAnim.t, 3);
        camera.position.lerpVectors(focusAnim.fromPos, focusAnim.toPos, e);
        controls.target.lerpVectors(focusAnim.fromTarget, focusAnim.toTarget, e);
        if (focusAnim.t >= 1) focusAnim = null;
      }

      controls.update();
      renderer.render(scene, camera);
    }
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (apiRef.current) apiRef.current.rebuild({ members, departments, tasks, lang });
  }, [members, departments, tasks, lang]);

  return <div className="scene-host" ref={hostRef} />;
}
