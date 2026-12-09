import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import {
  Package,
  Box,
  Copy,
  CheckCircle,
  RotateCcw,
  Maximize2,
  Eye,
  Sliders,
  Tag,
  Palette,
  ChevronDown,
  ChevronUp,
  Sparkles,
  FileText,
  HelpCircle,
  Lock,
  Unlock,
  ExternalLink,
  Download,
  Code,
  Shield,
  ShoppingCart,
  Disc,
  Sun,
  Moon
} from 'lucide-react';

import {
  generateBenchShellSCAD,
  generateBenchDrawerSCAD,
  generateBenchLidSCAD,
  generateBenchLatchSCAD,
  generateBenchLabelSCAD,
  generateBenchFullAssemblySCAD,
} from './benchV2Generator';

import { generateOrbitalSCAD } from './orbitalGenerator';
import { TRANSLATIONS } from './i18n';

// ==========================================
// 1. FIREBASE, APP CHECK & CHECKOUT CONFIGURATION
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyB8ZEOzGOGeWRUYyWbZrkM_5Bl2OR37tyc",
  authDomain: "fieldmatrix-3d.firebaseapp.com",
  projectId: "fieldmatrix-3d",
  storageBucket: "fieldmatrix-3d.firebasestorage.app",
  messagingSenderId: "319878094871",
  appId: "1:319878094871:web:1eeeb9304d718e13887c52",
  measurementId: "G-PZPVDS18S2"
};

const FIRESTORE_COLLECTION = "fieldmatrix_orders";

// Safe clipboard copy with fallback for restricted mobile WebViews (e.g. Etsy in-app browser)
const safeCopyText = (text) => {
  try {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => { });
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  } catch {
    // Never block checkout or UI flow if clipboard is restricted
  }
};

// ==========================================
// 2. PRESET DEFINITIONS (BENCH & CARGO)
// ==========================================
const BENCH_PRESETS = {
  Starter: {
    id: 'Starter',
    label: 'Starter',
    summary: '1 Tier • 35mm Entry Kit',
    tiers: 1,
    numDrawers: 2,
    width: 200,
    depth: 150,
    height: 35,
    lidStyle: 1,
    etsyPrice: 94.04
  },
  Trace: {
    id: 'Trace',
    label: 'Trace',
    summary: '2 Tiers • 35mm Low-Profile',
    tiers: 2,
    numDrawers: 2,
    width: 200,
    depth: 150,
    height: 35,
    lidStyle: 1,
    etsyPrice: 151.86
  },
  Trail: {
    id: 'Trail',
    label: 'Trail',
    summary: '2 Tiers • 50mm Standard',
    tiers: 2,
    numDrawers: 2,
    width: 200,
    depth: 150,
    height: 50,
    lidStyle: 2,
    etsyPrice: 177.85
  },
  Pursuit: {
    id: 'Pursuit',
    label: 'Pursuit',
    summary: '3 Tiers • 50mm Deep Bay',
    tiers: 3,
    numDrawers: 2,
    width: 200,
    depth: 150,
    height: 50,
    lidStyle: 3,
    etsyPrice: 253.58
  },
  Frontier: {
    id: 'Frontier',
    label: 'Frontier',
    summary: '3 Tiers • 70mm Heavy Duty',
    tiers: 3,
    numDrawers: 3,
    width: 200,
    depth: 150,
    height: 70,
    lidStyle: 3,
    etsyPrice: 330.47
  }
};

const CARGO_PRESETS = {
  Trace: {
    id: 'Trace',
    label: 'Trace',
    summary: '80×60×32mm Total',
    width: 80,
    length: 60,
    height: 16,
    compX: 2,
    compY: 1,
    etsyPrice: 19.00
  },
  Trail: {
    id: 'Trail',
    label: 'Trail',
    summary: '120×90×40mm Total',
    width: 120,
    length: 90,
    height: 20,
    compX: 2,
    compY: 2,
    etsyPrice: 27.00
  },
  Pursuit: {
    id: 'Pursuit',
    label: 'Pursuit',
    summary: '160×120×50mm Total',
    width: 160,
    length: 120,
    height: 25,
    compX: 3,
    compY: 2,
    etsyPrice: 44.00
  },
  Frontier: {
    id: 'Frontier',
    label: 'Frontier',
    summary: '200×150×70mm Total',
    width: 200,
    length: 150,
    height: 35,
    compX: 4,
    compY: 3,
    etsyPrice: 82.00
  }
};

// ==========================================
// 3. MODULAR PRODUCT CATALOG REGISTRY
// ==========================================
const PRODUCT_CATALOG = {
  bench: {
    id: 'bench',
    codePrefix: 'BENCH-',
    name: 'The Bench Matrix',
    subtitle: 'Modular V-Rail Workbench System',
    etsyUrl: 'https://www.etsy.com/ca/listing/4631669934',
    hasOpenScadGenerator: true
  },
  cargo: {
    id: 'cargo',
    codePrefix: 'CARGO-',
    name: 'The Cargo Matrix',
    subtitle: 'Print-in-Place Hinged Clamshell Case',
    etsyUrl: 'https://www.etsy.com/ca/listing/4627569875',
    hasOpenScadGenerator: true
  },
  ammo: {
    id: 'ammo',
    codePrefix: 'AMMO-',
    name: 'The Ammo Matrix',
    subtitle: 'Ballistic Vault Series',
    etsyUrl: 'https://www.etsy.com/shop/FieldMatrix3D',
    etsyUrlsByCategory: {
      Rimfire: 'https://www.etsy.com/ca/listing/4629029668',
      Pistol: 'https://www.etsy.com/ca/listing/4629668569',
      Rifle: 'https://www.etsy.com/ca/listing/4629731593',
      Shotgun: 'https://www.etsy.com/ca/listing/4629752306',
    },
    hasOpenScadGenerator: true
  },
  orbital: {
    id: 'orbital',
    codePrefix: 'ORBITAL-',
    name: 'The Orbital Matrix',
    subtitle: '4-Tray Swing-Out Storage Box',
    etsyUrl: 'https://www.etsy.com/ca/listing/4635259173',
    hasOpenScadGenerator: true
  }
};

let db = null;
let auth = null;
try {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
  signInAnonymously(auth).catch((err) => {
    console.warn("Anonymous auth optional/skipped:", err.message);
  });
} catch (err) {
  console.warn("Firebase init error:", err);
}

// ==========================================
// 4. BAMBU LAB PETG COLOR PALETTE (13 COLORS)
// ==========================================
const BAMBU_PETG_COLORS = [
  { id: 'petg-orange', name: 'Orange', hex: '#F36B21' },
  { id: 'petg-red', name: 'Red', hex: '#BF292D' },
  { id: 'petg-yellow', name: 'Yellow', hex: '#F6C129' },
  { id: 'petg-green', name: 'Green', hex: '#00A050' },
  { id: 'petg-navy-blue', name: 'Navy Blue', hex: '#1C294D' },
  { id: 'petg-reflex-blue', name: 'Reflex Blue', hex: '#1E3A8A' },
  { id: 'petg-white', name: 'White', hex: '#F2F2F2' },
  { id: 'petg-dark-beige', name: 'Dark Beige', hex: '#9E8569' },
  { id: 'petg-black', name: 'Black', hex: '#222222' },
  { id: 'petg-dark-brown', name: 'Dark Brown', hex: '#3E2723' },
  { id: 'petg-misty-blue', name: 'Misty Blue', hex: '#7B9095' },
  { id: 'petg-gray', name: 'Gray', hex: '#888888' },
  { id: 'petg-pine-green', name: 'Pine Green', hex: '#2C4C3B' }
];


const P1S_MAX_HEIGHT_MM = 250.0;
const AMMO_CALIBERS = {
  '22lr': { id: '22lr', name: '.22 Long Rifle', short: '22LR', category: 'Rimfire', holeDia: 6.0, pitch: 7.8, oal: 25.4, trayZ: 14.5, shellZ: 36.0, badge: 'LAUNCH' },
  '17hmr': { id: '17hmr', name: '.17 HMR', short: '.17HMR', category: 'Rimfire', holeDia: 6.0, pitch: 7.8, oal: 34.3, trayZ: 18.0, shellZ: 45.0 },
  '9mm': { id: '9mm', name: '9x19mm Parabellum', short: '9MM', category: 'Pistol', holeDia: 10.3, pitch: 12.2, oal: 29.7, trayZ: 16.5, shellZ: 40.5 },
  '45acp': { id: '45acp', name: '.45 ACP', short: '.45ACP', category: 'Pistol', holeDia: 12.5, pitch: 14.5, oal: 32.4, trayZ: 18.0, shellZ: 43.0 },
  '357mag': { id: '357mag', name: '.38 Spl / .357 Mag', short: '.357', category: 'Pistol', holeDia: 10.2, pitch: 12.2, oal: 40.4, trayZ: 22.0, shellZ: 51.0 },
  '44mag': { id: '44mag', name: '.44 S&W Spl / .44 Mag', short: '.44MAG', category: 'Pistol', holeDia: 12.0, pitch: 15.0, oal: 40.9, trayZ: 22.0, shellZ: 53.0 },
  '45colt': { id: '45colt', name: '.45 Colt (.45 LC)', short: '.45LC', category: 'Pistol', holeDia: 12.6, pitch: 15.0, oal: 40.6, trayZ: 22.0, shellZ: 53.0 },
  '223rem': { id: '223rem', name: '.223 Rem / 5.56 NATO', short: '5.56', category: 'Rifle', holeDia: 10.0, pitch: 12.0, oal: 57.4, trayZ: 28.0, shellZ: 68.0 },
  '308win': { id: '308win', name: '.308 Win / 7.62 NATO', short: '.308', category: 'Rifle', holeDia: 12.4, pitch: 14.6, oal: 71.1, trayZ: 34.0, shellZ: 82.0 },
  '270win': { id: '270win', name: '.270 Winchester', short: '.270', category: 'Rifle', holeDia: 12.4, pitch: 14.6, oal: 84.8, trayZ: 40.0, shellZ: 95.5 },
  '3006': { id: '3006', name: '.30-06 Springfield', short: '.30-06', category: 'Rifle', holeDia: 12.4, pitch: 14.6, oal: 84.8, trayZ: 40.0, shellZ: 95.5 },
  '300wm': { id: '300wm', name: '.300 Win Mag', short: '.300WM', category: 'Rifle', holeDia: 13.8, pitch: 16.2, oal: 85.0, trayZ: 40.0, shellZ: 96.0 },
  '20ga': { id: '20ga', name: '20 Gauge (2.75" / 3")', short: '20GA', category: 'Shotgun', holeDia: 19.8, pitch: 22.0, oal: 70.0, trayZ: 35.0, shellZ: 81.0 },
  '12ga': { id: '12ga', name: '12 Gauge (2.75" / 3")', short: '12GA', category: 'Shotgun', holeDia: 21.2, pitch: 23.5, oal: 70.0, trayZ: 35.0, shellZ: 81.0 },
};

const AMMO_ETSY_PRESETS = [
  { id: '50', rounds: 50, cols: 10, rows: 5, label: 'Standard Retail Box' },
  { id: '100', rounds: 100, cols: 10, rows: 10, label: 'Weekend Range Pack' },
  { id: '250', rounds: 250, cols: 25, rows: 10, label: 'Half-Brick Bulk Case' },
];
const TIER_CLEARANCE_PER_DRAWER_MM = 2.15;
const TIER_FRAME_BASE_TOP_MM = 1.5;

function InfoPopover({ title, text, formula }) {
  const [open, setOpen] = useState(false);
  const popRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <span
      ref={popRef}
      className="relative inline-flex items-center ml-1.5 align-middle"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className={`w-4 h-4 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${open
          ? 'bg-[#38bdf8] text-[#0b0f19]'
          : 'bg-[#1e293b] text-[#94a3b8] hover:bg-[#334155] hover:text-white'
          }`}
      >
        <HelpCircle size={11} />
      </span>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-64 p-3 rounded-lg bg-[#0f172a] border border-[#38bdf8]/50 shadow-2xl z-50 text-left pointer-events-auto"
        >
          <div className="text-[11px] font-bold text-[#38bdf8] mb-1">{title}</div>
          <p className="text-[11px] leading-relaxed text-[#cbd5e1] font-normal">{text}</p>
          {formula && (
            <div className="mt-1.5 pt-1.5 border-t border-[#1e293b] text-[10px] font-mono text-[#fda4af]">
              {formula}
            </div>
          )}
        </div>
      )}
    </span>
  );
}

function createLabelTexture(text, bgHex = '#1F2022', textHex = '#9B7E64', fontName = 'Inter') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);

  if (text && text.trim() !== '') {
    ctx.fillStyle = textHex;
    const clean = text.trim();
    const fontSize = clean.length > 16 ? 38 : clean.length > 11 ? 48 : 60;
    ctx.font = `700 ${fontSize}px "${fontName}"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Pass canvas.width - 44 (468px) as maxWidth so text never touches the label edges!
    ctx.fillText(clean, canvas.width / 2, canvas.height / 2 + 2, canvas.width - 44);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createCargoLidTexture(text, textHex = '#1A1A1A', fontName = 'Impact', showBorder = true) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (showBorder) {
    const x0 = 38;
    const y0 = 38;
    const x1 = canvas.width - 38;
    const y1 = canvas.height - 38;
    const chamf = 34; // 45-degree tactical corner bevel

    ctx.strokeStyle = textHex;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(x0 + chamf, y0);
    ctx.lineTo(x1 - chamf, y0);
    ctx.lineTo(x1, y0 + chamf);
    ctx.lineTo(x1, y1 - chamf);
    ctx.lineTo(x1 - chamf, y1);
    ctx.lineTo(x0 + chamf, y1);
    ctx.lineTo(x0, y1 - chamf);
    ctx.lineTo(x0, y0 + chamf);
    ctx.closePath();
    ctx.stroke();
  }

  if (text && text.trim() !== '') {
    const clean = text.trim();
    ctx.fillStyle = textHex;
    const fontSize = clean.length > 18 ? 64 : clean.length > 14 ? 78 : clean.length > 10 ? 102 : 128;
    ctx.font = `900 ${fontSize}px "${fontName}"`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Constrain text strictly inside the chamfered border frame (860px max width)!
    const safeInnerWidth = showBorder ? canvas.width - 164 : canvas.width - 80;
    ctx.fillText(clean, canvas.width / 2, canvas.height / 2, safeInnerWidth);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function createBadgeTexture({
  caliberSpec,
  customText,
  showRoundCount = false,
  fontFamily = 'Impact',
  lidColorHex = '#000000',
  accentColorHex = '#F36B21',
  rounds = 50,
  showBorder = true
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // 1. CLEAR TRANSPARENT BACKGROUND
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // 2. OPTIONAL BORDER
  if (showBorder) {
    ctx.strokeStyle = accentColorHex;
    ctx.lineWidth = 16;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);
  }

  ctx.fillStyle = accentColorHex;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  let title = '';
  if (customText !== undefined && customText !== null) {
    title = String(customText).trim();
  } else if (caliberSpec && caliberSpec.short) {
    title = String(caliberSpec.short).trim();
  }

  const sub = showRoundCount ? `${rounds} RDS` : '';
  // Keep a clean 48px padding inside the 24px border on both sides (1024 - 160 = 864px max)
  const safeInnerWidth = showBorder ? canvas.width - 160 : canvas.width - 80;

  if (title.length > 0) {
    const titleSize = title.length > 14 ? 76 : title.length > 10 ? 98 : title.length > 7 ? 124 : 150;
    ctx.font = `900 ${titleSize}px "${fontFamily}"`;
    ctx.fillText(
      title,
      canvas.width / 2,
      sub.length > 0 ? canvas.height * 0.42 : canvas.height * 0.5,
      safeInnerWidth
    );
  }

  if (sub.length > 0) {
    ctx.font = title.length > 0 ? `700 68px "${fontFamily}"` : `700 110px "${fontFamily}"`;
    ctx.fillText(
      sub,
      canvas.width / 2,
      title.length > 0 ? canvas.height * 0.75 : canvas.height * 0.5,
      safeInnerWidth
    );
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createDimensionSprite(text, isWarning = false) {
  const dpr = 3;
  const logicalW = 320;
  const logicalH = 84;
  const canvas = document.createElement('canvas');
  canvas.width = logicalW * dpr;
  canvas.height = logicalH * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  ctx.fillStyle = isWarning ? 'rgba(145, 28, 28, 0.96)' : 'rgba(11, 17, 32, 0.94)';
  const r = 16;
  ctx.beginPath();
  ctx.moveTo(8 + r, 8);
  ctx.lineTo(312 - r, 8);
  ctx.quadraticCurveTo(312, 8, 312, 8 + r);
  ctx.lineTo(312, 76 - r);
  ctx.quadraticCurveTo(312, 76, 312 - r, 76);
  ctx.lineTo(8 + r, 76);
  ctx.quadraticCurveTo(8, 76, 8, 76 - r);
  ctx.lineTo(8, 8 + r);
  ctx.quadraticCurveTo(8, 8, 8 + r, 8);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = isWarning ? '#ff8080' : '#38bdf8';
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 31px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 43);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(52, 13.6, 1);
  sprite.renderOrder = 999;
  return sprite;
}

function createDrawerContourPoints(hw, hd, cornerR, notchR, openSide, handlePos, inset = 0) {
  const w = hw - inset;
  const d = hd - inset;
  const r = Math.max(1.5, cornerR - inset);

  const isBLNotch = openSide === 'left' && handlePos === 'Front';
  const isBRNotch = openSide === 'right' && handlePos === 'Front';
  const isTRNotch = openSide === 'right' && handlePos === 'Back';
  const isTLNotch = openSide === 'left' && handlePos === 'Back';

  const nR = Math.min(Math.min(w, d) * 0.75, notchR + inset);
  const pts = [];
  const segs = 18;

  const addArc = (cx, cy, radius, startAngle, endAngle) => {
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = startAngle + t * (endAngle - startAngle);
      pts.push(new THREE.Vector2(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius));
    }
  };

  if (isBLNotch) addArc(-w, -d, nR, Math.PI / 2, 0);
  else addArc(-w + r, -d + r, r, Math.PI, (3 * Math.PI) / 2);

  if (isBRNotch) addArc(w, -d, nR, Math.PI, Math.PI / 2);
  else addArc(w - r, -d + r, r, (3 * Math.PI) / 2, 2 * Math.PI);

  if (isTRNotch) addArc(w, d, nR, (3 * Math.PI) / 2, Math.PI);
  else addArc(w - r, d - r, r, 0, Math.PI / 2);

  if (isTLNotch) addArc(-w, d, nR, 0, -Math.PI / 2);
  else addArc(-w + r, d - r, r, Math.PI / 2, Math.PI);

  return pts;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('bench');
  const [lang, setLang] = useState(() => {
    if (typeof window === 'undefined') return 'en';
    const params = new URLSearchParams(window.location.search);
    const qLang = (params.get('lang') || '').toLowerCase();
    if (qLang === 'fr' || qLang === 'en') return qLang;
    try {
      const saved = localStorage.getItem('fm_lang');
      if (saved === 'fr' || saved === 'en') return saved;
    } catch (e) { }
    return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  });
  const toggleLang = useCallback((nextLang) => {
    setLang(nextLang);
    try { localStorage.setItem('fm_lang', nextLang); } catch (e) { }
  }, []);
  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = lang;
  }, [lang]);
  const t = useCallback(
    (key) => TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key] ?? key,
    [lang]
  );
  const colorName = useCallback(
    (col) => (col ? (TRANSLATIONS[lang]?.[`color_${col.id}`] ?? col.name) : ''),
    [lang]
  );
  const [lockedProductSlug, setLockedProductSlug] = useState(null); // 'bench' | 'cargo' | 'ammo' | 'orbital' | null
  const [lockedAmmoCategory, setLockedAmmoCategory] = useState(null); // 'Rimfire' | 'Pistol' | 'Rifle' | 'Shotgun' | null
  const [isSuccessPage, setIsSuccessPage] = useState(false);
  useEffect(() => {
    const path = window.location.pathname.toLowerCase().replace(/^\/+|\/+$/g, '');
    const params = new URLSearchParams(window.location.search);

    if (path === 'success') {
      setIsSuccessPage(true);
      return;
    }

    // Check if the path matches a product slug (e.g. /cargo, /ammo, /bench, /orbital)
    if (path && PRODUCT_CATALOG[path]) {
      setActiveTab(path);
      setLockedProductSlug(path);
      setIsEtsyMode(true); // Automatically lock to Etsy purchase funnel
    }

    // Parse optional ?cal= parameter for Ammo Matrix category locking (e.g. /ammo?cal=22lr, 9mm, 308win, 12ga or category name)
    const calParam = (params.get('cal') || params.get('category') || '').toLowerCase().trim();
    if (calParam) {
      const categoryDefaults = {
        rimfire: { category: 'Rimfire', calId: '22lr' },
        pistol: { category: 'Pistol', calId: '9mm' },
        rifle: { category: 'Rifle', calId: '308win' },
        shotgun: { category: 'Shotgun', calId: '12ga' },
      };
      if (AMMO_CALIBERS[calParam]) {
        const spec = AMMO_CALIBERS[calParam];
        setLockedAmmoCategory(spec.category);
        setAmmoCaliber(spec.id);
        setAmmoLidTitle(spec.short);
      } else if (categoryDefaults[calParam]) {
        const def = categoryDefaults[calParam];
        const spec = AMMO_CALIBERS[def.calId];
        setLockedAmmoCategory(def.category);
        setAmmoCaliber(spec.id);
        setAmmoLidTitle(spec.short);
      }
    }
  }, []);
  const [showModal, setShowModal] = useState(false);
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const [designCode, setDesignCode] = useState('');
  const isLocalDevHost =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const [adminMode, setAdminMode] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(isLocalDevHost);

  // <-- PASTE THE USEEFFECT RIGHT HERE -->
  useEffect(() => {
    document.title = `Field Matrix - ${PRODUCT_CATALOG[activeTab]?.name || 'Configurator'}`;
  }, [activeTab]);
  // <------------------------------------>

  const [recallCode, setRecallCode] = useState('');
  const [filamentStock, setFilamentStock] = useState({}); // { [colorId]: 'in_stock' | 'backorder' | 'sold_out' }
  const [backorderEta, setBackorderEta] = useState('3–5 business days');
  const [stockSaving, setStockSaving] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const [modalTab, setModalTab] = useState('spec'); // 'spec' | 'scad'
  const [scadExportMode, setScadExportMode] = useState('full'); // 'full' | 'box_only' | 'text_only' | 'hinge' | 'latch'
  const [scadCopied, setScadCopied] = useState(false);
  const logoClickRef = useRef({ count: 0, timer: null });

  // ==========================================
  // PRODUCT 3 STATE: THE AMMO MATRIX
  // ==========================================
  const [ammoCaliber, setAmmoCaliber] = useState('9mm');
  const [ammoPreset, setAmmoPreset] = useState('50');
  const [ammoCols, setAmmoCols] = useState(10);

  const [ammoRows, setAmmoRows] = useState(5);
  const [ammoLidFont, setAmmoLidFont] = useState('Impact');
  const [enableAmmoLidBorder, setEnableAmmoLidBorder] = useState(true);

  // Colors are stored as IDs to match the Swatch Grid!
  const [ammoBaseColorId, setAmmoBaseColorId] = useState('petg-pine-green');
  const [ammoLidColorId, setAmmoLidColorId] = useState('petg-black');
  const [ammoTrayColorId, setAmmoTrayColorId] = useState('petg-dark-beige');
  const [ammoLatchColorId, setAmmoLatchColorId] = useState('petg-orange');
  const [ammoColorTab, setAmmoColorTab] = useState('base'); // 'base' | 'lid' | 'tray' | 'latch'

  const activeAmmoBaseColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === ammoBaseColorId) || BAMBU_PETG_COLORS[12],
    [ammoBaseColorId]
  );
  const activeAmmoLidColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === ammoLidColorId) || BAMBU_PETG_COLORS[8],
    [ammoLidColorId]
  );
  const activeAmmoTrayColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === ammoTrayColorId) || BAMBU_PETG_COLORS[7],
    [ammoTrayColorId]
  );
  const activeAmmoLatchColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === ammoLatchColorId) || BAMBU_PETG_COLORS[0],
    [ammoLatchColorId]
  );

  // Text & Viewport States
  const [ammoLidTitle, setAmmoLidTitle] = useState('9MM');
  const [showAmmoRoundCount, setShowAmmoRoundCount] = useState(true);
  const [ammoHingeAngle, setAmmoHingeAngle] = useState(0);
  const [ammoTrayPose, setAmmoTrayPose] = useState('seated'); // 'seated', 'extracted', 'bench'
  const [showAmmoRounds, setShowAmmoRounds] = useState(true);
  const [showMagnetXray, setShowMagnetXray] = useState(false);

  // Derived Ammo Matrix Geometry (254.5mm max outer shell fits 256x256mm build plate)
  const currentCalSpec = AMMO_CALIBERS[ammoCaliber] || AMMO_CALIBERS['22lr'];

  // Max even columns & max rows that fit on a 256mm plate (including 6.5mm spine + 6.4mm tray wall + 12.8mm shell wall)
  const maxSafeCols = Math.min(24, Math.max(2, Math.floor((254.5 - 25.7) / currentCalSpec.pitch / 2) * 2));
  const maxSafeRows = Math.min(20, Math.max(3, Math.floor((254.5 - 19.2) / currentCalSpec.pitch)));

  // Enforce strictly EVEN columns (2, 4, 6, 8, 10...) so the tray & handle are 100% balanced!
  const evenAmmoCols = Math.max(2, Math.round(ammoCols / 2) * 2);
  const clampedAmmoCols = Math.min(Math.max(2, evenAmmoCols), maxSafeCols);
  const clampedAmmoRows = Math.min(Math.max(3, ammoRows), maxSafeRows);
  const ammoTotalRounds = clampedAmmoCols * clampedAmmoRows;

  // Dynamic Caliber-Aware Presets (Guarantees 3 distinct sizes for EVERY caliber so two buttons never light up together!)
  const getCaliberPresets = (calSpec = currentCalSpec) => {
    const mCols = Math.min(24, Math.max(2, Math.floor((254.5 - 25.7) / calSpec.pitch / 2) * 2));
    const mRows = Math.min(20, Math.max(3, Math.floor((254.5 - 19.2) / calSpec.pitch)));

    if (calSpec.category === 'Shotgun') {
      // 20GA & 12GA: Right-sized real-world tiers (24 / 48 / 64 shells); sliders still allow custom up to plate max
      return [
        { id: '50', cols: Math.min(6, mCols), rows: Math.min(4, mRows), label: 'Standard Retail Box' },
        { id: '100', cols: Math.min(8, mCols), rows: Math.min(6, mRows), label: 'Weekend Range Pack' },
        { id: '250', cols: Math.min(8, mCols), rows: Math.min(8, mRows), label: 'Bulk Range Case' },
      ];
    }
    if (calSpec.category === 'Rifle') {
      // Rifle: Right-sized real-world tiers (20 / 50 / 100 rounds); sliders still allow custom up to plate max
      return [
        { id: '50', cols: Math.min(4, mCols), rows: Math.min(5, mRows), label: 'Standard Retail Box' },
        { id: '100', cols: Math.min(10, mCols), rows: Math.min(5, mRows), label: 'Weekend Range Pack' },
        { id: '250', cols: Math.min(10, mCols), rows: Math.min(10, mRows), label: 'Bulk Range Case' },
      ];
    }
    // Rimfire & Pistol: Standard (10x5), Weekend (min(10, mCols-2) x min(10, mRows-2)), Bulk (Max Safe Plate)
    const bulkCols = mCols;
    const bulkRows = Math.min(12, mRows);
    const wkndCols = Math.min(10, Math.max(4, bulkCols - 2));
    const wkndRows = Math.min(10, Math.max(4, bulkRows - 2));
    const stdCols = Math.min(10, wkndCols);
    const stdRows = Math.min(5, Math.max(3, wkndRows - 2));

    return [
      { id: '50', cols: stdCols, rows: stdRows, label: 'Standard Retail Box' },
      { id: '100', cols: wkndCols, rows: wkndRows, label: 'Weekend Range Pack' },
      { id: '250', cols: bulkCols, rows: bulkRows, label: 'Half-Brick Bulk Case' },
    ];
  };

  const activeAmmoPresets = getCaliberPresets(currentCalSpec);

  // Standing Tray & Exterior Shell Millimeter Math (Even columns = zero empty phantom space!)
  const ammoSpineAllowance = clampedAmmoCols > 1 ? 6.5 : 0;
  const ammoTrayX = currentCalSpec
    ? Number((clampedAmmoCols * currentCalSpec.pitch + ammoSpineAllowance + 6.4).toFixed(2))
    : 120;
  const ammoTrayY = Number((clampedAmmoRows * currentCalSpec.pitch + 6.4).toFixed(1));
  const ammoTrayZ = currentCalSpec.trayZ;

  const ammoShellX = Number((ammoTrayX + 12.8).toFixed(1));
  const ammoShellY = Number((ammoTrayY + 12.8).toFixed(1));
  const ammoShellZ = currentCalSpec ? Math.ceil(currentCalSpec.oal + 32) : 58;

  // Magnet scaling: 2 pairs (4 magnets) under 150mm, 3 pairs (6 magnets) at or above 150mm
  const ammoMagnetPairs = Math.max(ammoShellX, ammoShellY) >= 150 ? 6 : 4;
  const ammoTotalMagnets = ammoMagnetPairs * 2;

  // --- DYNAMIC MAGNET SIZING LOGIC ---
  const isAmmoBulk = ammoTotalRounds >= 150;
  const isAmmoWeekend = ammoTotalRounds >= 75 && ammoTotalRounds < 150;
  const isShotgun = currentCalSpec?.category === 'Shotgun';
  const isRifle = currentCalSpec?.category === 'Rifle';

  let activeMagnetDia = 5.0; // Default Light Duty (5x2mm)
  if (isShotgun || isAmmoBulk) {
    activeMagnetDia = 8.0; // Heavy Duty (8x2mm)
  } else if (isAmmoWeekend || isRifle) {
    activeMagnetDia = 6.0; // Medium Duty (6x2mm)
  }

  // Dynamic Lid Character Limit based on inner border width (78% of shell width minus 8mm frame)
  const ammoInnerFrameWidthMm = Math.max(24, ammoShellX * 0.78 - (enableAmmoLidBorder ? 12 : 4));
  const ammoMaxLidChars = Math.max(5, Math.min(18, Math.floor(ammoInnerFrameWidthMm / 7.5)));

  // Auto-trim Ammo Lid Title if the user reduces box columns
  useEffect(() => {
    if (ammoLidTitle && ammoLidTitle.trim().length > ammoMaxLidChars) {
      setAmmoLidTitle((prev) => prev.trim().slice(0, ammoMaxLidChars));
    }
  }, [ammoMaxLidChars, ammoLidTitle]);

  // Shared Ammo Matrix Mass, Print Time & COGS Pricing Metrics (Synced with Bench Matrix Rates)
  const ammoCostMetrics = useMemo(() => {
    const shellGrams =
      (ammoShellX * ammoShellY * 3.2 + (ammoShellX + ammoShellY) * 2 * ammoShellZ * 2.8) * 0.00127;
    const trayGrams = ammoTrayX * ammoTrayY * ammoTrayZ * 0.38 * 0.00127;
    const tpuPadGrams = ammoTrayX * ammoTrayY * 5.5 * 0.22 * 0.00121;
    const totalGrams = Math.round(shellGrams + trayGrams + tpuPadGrams);
    const totalHours = Number((totalGrams / 28).toFixed(1));

    const filamentCost = (totalGrams / 1000) * 17.99; // Bambu Lab PETG/TPU avg ($17.99/kg)
    const failureCost = filamentCost * 0.05;          // 5% failure allowance
    const magnetUnitCost = activeMagnetDia >= 8 ? 0.12 : activeMagnetDia >= 6 ? 0.10 : 0.08;
    const hardwareCost = 0.80 + ammoTotalMagnets * magnetUnitCost; // 4x M3x20 SHCS + 4x M3 Nuts + magnets
    const depreciationCost = totalHours * 0.35;       // $0.35/hr machine depreciation
    const electricityCost = totalHours * 0.014;       // 200W * $0.07/kWh
    const laborCost = totalHours * 0.50;              // $0.50/hr time & labor
    const packagingCost = 2.50;                       // Box + bubble wrap + label

    const totalCost =
      filamentCost +
      failureCost +
      hardwareCost +
      depreciationCost +
      electricityCost +
      laborCost +
      packagingCost;

    const online3x = (totalCost * 3 + 0.90) / (1 - 0.028);
    const etsyPrice = online3x * 1.18;

    return {
      totalGrams,
      totalHours,
      totalCost: Number(totalCost.toFixed(2)),
      directPrice: Number(online3x.toFixed(2)),
      etsyPrice: Number(etsyPrice.toFixed(2)),
    };
  }, [ammoShellX, ammoShellY, ammoShellZ, ammoTrayX, ammoTrayY, ammoTrayZ, activeMagnetDia, ammoTotalMagnets]);

  const ammoEstimatedGrams = ammoCostMetrics.totalGrams;
  const ammoEstimatedHours = ammoCostMetrics.totalHours;

  // Switch caliber helper
  const handleSelectAmmoCaliber = (calId) => {
    const nextCal = AMMO_CALIBERS[calId];
    if (!nextCal) return;
    setAmmoCaliber(calId);
    setAmmoLidTitle(nextCal.short);
    const nextPresets = getCaliberPresets(nextCal);
    // Keep their current preset tier (Standard, Weekend, or Bulk) when switching calibers!
    const matchingPreset = nextPresets.find((p) => p.id === ammoPreset) || nextPresets[0];
    setAmmoCols(matchingPreset.cols);
    setAmmoRows(matchingPreset.rows);
  };

  const handleSelectAmmoPreset = (preset) => {
    setAmmoPreset(preset.id);
    setAmmoCols(preset.cols);
    setAmmoRows(preset.rows);
  };

  // ==========================================
  // CHANNEL ROUTING: ETSY MODE VS. DIRECT MODE
  // ==========================================
  const [isEtsyMode, setIsEtsyMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    const src = (params.get('source') || params.get('mode') || '').toLowerCase();
    if (src === 'etsy') {
      try { sessionStorage.setItem('fm_channel', 'etsy'); } catch (e) { }
      return true;
    }
    if (src === 'direct') {
      try { sessionStorage.setItem('fm_channel', 'direct'); } catch (e) { }
      return false;
    }
    try {
      return sessionStorage.getItem('fm_channel') === 'etsy';
    } catch (e) {
      return false;
    }
  });

  const toggleChannelMode = (etsyActive) => {
    setIsEtsyMode(etsyActive);
    if (!etsyActive) {
      setLockedProductSlug(null);
      setLockedAmmoCategory(null);
    }
    try {
      sessionStorage.setItem('fm_channel', etsyActive ? 'etsy' : 'direct');
    } catch (e) { }
  };

  const PRODUCT_META = {
    bench: {
      name: 'Bench Matrix',
      subtitle: 'Modular Drawer System',
    },
    cargo: {
      name: 'Cargo Matrix',
      subtitle: 'Rugged Case System',
    },
    ammo: {
      name: 'AmmoMatrix',
      subtitle: 'Ballistic Vault Series',
    },
  };

  // It MUST look exactly like this, using the activeTab state!
  const currentProductMeta = PRODUCT_CATALOG[activeTab] || PRODUCT_CATALOG.bench;

  const triggerHiddenAdmin = useCallback(() => {
    setAdminMode(true);
  }, []);

  const handleLogoSecretClick = () => {
    logoClickRef.current.count += 1;
    if (logoClickRef.current.timer) clearTimeout(logoClickRef.current.timer);
    if (logoClickRef.current.count >= 5) {
      logoClickRef.current.count = 0;
      triggerHiddenAdmin();
    } else {
      logoClickRef.current.timer = setTimeout(() => {
        logoClickRef.current.count = 0;
      }, 1800);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        triggerHiddenAdmin();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [triggerHiddenAdmin]);

  const [openSections, setOpenSections] = useState({
    config: true,
    labels: true,
    dividers: true,
    colors: true
  });

  const toggleSection = (key) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  // ==========================================
  // PRODUCT 1 STATE: THE BENCH MATRIX V2
  // ==========================================
  const [sizePreset, setSizePreset] = useState('Trail');
  const [tiers, setTiers] = useState(BENCH_PRESETS.Trail.tiers); // Number of stacked shells (1-4)
  const [drawersPerTier, setDrawersPerTier] = useState(BENCH_PRESETS.Trail.numDrawers); // Default bays per tier (1, 2, or 3)
  const [tierBays, setTierBays] = useState({}); // Optional per-tier bay overrides, e.g. { 0: 3, 1: 1 }
  const getBaysForTier = useCallback(
    (tIdx) => tierBays[tIdx] ?? drawersPerTier,
    [tierBays, drawersPerTier]
  );
  const totalBenchDrawers = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < tiers; i++) sum += getBaysForTier(i);
    return sum;
  }, [tiers, getBaysForTier]);
  const hasMixedTierBays = useMemo(() => {
    if (tiers <= 1) return false;
    const first = getBaysForTier(0);
    for (let i = 1; i < tiers; i++) {
      if (getBaysForTier(i) !== first) return true;
    }
    return false;
  }, [tiers, getBaysForTier]);
  const tierBaysSummary = useMemo(() => {
    if (!hasMixedTierBays) return `${drawersPerTier}`;
    return Array.from({ length: tiers }, (_, i) => `T${i + 1}:${getBaysForTier(i)}`).join('/');
  }, [hasMixedTierBays, drawersPerTier, tiers, getBaysForTier]);
  const [benchLidStyle, setBenchLidStyle] = useState(BENCH_PRESETS.Trail.lidStyle); // 1=Worktop, 2=Organizer, 3=Carry Handle
  const [width, setWidth] = useState(BENCH_PRESETS.Trail.width); // 200mm
  const [depth, setDepth] = useState(BENCH_PRESETS.Trail.depth); // 150mm
  const [height, setHeight] = useState(BENCH_PRESETS.Trail.height); // 35, 50, 70, 100mm shell height
  const getMaxLabelCharsForBays = useCallback((bays) => {
    const bayW = (width - 2.4 * (bays + 1)) / bays;
    const faceW = bayW - 0.4;
    const plateW = Math.min(80, faceW - 12) - 4.25;
    return Math.max(5, Math.min(18, Math.floor((plateW - 5) / 4.8)));
  }, [width]);

  const [enableLabelSlot, setEnableLabelSlot] = useState(true);
  const [labelWidth, setLabelWidth] = useState(60);
  const [labelHeight, setLabelHeight] = useState(13);
  const [labelFont, setLabelFont] = useState('Inter');
  const [labels, setLabels] = useState({
    tier_1_box_0: 'M3 BOLTS',
    tier_1_box_1: 'HEX NUTS',
    tier_0_box_0: 'WASHERS',
    tier_0_box_1: 'HEAT INSERTS'
  });

  // Per-drawer internal fused divider grid: { h: divRows (1-4), v: divCols (1-3) }
  const [drawerDividers, setDrawerDividers] = useState({});
  const [batchH, setBatchH] = useState(3); // Default 3 rows front-to-back
  const [batchV, setBatchV] = useState(1); // Default 1 col left-to-right

  // Bench V2 uses rugged PETG swatches + Latch/Handle accent color
  const [casingColorId, setCasingColorId] = useState('petg-black');
  const [drawerColorId, setDrawerColorId] = useState('petg-dark-beige');
  const [benchLatchColorId, setBenchLatchColorId] = useState('petg-orange');
  const [benchColorTab, setBenchColorTab] = useState('casing'); // 'casing' | 'drawer' | 'latch'

  const [swingOpenAmount, setSwingOpenAmount] = useState(0); // 0 to 1 horizontal slide-out
  const [openDrawersMap, setOpenDrawersMap] = useState({});
  const [explodedView, setExplodedView] = useState(false);
  const [xrayMode, setXrayMode] = useState(false);
  const [showDimensions, setShowDimensions] = useState(true);
  const [studioBg, setStudioBg] = useState('dark'); // 'dark' | 'light'
  const sceneRef = useRef(null);
  const gridRef = useRef(null);
  const [showViewportHint, setShowViewportHint] = useState(true);

  // ==========================================
  // PRODUCT 2 STATE: THE CARGO MATRIX
  // ==========================================
  const [cargoPreset, setCargoPreset] = useState('Trail');
  const [cargoWidth, setCargoWidth] = useState(CARGO_PRESETS.Trail.width);
  const [cargoLength, setCargoLength] = useState(CARGO_PRESETS.Trail.length);
  const [cargoHeight, setCargoHeight] = useState(CARGO_PRESETS.Trail.height);
  const [cargoCompX, setCargoCompX] = useState(CARGO_PRESETS.Trail.compX);
  const [cargoCompY, setCargoCompY] = useState(CARGO_PRESETS.Trail.compY);
  const [cargoBoxColorId, setCargoBoxColorId] = useState('petg-dark-beige');
  const [cargoTextColorId, setCargoTextColorId] = useState('petg-black');
  const [cargoLatchColorId, setCargoLatchColorId] = useState('petg-orange'); // Add this line!
  const [cargoColorTab, setCargoColorTab] = useState('box'); // 'box' | 'text' | 'latch'
  const [cargoText, setCargoText] = useState('FIELD KIT');
  const [cargoFont, setCargoFont] = useState('Impact');
  const [cargoBorder, setCargoBorder] = useState(true);
  const [foldAngle, setFoldAngle] = useState(35);

  // ==========================================
  // PRODUCT 4 STATE: THE ORBITAL MATRIX (V2.2)
  // ==========================================
  const [orbitalSize, setOrbitalSize] = useState(180); // 100 (Small) | 180 (Large Custom)
  const [orbitalDepth, setOrbitalDepth] = useState(28); // 28 | 42 | 56 mm usable bin depth
  const [orbitalDividers, setOrbitalDividers] = useState(1); // 1 (Open) | 2 (Split) default
  const [orbitalTrayDividers, setOrbitalTrayDividers] = useState([1, 1, 1, 1]); // Per-tray [0..3]: 1=Open, 2=Split
  const orbitalSplitCount = useMemo(
    () => (orbitalSize === 100 ? 0 : orbitalTrayDividers.filter((v) => v >= 2).length),
    [orbitalSize, orbitalTrayDividers]
  );
  const orbitalHasMixedDividers = orbitalSplitCount > 0 && orbitalSplitCount < 4;
  const setAllOrbitalTrayDividers = (val) => {
    const safe = orbitalSize === 100 ? 1 : (val >= 2 ? 2 : 1);
    setOrbitalDividers(safe);
    setOrbitalTrayDividers([safe, safe, safe, safe]);
  };
  const toggleOrbitalTrayDivider = (idx) => {
    if (orbitalSize === 100) return;
    setOrbitalTrayDividers((prev) => {
      const next = [...prev];
      next[idx] = next[idx] >= 2 ? 1 : 2;
      const allSplit = next.every((v) => v >= 2);
      setOrbitalDividers(allSplit ? 2 : 1);
      return next;
    });
  };
  const [orbitalLidText, setOrbitalLidText] = useState('');
  const [orbitalLidFont, setOrbitalLidFont] = useState('Impact');
  const [orbitalPlateColorId, setOrbitalPlateColorId] = useState('petg-black');
  const [orbitalTrayColorId, setOrbitalTrayColorId] = useState('petg-pine-green');
  const [orbitalAccentColorId, setOrbitalAccentColorId] = useState('petg-orange');
  const [orbitalColorTab, setOrbitalColorTab] = useState('plate'); // 'plate' | 'tray' | 'accent'
  const [orbitalOpenAngle, setOrbitalOpenAngle] = useState(0); // 0..17 deg kinematic twist

  const activeOrbitalPlateColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === orbitalPlateColorId) || BAMBU_PETG_COLORS[8],
    [orbitalPlateColorId]
  );
  const activeOrbitalTrayColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === orbitalTrayColorId) || BAMBU_PETG_COLORS[12],
    [orbitalTrayColorId]
  );
  const activeOrbitalAccentColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === orbitalAccentColorId) || BAMBU_PETG_COLORS[0],
    [orbitalAccentColorId]
  );
  // Top (6) + Bot (10) + Clearances (0.2) + Floor (6.8) + Bin Depth = Depth + 23.0 mm
  const orbitalTotalHeightMm = Number((orbitalDepth + 23.0).toFixed(1));
  const orbitalTierName =
    orbitalSize === 100
      ? 'Trace'
      : orbitalDepth === 56
        ? 'Frontier'
        : orbitalDepth === 42
          ? 'Pursuit'
          : 'Trail';

  // ---> PASTE HELPER & AUTO-UPDATING DESIGN CODE HOOK HERE <---
  const getActiveTierTag = useCallback(() => {
    if (activeTab === 'bench') return (sizePreset || 'CUSTOM').toUpperCase();
    if (activeTab === 'cargo') return (cargoPreset || 'CUSTOM').toUpperCase();
    if (activeTab === 'ammo') return `${(currentCalSpec?.category || 'AMMO').toUpperCase()}-${ammoTotalRounds}RD`;
    if (activeTab === 'orbital') return orbitalTierName.toUpperCase();
    return 'CUSTOM';
  }, [activeTab, sizePreset, cargoPreset, currentCalSpec, ammoTotalRounds, orbitalTierName]);

  useEffect(() => {
    setDesignCode((prev) => {
      const parts = prev ? prev.split('-') : [];
      const lastPart = parts[parts.length - 1];
      const suffix =
        lastPart && lastPart.length === 6
          ? lastPart
          : Math.random().toString(36).substring(2, 8).toUpperCase();

      const prefix = PRODUCT_CATALOG[activeTab]?.codePrefix || 'MATRIX-';
      const tierTag = getActiveTierTag();
      return `${prefix}${tierTag}-${suffix}`;
    });
  }, [activeTab, getActiveTierTag]);
  // ---> END OF PASTE <---

  const applyBenchPreset = useCallback((presetKey) => {
    const p = BENCH_PRESETS[presetKey];
    if (!p) return;
    setSizePreset(presetKey);
    setTiers(p.tiers);
    setDrawersPerTier(p.numDrawers);
    setTierBays({});
    setWidth(p.width);
    setDepth(p.depth);
    setHeight(p.height);
    if (p.lidStyle) setBenchLidStyle(p.lidStyle);
  }, []);

  const applyCargoPreset = useCallback((presetKey) => {
    const p = CARGO_PRESETS[presetKey];
    if (!p) return;
    setCargoPreset(presetKey);
    setCargoWidth(p.width);
    setCargoLength(p.length);
    setCargoHeight(p.height);
    setCargoCompX(p.compX);
    setCargoCompY(p.compY);
  }, []);

  // When entering Etsy Mode, snap any custom freeform dimensions back to the selected preset
  useEffect(() => {
    if (isEtsyMode) {
      if (sizePreset !== 'AddOn' && sizePreset !== 'LidOnly') {
        const bKey = BENCH_PRESETS[sizePreset] ? sizePreset : 'Trail';
        applyBenchPreset(bKey);
      } else {
        setWidth(200);
        setDepth(150);
      }
      const cKey = CARGO_PRESETS[cargoPreset] ? cargoPreset : 'Trail';
      applyCargoPreset(cKey);

      // Respect lockedAmmoCategory (from /ammo?cal=... or Admin Etsy Simulator) & snap cols/rows to preset
      const catDefaultId = { Rimfire: '22lr', Pistol: '9mm', Rifle: '308win', Shotgun: '12ga' };
      let targetCal = AMMO_CALIBERS[ammoCaliber] || AMMO_CALIBERS['22lr'];
      if (lockedAmmoCategory && targetCal.category !== lockedAmmoCategory) {
        targetCal = AMMO_CALIBERS[catDefaultId[lockedAmmoCategory] || '22lr'];
        setAmmoCaliber(targetCal.id);
        setAmmoLidTitle(targetCal.short);
      }
      const presets = getCaliberPresets(targetCal);
      const activeP = presets.find((p) => p.id === ammoPreset) || presets[0];
      setAmmoCols(activeP.cols);
      setAmmoRows(activeP.rows);
    }
  }, [isEtsyMode, lockedAmmoCategory, sizePreset, cargoPreset, ammoPreset, ammoCaliber, applyBenchPreset, applyCargoPreset]);

  const activeCargoBoxColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === cargoBoxColorId) || BAMBU_PETG_COLORS[7],
    [cargoBoxColorId]
  );
  const activeCargoTextColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === cargoTextColorId) || BAMBU_PETG_COLORS[8],
    [cargoTextColorId]
  );
  const activeCargoLatchColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === cargoLatchColorId) || BAMBU_PETG_COLORS[0],
    [cargoLatchColorId]
  );

  const activeCasingColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === casingColorId) || BAMBU_PETG_COLORS[8],
    [casingColorId]
  );
  const activeDrawerColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === drawerColorId) || BAMBU_PETG_COLORS[7],
    [drawerColorId]
  );
  const activeBenchLatchColor = useMemo(
    () => BAMBU_PETG_COLORS.find((c) => c.id === benchLatchColorId) || BAMBU_PETG_COLORS[0],
    [benchLatchColorId]
  );

  const effectiveBenchLabelWidthMm = useMemo(() => {
    const bayW = (width - 2.4 * (drawersPerTier + 1)) / drawersPerTier;
    const faceW = bayW - 0.4;
    return Math.min(80, faceW - 12);
  }, [width, drawersPerTier]);

  const benchMaxLabelChars = useMemo(() => {
    return Math.max(4, Math.min(18, Math.floor(effectiveBenchLabelWidthMm / 4.2)));
  }, [effectiveBenchLabelWidthMm]);

  const singleTierHeightMm = height;
  const totalStackedHeightMm = useMemo(() => {
    return Number((tiers * height + (benchLidStyle === 0 ? 0 : 18)).toFixed(1));
  }, [tiers, height, benchLidStyle]);
  const isOverP1SLimit = Math.max(width, depth, height) > P1S_MAX_HEIGHT_MM;

  // Automatically trim any existing drawer labels if the box/label width is shrunk
  useEffect(() => {
    setLabels((prev) => {
      let changed = false;
      const next = {};
      for (const [k, v] of Object.entries(prev)) {
        if (v && v.length > benchMaxLabelChars) {
          next[k] = v.slice(0, benchMaxLabelChars);
          changed = true;
        } else {
          next[k] = v;
        }
      }
      return changed ? next : prev;
    });
  }, [benchMaxLabelChars]);

  // Cargo Matrix: Calculate inner frame width (mm) inside the border and scale character limit
  const cargoInnerFrameWidthMm = useMemo(() => {
    const totalInset = cargoBorder ? 20 : 12;
    return Math.max(20, cargoWidth - totalInset);
  }, [cargoWidth, cargoBorder]);

  const cargoMaxLidChars = useMemo(() => {
    return Math.max(6, Math.min(24, Math.floor(cargoInnerFrameWidthMm / 6.5)));
  }, [cargoInnerFrameWidthMm]);

  useEffect(() => {
    if (cargoText && cargoText.length > cargoMaxLidChars) {
      setCargoText((prev) => prev.slice(0, cargoMaxLidChars));
    }
  }, [cargoMaxLidChars, cargoText]);

  const getDividerForDrawer = useCallback(
    (t, b) => {
      return drawerDividers[`tier_${t}_box_${b}`] || { h: 3, v: 1 };
    },
    [drawerDividers]
  );

  const setDividerForDrawer = (t, b, axis, count) => {
    const key = `tier_${t}_box_${b}`;
    setDrawerDividers((prev) => {
      const current = prev[key] || { h: 3, v: 1 };
      return { ...prev, [key]: { ...current, [axis]: count } };
    });
    setOpenDrawersMap((prev) => ({ ...prev, [key]: true }));
  };

  const applyBatchDividers = (hCount, vCount) => {
    setBatchH(hCount);
    setBatchV(vCount);
    const updated = {};
    const openAll = {};
    for (let t = 0; t < tiers; t++) {
      const tBays = getBaysForTier(t);
      for (let b = 0; b < tBays; b++) {
        const key = `tier_${t}_box_${b}`;
        updated[key] = { h: hCount, v: vCount };
        openAll[key] = true;
      }
    }
    setDrawerDividers(updated);
    setOpenDrawersMap((prev) => ({ ...prev, ...openAll }));
  };

  const calculatePrice = () => {
    const totalDrawers = totalBenchDrawers;
    const ammoLidSubtitle = showAmmoRoundCount ? `${ammoTotalRounds} RDS` : '';

    if (activeTab === 'bench') {
      // Spreadsheet-synced Bench Matrix V2 pricing engine
      // Calibrated to 2.4mm shell walls (Trace 2-tier benchmark: 1002.93g / 23h53m)
      const boxW = typeof width === 'number' ? width : 200;
      const boxD = typeof depth === 'number' ? depth : 150;
      const footprintScale = (boxW * boxD) / (200 * 150);
      const heightScale = 0.45 + 0.55 * (height / 35);

      // 1. Estimated Filament (g) & Print Time (hrs) — supports mixed bays per tier,
      //    Lid-Only (tiers === 0), Add-On Tiers (benchLidStyle === 0), and Full Stacks
      let shellGrams = 0;
      let shellHours = 0;
      let drawerGrams = 0;
      let drawerHours = 0;
      for (let t = 0; t < tiers; t++) {
        const tBays = getBaysForTier(t);
        const shellBayFactor = 1.0 + 0.08 * (tBays - 2);
        const drawerBayFactor = 1.0 + 0.12 * (tBays - 2);
        shellGrams += 210.0 * footprintScale * heightScale * shellBayFactor;
        shellHours += 4.30 * footprintScale * heightScale * shellBayFactor;
        drawerGrams += 170.0 * footprintScale * heightScale * drawerBayFactor;
        drawerHours += (8.733333 / 2) * footprintScale * heightScale * drawerBayFactor;
      }

      const lidGramsMap = { 0: 0, 1: 175.0, 2: 180.0, 3: 186.62 };
      const lidHoursMap = { 0: 0, 1: 3.45, 2: 3.60, 3: 3.75 };
      const lidGrams = (lidGramsMap[benchLidStyle] || 0) * footprintScale;
      const lidHours = (lidHoursMap[benchLidStyle] || 0) * footprintScale;

      const handleGrams = benchLidStyle === 3 ? 18.97 : 0;
      const handleHours = benchLidStyle === 3 ? 0.98 : 0;

      const latchesPerSide = boxD >= 180 ? 2 : 1;
      const totalLatches = (tiers + (benchLidStyle > 0 ? 1 : 0)) * 2 * latchesPerSide;
      const latchGrams = totalLatches * 3.80;
      const latchHours = totalLatches * 0.22;

      const activeLabelsCount = enableLabelSlot ? totalDrawers : 0;
      const labelGrams = activeLabelsCount * 3.635;
      const labelHours = activeLabelsCount * 0.125;

      const totalGrams = shellGrams + lidGrams + handleGrams + drawerGrams + latchGrams + labelGrams;
      const totalHours = shellHours + lidHours + handleHours + drawerHours + latchHours + labelHours;

      // 2. Unit Cost (COGS) from Product Cost Breakdown spreadsheet rates
      const filamentCost = (totalGrams / 1000) * 17.99; // Bambu Lab PETG ($17.99/kg)
      const failureCost = filamentCost * 0.05;          // 5% failure rate
      const hardwareCost = totalLatches * (1.00 / 6);   // $1.00 per 6 M3x30mm screws
      const depreciationCost = totalHours * 0.35;       // $0.35/hr machine depreciation
      const electricityCost = totalHours * 0.014;       // 200W * $0.07/kWh
      const laborCost = totalHours * 0.50;              // $0.50/hr time & labor
      const packagingCost = !isEtsyMode && (boxW > 210 || boxD > 195) ? 3.50 : 2.50; // Larger carton for oversized Direct footprints

      const totalCost =
        filamentCost +
        hardwareCost +
        depreciationCost +
        electricityCost +
        failureCost +
        laborCost +
        packagingCost;

      // 3. Extra custom divider walls (Direct mode — scaled by footprint & height)
      let dividersCost = 0;
      for (let t = 0; t < tiers; t++) {
        const tBays = getBaysForTier(t);
        for (let b = 0; b < tBays; b++) {
          const div = getDividerForDrawer(t, b);
          const extraWalls = Math.max(0, (div.h - 3) + (div.v - 1));
          dividersCost += extraWalls * 0.35 * footprintScale * heightScale;
        }
      }

      // 4. Spreadsheet Retail Formulas: Online (3x + 2.8%/$0.90) & Etsy (+18%)
      const online3x = (totalCost * 3 + 0.90) / (1 - 0.028);
      const etsyPrice = online3x * 1.18;

      return isEtsyMode
        ? Number(etsyPrice.toFixed(2))
        : Number((online3x + dividersCost).toFixed(2));

    } else if (activeTab === 'ammo') {
      // 3. AMMO MATRIX PRICING
      // Direct Mode: Live per-caliber dynamic COGS pricing (3x formula)
      if (!isEtsyMode) {
        return ammoCostMetrics.directPrice;
      }

      // Etsy Mode: Flat Category x Tier listing prices synced 1-to-1 with Etsy variations
      const cat = currentCalSpec?.category || 'Rimfire';
      const bulkThreshold = cat === 'Shotgun' ? 56 : cat === 'Rifle' ? 75 : 150;
      const weekendThreshold = cat === 'Shotgun' ? 36 : cat === 'Rifle' ? 35 : 75;

      const isBulk =
        ammoPreset === '250' ||
        (ammoPreset === 'custom' && ammoTotalRounds >= bulkThreshold);
      const isWeekend =
        !isBulk &&
        (ammoPreset === '100' ||
          (ammoPreset === 'custom' && ammoTotalRounds >= weekendThreshold));

      const AMMO_ETSY_PRICES = {
        Rimfire: { standard: 40.00, weekend: 53.00, bulk: 96.00 },
        Pistol: { standard: 73.00, weekend: 109.00, bulk: 167.00 },
        Rifle: { standard: 66.00, weekend: 109.00, bulk: 168.00 },
        Shotgun: { standard: 116.00, weekend: 183.00, bulk: 225.00 },
      };

      const tierMap = AMMO_ETSY_PRICES[cat] || AMMO_ETSY_PRICES.Rimfire;
      return isBulk ? tierMap.bulk : isWeekend ? tierMap.weekend : tierMap.standard;

    } else if (activeTab === 'orbital') {
      // 4. ORBITAL MATRIX PRICING (Synced to Product Cost Breakdown + $1.00 Silicone Feet)
      const baseDirect = orbitalSize === 100 ? 36.80 : 69.23;
      const depthAdd = orbitalSize === 100 ? 0 : orbitalDepth === 56 ? 17.23 : orbitalDepth === 42 ? 8.61 : 0;
      const divAdd = orbitalSize > 100 ? orbitalSplitCount * 0.75 : 0;
      const textAdd = orbitalLidText.trim() !== '' ? 3.0 : 0;
      const directPrice = baseDirect + depthAdd + divAdd + textAdd;
      return isEtsyMode
        ? Number((directPrice * 1.18).toFixed(2))
        : Number(directPrice.toFixed(2));

    } else {
      // 4. CARGO MATRIX CALCULATOR (Etsy Presets + Custom Dimensions)
      if (isEtsyMode && CARGO_PRESETS[cargoPreset]?.etsyPrice) {
        return CARGO_PRESETS[cargoPreset].etsyPrice;
      }
      const basePrice = 9.50;
      const vol = (cargoWidth * cargoLength * (cargoHeight * 2)) / 50000;
      const compExtra = (cargoCompX * cargoCompY - 1) * 0.25;
      const textExtra = cargoText.trim() !== '' ? 2.0 : 0;
      const directPrice = basePrice + vol * 1.4 + compExtra + textExtra;

      return isEtsyMode
        ? Number((directPrice * 1.18).toFixed(2))
        : Number(directPrice.toFixed(2));
    }
  };
  const generateAmmoMatrixScad = (exportMode = scadExportMode) => {
    const cal = AMMO_CALIBERS[ammoCaliber] || AMMO_CALIBERS['9mm'];
    const oal = cal.oal || 29.7;
    const cols = clampedAmmoCols;
    const rows = clampedAmmoRows;
    const totalRounds = cols * rows;

    const boreDia = Number((cal.holeDia || 10.3).toFixed(2));
    const pitch = Number((cal.pitch || (boreDia + 2.0)).toFixed(2));
    const trayWall = 3.2;
    const centerGap = 6.5;

    const spineAllowance = cols > 1 ? centerGap : 0;
    const trayW = Number((cols * pitch + spineAllowance + trayWall * 2).toFixed(2));
    const trayD = Number((rows * pitch + trayWall * 2).toFixed(2));
    const trayH = Number((cal.trayZ || Math.max(16.5, oal * 0.58)).toFixed(2));
    const tipConicalDepth = 3.5;
    const floorThick = 2.4;
    const fingerClearance = 14.0;

    const handleTotalH = Number((oal + floorThick + fingerClearance).toFixed(2));
    const shaftH = Number(Math.max(4.0, handleTotalH - trayH).toFixed(2));

    const shellW = Number((trayW + 12.8).toFixed(2));
    const shellD = Number((trayD + 12.8).toFixed(2));
    const shellZ = Math.ceil(oal + 32);
    const baseZ = shellZ - 12.0;
    const lidZ = 12.0;

    const titleText = (ammoLidTitle || cal.short || '9MM').trim().replace(/"/g, '\\"');
    const subText = showAmmoRoundCount ? `${totalRounds} RDS` : '';
    const numLatches = shellW >= 130 ? 2 : 1;
    const magPairs = 4; // Always 4 corner magnet pairs (8 magnets total) for smooth no-spill release
    const hasCenterFeet = Math.max(shellW, shellD) >= 150; // 2 solid PETG anti-sag center feet on large trays + 2 center exterior pads
    const magDia = Number((activeMagnetDia + 0.2).toFixed(1)); // 0.2mm glue tolerance
    const magDepth = 2.15; // 2mm magnet + 0.15mm glue tolerance

    return `// ============================================================================
// FIELD MATRIX 3D - AMMO MATRIX (FULL MULTI-PART PRODUCTION ASSEMBLY)
// Design Code : ${designCode}
// Caliber     : ${cal.name} (${cal.short}) - OAL: ${oal}mm
// Capacity    : ${totalRounds} Rounds (${cols} Cols x ${rows} Rows)
// Export Mode : ${exportMode.toUpperCase()}
// ============================================================================

$fn = 48;

export_part = "${exportMode}";

cols = ${cols};
rows = ${rows};
bore_d = ${boreDia};
pitch = ${pitch};
round_oal = ${oal};

tray_wall = ${trayWall};
tray_w = ${trayW};
tray_d = ${trayD};
tray_h = ${trayH};
floor_thick = ${floorThick};
tip_cone_h = ${tipConicalDepth};
center_gap = ${centerGap};
foot_h = 4.5;

shell_w = ${shellW};
shell_d = ${shellD};
shell_z = ${shellZ};
base_z = ${baseZ};
lid_z = ${lidZ};
wall_t = 3.2;
floor_t = 4.2;

lid_title = "${titleText}";
lid_sub = "${subText}";
lid_font = "${ammoLidFont || 'Impact'}:style=Bold";
enable_lid_border = ${enableAmmoLidBorder ? 'true' : 'false'};

snap_tol = 0.22;
handle_total_h = ${handleTotalH};
shaft_h = ${shaftH};
tbar_w = min(tray_w * 0.45, max(30, pitch * 2.2));
num_latches = ${numLatches};
mag_pairs = ${magPairs};
has_center_feet = ${hasCenterFeet ? 'true' : 'false'};
mag_d = ${magDia};
mag_t = ${magDepth};
pad_d = 10.6;            // 10x3mm silicone pad pocket diameter (0.6mm ease)
tray_pad_depth = 2.0;    // Pad protrudes 1.0mm below 4.5mm tray foot for bench grip
base_relief_d = 11.6;    // Relief pocket in base inner floor (clears tray silicone pad)
base_relief_depth = 1.6; // 0.6mm open clearance so tray magnets sit 100% flush
ext_pad_depth = 1.0;     // Exterior case bottom silicone pad dimple (same as Orbital/Bench)

// Reusable Field Matrix Hex-F + FIELD-MATRIX.CA Underside Brand Stamp (0.5mm deboss, zero supports)
module fm_hex_f_2d(s = 12) {
    r = s / 2;
    ring_w = max(0.85, s * 0.085);
    difference() {
        rotate([0, 0, 30]) circle(r = r, $fn = 6);
        rotate([0, 0, 30]) circle(r = r - ring_w, $fn = 6);
    }
    scale([s / 20, s / 20])
    polygon(points = [
        [-3.4, -5.6], [-1.0, -5.6], [-1.0, -1.1], [3.2, -1.1],
        [3.8,  1.2], [-1.0,  1.2], [-1.0,  3.3], [4.6,  3.3],
        [5.4,  5.6], [-3.4,  5.6]
    ]);
}

module fm_brand_underside_2d(w, d) {
    if (w >= 82 && d >= 50) {
        translate([0, 3.6]) fm_hex_f_2d(12);
        translate([0, -5.6])
            text("FIELD-MATRIX.CA", size = 3.8, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
    } else {
        fm_hex_f_2d(11);
    }
}

// --- 1. STANDING BALLISTIC TRAY (WITH 8x3MM MAGNET FEET) ---
module ballistic_tray() {
    union() {
        difference() {
            hull() {
                translate([1.2, 1.2, 0])
                    cube([tray_w - 2.4, tray_d - 2.4, 1.2]);
                translate([0, 0, 1.2])
                    cube([tray_w, tray_d, tray_h - 1.2]);
            }

            left_cols = ceil(cols / 2);
            for (r = [0 : rows - 1]) {
                for (c = [0 : cols - 1]) {
                    col_offset = (c >= left_cols) ? center_gap : 0;
                    cx = (tray_w / 2) - (center_gap / 2) - (left_cols * pitch) + (pitch / 2) + (c * pitch) + col_offset;
                    cy = tray_wall + (r * pitch) + (pitch / 2);

                    translate([cx, cy, 0]) {
                        translate([0, 0, floor_thick])
                            cylinder(h = tip_cone_h + 0.05, d1 = bore_d * 0.42, d2 = bore_d);
                        translate([0, 0, floor_thick + tip_cone_h])
                            cylinder(h = tray_h, d = bore_d);
                        translate([0, 0, tray_h - 0.9])
                            cylinder(h = 1.0, d1 = bore_d, d2 = bore_d + 1.2);
                    }
                }
            }

            for (y_off = [-rows * pitch * 0.25, rows * pitch * 0.25]) {
                translate([tray_w / 2, tray_d / 2 + y_off, 0])
                    snap_socket_cutout();
            }
        }

        // Bottom Standoff Feet: 4 Corner Magnet Feet + 4 Inboard Silicone Pad Feet (+ 2 Solid Center Anti-Sag Feet on Large Trays)
        mx = tray_w / 2 - 7.5;
        my = tray_d / 2 - 7.5;
        for (fx = [-mx, mx]) {
            for (fy = [-my, my]) {
                tray_magnet_foot(tray_w / 2 + fx, tray_d / 2 + fy);
            }
        }
        // 4 Inboard 10x3mm Silicone Pad Feet (recessed 2.0mm -> protrudes 1.0mm, drops into base floor relief pockets)
        sfx = (tray_w >= tray_d) ? max(8.5, mx - 16.5) : mx;
        sfy = (tray_w >= tray_d) ? my : max(8.5, my - 16.5);
        for (fx = [-sfx, sfx]) {
            for (fy = [-sfy, sfy]) {
                tray_silicone_foot(tray_w / 2 + fx, tray_d / 2 + fy);
            }
        }
        // 2 Solid PETG Center Anti-Sag Feet on Large Trays (no center magnets -> smooth peel-off!)
        if (has_center_feet) {
            if (shell_w >= shell_d) {
                for (fy = [-my, my]) {
                    tray_support_foot(tray_w / 2, tray_d / 2 + fy);
                }
            } else {
                for (fx = [-mx, mx]) {
                    tray_support_foot(tray_w / 2 + fx, tray_d / 2);
                }
            }
        }
    }
}

module tray_magnet_foot(x, y) {
    translate([x, y, -foot_h])
    difference() {
        cylinder(h = foot_h, r1 = (mag_d / 2) + 2.2, r2 = 7.25);
        translate([0, 0, -0.05])
            cylinder(h = mag_t + 0.05, d = mag_d);
    }
}

module tray_silicone_foot(x, y) {
    translate([x, y, -foot_h])
    difference() {
        cylinder(h = foot_h, r1 = (pad_d / 2) + 1.3, r2 = (pad_d / 2) + 2.1);
        translate([0, 0, -0.05])
            cylinder(h = tray_pad_depth + 0.05, d = pad_d);
    }
}

module tray_support_foot(x, y) {
    translate([x, y, -foot_h])
        cylinder(h = foot_h, r1 = (mag_d / 2) + 2.2, r2 = 7.25);
}

module snap_socket_cutout() {
    translate([0, 0, tray_h / 2])
        cube([3.8 + snap_tol * 2, 5.4 + snap_tol * 2, tray_h + 2], center = true);
    translate([0, 0, 1.4])
        cube([5.4 + snap_tol * 2, 5.6 + snap_tol * 2, 2.9], center = true);
}

// --- 2. SNAP-IN T-HANDLE ---
module snap_in_t_handle(print_flat = false) {
    leg_y = rows * pitch * 0.25;
    grip_len = max(tbar_w, leg_y * 2 + 12);

    rotate(print_flat ? [0, 90, 0] : [0, 0, 0])
    translate(print_flat ? [0, 0, 2.6] : [tray_w / 2, tray_d / 2, 0]) {
        union() {
            // Top Grip Bar (Spans along Y-axis across both legs!)
            translate([0, 0, handle_total_h - 2.5])
                cube([5.2, grip_len, 5.0], center = true);

            // Top Grip Ribs (Along Y-axis)
            for (i = [-2 : 2]) {
                translate([0, i * 6.0, handle_total_h + 0.4])
                    cube([5.2, 1.8, 1.0], center = true);
            }

            // Center Spine Bridge (Rests on top of tray spine)
            translate([0, 0, tray_h + 1.2])
                cube([5.2, (rows * pitch) - 2, 2.4], center = true);

            // Two Vertical Legs & Snap Prongs
            for (y_off = [-leg_y, leg_y]) {
                translate([0, y_off, 0])
                    handle_post_and_prong();
            }
        }
    }
}

module handle_post_and_prong() {
    union() {
        // Upper Shaft (Extends 2mm into top grip bar so there is zero gap!)
        translate([0, 0, tray_h + (shaft_h - 2.5) / 2])
            cube([5.2, 5.2, shaft_h - 2.5], center = true);

        // Lower Split Snap Prong (Inside Tray Socket)
        difference() {
            union() {
                translate([0, 0, (tray_h + 1.2) / 2])
                    cube([3.8, 5.2, tray_h + 1.2], center = true);
                hull() {
                    translate([0, 0, 2.6])
                        cube([5.2, 5.2, 0.8], center = true);
                    translate([0, 0, 0.4])
                        cube([3.6, 5.2, 0.8], center = true);
                }
            }
            translate([0, 0, tray_h * 0.35])
                cube([1.2, 10, tray_h * 0.75], center = true);
        }
    }
}

// --- 3. ARMORED BASE SHELL ---
module base_shell() {
    hinge_r = 4.2;
    hinge_y = -shell_d / 2 - 4.6; // 0.4mm clearance outside r=4.2 so shells close 100% flush!
    hinge_x_span = shell_w * 0.28; // Positions for Left & Right M3x20mm hinge assemblies

    difference() {
        union() {
            // Main Shell Body (Hollowed BEFORE adding exterior hardware)
            difference() {
                translate([-shell_w / 2, -shell_d / 2, 0])
                    cube([shell_w, shell_d, base_z]);
                // Hollow Interior Cavity
                translate([-shell_w / 2 + wall_t, -shell_d / 2 + wall_t, floor_t])
                    cube([shell_w - wall_t * 2, shell_d - wall_t * 2, base_z + 1]);
            }
            // Exterior Tactical Ribs & Rear Anti-Tip Outrigger Heels
            for (dir = [-1, 1]) {
                // Left & Right Side Ribs
                translate([-shell_w / 2 - 1.8, dir * (shell_d * 0.26) - 5, 0])
                    cube([1.8, 10, base_z - 2]);
                translate([shell_w / 2, dir * (shell_d * 0.26) - 5, 0])
                    cube([1.8, 10, base_z - 2]);
                
                // Front Side Ribs
                translate([dir * (shell_w * 0.36) - 5, shell_d / 2, 0])
                    cube([10, 1.8, base_z - 2]);

                // Rear Anti-Tip Outrigger Heels (Dual Purpose: Stabilizer + 110-Deg Lid Stop)
                hull() {
                    translate([dir * (shell_w * 0.36) - 5, -shell_d / 2 - 1.8, base_z - 6.0])
                        cube([10, 1.8, 4.0]);
                    translate([dir * (shell_w * 0.36) - 5, -shell_d / 2 - 12.0, 0])
                        cube([10, 12.0, 3.0]);
                }
            }

            // Dual M3x20mm Rear Corner Hinge Clevises (Zero-Play 0.2mm tolerance!)
            // Each assembly is 19.6mm wide: 6.0mm Outer Ear + 7.6mm Gap (for 7.2mm Lid Lug) + 6.0mm Inner Ear
            for (side = [-1, 1]) {
                hx = side * hinge_x_span;
                for (ear_off = [-6.8, 6.8]) {
                    union() {
                        // Coaxial Knuckle Barrel on Seam Z = base_z
                        translate([hx + ear_off, hinge_y, base_z])
                        rotate([0, 90, 0])
                            cylinder(r = hinge_r, h = 6.0, center = true);
                        // Support Gusset kept strictly below Z = base_z - 0.4 so lid never binds!
                        hull() {
                            translate([hx + ear_off, hinge_y, base_z - 2.3])
                                cube([6.0, hinge_r * 2, 3.8], center = true);
                            translate([hx + ear_off, -shell_d / 2 + 1.0, base_z - 8.5])
                                cube([6.0, 2.0, 4.0], center = true);
                        }
                    }
                }
            }

            // Front Latch Clevis Mounts (Extra-beefy r=4.5mm ears for M3x20mm bolt!)
            // Front Base 45-Deg Catch Wedges + Protective Bag-Snag Side Shrouds
            for (lx = (num_latches == 2 ? [-shell_w * 0.23, shell_w * 0.23] : [0])) {
                // 1. Center True Locking Catch Hook (Undercut shelf + deeper 3.6mm bite!)
                translate([lx, shell_d / 2, base_z])
                rotate([90, 0, 90])
                linear_extrude(height = 14.0, center = true) {
                    polygon(points = [
                        [-1.0, -2.0],  // Top root anchored inside base wall
                        [ 4.2, -5.2],  // Outer catch nose peak (Extended to 4.2 for deeper bite)
                        [ 4.2, -6.8],  // Nose vertical face
                        [ 0.0, -5.8],  // STEEPER UNDERCUT SHELF (Drops 1.0mm to create a heavy hook angle)
                        [-1.0, -5.8]   // Bottom root inside base wall
                    ]);
                }
                // 2. Flanking Protective Side Shrouds (Shields closed latch edges from bag snags)
                for (cx = [-8.6, 8.6]) {
                    hull() {
                        // Outer shroud face (protrudes 6.2mm to sit flush with closed latch spine)
                        translate([lx + cx, shell_d / 2 + 3.1, base_z - 5.2])
                            cube([3.6, 6.2, 8.4], center = true);
                        // Wall root extends down with 45-deg print-friendly bottom bevel
                        translate([lx + cx, shell_d / 2 - 0.5, base_z - 8.2])
                            cube([3.6, 1.0, 14.4], center = true);
                    }
                }
            }
        }

        // Clearance Relief Cutouts for Lid Center Hinge Knuckles
        for (side = [-1, 1]) {
            translate([side * hinge_x_span, hinge_y, base_z])
            rotate([0, 90, 0])
                cylinder(r = hinge_r + 0.6, h = 7.6, center = true);
        }

        // M3x20mm Rear Hinge Bores (Outer ear = 3.3mm pass-through, Inner ear = 2.85mm self-tapping thread!)
        for (side = [-1, 1]) {
            hx = side * hinge_x_span;
            // Outer ear pass-through bore (3.3mm)
            translate([hx + side * 6.8, hinge_y, base_z])
            rotate([0, 90, 0])
                cylinder(d = 3.3, h = 8.0, center = true);
            // Inner ear self-tapping thread bore (2.85mm)
            translate([hx - side * 6.8, hinge_y, base_z])
            rotate([0, 90, 0])
                cylinder(d = 2.85, h = 8.0, center = true);
        }

        // Base Inner Floor: 4 Corner 8x2mm Magnet Pockets
        mx = tray_w / 2 - 7.5;
        my = tray_d / 2 - 7.5;
        for (fx = [-mx, mx]) {
            for (fy = [-my, my]) {
                translate([fx, fy, floor_t - mag_t])
                    cylinder(h = mag_t + 0.1, d = mag_d);
            }
        }
        // Base Inner Floor: 4 Matching Relief Pockets for Tray Silicone Feet (zero magnet interference!)
        sfx = (tray_w >= tray_d) ? max(8.5, mx - 16.5) : mx;
        sfy = (tray_w >= tray_d) ? my : max(8.5, my - 16.5);
        for (fx = [-sfx, sfx]) {
            for (fy = [-sfy, sfy]) {
                translate([fx, fy, floor_t - base_relief_depth])
                    cylinder(h = base_relief_depth + 0.1, d = base_relief_d);
            }
        }
        // Base Exterior Underside: Recessed 10x3mm Silicone Foot Dimples (4 corners + 2 center on large cases)
        efx = shell_w / 2 - 14.0;
        efy = shell_d / 2 - 14.0;
        for (fx = [-efx, efx]) {
            for (fy = [-efy, efy]) {
                translate([fx, fy, -0.05])
                    cylinder(h = ext_pad_depth + 0.05, d = pad_d);
            }
        }
        if (has_center_feet) {
            if (shell_w >= shell_d) {
                for (fy = [-efy, efy]) {
                    translate([0, fy, -0.05])
                        cylinder(h = ext_pad_depth + 0.05, d = pad_d);
                }
            } else {
                for (fx = [-efx, efx]) {
                    translate([fx, 0, -0.05])
                        cylinder(h = ext_pad_depth + 0.05, d = pad_d);
                }
            }
        }

        // Subtle 0.5mm debossed Hex-F + FIELD-MATRIX.CA brand mark on underside (mirrored for bottom-up reading)
        translate([0, 0, -0.05])
            linear_extrude(0.55)
            mirror([1, 0, 0])
            fm_brand_underside_2d(shell_w, shell_d);
    } // Closes difference()
} // Closes module base_shell()

// --- 4. VAULT LID & FLUSH MULTI-COLOR INLAY ---
module lid_inlay_2d() {
    bw = shell_w * 0.78;
    bd = shell_d * 0.58;
    // Scale title font size by both frame height/width AND character length so it never hits the border!
    char_count = max(4, len(lid_title));
    title_sz = min(bw * 0.16, bd * 0.26, ((bw - 12.0) / char_count) * 1.32);
    sub_sz = min(bw * 0.09, bd * 0.14);
    if (enable_lid_border) {
        difference() {
            square([bw, bd], center = true);
            square([bw - 4.0, bd - 4.0], center = true);
        }
    }
    rotate([0, 0, 180]) {
        if (lid_title != "") {
            translate([0, lid_sub != "" ? bd * 0.08 : 0, 0])
                text(lid_title, size = title_sz, font = lid_font, halign = "center", valign = "center");
        }
        if (lid_sub != "") {
            translate([0, lid_title != "" ? -bd * 0.22 : 0, 0])
                text(lid_sub, size = sub_sz, font = lid_font, halign = "center", valign = "center");
        }
    }
}

module vault_lid() {
    hinge_r = 4.2;
    hinge_y = -shell_d / 2 - 4.6; // Matches base_shell hinge_y (-shell_d/2 - 4.6)
    hinge_x_span = shell_w * 0.28;
    lid_knuckle_w = 7.2; // Fits inside 7.6mm base slot with 0.2mm clearance per side!
    ceiling_z = lid_z - 3.0;
    w_span = 12.8;

    union() {
        difference() {
            union() {
                // Main Lid Box (Z = 0 is parting line, Z = lid_z is top roof)
                difference() {
                    translate([-shell_w / 2, -shell_d / 2, 0])
                        cube([shell_w, shell_d, lid_z]);
                    translate([-shell_w / 2 + wall_t, -shell_d / 2 + wall_t, -0.1])
                        cube([shell_w - wall_t * 2, shell_d - wall_t * 2, ceiling_z + 0.1]);
                }

                // Inner TPU Mounting Scaffold & Centering Frame (Hangs from ceiling_z)
                pad_w = tray_w - 1.6;
                pad_d = tray_d - 1.6;
                // Reach down 14.5mm from lid ceiling so the TPU pad contacts the brass rims!
                scaf_h = (shell_z - 3.0) - (floor_t + foot_h + floor_thick + round_oal) - 6.4;

                translate([0, 0, ceiling_z - scaf_h / 2]) {
                    // 1. Outer Centering Frame Lip (1.6mm tall retaining rim around TPU pad)
                    difference() {
                        cube([pad_w + 3.2, pad_d + 3.2, scaf_h + 1.6], center = true);
                        cube([pad_w + 0.4, pad_d + 0.4, scaf_h + 2.0], center = true);
                    }
                    // 2. Inner Glue Scaffold Grid (Aligned with Y-Axis T-Bar Handle!)
                    grip_len = max(tbar_w, (rows * pitch * 0.5) + 12);
                    difference() {
                        cube([pad_w, pad_d, scaf_h], center = true);
                        
                        // Four corner glue-relief pockets
                        for (gx = [-1, 1]) {
                            for (gy = [-1, 1]) {
                                translate([gx * (pad_w * 0.28), gy * (pad_d * 0.25), 0])
                                    cube([pad_w * 0.40, pad_d * 0.40, scaf_h + 1], center = true);
                            }
                        }
                        // Center Y-Axis Handle Clearance Slot (11mm wide in X, grip_len + 5mm long in Y!)
                        cube([11.0, grip_len + 5.0, scaf_h + 2], center = true);
                    }
                }

                // Exterior Tactical Ribs for the Lid (Matches the Base!)
                for (dir = [-1, 1]) {
                    translate([-shell_w / 2 - 1.8, dir * (shell_d * 0.26) - 5, 2])
                        cube([1.8, 10, lid_z - 2]);
                    translate([shell_w / 2, dir * (shell_d * 0.26) - 5, 2])
                        cube([1.8, 10, lid_z - 2]);
                    translate([dir * (shell_w * 0.36) - 5, -shell_d / 2 - 1.8, 2])
                        cube([10, 1.8, lid_z - 2]);
                    translate([dir * (shell_w * 0.36) - 5, shell_d / 2, 2])
                        cube([10, 1.8, lid_z - 2]);
                }

                // Dual Rear Lid Hinge Knuckles + Print-Flat 45-Deg Gussets
                for (side = [-1, 1]) {
                    hx = side * hinge_x_span;
                    union() {
                        translate([hx, hinge_y, 0])
                        rotate([0, 90, 0])
                            cylinder(r = hinge_r, h = lid_knuckle_w, center = true);
                        // Anchored flush to Z = lid_z (print bed) so it prints with zero overhang chatter!
                        hull() {
                            translate([hx, hinge_y, 2.3])
                                cube([lid_knuckle_w, hinge_r * 2, 3.8], center = true);
                            translate([hx, -shell_d / 2 - 0.5, lid_z - 1.0])
                                cube([lid_knuckle_w, 3.0, 2.0], center = true);
                        }
                    }
                }

                // Lid-Mounted Front M3 Latch Pivot Ears (Anchored flush to Z = lid_z on print bed)
                for (lx = (num_latches == 2 ? [-shell_w * 0.23, shell_w * 0.23] : [0])) {
                    for (cx = [-8.6, 8.6]) {
                        hull() {
                            translate([lx + cx, shell_d / 2 + 4.2, 6.0])
                            rotate([0, 90, 0])
                                cylinder(r = 4.5, h = 3.6, center = true);
                            translate([lx + cx, shell_d / 2 + 1.2, lid_z - 0.75])
                                cube([3.6, 4.4, 1.5], center = true);
                            translate([lx + cx, shell_d / 2 - 0.5, (lid_z + 1.5) / 2])
                                cube([3.6, 1.0, lid_z - 1.5], center = true);
                        }
                    }
                }
            }

            // M3 Front Latch Pin Bores in Lid (Outer ear 3.3mm, Inner ear 2.85mm self-tapping for M3x20mm)
            for (lx = (num_latches == 2 ? [-shell_w * 0.23, shell_w * 0.23] : [0])) {
                translate([lx - 5.0, shell_d / 2 + 4.2, 6.0])
                rotate([0, 90, 0])
                    cylinder(d = 3.3, h = 16.0, center = true);
                translate([lx + 5.0, shell_d / 2 + 4.2, 6.0])
                rotate([0, 90, 0])
                    cylinder(d = 2.85, h = 16.0, center = true);
            }

            // Clearance Relief for Base Hinge Ears
            for (side = [-1, 1]) {
                hx = side * hinge_x_span;
                for (ear_off = [-6.8, 6.8]) {
                    translate([hx + ear_off, hinge_y, 0])
                    rotate([0, 90, 0])
                        cylinder(r = hinge_r + 0.6, h = 6.4, center = true);
                }
            }

            // 3.3mm Free-Spinning M3 Hinge Pin Bores through Lid Knuckles
            for (side = [-1, 1]) {
                translate([side * hinge_x_span, hinge_y, 0])
                rotate([0, 90, 0])
                    cylinder(d = 3.35, h = lid_knuckle_w + 2, center = true);
            }

            // Subtract 0.8mm Multi-Color Inlay Pocket from Top Face (Z = lid_z)
            translate([0, 0, lid_z - 0.8])
            linear_extrude(height = 1.0)
                lid_inlay_2d();
        }
    }
}

// --- 5. CAM-ACTION SNAP LATCHES (UNDERCUT HOOK + EXTENDED TAB) ---
// Local coords: Pin centered at [0, 0, 0].
// When installed & closed: +Z points UP toward lid, -Y points INWARD toward box front wall.
module cam_latch() {
    w = 13.2; // Fits cleanly inside 13.6mm gap between Lid Ears and Base Side Shrouds
    difference() {
        union() {
            // Extrude 2D True Snap-Hook Latch Profile along X = [-w/2, +w/2]
            rotate([90, 0, 90])
            linear_extrude(height = w, center = true) {
                union() {
                    // 1. Rounded Pivot Barrel at [0, 0]
                    circle(r = 3.6);

                    // 2. Spring Spine + Undercut Hook + Extended Lower Tab
                    polygon(points = [
                        [-0.5,   2.4],  // Inner arm near pivot
                        [-0.5,   8.0],  // Clears parting line & top of base catch
                        [-0.8,   8.4],  // Top of catch pocket
                        [-0.8,  12.8],  // Back wall of pocket
                        [-4.5,  11.8],  // AGGRESSIVE UNDERCUT HOOK (Extended to -4.5, steeply angled to interlock)
                        [-4.5,  13.8],  // Inner hook tip (0.2mm clearance over the 4.2mm base nose)
                        [-0.4,  17.2],  // 45-deg cam entry ramp (forces the arm to flex outward as it closes)
                        [ 1.4,  20.0],  // Extended bottom inner corner
                        [ 5.2,  20.0],  // Outward finger-pull release tab
                        [ 5.2,  17.6],  // Top of release tab
                        [ 2.8,  16.2],  // Outer spine face (sits flush with side shrouds)
                        [ 2.8,   0.0]   // Outer spine back to pivot barrel
                    ]);
                }
            }

            // 3. Exterior Tactile Grip Ridges (spaced down the extended spine)
            for (rz = [5.2, 8.6, 12.0]) {
                translate([0, 3.0, rz])
                    cube([11.0, 0.9, 1.2], center = true);
            }
        }

        // Tightened M3 Pivot Pin Bore (3.15mm instead of 3.4mm to eliminate vertical hinge play!)
        rotate([0, 90, 0])
            cylinder(d = 3.15, h = w + 2, center = true);

        // Internal Leaf-Spring Flex Slot (Lengthened so the deeper hook flexes smoothly without cracking)
        rotate([90, 0, 90])
        linear_extrude(height = w + 2, center = true) {
            hull() {
                translate([0.95, 4.5])  circle(d = 1.20);
                translate([0.95, 15.2]) circle(d = 1.20);
            }
        }
    }
}

// --- 6. TPU RATTLE PAD ---
module tpu_rattle_pad() {
    pad_t = 5.5;
    difference() {
        cube([tray_w - 2.0, tray_d - 2.0, pad_t], center = true);
        // Handle cutout slot + 11.5mm wide so the T-bar nests cleanly inside
        cube([11.5, max(tbar_w, rows * pitch * 0.5 + 12) + 4.0, pad_t + 2.0], center = true);
    }
}

// --- EXPORT ROUTER ---
if (export_part == "full") {
    plate_gap = 18;
    col2_x = shell_w / 2 + tray_w / 2 + plate_gap;
    col3_x = col2_x + tray_w / 2 + plate_gap + 25;

    // 1. Base Shell
    color("${activeAmmoBaseColor.hex}")
        base_shell();

    // 2. Vault Lid + Multi-Color Inlay (Grouped so text moves with the lid!)
    translate([0, shell_d + plate_gap, lid_z])
    rotate([180, 0, 0]) {
        color("${activeAmmoLidColor.hex}") 
            vault_lid();
            
        // Extrude to 0.8mm and shift up to sit perfectly flush inside the pocket!
        color("${activeAmmoLatchColor.hex}") 
            translate([0, 0, lid_z - 0.8]) 
            linear_extrude(height = 0.8) 
                lid_inlay_2d();
    }

    // 3. Standing Ballistic Tray
    translate([col2_x - tray_w / 2, -tray_d / 2, foot_h])
    color("${activeAmmoTrayColor.hex}")
        ballistic_tray();

    // 4. TPU Anti-Rattle Pad (Uses exact PETG Black #1F2421)
    translate([col2_x, shell_d + plate_gap, 2.25])
    color("#1F2421")
        tpu_rattle_pad();

    // 5. Snap-In T-Handle
    translate([col3_x, -shell_d * 0.15, 0])
    color("${activeAmmoLatchColor.hex}")
        snap_in_t_handle(true);

    // 6. Cam-Action Draw Latches
    for (i = [0 : num_latches - 1]) {
        translate([col3_x, shell_d * 0.35 + (i * 16), 6.6]) rotate([0, 90, 0])
        color("${activeAmmoLatchColor.hex}") cam_latch();
    }
} else if (export_part == "lid_only") {
    translate([0, 0, lid_z])
    rotate([180, 0, 0]) {
        color("${activeAmmoLidColor.hex}") vault_lid();
    }
} else if (export_part == "base_only") {
    color("${activeAmmoBaseColor.hex}") base_shell();
} else if (export_part == "text_only") {
    translate([0, 0, 0.8])
    rotate([180, 0, 0])
    color("${activeAmmoLatchColor.hex}")
        linear_extrude(height = 0.8)
            lid_inlay_2d();
} else if (export_part == "inlay_only") {
    translate([0, 0, lid_z]) rotate([180, 0, 0])
    color("${activeAmmoLatchColor.hex}") lid_inlay_2d();
} else if (export_part == "tray_only") {
    translate([-tray_w / 2, -tray_d / 2, foot_h])
    color("${activeAmmoTrayColor.hex}") ballistic_tray();
} else if (export_part == "handle_only") {
    color("${activeAmmoLatchColor.hex}") snap_in_t_handle(true);
} else if (export_part == "latch_only") {
    for (i = [0 : num_latches - 1]) {
        translate([i * 22, 0, 6.6]) rotate([0, 90, 0])
        color("${activeAmmoLatchColor.hex}") cam_latch();
    }
} else if (export_part == "tpu_pad") {
    color("#1F2421") tpu_rattle_pad();
}
`;
  };
  const generateSpecSheet = () => {
    const isFr = lang === 'fr';
    const cName = (col) => colorName(col);
    let spec = `====================================================\n`;
    spec += isFr
      ? `    FIELD MATRIX 3D - FICHE DE CONFIGURATION\n`
      : `    FIELD MATRIX 3D - PRINT & SHIP SPECIFICATION\n`;
    spec += `====================================================\n`;
    spec += isFr
      ? `Code de config. : ${designCode || 'NON ENREGISTRÉ'}\n`
      : `Design Code  : ${designCode || 'UNSAVED'}\n`;
    spec += isFr
      ? `Canal commande  : ${isEtsyMode ? 'COMMANDE ETSY (FORMAT PRÉDÉFINI)' : 'COMMANDE DIRECTE SUR MESURE (SQUARE)'}\n`
      : `Order Channel: ${isEtsyMode ? 'ETSY PRESET ORDER' : 'DIRECT CUSTOM ORDER (SQUARE)'}\n`;
    spec += isFr
      ? `Gamme produit   : ${currentProductMeta.name}\n`
      : `Product Line : ${currentProductMeta.name} (${currentProductMeta.subtitle})\n`;

    if (isEtsyMode) {
      const etsyOptLabel =
        activeTab === 'bench'
          ? `${sizePreset} (${tiers}${isFr ? 'É' : 'T'}, ${totalBenchDrawers}${isFr ? 'T' : 'D'}${hasMixedTierBays ? ` ${tierBaysSummary}` : ''})`
          : activeTab === 'ammo'
            ? `${ammoTotalRounds} ${isFr ? 'munitions' : 'Rounds'} (${clampedAmmoCols}x${clampedAmmoRows} ${currentCalSpec.short})`
            : activeTab === 'orbital'
              ? `${orbitalTierName} (${orbitalSize}x${orbitalSize}x${orbitalTotalHeightMm}mm)`
              : `${cargoPreset} (${cargoWidth}x${cargoLength}x${cargoHeight * 2}mm)`;
      spec += isFr ? `Option Etsy     : ${etsyOptLabel}\n\n` : `Etsy Option  : ${etsyOptLabel}\n\n`;
    } else {
      spec += isFr
        ? `Prix estimé     : ${calculatePrice().toFixed(2)} $\n\n`
        : `Est. Price   : $${calculatePrice().toFixed(2)}\n\n`;
    }

    if (activeTab === 'ammo') {
      const magCount = 8; // 4 corner magnet pairs on all sizes
      const padCount = Math.max(ammoShellX, ammoShellY) >= 150 ? 10 : 8; // 4 tray pads + 4 (or 6) exterior case pads

      if (isFr) {
        spec += `[ 1. SPÉCIFICATIONS — AMMO MATRIX ]\n`;
        spec += `- Calibre             : ${currentCalSpec.name} (${currentCalSpec.short})\n`;
        spec += `- Capacité            : ${ammoTotalRounds} munitions (${clampedAmmoCols} col. x ${clampedAmmoRows} rang.)\n`;
        spec += `- Boîtier extérieur   : ${ammoShellX} x ${ammoShellY} x ${ammoShellZ} mm\n`;
        spec += `- Plateau amovible    : ${ammoTrayX} x ${ammoTrayY} x ${ammoTrayZ} mm\n`;
        spec += `- Alésage / Pas       : Ø${currentCalSpec.holeDia} mm / pas ${currentCalSpec.pitch} mm\n`;
        spec += `- Quincaillerie       : 4x vis M3x20mm, 4x écrous M3, ${magCount}x aimants (${activeMagnetDia}x2mm), ${padCount}x patins silicone 10x3mm\n`;
        spec += `- Base / Couvercle    : ${cName(activeAmmoBaseColor)} (${activeAmmoBaseColor.hex}) / ${cName(activeAmmoLidColor)} (${activeAmmoLidColor.hex})\n`;
        spec += `- Plateau / Accents   : ${cName(activeAmmoTrayColor)} (${activeAmmoTrayColor.hex}) / ${cName(activeAmmoLatchColor)} (${activeAmmoLatchColor.hex})\n`;
        spec += `- Texte couvercle     : "${ammoLidTitle}"${showAmmoRoundCount ? ` / "${ammoTotalRounds} RDS"` : ' (Compteur masqué)'}\n`;
      } else {
        spec += `[ 1. PRINT & SHIP SPECIFICATIONS — BALLISTIC VAULT ]\n`;
        spec += `- Caliber           : ${currentCalSpec.name} (${currentCalSpec.short})\n`;
        spec += `- Capacity          : ${ammoTotalRounds} Rounds (${clampedAmmoCols} Cols x ${clampedAmmoRows} Rows)\n`;
        spec += `- Exterior Shell    : ${ammoShellX} x ${ammoShellY} x ${ammoShellZ} mm\n`;
        spec += `- Standing Tray     : ${ammoTrayX} x ${ammoTrayY} x ${ammoTrayZ} mm\n`;
        spec += `- Bore & Pitch      : Ø${currentCalSpec.holeDia} mm Hole / ${currentCalSpec.pitch} mm Pitch\n`;
        spec += `- Hardware BOM      : 4x M3x20mm SHCS, 4x M3 Hex Nuts, ${magCount}x (${activeMagnetDia}x2mm) Magnets, ${padCount}x 10x3mm Silicone Pads\n`;
        spec += `- Base / Lid Color  : ${activeAmmoBaseColor.name} (${activeAmmoBaseColor.hex}) / ${activeAmmoLidColor.name} (${activeAmmoLidColor.hex})\n`;
        spec += `- Tray / Accent     : ${activeAmmoTrayColor.name} (${activeAmmoTrayColor.hex}) / ${activeAmmoLatchColor.name} (${activeAmmoLatchColor.hex})\n`;
        spec += `- Lid Inlay Text    : "${ammoLidTitle}"${showAmmoRoundCount ? ` / "${ammoTotalRounds} RDS"` : ' (Round Count Off)'}\n`;
      }
    } else if (activeTab === 'bench') {
      const lidNames = isFr
        ? {
          0: '0. Aucun (Étages d\'extension seulement)',
          1: '1. Plan de travail empilable (18 mm)',
          2: '2. Plateau organiseur 4 bacs (18 mm)',
          3: '3. Poignée de transport tactique (18 mm)'
        }
        : {
          0: '0. None (Expansion Add-On Tiers Only)',
          1: '1. Stackable Worktop (18mm)',
          2: '2. 4-Bin Organizer Tray (18mm)',
          3: '3. Tactical Carry Handle (18mm)'
        };
      const totalLatches = (tiers + (benchLidStyle === 0 ? 0 : 1)) * 2;
      const totalM3Bolts = totalLatches + (benchLidStyle === 3 ? 2 : 0);

      if (isFr) {
        spec += `[ 1. ARCHITECTURE & DIMENSIONS BENCH MATRIX V2 ]\n`;
        spec += `- Format prédéfini    : ${sizePreset}\n`;
        spec += `- Style de couvercle  : ${lidNames[benchLidStyle] || 'Style ' + benchLidStyle}\n`;
        spec += `- Étages empilés      : ${tiers} ${tiers === 1 ? 'étage' : 'étages'} x ${height} mm (Hauteur totale : ${totalStackedHeightMm} mm)\n`;
        spec += `- Tiroirs par étage   : ${hasMixedTierBays ? tierBaysSummary : `${drawersPerTier} colonnes`} (${totalBenchDrawers} tiroirs au total)\n`;
        spec += `- Empreinte au sol    : ${width} mm (L) x ${depth} mm (P)\n`;
        spec += `- Quincaillerie       : ${totalM3Bolts}x vis M3x30mm (${totalLatches} loquets à came${benchLidStyle === 3 ? ' + 2 pivots de poignée' : ''})\n\n`;

        spec += `[ 2. COULEURS (BAMBU LAB PETG) ]\n`;
        spec += `- Boîtiers & Couvercle: ${cName(activeCasingColor)} (${activeCasingColor.hex})\n`;
        spec += `- Tiroirs             : ${cName(activeDrawerColor)} (${activeDrawerColor.hex})\n`;
        spec += `- Loquets & Accents   : ${cName(activeBenchLatchColor)} (${activeBenchLatchColor.hex})\n\n`;

        spec += `[ 3. GRILLES INTERNES (RANG. x COL.) & ÉTIQUETTES ]\n`;
        for (let tierIdx = tiers - 1; tierIdx >= 0; tierIdx--) {
          const tBays = getBaysForTier(tierIdx);
          spec += `--- Étage ${tierIdx + 1} (${tBays} ${tBays === 1 ? 'tiroir' : 'tiroirs'}) ---\n`;
          for (let b = 0; b < tBays; b++) {
            const lbl = (labels[`tier_${tierIdx}_box_${b}`] || '').trim() || '(Sans étiquette)';
            const div = getDividerForDrawer(tierIdx, b);
            spec += `  Tiroir ${b + 1} : Grille [${div.h} rang. x ${div.v} col.] | Étiquette : "${lbl}"\n`;
          }
        }
      } else {
        spec += `[ 1. BENCH MATRIX V2 GEOMETRY & ARCHITECTURE ]\n`;
        spec += `- Preset Tier        : ${sizePreset}\n`;
        spec += `- Top Lid Style      : ${lidNames[benchLidStyle] || 'Style ' + benchLidStyle} (18mm Height)\n`;
        spec += `- Stacked Shells     : ${tiers} Tiers x ${height}mm (${totalStackedHeightMm}mm Total Stack Height)\n`;
        spec += `- Bays per Tier      : ${hasMixedTierBays ? tierBaysSummary : `${drawersPerTier} Columns`} (${totalBenchDrawers} Total V-Rail Drawers)\n`;
        spec += `- Footprint          : ${width}mm (W) x ${depth}mm (D)\n`;
        spec += `- Hardware BOM       : ${totalM3Bolts}x M3x30mm Self-Tapping Screws (${totalLatches} Cam-Latches${benchLidStyle === 3 ? ' + 2 Handle Pivots' : ''})\n\n`;

        spec += `[ 2. COLORS (BAMBU LAB PETG SWATCHES) ]\n`;
        spec += `- Shells & Top Lid   : ${activeCasingColor.name} (${activeCasingColor.hex})\n`;
        spec += `- V-Rail Drawers     : ${activeDrawerColor.name} (${activeDrawerColor.hex})\n`;
        spec += `- Latches & Accents  : ${activeBenchLatchColor.name} (${activeBenchLatchColor.hex})\n\n`;

        spec += `[ 3. PER-DRAWER FUSED GRIDS (ROWS x COLS) & U-TRACK LABELS ]\n`;
        for (let tierIdx = tiers - 1; tierIdx >= 0; tierIdx--) {
          const tBays = getBaysForTier(tierIdx);
          spec += `--- Tier ${tierIdx + 1} (${tBays} ${tBays === 1 ? 'Bay' : 'Bays'}) ---\n`;
          for (let b = 0; b < tBays; b++) {
            const lbl = (labels[`tier_${tierIdx}_box_${b}`] || '').trim() || '(No Label)';
            const div = getDividerForDrawer(tierIdx, b);
            spec += `  Bay ${b + 1}: Grid [${div.h} Rows x ${div.v} Cols] | Label: "${lbl}"\n`;
          }
        }
      }

    } else if (activeTab === 'orbital') {
      const effectiveOrbitalTrays = orbitalSize === 100 ? [1, 1, 1, 1] : orbitalTrayDividers;
      const orbitalDisplayOrder = [
        { idx: 1, num: 1, en: 'Back-L', fr: 'Arr-G' },
        { idx: 0, num: 2, en: 'Back-R', fr: 'Arr-D' },
        { idx: 2, num: 3, en: 'Front-L', fr: 'Av-G' },
        { idx: 3, num: 4, en: 'Front-R', fr: 'Av-D' },
      ];
      if (isFr) {
        const divLabel = orbitalHasMixedDividers
          ? `Personnalisé (${orbitalDisplayOrder.map((t) => `Bac ${t.num} ${t.fr}:${effectiveOrbitalTrays[t.idx] >= 2 ? 'Divisé' : 'Ouvert'}`).join(', ')})`
          : orbitalSplitCount === 4
            ? 'Divisé (2 bacs — tous)'
            : 'Ouvert (1 bac — tous)';
        spec += `[ 1. SPÉCIFICATIONS ORBITAL MATRIX V2.2 ]\n`;
        spec += `- Format              : ${orbitalTierName} (${orbitalSize}x${orbitalSize} mm | Bac ${orbitalDepth} mm)\n`;
        spec += `- Dimensions totales  : ${orbitalSize} x ${orbitalSize} x ${orbitalTotalHeightMm} mm\n`;
        spec += `- Profondeur utile    : ${orbitalDepth} mm par plateau (4 plateaux pivotants)\n`;
        spec += `- Séparateurs internes: ${divLabel}\n`;
        spec += `- Patins en silicone  : 4x patins 10x3 mm\n\n`;
        spec += `[ 2. COULEURS (BAMBU LAB PETG) & TEXTE ]\n`;
        spec += `- Plaques haut & bas  : ${cName(activeOrbitalPlateColor)} (${activeOrbitalPlateColor.hex})\n`;
        spec += `- 4 Plateaux pivotants: ${cName(activeOrbitalTrayColor)} (${activeOrbitalTrayColor.hex})\n`;
        spec += `- Bouton & Inlay      : ${cName(activeOrbitalAccentColor)} (${activeOrbitalAccentColor.hex})\n`;
        spec += `- Texte couvercle     : "${orbitalLidText.trim() || '(Aucun)'}" (${orbitalLidFont})\n`;
      } else {
        const divLabel = orbitalHasMixedDividers
          ? `Custom (${orbitalDisplayOrder.map((t) => `Bin ${t.num} ${t.en}:${effectiveOrbitalTrays[t.idx] >= 2 ? 'Split' : 'Open'}`).join(', ')})`
          : orbitalSplitCount === 4
            ? 'Split (2-Bin — All)'
            : 'Open (1-Bin — All)';
        spec += `[ 1. ORBITAL MATRIX V2.2 SPECIFICATIONS ]\n`;
        spec += `- Size Tier         : ${orbitalTierName} (${orbitalSize}x${orbitalSize}mm | ${orbitalDepth}mm Bin Depth)\n`;
        spec += `- Assembled Size    : ${orbitalSize} x ${orbitalSize} x ${orbitalTotalHeightMm} mm\n`;
        spec += `- Usable Bin Depth  : ${orbitalDepth} mm per tray (4 swing-out trays)\n`;
        spec += `- Internal Dividers : ${divLabel}\n`;
        spec += `- Silicone Pads     : 4x 10x3mm Pads (10.4x1.0mm dimples)\n\n`;
        spec += `[ 2. COLORS (BAMBU LAB PETG) & LID INLAY ]\n`;
        spec += `- Top & Base Plates : ${activeOrbitalPlateColor.name} (${activeOrbitalPlateColor.hex})\n`;
        spec += `- Swing-Out Trays   : ${activeOrbitalTrayColor.name} (${activeOrbitalTrayColor.hex})\n`;
        spec += `- Knurled Knob/Clip : ${activeOrbitalAccentColor.name} (${activeOrbitalAccentColor.hex})\n`;
        spec += `- Custom Lid Text   : "${orbitalLidText.trim() || '(None)'}" (${orbitalLidFont})\n`;
      }

    } else {
      if (isFr) {
        spec += `[ 1. DIMENSIONS & GRILLE CARGO MATRIX ]\n`;
        spec += `- Format prédéfini    : ${cargoPreset}\n`;
        spec += `- Largeur (X)         : ${cargoWidth} mm\n`;
        spec += `- Profondeur (Y)      : ${cargoLength} mm\n`;
        spec += `- Hauteur totale (Z)  : ${cargoHeight * 2} mm (Couvercle 12 mm, Base ${cargoHeight * 2 - 12} mm)\n`;
        spec += `- Compartiments       : ${cargoCompX} colonnes (X) x ${cargoCompY} rangées (Y) (${cargoCompX * cargoCompY} compartiments)\n\n`;

        spec += `[ 2. COULEURS (BAMBU LAB PETG) & TEXTE ]\n`;
        spec += `- Boîtier & Charnières: ${cName(activeCargoBoxColor)} (${activeCargoBoxColor.hex})\n`;
        spec += `- Texte & Cadre       : ${cName(activeCargoTextColor)} (${activeCargoTextColor.hex})\n`;
        spec += `- Loquets à came      : ${cName(activeCargoLatchColor)} (${activeCargoLatchColor.hex})\n`;
        spec += `- Texte couvercle     : "${cargoText.trim() || '(Aucun)'}"\n`;
        spec += `- Police              : ${cargoFont}\n`;
        spec += `- Cadre incrusté      : ${cargoBorder ? 'OUI (Cadre affleurant)' : 'NON'}\n`;
      } else {
        spec += `[ 1. CARGO MATRIX DIMENSIONS & GRID ]\n`;
        spec += `- Preset Size        : ${cargoPreset}\n`;
        spec += `- Box Width (X)      : ${cargoWidth} mm\n`;
        spec += `- Box Length (Y)     : ${cargoLength} mm\n`;
        spec += `- Half Height (Z)    : ${cargoHeight} mm (${cargoHeight * 2} mm Closed Total)\n`;
        spec += `- Compartment Grid   : ${cargoCompX} Columns (X) x ${cargoCompY} Rows (Y) (${cargoCompX * cargoCompY} Compartments)\n\n`;

        spec += `[ 2. FILAMENT COLORS & LID INLAY ]\n`;
        spec += `- Box Body & Hinges  : ${activeCargoBoxColor.name} (${activeCargoBoxColor.hex})\n`;
        spec += `- Lid Text & Border  : ${activeCargoTextColor.name} (${activeCargoTextColor.hex})\n`;
        spec += `- Cam Latches        : ${activeCargoLatchColor.name} (${activeCargoLatchColor.hex})\n`;
        spec += `- Custom Lid Text    : "${cargoText.trim() || '(None)'}"\n`;
        spec += `- Lid Font Style     : ${cargoFont}\n`;
        spec += `- Lid Border Inlay   : ${cargoBorder ? 'YES (Flush Inlay Frame)' : 'NO'}\n`;
      }
    }
    return spec;
  };

  // ==========================================
  // BAMBU P1S PARAMETRIC OPENSCAD GENERATOR FOR CARGO MATRIX
  // ==========================================
  const generateScadCode = (mode = scadExportMode) => {
    const rawLines = (cargoText || '').split('\n').map((s) => s.trim()).filter(Boolean);
    let line1 = rawLines[0] || '';
    let line2 = rawLines[1] || '';

    if (rawLines.length === 1 && line1.length > 12 && line1.includes(' ')) {
      const words = line1.split(' ');
      const mid = Math.ceil(words.length / 2);
      line1 = words.slice(0, mid).join(' ');
      line2 = words.slice(mid).join(' ');
    }

    const cleanLine1 = line1.replace(/"/g, '\\"');
    const cleanLine2 = line2.replace(/"/g, '\\"');
    const totalZ = cargoHeight * 2;
    const lidZ = 12.0;
    const baseZ = totalZ - lidZ;
    const numLatches = cargoWidth >= 130 ? 2 : 1;

    return `// =========================================================================
// FIELD MATRIX 3D - THE CARGO MATRIX (TACTICAL BOLTED ASSEMBLY)
// Design Code : ${designCode || 'CUSTOM'}
// Preset Tier : ${cargoPreset}
// Dimensions  : ${cargoWidth}mm (W) x ${cargoLength}mm (L) x ${totalZ}mm (Total H)
// Grid Layout : ${cargoCompX} Cols x ${cargoCompY} Rows
// Export Mode : ${mode.toUpperCase()}
// =========================================================================

$fn = 48;
export_part = "${mode}";

shell_w = ${cargoWidth};
shell_d = ${cargoLength};
total_z = ${totalZ};
base_z = ${baseZ};
lid_z = ${lidZ};
wall_t = 2.4;
floor_t = 2.4;

comp_x = ${cargoCompX};
comp_y = ${cargoCompY};
num_latches = ${numLatches};

box_color  = "${activeCargoBoxColor.hex}";
text_color = "${activeCargoTextColor.hex}";
latch_color = "${activeCargoLatchColor.hex}";
box_text_1 = "${cleanLine1}";
box_text_2 = "${cleanLine2}";
font_style = "${cargoFont}:style=Bold";
enable_lid_border = ${cargoBorder ? 'true' : 'false'};

// Reusable Field Matrix Hex-F + FIELD-MATRIX.CA Underside Brand Stamp (0.5mm deboss, zero supports)
module fm_hex_f_2d(s = 12) {
    r = s / 2;
    ring_w = max(0.85, s * 0.085);
    difference() {
        rotate([0, 0, 30]) circle(r = r, $fn = 6);
        rotate([0, 0, 30]) circle(r = r - ring_w, $fn = 6);
    }
    scale([s / 20, s / 20])
    polygon(points = [
        [-3.4, -5.6], [-1.0, -5.6], [-1.0, -1.1], [3.2, -1.1],
        [3.8,  1.2], [-1.0,  1.2], [-1.0,  3.3], [4.6,  3.3],
        [5.4,  5.6], [-3.4,  5.6]
    ]);
}

module fm_brand_underside_2d(w, d) {
    if (w >= 82 && d >= 50) {
        translate([0, 3.6]) fm_hex_f_2d(12);
        translate([0, -5.6])
            text("FIELD-MATRIX.CA", size = 3.8, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
    } else {
        fm_hex_f_2d(11);
    }
}

// --- 1. ARMORED BASE SHELL (WITH COMPARTMENT GRID) ---
module base_shell() {
    hinge_r = 4.2;
    hinge_y = -shell_d / 2 - 4.6;
    hinge_x_span = shell_w * 0.28;

    difference() {
        union() {
            // Main Shell Body
            difference() {
                translate([-shell_w / 2, -shell_d / 2, 0])
                    cube([shell_w, shell_d, base_z]);
                // Hollow Cavity
                translate([-shell_w / 2 + wall_t, -shell_d / 2 + wall_t, floor_t])
                    cube([shell_w - wall_t * 2, shell_d - wall_t * 2, base_z + 1]);
            }
            
            // Interior Grid Dividers
            inner_w = shell_w - wall_t * 2;
            inner_d = shell_d - wall_t * 2;
            cw = (inner_w - wall_t * (comp_x - 1)) / comp_x;
            cd = (inner_d - wall_t * (comp_y - 1)) / comp_y;
            
            if (comp_x > 1) {
                for (i = [1 : comp_x - 1]) {
                    translate([-inner_w/2 + i * (cw + wall_t) - wall_t/2, 0, floor_t + (base_z - floor_t)/2])
                        cube([wall_t, inner_d, base_z - floor_t], center=true);
                }
            }
            if (comp_y > 1) {
                for (j = [1 : comp_y - 1]) {
                    translate([0, -inner_d/2 + j * (cd + wall_t) - wall_t/2, floor_t + (base_z - floor_t)/2])
                        cube([inner_w, wall_t, base_z - floor_t], center=true);
                }
            }

            // Exterior Tactical Ribs & Rear Anti-Tip Outrigger Heels
            for (dir = [-1, 1]) {
                // Left & Right Side Ribs
                translate([-shell_w / 2 - 1.8, dir * (shell_d * 0.26) - 5, 0])
                    cube([1.8, 10, base_z - 2]);
                translate([shell_w / 2, dir * (shell_d * 0.26) - 5, 0])
                    cube([1.8, 10, base_z - 2]);
                
                // Front Side Ribs
                translate([dir * (shell_w * 0.36) - 5, shell_d / 2, 0])
                    cube([10, 1.8, base_z - 2]);

                // Rear Anti-Tip Outrigger Heels (Stabilizer + 110-Deg Lid Stop)
                hull() {
                    translate([dir * (shell_w * 0.36) - 5, -shell_d / 2 - 1.8, base_z - 6.0])
                        cube([10, 1.8, 4.0]);
                    translate([dir * (shell_w * 0.36) - 5, -shell_d / 2 - 12.0, 0])
                        cube([10, 12.0, 3.0]);
                }
            }

            // Rear Hinge Clevises
            for (side = [-1, 1]) {
                hx = side * hinge_x_span;
                for (ear_off = [-6.8, 6.8]) {
                    union() {
                        translate([hx + ear_off, hinge_y, base_z])
                        rotate([0, 90, 0])
                            cylinder(r = hinge_r, h = 6.0, center = true);
                        hull() {
                            translate([hx + ear_off, hinge_y, base_z - 2.3])
                                cube([6.0, hinge_r * 2, 3.8], center = true);
                            translate([hx + ear_off, -shell_d / 2 + 1.0, base_z - 8.5])
                                cube([6.0, 2.0, 4.0], center = true);
                        }
                    }
                }
            }

            // Front Latch Catches & Shrouds
            for (lx = (num_latches == 2 ? [-shell_w * 0.23, shell_w * 0.23] : [0])) {
                translate([lx, shell_d / 2, base_z])
                rotate([90, 0, 90])
                linear_extrude(height = 14.0, center = true) {
                    polygon(points = [
                        [-1.0, -2.0], [ 4.2, -5.2], [ 4.2, -6.8], [ 0.0, -5.8], [-1.0, -5.8]
                    ]);
                }
                for (cx = [-8.6, 8.6]) {
                    hull() {
                        translate([lx + cx, shell_d / 2 + 3.1, base_z - 5.2])
                            cube([3.6, 6.2, 8.4], center = true);
                        translate([lx + cx, shell_d / 2 - 0.5, base_z - 8.2])
                            cube([3.6, 1.0, 14.4], center = true);
                    }
                }
            }
        }

        // Base Hinge Cutouts & Bores
        for (side = [-1, 1]) {
            hx = side * hinge_x_span;
            translate([hx, hinge_y, base_z])
            rotate([0, 90, 0])
                cylinder(r = hinge_r + 0.6, h = 7.6, center = true);
            
            translate([hx + side * 6.8, hinge_y, base_z])
            rotate([0, 90, 0])
                cylinder(d = 3.3, h = 8.0, center = true);
            translate([hx - side * 6.8, hinge_y, base_z])
            rotate([0, 90, 0])
                cylinder(d = 2.85, h = 8.0, center = true);
        }

        // Subtle 0.5mm debossed Hex-F + FIELD-MATRIX.CA brand mark on underside (mirrored for bottom-up reading)
        translate([0, 0, -0.05])
            linear_extrude(0.55)
            mirror([1, 0, 0])
            fm_brand_underside_2d(shell_w, shell_d);
    }
}

// --- 2. SHALLOW VAULT LID ---
module chamfered_rect_2d(w, l, c) {
    polygon(points = [
        [-w/2 + c, -l/2], [ w/2 - c, -l/2], [ w/2, -l/2 + c], [ w/2, l/2 - c],
        [ w/2 - c, l/2], [-w/2 + c, l/2], [-w/2, l/2 - c], [-w/2, -l/2 + c]
    ]);
}

module lid_inlay_2d() {
    bw = shell_w - 24;
    bl = shell_d - 24;
    max_chars = max(4, len(box_text_1), len(box_text_2));
    
    // Scale text dynamically to fit frame
    comp_sz = min((bw - 16) / max_chars * 1.3, bl * 0.24, 22);
    t_sz = max(5.5, comp_sz);
    
    if (enable_lid_border) {
        difference() {
            chamfered_rect_2d(bw, bl, 3.5);
            chamfered_rect_2d(bw - 4.0, bl - 4.0, 2.5);
        }
    }
    rotate([0, 0, 180]) {
        if (box_text_1 != "") {
            if (box_text_2 == "") {
                text(box_text_1, size=t_sz, font=font_style, halign="center", valign="center");
            } else {
                translate([0, t_sz * 0.7, 0])
                    text(box_text_1, size=t_sz, font=font_style, halign="center", valign="center");
                translate([0, -t_sz * 0.7, 0])
                    text(box_text_2, size=t_sz, font=font_style, halign="center", valign="center");
            }
        }
    }
}

module vault_lid() {
    hinge_r = 4.2;
    hinge_y = -shell_d / 2 - 4.6;
    hinge_x_span = shell_w * 0.28;
    lid_knuckle_w = 7.2;

    union() {
        difference() {
            union() {
                // Main Lid Body
                difference() {
                    translate([-shell_w / 2, -shell_d / 2, 0])
                        cube([shell_w, shell_d, lid_z]);
                    translate([-shell_w / 2 + wall_t, -shell_d / 2 + wall_t, -0.1])
                        cube([shell_w - wall_t * 2, shell_d - wall_t * 2, lid_z - floor_t + 0.1]);
                }

                // Exterior Ribs
                for (dir = [-1, 1]) {
                    translate([-shell_w / 2 - 1.8, dir * (shell_d * 0.26) - 5, 2])
                        cube([1.8, 10, lid_z - 2]);
                    translate([shell_w / 2, dir * (shell_d * 0.26) - 5, 2])
                        cube([1.8, 10, lid_z - 2]);
                    translate([dir * (shell_w * 0.36) - 5, -shell_d / 2 - 1.8, 2])
                        cube([10, 1.8, lid_z - 2]);
                    translate([dir * (shell_w * 0.36) - 5, shell_d / 2, 2])
                        cube([10, 1.8, lid_z - 2]);
                }

                // Dual Rear Lid Hinge Knuckles + Print-Flat 45-Deg Gussets
                for (side = [-1, 1]) {
                    hx = side * hinge_x_span;
                    union() {
                        translate([hx, hinge_y, 0])
                        rotate([0, 90, 0])
                            cylinder(r = hinge_r, h = lid_knuckle_w, center = true);
                        // Anchored flush to Z = lid_z (print bed) so it prints with zero overhang chatter!
                        hull() {
                            translate([hx, hinge_y, 2.3])
                                cube([lid_knuckle_w, hinge_r * 2, 3.8], center = true);
                            translate([hx, -shell_d / 2 - 0.5, lid_z - 1.0])
                                cube([lid_knuckle_w, 3.0, 2.0], center = true);
                        }
                    }
                }

                // Lid-Mounted Front M3 Latch Pivot Ears (Anchored flush to Z = lid_z on print bed)
                for (lx = (num_latches == 2 ? [-shell_w * 0.23, shell_w * 0.23] : [0])) {
                    for (cx = [-8.6, 8.6]) {
                        hull() {
                            translate([lx + cx, shell_d / 2 + 4.2, 6.0])
                            rotate([0, 90, 0])
                                cylinder(r = 4.5, h = 3.6, center = true);
                            translate([lx + cx, shell_d / 2 + 1.2, lid_z - 0.75])
                                cube([3.6, 4.4, 1.5], center = true);
                            translate([lx + cx, shell_d / 2 - 0.5, (lid_z + 1.5) / 2])
                                cube([3.6, 1.0, lid_z - 1.5], center = true);
                        }
                    }
                }
            }

            // Bores & Cutouts
            for (lx = (num_latches == 2 ? [-shell_w * 0.23, shell_w * 0.23] : [0])) {
                translate([lx - 5.0, shell_d / 2 + 4.2, 6.0])
                rotate([0, 90, 0]) cylinder(d = 3.3, h = 16.0, center = true);
                translate([lx + 5.0, shell_d / 2 + 4.2, 6.0])
                rotate([0, 90, 0]) cylinder(d = 2.85, h = 16.0, center = true);
            }

            for (side = [-1, 1]) {
                hx = side * hinge_x_span;
                for (ear_off = [-6.8, 6.8]) {
                    translate([hx + ear_off, hinge_y, 0])
                    rotate([0, 90, 0]) cylinder(r = hinge_r + 0.6, h = 6.4, center = true);
                }
                translate([hx, hinge_y, 0])
                rotate([0, 90, 0]) cylinder(d = 3.35, h = lid_knuckle_w + 2, center = true);
            }

            // Inlay Cutout
            translate([0, 0, lid_z - 0.8])
            linear_extrude(height = 1.0)
                lid_inlay_2d();
        }
    }
}

// --- 3. CAM-ACTION SNAP LATCHES ---
module cam_latch() {
    w = 13.2; 
    difference() {
        union() {
            rotate([90, 0, 90])
            linear_extrude(height = w, center = true) {
                union() {
                    circle(r = 3.6);
                    polygon(points = [
                        [-0.5, 2.4], [-0.5, 8.0], [-0.8, 8.4], [-0.8, 12.8],
                        [-4.5, 11.8], [-4.5, 13.8], [-0.4, 17.2], [ 1.4, 20.0],
                        [ 5.2, 20.0], [ 5.2, 17.6], [ 2.8, 16.2], [ 2.8, 0.0]
                    ]);
                }
            }
            for (rz = [5.2, 8.6, 12.0]) {
                translate([0, 3.0, rz])
                    cube([11.0, 0.9, 1.2], center = true);
            }
        }
        rotate([0, 90, 0])
            cylinder(d = 3.15, h = w + 2, center = true);
        rotate([90, 0, 90])
        linear_extrude(height = w + 2, center = true) {
            hull() {
                translate([0.95, 4.5]) circle(d = 1.20);
                translate([0.95, 15.2]) circle(d = 1.20);
            }
        }
    }
}

// --- EXPORT ROUTER ---
if (export_part == "full") {
    plate_gap = 18;
    
    // Base
    color(box_color) base_shell();
    
    // Lid
    translate([0, shell_d + plate_gap, lid_z])
    rotate([180, 0, 0]) {
        color(box_color) vault_lid();
        color(text_color) 
            translate([0, 0, lid_z - 0.8]) 
            linear_extrude(height = 0.8) 
                lid_inlay_2d();
    }
    
    // Latches
    for (i = [0 : num_latches - 1]) {
        translate([shell_w/2 + 20 + i*22, 0, 6.6]) 
        rotate([0, 90, 0])
        color(latch_color) cam_latch();
    }
} else if (export_part == "box_only") {
    color(box_color) base_shell();
} else if (export_part == "lid_only") {
    translate([0, 0, lid_z]) rotate([180, 0, 0]) color(box_color) vault_lid();
} else if (export_part == "text_only") {
    translate([0, 0, 0.8]) rotate([180, 0, 0]) color(text_color) linear_extrude(height = 0.8) lid_inlay_2d();
} else if (export_part == "latch_only") {
    for (i = [0 : num_latches - 1]) {
        translate([i * 22, 0, 6.6]) rotate([0, 90, 0]) color(latch_color) cam_latch();
    }
}
`;
  };

  // ==========================================
  // DESCRIPTIVE CARGO & AMMO .SCAD FILE NAMING
  // ==========================================
  const getCargoScadFilename = (mode = scadExportMode) => {
    const cleanCode = designCode || `CARGO-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const safeText = (cargoText || '')
      .replace(/[^a-zA-Z0-9\s_-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toUpperCase() || 'NO-TEXT';

    const dims = `${cargoWidth}x${cargoLength}x${cargoHeight}mm`;
    const grid = `${cargoCompX}x${cargoCompY}Grid`;
    const colors = `${cargoBoxColorId}_inlay-${cargoTextColorId}_latch-${cargoLatchColorId}`;
    const borderTag = cargoBorder ? 'Border-YES' : 'Border-NO';

    const typeMap = {
      full: 'FULL-3MF',
      box_only: 'BASE-ONLY',
      lid_only: 'LID-ONLY',
      text_only: 'INLAY-ONLY',
      latch_only: 'LATCHES-ONLY'
    };

    return `${cleanCode}_${cargoPreset.toUpperCase()}_${safeText}_${dims}_${grid}_${colors}_${borderTag}_${typeMap[mode] || mode.toUpperCase()}.scad`;
  };

  const getAmmoScadFilename = (mode = scadExportMode) => {
    const cleanCode = designCode || `AMMO-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const safeTitle = (ammoLidTitle || currentCalSpec?.short || ammoCaliber)
      .replace(/[^a-zA-Z0-9\s_-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .toUpperCase() || 'NO-TEXT';

    return `${cleanCode}_${ammoCaliber.toUpperCase()}_${clampedAmmoCols}x${clampedAmmoRows}_${safeTitle}_${mode.toUpperCase()}.scad`;
  };

  const downloadScadFile = (mode = scadExportMode) => {
    const filename = getCargoScadFilename(mode);
    const blob = new Blob([generateScadCode(mode)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generateBenchV2ScadFromApp = (mode = scadExportMode) => {
    const firstDrawerDiv = getDividerForDrawer(0, 0);

    // 1. FULL MULTI-COLOR MODEL ASSEMBLY (All Shells, Drawers, Lid, Handle, Latches & Labels)
    if (mode === 'full') {
      const tierBaysArr = Array.from({ length: tiers }, (_, t) => getBaysForTier(t));
      const drawerConfigs = [];
      const activeLabels = [];
      for (let t = 0; t < tiers; t++) {
        const tBays = tierBaysArr[t];
        for (let b = 0; b < tBays; b++) {
          const div = getDividerForDrawer(t, b);
          drawerConfigs.push({ rows: div.h || 3, cols: div.v || 1 });
          const txt = (labels[`tier_${t}_box_${b}`] || '').trim();
          if (txt && enableLabelSlot) activeLabels.push({ text: txt, bays: tBays });
        }
      }
      return generateBenchFullAssemblySCAD({
        width,
        depth,
        height,
        tiers,
        numDrawers: drawersPerTier,
        tierBays: tierBaysArr,
        lidStyle: benchLidStyle,
        drawerConfigs,
        labelsList: activeLabels,
        shellColorHex: activeCasingColor.hex,
        drawerColorHex: activeDrawerColor.hex,
        latchColorHex: activeBenchLatchColor.hex,
      });
    }

    // 2. INDIVIDUAL PART EXPORTS
    if (mode === 'shell_only') {
      return generateBenchShellSCAD({
        width,
        depth,
        height,
        numDrawers: drawersPerTier,
      });
    }
    if (mode === 'drawer_only') {
      return generateBenchDrawerSCAD({
        width,
        depth,
        height,
        numDrawers: drawersPerTier,
        divCols: firstDrawerDiv.v || 1,
        divRows: firstDrawerDiv.h || 3,
      });
    }
    if (mode === 'lid_only') {
      return generateBenchLidSCAD({
        width,
        depth,
        lidH: 18,
        lidStyle: benchLidStyle || 3,
        showHandle: (benchLidStyle || 3) === 3,
      });
    }
    if (mode === 'latch_only') {
      return generateBenchLatchSCAD();
    }
    if (mode === 'label_only') {
      const activeLabels = [];
      for (let t = tiers - 1; t >= 0; t--) {
        const tBays = getBaysForTier(t);
        for (let b = 0; b < tBays; b++) {
          const txt = (labels[`tier_${t}_box_${b}`] || '').trim();
          if (txt) activeLabels.push({ text: txt, bays: tBays });
        }
      }
      return generateBenchLabelSCAD({
        labelsList: activeLabels,
        width,
        numDrawers: drawersPerTier,
        shellColorHex: activeCasingColor.hex,
        drawerColorHex: activeDrawerColor.hex,
      });
    }
    return generateBenchShellSCAD({ width, depth, height, numDrawers: drawersPerTier });
  };

  const getBenchScadFilename = (mode = scadExportMode) => {
    const cleanCode = designCode || 'BENCH-V2';
    const colors = `shell-${casingColorId}_drw-${drawerColorId}_acc-${benchLatchColorId}`;
    const baysTag = hasMixedTierBays
      ? `Bays-${Array.from({ length: tiers }, (_, t) => getBaysForTier(t)).join('-')}`
      : `${drawersPerTier}Bay`;
    return `${cleanCode}_${sizePreset.toUpperCase()}_${tiers}T_${width}x${depth}x${height}mm_${baysTag}_Lid${benchLidStyle}_${colors}_${mode.toUpperCase()}.scad`;
  };

  const getOrbitalScadFilename = (mode = scadExportMode) => {
    const cleanCode = designCode || 'ORBITAL-V2';
    const tier = `${orbitalTierName.toUpperCase()}-${orbitalSize}mm-${orbitalDepth}mmD`;
    const divTag = orbitalHasMixedDividers
      ? `Bins-${orbitalTrayDividers.join('')}`
      : `${orbitalSplitCount === 4 ? 2 : 1}Bin`;
    return `${cleanCode}_${tier}_${divTag}_${mode.toUpperCase()}.scad`;
  };

  const generateOrbitalScadFromApp = (mode = scadExportMode) => {
    const mappedPart = mode === 'full' ? 'print_plate' : mode;
    return generateOrbitalSCAD({
      boxSize: orbitalSize,
      binInnerDepth: orbitalDepth,
      trayDividers: orbitalDividers,
      trayDividersList: orbitalSize === 100 ? [1, 1, 1, 1] : orbitalTrayDividers,
      lidText: orbitalLidText,
      lidFont: orbitalLidFont,
      plateColorHex: activeOrbitalPlateColor.hex,
      trayColorHex: activeOrbitalTrayColor.hex,
      accentColorHex: activeOrbitalAccentColor.hex,
      exportPart: mappedPart,
      designCode: designCode || 'ORBITAL-V2',
    });
  };

  const handleDownloadScad = () => {
    const scadContent =
      activeTab === 'ammo'
        ? generateAmmoMatrixScad(scadExportMode)
        : activeTab === 'bench'
          ? generateBenchV2ScadFromApp(scadExportMode)
          : activeTab === 'orbital'
            ? generateOrbitalScadFromApp(scadExportMode)
            : generateScadCode(scadExportMode);

    const filename =
      activeTab === 'ammo'
        ? getAmmoScadFilename(scadExportMode)
        : activeTab === 'bench'
          ? getBenchScadFilename(scadExportMode)
          : activeTab === 'orbital'
            ? getOrbitalScadFilename(scadExportMode)
            : getCargoScadFilename(scadExportMode);

    if (!scadContent) return;

    const blob = new Blob([scadContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // ---> PASTE THE BUG REPORT HELPER HERE <---
  const getBugReportMailto = () => {
    const recipient = "info@field-matrix.ca";
    const activeCode = designCode || "No Design Code";
    const activeProduct = PRODUCT_CATALOG[activeTab]?.name || "Field Matrix";

    const subject = encodeURIComponent(`[${activeProduct} Bug Report] - Code: ${activeCode}`);

    const configDetails =
      activeTab === 'bench'
        ? `Preset: ${sizePreset}\nDimensions: ${width}x${depth}x${height}mm (${tiers} Tiers, ${tierBaysSummary})`
        : activeTab === 'cargo'
          ? `Preset: ${cargoPreset}\nDimensions: ${cargoWidth}x${cargoLength}x${cargoHeight}mm\nGrid: ${cargoCompX}x${cargoCompY}`
          : `Caliber: ${ammoCaliber}\nCapacity: ${clampedAmmoCols}x${clampedAmmoRows} (${ammoTotalRounds} Rounds)`;

    const bodyText = `Hi Field Matrix Team,

I encountered an issue with the ${activeProduct} configurator:

--- Issue Description ---
[Please describe what went wrong or unexpected behavior here]

--- Configuration Details (Auto-generated) ---
Design Code: ${activeCode}
Mode: ${activeTab} (${isEtsyMode ? 'Etsy' : 'Direct'})
${configDetails}
Browser: ${navigator.userAgent}
Date: ${new Date().toISOString()}
`;

    return `mailto:${recipient}?subject=${subject}&body=${encodeURIComponent(bodyText)}`;
  };

  // ==========================================
  // MODULAR FIRESTORE PAYLOAD BUILDER
  // ==========================================
  const buildOrderPayload = (codeToSave) => {
    const productMeta = PRODUCT_CATALOG[activeTab] || PRODUCT_CATALOG.bench;
    const estPrice = Number(calculatePrice().toFixed(2));

    const basePayload = {
      schemaVersion: '2.1-dual-channel',
      designCode: codeToSave,
      orderChannel: isEtsyMode ? 'etsy' : 'direct_square',
      productLine: activeTab,
      productName: productMeta.name,
      presetSelected: activeTab === 'bench' ? sizePreset : cargoPreset,
      estimatedPrice: estPrice,
      createdAt: serverTimestamp()
    };

    if (activeTab === 'bench') {
      const tierBaysArray = Array.from({ length: tiers }, (_, t) => getBaysForTier(t));
      const benchConfig = {
        sizePreset,
        tiers,
        drawersPerTier,
        tierBays: tierBaysArray,
        benchLidStyle,
        width: Number(width),
        depth: Number(depth),
        height: Number(height),
        singleTierHeightMm,
        totalStackedHeightMm,
        enableLabelSlot,
        labels,
        drawerDividers,
        casingColorId,
        casingColorHex: activeCasingColor.hex,
        drawerColorId,
        drawerColorHex: activeDrawerColor.hex,
        benchLatchColorId,
        benchLatchColorHex: activeBenchLatchColor.hex
      };

      return {
        ...basePayload,
        dimensionsSummary: `${sizePreset}: ${width}W x ${depth}D x ${totalStackedHeightMm}H mm (${tiers} Tiers, ${tierBaysSummary}, Lid ${benchLidStyle})`,
        colorsSummary: `Shell: ${activeCasingColor.name} / Drawers: ${activeDrawerColor.name} / Accent: ${activeBenchLatchColor.name}`,
        configuration: benchConfig,
        productionOutput: {
          scadFilename: getBenchScadFilename(scadExportMode),
          scadCode: generateBenchV2ScadFromApp(scadExportMode),
          specSheet: generateSpecSheet()
        },
        width: Number(width),
        length: Number(depth),
        height: Number(height),
        scadCode: generateBenchV2ScadFromApp(scadExportMode),
        scadFilename: getBenchScadFilename(scadExportMode),
        tiers,
        drawersPerTier,
        tierBays: tierBaysArray,
        benchLidStyle,
        enableLabelSlot,
        labels,
        drawerDividers,
        casingColorId,
        drawerColorId,
        benchLatchColorId
      };
    } else if (activeTab === 'ammo') {
      const magCount = 8; // 4 corner magnet pairs on all sizes

      const ammoConfig = {
        ammoCaliber,
        cols: Number(clampedAmmoCols),
        rows: Number(clampedAmmoRows),
        ammoCols: Number(clampedAmmoCols),
        ammoRows: Number(clampedAmmoRows),
        totalRounds: Number(ammoTotalRounds),
        preset: ammoPreset,
        ammoPreset,
        shellX: Number(ammoShellX),
        shellY: Number(ammoShellY),
        shellZ: Number(ammoShellZ),
        trayX: Number(ammoTrayX),
        trayY: Number(ammoTrayY),
        trayZ: Number(ammoTrayZ),
        ammoBaseColor: activeAmmoBaseColor.hex,
        ammoLidColor: activeAmmoLidColor.hex,
        ammoTrayColor: activeAmmoTrayColor.hex,
        ammoAccentColor: activeAmmoLatchColor.hex,
        baseColorHex: activeAmmoBaseColor.hex,
        lidColorHex: activeAmmoLidColor.hex,
        trayColorHex: activeAmmoTrayColor.hex,
        latchColorHex: activeAmmoLatchColor.hex,
        lidTitle: ammoLidTitle,
        ammoLidTitle,
        lidFont: ammoLidFont,
        ammoLidFont,
        enableAmmoLidBorder,
        lidSubtitle: showAmmoRoundCount ? `${ammoTotalRounds} RDS` : '',
        showAmmoRoundCount,
        magnetsCount: Number(magCount)
      };

      return {
        ...basePayload,
        presetSelected: ammoPreset,
        dimensionsSummary: `${currentCalSpec.name} (${ammoTotalRounds} Rds): ${ammoShellX}W x ${ammoShellY}L x ${ammoShellZ}H mm`,
        colorsSummary: `Base: ${activeAmmoBaseColor.name} / Lid: ${activeAmmoLidColor.name} / Tray: ${activeAmmoTrayColor.name} / Accent: ${activeAmmoLatchColor.name}`,
        configuration: ammoConfig,
        productionOutput: {
          scadFilename: getAmmoScadFilename(scadExportMode),
          scadCode: generateAmmoMatrixScad(scadExportMode),
          specSheet: generateSpecSheet()
        },
        width: Number(ammoShellX),
        length: Number(ammoShellY),
        height: Number(ammoShellZ),
        scadCode: generateAmmoMatrixScad(scadExportMode),
        scadFilename: getAmmoScadFilename(scadExportMode),
        ammoCaliber,
        ammoCols: Number(clampedAmmoCols),
        ammoRows: Number(clampedAmmoRows),
        ammoPreset,
        ammoBaseColor: activeAmmoBaseColor.hex,
        ammoLidColor: activeAmmoLidColor.hex,
        ammoTrayColor: activeAmmoTrayColor.hex,
        ammoAccentColor: activeAmmoLatchColor.hex,
        ammoLidTitle,
        ammoLidFont,
        enableAmmoLidBorder,
        showAmmoRoundCount
      };

    } else if (activeTab === 'orbital') {
      const effectiveOrbitalTrays = orbitalSize === 100 ? [1, 1, 1, 1] : orbitalTrayDividers;
      const orbitalConfig = {
        orbitalSize,
        orbitalDepth,
        orbitalDividers,
        orbitalTrayDividers: effectiveOrbitalTrays,
        orbitalLidText,
        orbitalLidFont,
        orbitalPlateColorId,
        orbitalTrayColorId,
        orbitalAccentColorId,
        plateColorHex: activeOrbitalPlateColor.hex,
        trayColorHex: activeOrbitalTrayColor.hex,
        accentColorHex: activeOrbitalAccentColor.hex,
      };

      const divDimLabel = orbitalHasMixedDividers
        ? `Bins ${effectiveOrbitalTrays.join('/')}`
        : `${orbitalSplitCount === 4 ? 2 : 1}-Bin`;

      return {
        ...basePayload,
        presetSelected: `${orbitalTierName} (${orbitalSize}x${orbitalSize}mm, ${orbitalDepth}mm depth)`,
        dimensionsSummary: `${orbitalSize}x${orbitalSize}x${orbitalTotalHeightMm}mm (${orbitalDepth}mm depth, ${divDimLabel})`,
        colorsSummary: `Plates: ${activeOrbitalPlateColor.name} / Trays: ${activeOrbitalTrayColor.name} / Knob: ${activeOrbitalAccentColor.name}`,
        configuration: orbitalConfig,
        productionOutput: {
          scadFilename: getOrbitalScadFilename('print_plate'),
          scadCode: generateOrbitalScadFromApp('print_plate'),
          specSheet: generateSpecSheet()
        },
        width: Number(orbitalSize),
        length: Number(orbitalSize),
        height: Number(orbitalTotalHeightMm),
        scadCode: generateOrbitalScadFromApp('print_plate'),
        scadFilename: getOrbitalScadFilename('print_plate'),
        ...orbitalConfig
      };

    } else {
      const cargoConfig = {
        cargoPreset,
        cargoWidth: Number(cargoWidth),
        cargoLength: Number(cargoLength),
        cargoHeight: Number(cargoHeight),
        closedTotalHeight: Number(cargoHeight * 2),
        cargoCompX: Number(cargoCompX),
        cargoCompY: Number(cargoCompY),
        totalCompartments: Number(cargoCompX * cargoCompY),
        cargoBoxColorId,
        cargoTextColorId,
        cargoLatchColorId,
        cargoBoxColor: activeCargoBoxColor.hex,
        cargoTextColor: activeCargoTextColor.hex,
        cargoLatchColor: activeCargoLatchColor.hex,
        cargoBoxColorName: activeCargoBoxColor.name,
        cargoBoxColorHex: activeCargoBoxColor.hex,
        cargoTextColorName: activeCargoTextColor.name,
        cargoTextColorHex: activeCargoTextColor.hex,
        cargoLatchColorName: activeCargoLatchColor.name,
        cargoLatchColorHex: activeCargoLatchColor.hex,
        cargoText,
        cargoFont,
        cargoBorder
      };

      return {
        ...basePayload,
        dimensionsSummary: `${cargoPreset}: ${cargoWidth}W x ${cargoLength}L x ${cargoHeight}H mm (${cargoCompX}x${cargoCompY} Grid)`,
        colorsSummary: `Body: ${activeCargoBoxColor.name} / Inlay: ${activeCargoTextColor.name} / Latch: ${activeCargoLatchColor.name}`,
        configuration: cargoConfig,
        productionOutput: {
          scadFilename: getCargoScadFilename('full'),
          scadCode: generateScadCode('full'),
          specSheet: generateSpecSheet()
        },
        width: Number(cargoWidth),
        length: Number(cargoLength),
        height: Number(cargoHeight * 2),
        scadCode: generateScadCode('full'),
        scadFilename: getCargoScadFilename('full'),
        cargoPreset,
        cargoWidth,
        cargoLength,
        cargoHeight,
        cargoCompX,
        cargoCompY,
        cargoBoxColorId,
        cargoTextColorId,
        cargoBoxColor: activeCargoBoxColor.hex,
        cargoTextColor: activeCargoTextColor.hex,
        cargoText,
        cargoFont,
        cargoBorder
      };
    }
  };

  const saveDesignToFirestore = async (codeToSave) => {
    if (!db) return;
    try {
      if (auth && !auth.currentUser) {
        await signInAnonymously(auth).catch(() => { });
      }
      const payload = buildOrderPayload(codeToSave);
      await setDoc(doc(db, FIRESTORE_COLLECTION, codeToSave), payload);
    } catch (e) {
      console.error('Could not save to Firestore collection fieldmatrix_orders:', e);
      setStatusBanner({
        type: 'error',
        text: `Firestore save error: ${e.message}`
      });
    }
  };

  const handleOpenSpecModal = () => {
    const prefix = PRODUCT_CATALOG[activeTab]?.codePrefix || 'MATRIX-';
    const tierTag = getActiveTierTag();
    const randomChars = Math.random().toString(36).substring(2, 8).toUpperCase();
    const newCode = `${prefix}${tierTag}-${randomChars}`;
    setDesignCode(newCode);
    setCodeCopied(false);
    setModalTab('spec');
    setShowModal(true);
  };

  const [cart, setCart] = useState([]);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const handleAddToCart = async () => {
    if (!designCode) return;

    const codeToAdd = designCode;
    safeCopyText(codeToAdd);
    setCodeCopied(true);
    await saveDesignToFirestore(codeToAdd);

    const currentPrice = Number(calculatePrice().toFixed(2));
    const orderPayload = buildOrderPayload(codeToAdd);
    delete orderPayload.createdAt;

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex(
        (item) => item.designCode === codeToAdd
      );
      if (existingIndex > -1) {
        const updated = [...prevCart];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + 1,
        };
        return updated;
      }
      return [
        ...prevCart,
        {
          designCode: codeToAdd,
          price: currentPrice,
          quantity: 1,
          orderPayload,
        },
      ];
    });

    // Generate a fresh Design Code so if the user builds another item, it doesn't overwrite the previous one
    const prefix = PRODUCT_CATALOG[activeTab]?.codePrefix || 'MATRIX-';
    const tierTag = getActiveTierTag();
    const nextChars = Math.random().toString(36).substring(2, 8).toUpperCase();
    setDesignCode(`${prefix}${tierTag}-${nextChars}`);
  };

  const handleUpdateCartQty = (code, delta) => {
    setCart((prevCart) =>
      prevCart
        .map((item) =>
          item.designCode === code
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleResetDirectDimensions = () => {
    if (activeTab === 'bench') {
      // Bench Matrix V2 default direct dimensions (Trail Preset)
      setSizePreset('Trail');
      setWidth(200);
      setDepth(150);
      setHeight(50);
      setTiers(2);
      setDrawersPerTier(2);
      setTierBays({});
      setBenchLidStyle(2);
    } else if (activeTab === 'cargo') {
      setCargoWidth(120);
      setCargoLength(90);
      setCargoHeight(20);
    } else if (activeTab === 'ammo') {
      setAmmoCaliber('22lr');
      setAmmoCols(10);
      setAmmoRows(5);
      setAmmoPreset('50');
    }
  };

  const handleCheckoutActionClick = async () => {
    if (isEtsyMode) {
      if (designCode) {
        safeCopyText(designCode);
        setCodeCopied(true);
        await saveDesignToFirestore(designCode);
      }
      return;
    }

    try {
      setIsCheckingOut(true);
      let itemsToCheckout = [...cart];

      // If the cart is empty, automatically save & check out the current build on screen
      if (itemsToCheckout.length === 0 && designCode) {
        safeCopyText(designCode);
        setCodeCopied(true);
        await saveDesignToFirestore(designCode);
        const orderPayload = buildOrderPayload(designCode);
        delete orderPayload.createdAt; // Remove serverTimestamp sentinel for JSON transport
        itemsToCheckout = [
          {
            designCode,
            price: Number(calculatePrice().toFixed(2)),
            quantity: 1,
            orderPayload,
          },
        ];
      }

      if (itemsToCheckout.length === 0) {
        setIsCheckingOut(false);
        return;
      }

      const response = await fetch("https://us-central1-fieldmatrix-3d.cloudfunctions.net/createCheckoutLink", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: itemsToCheckout }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to initiate checkout.");
      }

      window.location.href = data.url;
    } catch (error) {
      console.error("Checkout Error:", error);
      setStatusBanner({
        type: 'error',
        text: `Unable to initiate checkout: ${error.message}`,
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  // Load live filament stock status from Firestore on mount
  useEffect(() => {
    if (!db) return;
    let cancelled = false;
    (async () => {
      try {
        if (auth && !auth.currentUser) {
          await signInAnonymously(auth).catch(() => { });
        }
        const snap = await getDoc(doc(db, FIRESTORE_COLLECTION, '_FILAMENT_STOCK'));
        if (!cancelled && snap.exists()) {
          const d = snap.data();
          if (d?.statuses && typeof d.statuses === 'object') setFilamentStock(d.statuses);
          if (typeof d?.backorderEta === 'string' && d.backorderEta.trim()) setBackorderEta(d.backorderEta.trim());
        }
      } catch (e) {
        console.warn('Filament stock load skipped:', e.message);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Auto-fallback if any currently selected color is marked sold_out
  useEffect(() => {
    const firstAvail =
      BAMBU_PETG_COLORS.find((c) => (filamentStock[c.id] || 'in_stock') === 'in_stock') ||
      BAMBU_PETG_COLORS.find((c) => (filamentStock[c.id] || 'in_stock') !== 'sold_out') ||
      BAMBU_PETG_COLORS[0];
    if (!firstAvail) return;
    const isSoldOut = (id) => filamentStock[id] === 'sold_out';
    if (isSoldOut(casingColorId)) setCasingColorId(firstAvail.id);
    if (isSoldOut(drawerColorId)) setDrawerColorId(firstAvail.id);
    if (isSoldOut(benchLatchColorId)) setBenchLatchColorId(firstAvail.id);
    if (isSoldOut(ammoBaseColorId)) setAmmoBaseColorId(firstAvail.id);
    if (isSoldOut(ammoLidColorId)) setAmmoLidColorId(firstAvail.id);
    if (isSoldOut(ammoTrayColorId)) setAmmoTrayColorId(firstAvail.id);
    if (isSoldOut(ammoLatchColorId)) setAmmoLatchColorId(firstAvail.id);
    if (isSoldOut(cargoBoxColorId)) setCargoBoxColorId(firstAvail.id);
    if (isSoldOut(cargoTextColorId)) setCargoTextColorId(firstAvail.id);
    if (isSoldOut(cargoLatchColorId)) setCargoLatchColorId(firstAvail.id);
    if (isSoldOut(orbitalPlateColorId)) setOrbitalPlateColorId(firstAvail.id);
    if (isSoldOut(orbitalTrayColorId)) setOrbitalTrayColorId(firstAvail.id);
    if (isSoldOut(orbitalAccentColorId)) setOrbitalAccentColorId(firstAvail.id);
  }, [
    filamentStock,
    casingColorId, drawerColorId, benchLatchColorId,
    ammoBaseColorId, ammoLidColorId, ammoTrayColorId, ammoLatchColorId,
    cargoBoxColorId, cargoTextColorId, cargoLatchColorId,
    orbitalPlateColorId, orbitalTrayColorId, orbitalAccentColorId,
  ]);

  const cycleFilamentStock = (colorId) => {
    setFilamentStock((prev) => {
      const cur = prev[colorId] || 'in_stock';
      const next = cur === 'in_stock' ? 'backorder' : cur === 'backorder' ? 'sold_out' : 'in_stock';
      const updated = { ...prev };
      if (next === 'in_stock') delete updated[colorId];
      else updated[colorId] = next;
      return updated;
    });
  };

  const handleSaveFilamentStock = async () => {
    if (!db) {
      setStatusBanner({ type: 'error', text: 'Firebase is not configured.' });
      return;
    }
    try {
      setStockSaving(true);
      if (auth && !auth.currentUser) {
        await signInAnonymously(auth).catch(() => { });
      }
      await setDoc(doc(db, FIRESTORE_COLLECTION, '_FILAMENT_STOCK'), {
        statuses: filamentStock,
        backorderEta: backorderEta.trim() || '3–5 business days',
        updatedAt: serverTimestamp(),
      });
      setStatusBanner({ type: 'success', text: 'Filament stock status saved live!' });
    } catch (err) {
      setStatusBanner({ type: 'error', text: `Failed to save filament stock: ${err.message}` });
    } finally {
      setStockSaving(false);
    }
  };

  const getActiveBackorderedColors = () => {
    const activeColors =
      activeTab === 'bench'
        ? [activeCasingColor, ...(tiers > 0 ? [activeDrawerColor] : []), activeBenchLatchColor]
        : activeTab === 'ammo'
          ? [activeAmmoBaseColor, activeAmmoLidColor, activeAmmoTrayColor, activeAmmoLatchColor]
          : activeTab === 'orbital'
            ? [activeOrbitalPlateColor, activeOrbitalTrayColor, activeOrbitalAccentColor]
            : [activeCargoBoxColor, activeCargoTextColor, activeCargoLatchColor];
    const seen = new Set();
    return activeColors.filter((c) => {
      if (!c || seen.has(c.id)) return false;
      seen.add(c.id);
      return filamentStock[c.id] === 'backorder';
    });
  };

  const renderPetgSwatchGrid = (prefix, selectedId, onSelect) => {
    const backorderedActive = getActiveBackorderedColors();
    return (
      <>
        <div className="grid grid-cols-5 gap-1.5">
          {BAMBU_PETG_COLORS.map((col) => {
            const st = filamentStock[col.id] || 'in_stock';
            const isSoldOut = st === 'sold_out';
            const isBackorder = st === 'backorder';
            const tooltip = isSoldOut
              ? (lang === 'fr' ? `${colorName(col)} — Temporairement épuisé` : `${colorName(col)} — Temporarily Sold Out`)
              : isBackorder
                ? (lang === 'fr' ? `${colorName(col)} — Réapprovisionnement (+${backorderEta})` : `${colorName(col)} — Restocking (+${backorderEta})`)
                : colorName(col);
            return (
              <button
                key={`${prefix}_${col.id}`}
                type="button"
                disabled={isSoldOut}
                title={tooltip}
                onClick={() => !isSoldOut && onSelect(col.id)}
                className={`group relative p-1 rounded border flex flex-col items-center gap-1 transition-colors ${isSoldOut
                  ? 'opacity-40 cursor-not-allowed border-[#1e293b] bg-[#0b0f19]'
                  : selectedId === col.id
                    ? 'border-[#f43f5e] bg-[#3b1526]/60'
                    : isBackorder
                      ? 'border-amber-500/50 bg-[#151e31] hover:border-amber-400'
                      : 'border-[#1e293b] bg-[#151e31] hover:border-slate-600'
                  }`}
              >
                <span
                  className="relative w-full h-3.5 rounded-sm overflow-hidden"
                  style={{ backgroundColor: col.hex }}
                >
                  {isSoldOut && (
                    <span className="absolute inset-0 bg-black/45 flex items-center justify-center text-[9px] font-black text-rose-400">
                      ✕
                    </span>
                  )}
                  {isBackorder && (
                    <span
                      className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-amber-400 border border-[#0b0f19] shadow"
                      aria-label="Backorder"
                    />
                  )}
                </span>
                <span className={`text-[9px] truncate w-full text-center ${isSoldOut ? 'line-through text-[#64748b]' : ''}`}>
                  {colorName(col)}
                </span>
                {(isSoldOut || isBackorder) && (
                  <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute -top-7 left-1/2 -translate-x-1/2 z-30 whitespace-nowrap px-1.5 py-0.5 rounded bg-[#090d16] border border-[#334155] text-[9px] font-semibold shadow-lg text-white">
                    {isSoldOut
                      ? (lang === 'fr' ? 'Épuisé' : 'Sold Out')
                      : (lang === 'fr' ? `En commande (+${backorderEta})` : `Backorder (+${backorderEta})`)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {backorderedActive.length > 0 && (
          <div className="mt-2 px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/40 text-[10px] text-amber-200 leading-snug">
            <span className="font-bold text-amber-300">
              {lang === 'fr' ? '⏳ Réapprovisionnement :' : '⏳ Restocking Notice:'}
            </span>{' '}
            {backorderedActive.map((c) => colorName(c)).join(', ')}{' '}
            {lang === 'fr'
              ? `est en commande — prévoir ~${backorderEta} de délai supplémentaire.`
              : `is on order — adds ~${backorderEta} to turnaround.`}
          </div>
        )}
      </>
    );
  };

  const handleAdminRecall = async () => {
    if (!recallCode.trim() || !db) {
      setStatusBanner({
        type: 'error',
        text: 'Enter a valid Design Code and ensure Firebase keys are configured.'
      });
      return;
    }
    try {
      if (auth && !auth.currentUser) {
        await signInAnonymously(auth).catch(() => { });
      }
      const cleanCode = recallCode.trim().toUpperCase();
      const snap = await getDoc(doc(db, FIRESTORE_COLLECTION, cleanCode));

      if (snap.exists()) {
        const data = snap.data();
        const cfg = data.configuration || data;
        setDesignCode(cleanCode);

        if (data.productLine === 'bench') {
          setActiveTab('bench');
          if (cfg.sizePreset ?? data.sizePreset) setSizePreset(cfg.sizePreset ?? data.sizePreset);
          setTiers(cfg.tiers ?? data.tiers ?? 2);
          setDrawersPerTier(cfg.drawersPerTier ?? data.drawersPerTier ?? 2);
          const recalledTierBays = cfg.tierBays ?? data.tierBays;
          if (Array.isArray(recalledTierBays)) {
            const tbMap = {};
            recalledTierBays.forEach((b, idx) => { tbMap[idx] = b; });
            setTierBays(tbMap);
          } else {
            setTierBays({});
          }
          setBenchLidStyle(cfg.benchLidStyle ?? data.benchLidStyle ?? 2);
          setWidth(cfg.width ?? data.width ?? 200);
          setDepth(cfg.depth ?? cfg.length ?? data.length ?? 150);
          setHeight(cfg.height ?? data.height ?? 50);
          setEnableLabelSlot(cfg.enableLabelSlot ?? data.enableLabelSlot ?? true);
          setLabels(cfg.labels || data.labels || {});
          setDrawerDividers(cfg.drawerDividers || data.drawerDividers || {});
          setCasingColorId(cfg.casingColorId || data.casingColorId || 'petg-black');
          setDrawerColorId(cfg.drawerColorId || data.drawerColorId || 'petg-dark-beige');
          setBenchLatchColorId(cfg.benchLatchColorId || data.benchLatchColorId || 'petg-orange');
        } else if (data.productLine === 'ammo' || cfg.ammoCaliber || data.ammoCaliber) {
          setActiveTab('ammo');

          const loadedCal = cfg.ammoCaliber ?? data.ammoCaliber;
          const loadedCols = cfg.ammoCols ?? cfg.cols ?? data.ammoCols;
          const loadedRows = cfg.ammoRows ?? cfg.rows ?? data.ammoRows;
          const loadedPreset = cfg.ammoPreset ?? cfg.preset ?? data.ammoPreset;

          const loadedBaseColor = cfg.ammoBaseColor ?? cfg.baseColor ?? data.ammoBaseColor;
          const loadedLidColor = cfg.ammoLidColor ?? cfg.lidColor ?? data.ammoLidColor;
          const loadedTrayColor = cfg.ammoTrayColor ?? cfg.trayColor ?? data.ammoTrayColor;
          const loadedAccentColor = cfg.ammoAccentColor ?? cfg.accentColor ?? data.ammoAccentColor;

          const loadedLidTitle = cfg.ammoLidTitle ?? cfg.lidTitle ?? data.ammoLidTitle;
          const loadedLidFont = cfg.ammoLidFont ?? cfg.lidFont ?? data.ammoLidFont;
          const loadedShowCount = cfg.showAmmoRoundCount ?? data.showAmmoRoundCount;
          const loadedLidBorder = cfg.enableAmmoLidBorder ?? data.enableAmmoLidBorder;

          if (loadedCal) setAmmoCaliber(loadedCal);
          if (loadedCols !== undefined) setAmmoCols(Number(loadedCols));
          if (loadedRows !== undefined) setAmmoRows(Number(loadedRows));
          if (loadedPreset) setAmmoPreset(String(loadedPreset));

          const findPetgId = (val, fallback) =>
            BAMBU_PETG_COLORS.find((c) => c.id === val || c.hex === val)?.id || fallback;

          if (loadedBaseColor) setAmmoBaseColorId(findPetgId(loadedBaseColor, 'petg-pine-green'));
          if (loadedLidColor) setAmmoLidColorId(findPetgId(loadedLidColor, 'petg-black'));
          if (loadedTrayColor) setAmmoTrayColorId(findPetgId(loadedTrayColor, 'petg-dark-beige'));
          if (loadedAccentColor) setAmmoLatchColorId(findPetgId(loadedAccentColor, 'petg-orange'));

          if (loadedLidTitle !== undefined) setAmmoLidTitle(loadedLidTitle);
          if (loadedLidFont) setAmmoLidFont(loadedLidFont);
          if (loadedShowCount !== undefined) setShowAmmoRoundCount(Boolean(loadedShowCount));
          if (loadedLidBorder !== undefined) setEnableAmmoLidBorder(Boolean(loadedLidBorder));
        } else if (data.productLine === 'orbital' || cfg.orbitalSize) {
          setActiveTab('orbital');
          const recalledSize = Number(cfg.orbitalSize ?? 180);
          setOrbitalSize(recalledSize);
          setOrbitalDepth(recalledSize === 100 ? 28 : Number(cfg.orbitalDepth ?? 28));
          const recalledDiv = recalledSize === 100 ? 1 : Number(cfg.orbitalDividers ?? 1) >= 2 ? 2 : 1;
          setOrbitalDividers(recalledDiv);
          if (recalledSize === 100) {
            setOrbitalTrayDividers([1, 1, 1, 1]);
          } else if (Array.isArray(cfg.orbitalTrayDividers) && cfg.orbitalTrayDividers.length === 4) {
            setOrbitalTrayDividers(cfg.orbitalTrayDividers.map((v) => (Number(v) >= 2 ? 2 : 1)));
          } else {
            setOrbitalTrayDividers([recalledDiv, recalledDiv, recalledDiv, recalledDiv]);
          }
          setOrbitalLidText(cfg.orbitalLidText ?? '');
          if (cfg.orbitalLidFont) setOrbitalLidFont(cfg.orbitalLidFont);
          if (cfg.orbitalPlateColorId) setOrbitalPlateColorId(cfg.orbitalPlateColorId);
          if (cfg.orbitalTrayColorId) setOrbitalTrayColorId(cfg.orbitalTrayColorId);
          if (cfg.orbitalAccentColorId) setOrbitalAccentColorId(cfg.orbitalAccentColorId);
        } else {
          setActiveTab('cargo');
          if (cfg.cargoPreset ?? data.cargoPreset) setCargoPreset(cfg.cargoPreset ?? data.cargoPreset);
          setCargoWidth(cfg.cargoWidth ?? data.cargoWidth ?? data.width ?? 120);
          setCargoLength(cfg.cargoLength ?? data.cargoLength ?? data.length ?? 90);
          setCargoHeight(cfg.cargoHeight ?? data.cargoHeight ?? (data.height ? data.height / 2 : 20));
          setCargoCompX(cfg.cargoCompX ?? data.cargoCompX ?? 2);
          setCargoCompY(cfg.cargoCompY ?? data.cargoCompY ?? 2);
          if (cfg.cargoBoxColorId ?? data.cargoBoxColorId) setCargoBoxColorId(cfg.cargoBoxColorId ?? data.cargoBoxColorId);
          if (cfg.cargoTextColorId ?? data.cargoTextColorId) setCargoTextColorId(cfg.cargoTextColorId ?? data.cargoTextColorId);
          if (cfg.cargoLatchColorId ?? data.cargoLatchColorId) setCargoLatchColorId(cfg.cargoLatchColorId ?? data.cargoLatchColorId);
          if ((cfg.cargoText ?? data.cargoText) !== undefined) setCargoText(cfg.cargoText ?? data.cargoText);
          if (cfg.cargoFont ?? data.cargoFont) setCargoFont(cfg.cargoFont ?? data.cargoFont);
          if ((cfg.cargoBorder ?? data.cargoBorder) !== undefined) setCargoBorder(cfg.cargoBorder ?? data.cargoBorder);
        }

        setStatusBanner({
          type: 'success',
          text: `Loaded ${data.productName || cleanCode} (${cleanCode})`
        });
        setAdminMode(false);
        setShowModal(true);
      } else {
        setStatusBanner({ type: 'error', text: `Order code ${cleanCode} not found.` });
      }
    } catch (e) {
      setStatusBanner({ type: 'error', text: `Error recalling order: ${e.message}` });
    }
  };

  // ==========================================
  // THREE.JS VIEWPORT SETUP
  // ==========================================
  const mountRef = useRef(null);
  const modelGroupRef = useRef(null);
  const drawerPivotsRef = useRef([]);
  const controlsState = useRef({
    isDragging: false,
    isPanning: false,
    prevX: 0,
    prevY: 0,
    theta: 0.62,
    phi: 1.08,
    radius: 360,
    targetY: 45
  });

  const fitCameraToModel = useCallback(() => {
    if (activeTab === 'bench') {
      const totalH = Math.max(18, tiers * singleTierHeightMm + (benchLidStyle === 0 ? 0 : 18));
      const maxSpan = Math.max(width, depth, totalH);
      controlsState.current.targetY = totalH * 0.45;
      controlsState.current.radius = Math.max(250, maxSpan * 1.9 + 90);
    } else if (activeTab === 'ammo') {
      const maxSpan = Math.max(ammoShellX, ammoShellY, ammoShellZ);
      controlsState.current.targetY = ammoShellZ * 0.5;
      controlsState.current.radius = Math.max(220, maxSpan * 1.85 + 60);
    } else if (activeTab === 'orbital') {
      const maxSpan = Math.max(orbitalSize * 1.35, orbitalTotalHeightMm);
      controlsState.current.targetY = orbitalTotalHeightMm * 0.5;
      controlsState.current.radius = Math.max(210, maxSpan * 1.75 + 50);
    } else {
      const maxSpan = Math.max(cargoWidth, cargoLength * 2.1, cargoHeight * 2);
      controlsState.current.targetY = cargoHeight * 0.8;
      controlsState.current.radius = Math.max(220, maxSpan * 1.65 + 60);
    }
  }, [activeTab, tiers, singleTierHeightMm, width, depth, cargoWidth, cargoLength, cargoHeight, ammoShellX, ammoShellY, ammoShellZ, orbitalSize, orbitalTotalHeightMm]);

  useEffect(() => {
    fitCameraToModel();
  }, [activeTab, fitCameraToModel]);

  // Instant Dark / Light Studio backdrop switch (no model rebuild required)
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const isLight = studioBg === 'light';
    scene.background = new THREE.Color(isLight ? '#e2e8f0' : '#1b2434');
    if (gridRef.current) {
      scene.remove(gridRef.current);
      if (gridRef.current.geometry) gridRef.current.geometry.dispose();
      if (gridRef.current.material) {
        const mats = Array.isArray(gridRef.current.material)
          ? gridRef.current.material
          : [gridRef.current.material];
        mats.forEach((m) => m.dispose());
      }
    }
    const nextGrid = new THREE.GridHelper(
      600,
      30,
      isLight ? 0x64748b : 0x38bdf8,
      isLight ? 0xcbd5e1 : 0x2c3b54
    );
    nextGrid.position.y = 0;
    scene.add(nextGrid);
    gridRef.current = nextGrid;
  }, [studioBg]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#1b2434');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / container.clientHeight,
      1,
      15000
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xf1f5f9, 0.75));
    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.6));

    const dirLight1 = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight1.position.set(260, 480, 340);
    dirLight1.castShadow = true;
    scene.add(dirLight1);

    // Cool rear-left studio rim light so Black PETG edges, ribs & latches pop sharply
    const dirLight2 = new THREE.DirectionalLight(0xe0f2fe, 0.75);
    dirLight2.position.set(-260, 320, -300);
    scene.add(dirLight2);

    const gridHelper = new THREE.GridHelper(600, 30, 0x38bdf8, 0x2c3b54);
    gridHelper.position.y = 0;
    scene.add(gridHelper);
    gridRef.current = gridHelper;

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const domElem = renderer.domElement;
    domElem.style.touchAction = 'none';

    let activePointers = new Map();
    let prevPinchDist = null;

    const onPointerDown = (e) => {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointers.size === 1) {
        controlsState.current.isDragging = true;
        controlsState.current.isPanning = e.button === 2 || e.shiftKey;
        controlsState.current.prevX = e.clientX;
        controlsState.current.prevY = e.clientY;
        downX = e.clientX;
        downY = e.clientY;
      } else if (activePointers.size === 2) {
        controlsState.current.isDragging = false;
        const pts = Array.from(activePointers.values());
        prevPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    const onPointerMove = (e) => {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2) {
        const pts = Array.from(activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (prevPinchDist !== null) {
          const delta = prevPinchDist - dist;
          controlsState.current.radius = Math.max(100, Math.min(3500, controlsState.current.radius + delta * 1.5));
        }
        prevPinchDist = dist;
        return;
      }

      if (!controlsState.current.isDragging) return;
      const dx = e.clientX - controlsState.current.prevX;
      const dy = e.clientY - controlsState.current.prevY;
      controlsState.current.prevX = e.clientX;
      controlsState.current.prevY = e.clientY;
      if (controlsState.current.isPanning) {
        controlsState.current.targetY = Math.max(-100, Math.min(800, controlsState.current.targetY + dy * 0.7));
      } else {
        controlsState.current.theta -= dx * 0.0085;
        controlsState.current.phi = Math.max(0.15, Math.min(Math.PI / 2 - 0.02, controlsState.current.phi - dy * 0.0085));
      }
    };

    const onPointerUp = (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) prevPinchDist = null;
      if (activePointers.size === 0) controlsState.current.isDragging = false;

      const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moveDist < 5) {
        const rect = domElem.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(modelGroup.children, true);
        if (intersects.length > 0) {
          let obj = intersects[0].object;
          while (obj && obj !== modelGroup) {
            if (obj.userData && obj.userData.drawerKey) {
              const key = obj.userData.drawerKey;
              setOpenDrawersMap((prev) => ({ ...prev, [key]: !prev[key] }));
              break;
            }
            obj = obj.parent;
          }
        }
      }
    };
    const onWheel = (e) => {
      e.preventDefault();
      controlsState.current.radius = Math.max(100, Math.min(3500, controlsState.current.radius + e.deltaY * 0.45));
    };

    domElem.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    domElem.addEventListener('wheel', onWheel, { passive: false });
    domElem.addEventListener('contextmenu', (e) => e.preventDefault());

    let reqId;
    const animate = () => {
      reqId = requestAnimationFrame(animate);
      const { theta, phi, radius, targetY } = controlsState.current;
      camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
      camera.position.y = targetY + radius * Math.cos(phi);
      camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
      camera.lookAt(0, targetY, 0);

      drawerPivotsRef.current.forEach((item) => {
        if (item?.pivotGroup && typeof item.targetZ === 'number') {
          item.pivotGroup.position.z += (item.targetZ - item.pivotGroup.position.z) * 0.16;
        }
      });

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    // ==========================================
    // 3D VIEWPORT BUG FIX: Force layout calculation
    // ==========================================
    // Give the DOM 50ms to finish building the flexbox layout, 
    // then fake a window resize so Three.js draws at full scale.
    const initialResizeTimer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 50);

    return () => {
      clearTimeout(initialResizeTimer); // Always clean up timers!
      cancelAnimationFrame(reqId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []); // End of Three.js initialization hook

  // ==========================================
  // BUILD 3D GEOMETRY FOR ACTIVE PRODUCT TAB
  // ==========================================
  useEffect(() => {
    const group = modelGroupRef.current;
    if (!group) return;
    while (group.children.length > 0) {
      const child = group.children[0];
      child.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      group.remove(child);
    }
    // Save current Z positions so open drawers don't snap shut on rebuild!
    const prevDrawerZ = {};
    drawerPivotsRef.current.forEach((item) => {
      if (item?.drawerKey && item?.pivotGroup) {
        prevDrawerZ[item.drawerKey] = item.pivotGroup.position.z;
      }
    });
    drawerPivotsRef.current = [];

    if (activeTab === 'bench') {
      const casingMat = new THREE.MeshStandardMaterial({
        color: activeCasingColor.hex,
        roughness: 0.55,
        transparent: xrayMode,
        opacity: xrayMode ? 0.32 : 1.0
      });
      const drawerMat = new THREE.MeshStandardMaterial({
        color: activeDrawerColor.hex,
        roughness: 0.5,
        transparent: xrayMode,
        opacity: xrayMode ? 0.45 : 1.0
      });
      const latchMat = new THREE.MeshStandardMaterial({
        color: activeBenchLatchColor.hex,
        roughness: 0.4
      });

      const wall = 2.4;
      const explodeGap = explodedView ? 28 : 0;
      const lidH = 18;

      for (let t = 0; t < tiers; t++) {
        const tBays = getBaysForTier(t);
        const bayW = (width - wall * (tBays + 1)) / tBays;
        const faceW = bayW - 0.4; // Individual drawer face framed inside each bay!
        const tierY = t * (height + explodeGap);
        const tierGroup = new THREE.Group();
        tierGroup.position.y = tierY;

        const topBottomGeo = new THREE.BoxGeometry(width, wall, depth);
        const bottomPlate = new THREE.Mesh(topBottomGeo, casingMat);
        bottomPlate.position.set(0, wall / 2, 0);
        const topPlate = new THREE.Mesh(topBottomGeo, casingMat);
        topPlate.position.set(0, height - wall / 2, 0);
        const backPlate = new THREE.Mesh(new THREE.BoxGeometry(width, height, wall), casingMat);
        backPlate.position.set(0, height / 2, -depth / 2 + wall / 2);
        tierGroup.add(bottomPlate, topPlate, backPlate);

        for (let wIdx = 0; wIdx <= tBays; wIdx++) {
          const wallX = -width / 2 + wall / 2 + wIdx * (bayW + wall);
          const vWall = new THREE.Mesh(new THREE.BoxGeometry(wall, height - wall * 2, depth - wall), casingMat);
          vWall.position.set(wallX, height / 2, wall / 2);
          tierGroup.add(vWall);
        }

        const latchZOffsets = depth >= 180 ? [-depth * 0.25, depth * 0.25] : [0];
        [-1, 1].forEach((side) => {
          latchZOffsets.forEach((latchZ) => {
            [-14, 14].forEach((zOff) => {
              const rib = new THREE.Mesh(new THREE.BoxGeometry(8.5, height, 7), casingMat);
              rib.position.set(side * (width / 2 + 4.25), height / 2, latchZ + zOff);
              tierGroup.add(rib);
            });
            if (t > 0) {
              const latchMesh = new THREE.Mesh(new THREE.BoxGeometry(4.5, 22, 21.4), latchMat);
              latchMesh.position.set(side * (width / 2 + 5.5), 2, latchZ);
              tierGroup.add(latchMesh);
            }
          });
        });

        const dW = bayW - 0.8;
        const dD = depth - wall * 2 - 0.4;
        const dH = height - wall * 2 - 0.8;

        for (let b = 0; b < tBays; b++) {
          const drawerKey = `tier_${t}_box_${b}`;
          const bayCenterX = -width / 2 + wall + bayW / 2 + b * (bayW + wall);
          const pivotGroup = new THREE.Group();
          const maxPullDist = dD * 0.88;
          const initialZ =
            prevDrawerZ[drawerKey] !== undefined
              ? prevDrawerZ[drawerKey]
              : openDrawersMap[drawerKey]
                ? maxPullDist * 0.92
                : 0;
          pivotGroup.position.set(bayCenterX, height / 2, initialZ);

          const dGroup = new THREE.Group();
          dGroup.userData = { drawerKey };

          const dFloor = new THREE.Mesh(new THREE.BoxGeometry(dW, 2.4, dD), drawerMat);
          dFloor.position.set(0, -dH / 2 + 1.2, 0);
          const dBack = new THREE.Mesh(new THREE.BoxGeometry(dW, dH, 2.4), drawerMat);
          dBack.position.set(0, 0, -dD / 2 + 1.2);
          const dLeft = new THREE.Mesh(new THREE.BoxGeometry(3.6, dH, dD), drawerMat);
          dLeft.position.set(-dW / 2 + 1.8, 0, 0);
          const dRight = dLeft.clone();
          dRight.position.set(dW / 2 - 1.8, 0, 0);
          dGroup.add(dFloor, dBack, dLeft, dRight);

          const divCfg = getDividerForDrawer(t, b);
          const innerW = dW - 7.2;
          const innerD = dD - 4.8;
          const divH = dH - 4.4;
          for (let r = 1; r < (divCfg.h || 1); r++) {
            const zPos = -innerD / 2 + (innerD / divCfg.h) * r;
            const rWall = new THREE.Mesh(new THREE.BoxGeometry(innerW, divH, 1.6), drawerMat);
            rWall.position.set(0, -1, zPos);
            dGroup.add(rWall);
          }
          for (let c = 1; c < (divCfg.v || 1); c++) {
            const xPos = -innerW / 2 + (innerW / divCfg.v) * c;
            const cWall = new THREE.Mesh(new THREE.BoxGeometry(1.6, divH, innerD), drawerMat);
            cWall.position.set(xPos, -1, 0);
            dGroup.add(cWall);
          }

          const facePlate = new THREE.Mesh(new THREE.BoxGeometry(faceW, dH + 1.2, 2.4), drawerMat);
          facePlate.position.set(0, 0, dD / 2 + 1.2);
          dGroup.add(facePlate);

          const trackW = Math.min(80, faceW - 12);
          const trackH = 16;
          const trackD = 5.0;
          const uY = -height / 4;
          const uZ = dD / 2 + 2.4 + trackD / 2;

          // Hollow U-Channel Frame (Bottom Rail + Left/Right Side Rails + Front Lip, Open Top Slot!)
          const uBottom = new THREE.Mesh(new THREE.BoxGeometry(trackW, 2.2, trackD), drawerMat);
          uBottom.position.set(0, uY - trackH / 2 + 1.1, uZ);
          const uLeft = new THREE.Mesh(new THREE.BoxGeometry(2.2, trackH, trackD), drawerMat);
          uLeft.position.set(-trackW / 2 + 1.1, uY, uZ);
          const uRight = uLeft.clone();
          uRight.position.set(trackW / 2 - 1.1, uY, uZ);
          // Front retaining lip (frames the left, right, and bottom of the slide-in label window)
          const uFrontBottom = new THREE.Mesh(new THREE.BoxGeometry(trackW, 2.8, 1.4), drawerMat);
          uFrontBottom.position.set(0, uY - trackH / 2 + 1.4, uZ + trackD / 2 - 0.7);
          const uFrontL = new THREE.Mesh(new THREE.BoxGeometry(4.0, trackH, 1.4), drawerMat);
          uFrontL.position.set(-trackW / 2 + 2.0, uY, uZ + trackD / 2 - 0.7);
          const uFrontR = uFrontL.clone();
          uFrontR.position.set(trackW / 2 - 2.0, uY, uZ + trackD / 2 - 0.7);
          dGroup.add(uBottom, uLeft, uRight, uFrontBottom, uFrontL, uFrontR);

          if (enableLabelSlot) {
            const labelTex = createLabelTexture(
              labels[drawerKey] || '',
              activeCasingColor.hex, // Backer matches Shell color!
              activeDrawerColor.hex, // Embossed text matches Drawer color!
              labelFont
            );
            const labelPlate = new THREE.Mesh(
              new THREE.BoxGeometry(trackW - 4.0, 12.6, 2.0),
              new THREE.MeshBasicMaterial({ map: labelTex })
            );
            labelPlate.position.set(0, uY + 0.6, uZ);
            dGroup.add(labelPlate);
          }

          pivotGroup.add(dGroup);
          tierGroup.add(pivotGroup);
          drawerPivotsRef.current.push({
            drawerKey,
            boxIndex: b,
            pivotGroup,
            maxPull: dD * 0.88,
            targetZ: initialZ,
          });
        }

        group.add(tierGroup);
      }

      if (benchLidStyle > 0) {
        const lidY = tiers * (height + explodeGap);
        const lidGroup = new THREE.Group();
        lidGroup.position.y = lidY;

        if (benchLidStyle === 2) {
          const lidFloor = new THREE.Mesh(new THREE.BoxGeometry(width, 8, depth), casingMat);
          lidFloor.position.y = 4;
          lidGroup.add(lidFloor);
          const rimF = new THREE.Mesh(new THREE.BoxGeometry(width, 10, 8), casingMat);
          rimF.position.set(0, 13, depth / 2 - 4);
          const rimB = rimF.clone();
          rimB.position.set(0, 13, -depth / 2 + 4);
          const rimMid = rimF.clone();
          rimMid.position.set(0, 13, 0);
          const rimL = new THREE.Mesh(new THREE.BoxGeometry(10, 10, depth), casingMat);
          rimL.position.set(-width / 2 + 5, 13, 0);
          const rimR = rimL.clone();
          rimR.position.set(width / 2 - 5, 13, 0);
          lidGroup.add(rimF, rimB, rimMid, rimL, rimR);
          [-width / 6, width / 6].forEach((bx) => {
            const bDiv = new THREE.Mesh(new THREE.BoxGeometry(6, 10, depth / 2 - 8), casingMat);
            bDiv.position.set(bx, 13, -depth / 4);
            lidGroup.add(bDiv);
          });
        } else {
          const mainLid = new THREE.Mesh(new THREE.BoxGeometry(width, lidH, depth), casingMat);
          mainLid.position.y = lidH / 2;
          lidGroup.add(mainLid);
        }

        if (benchLidStyle === 3) {
          const recessMesh = new THREE.Mesh(
            new THREE.BoxGeometry(124, 2, 38),
            new THREE.MeshStandardMaterial({ color: '#090d16', roughness: 0.9 })
          );
          recessMesh.position.set(0, lidH - 0.8, 0);
          lidGroup.add(recessMesh);

          [-44, 44].forEach((hx) => {
            const tower = new THREE.Mesh(new THREE.BoxGeometry(16, 12, 18), casingMat);
            tower.position.set(hx, lidH + 3, 0);
            lidGroup.add(tower);
          });

          [-55.5, 55.5].forEach((ax) => {
            const arm = new THREE.Mesh(new THREE.BoxGeometry(7, 11, 28), latchMat);
            arm.position.set(ax, lidH + 2.5, 10);
            lidGroup.add(arm);
          });

          const gripBar = new THREE.Mesh(new THREE.BoxGeometry(118, 11, 14), latchMat);
          gripBar.position.set(0, lidH + 2.5, 24);
          lidGroup.add(gripBar);
        }

        const latchZOffsets = depth >= 180 ? [-depth * 0.25, depth * 0.25] : [0];
        [-1, 1].forEach((side) => {
          latchZOffsets.forEach((latchZ) => {
            [-14, 14].forEach((zOff) => {
              const rib = new THREE.Mesh(new THREE.BoxGeometry(8.5, lidH, 7), casingMat);
              rib.position.set(side * (width / 2 + 4.25), lidH / 2, latchZ + zOff);
              lidGroup.add(rib);
            });
            const lidLatch = new THREE.Mesh(new THREE.BoxGeometry(4.5, 22, 21.4), latchMat);
            lidLatch.position.set(side * (width / 2 + 5.5), 2, latchZ);
            lidGroup.add(lidLatch);
          });
        });

        group.add(lidGroup);
      }

      if (showDimensions) {
        const wSprite = createDimensionSprite(`${width} mm ${t('dimW')}`);
        wSprite.position.set(0, 6, depth / 2 + 28);
        group.add(wSprite);
        const hSprite = createDimensionSprite(`${totalStackedHeightMm} mm ${t('dimStack')}`);
        hSprite.position.set(width / 2 + 42, totalStackedHeightMm / 2, depth / 2);
        group.add(hSprite);
      }

    } else if (activeTab === 'ammo') {
      // ==========================================
      // THE AMMOMATRIX (TACTICAL UPGRADE V3)
      // ==========================================
      const baseMat = new THREE.MeshStandardMaterial({
        color: activeAmmoBaseColor.hex, roughness: 0.75,
        transparent: showMagnetXray, opacity: showMagnetXray ? 0.32 : 1.0
      });
      const lidMat = new THREE.MeshStandardMaterial({
        color: activeAmmoLidColor.hex, roughness: 0.75,
        transparent: showMagnetXray, opacity: showMagnetXray ? 0.32 : 1.0
      });
      const trayMat = new THREE.MeshStandardMaterial({
        color: activeAmmoTrayColor.hex, roughness: 0.85,
        transparent: showMagnetXray, opacity: showMagnetXray ? 0.55 : 1.0
      });
      const accentMat = new THREE.MeshStandardMaterial({ color: activeAmmoLatchColor.hex, roughness: 0.4 });
      const steelMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
      const brassMat = new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.8, roughness: 0.22 });
      const leadMat = new THREE.MeshStandardMaterial({ color: '#7a7a7a', metalness: 0.35, roughness: 0.55 });
      const hullMat = new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.5 }); // Shotgun hull
      const crimpMat = new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.7 });

      const magBaseMat = new THREE.MeshBasicMaterial({ color: '#00ffff', depthTest: false, transparent: true, opacity: 0.85 });
      const magTrayMat = new THREE.MeshBasicMaterial({ color: '#38bdf8', wireframe: true, depthTest: false, transparent: true, opacity: 0.9 });
      const xrayLineMat = new THREE.LineDashedMaterial({ color: 0x00ffff, dashSize: 2, gapSize: 2, depthTest: false, transparent: true });

      const baseZ = ammoShellZ - 12.0;
      const wallT = 3.2;
      const floorT = 4.2;
      const ribThick = 1.8;
      const ribWidth = 10.0;
      const ammoGroup = new THREE.Group();

      // 1. ARMORED BASE SHELL (STRICTLY HOLLOW INTERIOR)
      const baseShellGroup = new THREE.Group();
      const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(ammoShellX, floorT, ammoShellY), baseMat);
      baseFloor.position.y = floorT / 2;
      baseShellGroup.add(baseFloor);

      const wallH = baseZ - floorT;
      const wFront = new THREE.Mesh(new THREE.BoxGeometry(ammoShellX, wallH, wallT), baseMat);
      wFront.position.set(0, floorT + wallH / 2, ammoShellY / 2 - wallT / 2);
      const wBack = wFront.clone();
      wBack.position.set(0, floorT + wallH / 2, -ammoShellY / 2 + wallT / 2);
      baseShellGroup.add(wFront, wBack);

      const wLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, ammoShellY - wallT * 2), baseMat);
      wLeft.position.set(-ammoShellX / 2 + wallT / 2, floorT + wallH / 2, 0);
      const wRight = wLeft.clone();
      wRight.position.set(ammoShellX / 2 - wallT / 2, floorT + wallH / 2, 0);
      baseShellGroup.add(wLeft, wRight);

      // Exterior-Only Tactical Ribs (Never cross interior cavity!)
      [-1, 1].forEach((dir) => {
        // Left & Right exterior vertical ribs
        const sideRibLeft = new THREE.Mesh(new THREE.BoxGeometry(ribThick, baseZ - 2, ribWidth), baseMat);
        sideRibLeft.position.set(-ammoShellX / 2 - ribThick / 2, (baseZ - 2) / 2, dir * (ammoShellY * 0.26));
        const sideRibRight = sideRibLeft.clone();
        sideRibRight.position.set(ammoShellX / 2 + ribThick / 2, (baseZ - 2) / 2, dir * (ammoShellY * 0.26));
        baseShellGroup.add(sideRibLeft, sideRibRight);

        // Front & Back exterior vertical ribs
        const fbRibFront = new THREE.Mesh(new THREE.BoxGeometry(ribWidth, baseZ - 2, ribThick), baseMat);
        fbRibFront.position.set(dir * (ammoShellX * 0.36), (baseZ - 2) / 2, ammoShellY / 2 + ribThick / 2);
        baseShellGroup.add(fbRibFront);
        const heelShape = new THREE.Shape();
        heelShape.moveTo(0, 0);
        heelShape.lineTo(12.0, 0);
        heelShape.lineTo(12.0, 3.0);
        heelShape.lineTo(1.8, baseZ - 2.0);
        heelShape.lineTo(0, baseZ - 2.0);
        heelShape.closePath();
        const heelGeo = new THREE.ExtrudeGeometry(heelShape, { depth: ribWidth, bevelEnabled: false });
        heelGeo.rotateY(Math.PI / 2);
        const heelMesh = new THREE.Mesh(heelGeo, baseMat);
        heelMesh.position.set(dir * (ammoShellX * 0.36) - ribWidth / 2, 0, -ammoShellY / 2);
        baseShellGroup.add(heelMesh);
      });

      // 2. TRUE DUAL M3 REAR CORNER HINGES (Base Clevis Ears + M3 Bolts)
      const hingeRadius = 4.2;
      const hingeXSpan = ammoShellX * 0.28;
      const hingeY = baseZ;
      const hingeZ = -ammoShellY / 2 - 4.6;

      [-1, 1].forEach((side) => {
        const hx = side * hingeXSpan;

        // Dual Base Ears (6.0mm wide, spaced 13.6mm apart)
        [-6.8, 6.8].forEach((earOff) => {
          const baseKnuckle = new THREE.Mesh(new THREE.CylinderGeometry(hingeRadius, hingeRadius, 6.0, 20).rotateZ(Math.PI / 2), baseMat);
          baseKnuckle.position.set(hx + earOff, hingeY, hingeZ);
          baseShellGroup.add(baseKnuckle);
        });

        // M3x20mm Stainless Steel Screw (1 per hinge assembly)
        const m3HingePin = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 20.0, 16).rotateZ(Math.PI / 2), steelMat);
        m3HingePin.position.set(hx, hingeY, hingeZ);
        baseShellGroup.add(m3HingePin);
      });

      // 3. LOWER BASE 45-DEG CATCH WEDGE + PROTECTIVE SIDE SHROUDS
      const latchOffsets = ammoShellX >= 130 ? [-ammoShellX * 0.23, ammoShellX * 0.23] : [0];
      latchOffsets.forEach((lx) => {
        const latchGroup = new THREE.Group();
        latchGroup.position.set(lx, baseZ, ammoShellY / 2);

        // 1. Center 45-Deg Catch Wedge on Base
        const wedgeMesh = new THREE.Mesh(new THREE.BoxGeometry(12.8, 5.2, 3.2), baseMat);
        wedgeMesh.position.set(0, -5.5, 1.6);
        latchGroup.add(wedgeMesh);

        // 2. Flanking Protective Side Shrouds on Base (Shields closed latch edges from bag snags)
        [-8.6, 8.6].forEach((cx) => {
          const shroudMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 10.5, 6.2), baseMat);
          shroudMesh.position.set(cx, -5.8, 3.1);
          latchGroup.add(shroudMesh);
        });

        baseShellGroup.add(latchGroup);
      });

      ammoGroup.add(baseShellGroup);

      // 4. ARTICULATED HOLLOW LID + CENTER HINGE KNUCKLE + LATCH CATCHES + BADGE
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, hingeY, hingeZ); // Rotate directly around rear M3 hinge pin!
      lidPivot.rotation.x = THREE.MathUtils.degToRad(-ammoHingeAngle || 0);

      const lidOffsetZ = -hingeZ; // Distance from rear hinge pin back to box center
      const lidRoof = new THREE.Mesh(new THREE.BoxGeometry(ammoShellX, 3.0, ammoShellY), lidMat);
      lidRoof.position.set(0, 12.0 - 1.5, lidOffsetZ);
      lidPivot.add(lidRoof);

      const lidWFront = new THREE.Mesh(new THREE.BoxGeometry(ammoShellX, 9.0, wallT), lidMat);
      lidWFront.position.set(0, 4.5, lidOffsetZ + ammoShellY / 2 - wallT / 2);
      const lidWBack = lidWFront.clone();
      lidWBack.position.set(0, 4.5, lidOffsetZ - ammoShellY / 2 + wallT / 2);
      lidPivot.add(lidWFront, lidWBack);

      const lidWLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, 9.0, ammoShellY - wallT * 2), lidMat);
      lidWLeft.position.set(-ammoShellX / 2 + wallT / 2, 4.5, lidOffsetZ);
      const lidWRight = lidWLeft.clone();
      lidWRight.position.set(ammoShellX / 2 - wallT / 2, 4.5, lidOffsetZ);
      lidPivot.add(lidWLeft, lidWRight);

      // 5.5mm TPU Anti-Rattle Pad Seated on 14.5mm Extended Lid Standoff Scaffold
      const padW = ammoTrayX - 1.6;
      const padD = ammoTrayY - 1.6;
      const roundOal = currentCalSpec?.oal || 29.7;
      const standoffH = Number(((ammoShellZ - 3.0) - (floorT + 4.5 + 2.4 + roundOal) - 3.4).toFixed(2));
      const padThick = 5.5;
      const lidCeilingY = 9.0;
      const standoffBottomY = lidCeilingY - standoffH;
      const hw = Math.min(ammoTrayX * 0.45, Math.max(28, (currentCalSpec?.pitch || 12) * 2.2)) / 2 + 1.5;

      const tpuMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.8, metalness: 0.0 });
      const standoffRailMat = new THREE.MeshStandardMaterial({ color: activeAmmoLidColor.hex, roughness: 0.4, metalness: 0.1 });

      // 1. Structural Standoff Rails (Split around center handle slot just like OpenSCAD!)
      [-0.42, -0.22, 0.22, 0.42].forEach((factor) => {
        const zOff = factor * padD;
        if (Math.abs(zOff) < 6.5) {
          // Near center handle slot: split rail into Left & Right segments so slot stays clear
          const segW = Math.max(4, (padW - 0.3) / 2 - hw);
          [-1, 1].forEach((side) => {
            const segRail = new THREE.Mesh(new THREE.BoxGeometry(segW, standoffH, 2.4), standoffRailMat);
            segRail.position.set(side * (hw + segW / 2), lidCeilingY - standoffH / 2, lidOffsetZ + zOff);
            lidPivot.add(segRail);
          });
        } else {
          const supportRail = new THREE.Mesh(new THREE.BoxGeometry(padW - 0.3, standoffH, 2.4), standoffRailMat);
          supportRail.position.set(0, lidCeilingY - standoffH / 2, lidOffsetZ + zOff);
          lidPivot.add(supportRail);
        }
      });

      // Outer 1.5mm Lip that frames all 4 edges of the TPU pad for easy centering/gluing
      [-1, 1].forEach((dir) => {
        const guideLipNS = new THREE.Mesh(
          new THREE.BoxGeometry(padW + 1.6, standoffH + 1.5, 1.6),
          standoffRailMat
        );
        guideLipNS.position.set(0, lidCeilingY - (standoffH + 1.5) / 2, lidOffsetZ + dir * (padD / 2 + 0.8));
        lidPivot.add(guideLipNS);

        const guideLipEW = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, standoffH + 1.5, padD + 3.2),
          standoffRailMat
        );
        guideLipEW.position.set(dir * (padW / 2 + 0.8), lidCeilingY - (standoffH + 1.5) / 2, lidOffsetZ);
        lidPivot.add(guideLipEW);
      });

      // 2. 4.5mm Black TPU Cushion Pad (Mounted to the face of the Standoff Ribs)
      const tpuShape = new THREE.Shape();
      tpuShape.moveTo(-padW / 2, -padD / 2);
      tpuShape.lineTo(padW / 2, -padD / 2);
      tpuShape.lineTo(padW / 2, padD / 2);
      tpuShape.lineTo(-padW / 2, padD / 2);
      tpuShape.lineTo(-padW / 2, -padD / 2);

      // Center Handle Cutout Slot
      const holePath = new THREE.Path();
      holePath.moveTo(-hw, -5.75);
      holePath.lineTo(hw, -5.75);
      holePath.lineTo(hw, 5.75);
      holePath.lineTo(-hw, 5.75);
      holePath.lineTo(-hw, -5.75);
      tpuShape.holes.push(holePath);

      const tpuGeo = new THREE.ExtrudeGeometry(tpuShape, { depth: padThick, bevelEnabled: false });
      const tpuPad = new THREE.Mesh(tpuGeo, tpuMat);
      tpuPad.rotation.x = Math.PI / 2;
      tpuPad.position.set(0, standoffBottomY, lidOffsetZ);
      lidPivot.add(tpuPad);

      // Lid Exterior Side Ribs (Match Base Alignment, Rotate with Lid)
      [-1, 1].forEach((dir) => {
        const lidRibL = new THREE.Mesh(new THREE.BoxGeometry(ribThick, 10.5, ribWidth), lidMat);
        lidRibL.position.set(-ammoShellX / 2 - ribThick / 2, 5.5, lidOffsetZ + dir * (ammoShellY * 0.26));
        const lidRibR = lidRibL.clone();
        lidRibR.position.set(ammoShellX / 2 + ribThick / 2, 5.5, lidOffsetZ + dir * (ammoShellY * 0.26));
        lidPivot.add(lidRibL, lidRibR);
      });

      // Dual Lid Hinge Knuckles (7.2mm wide)
      [-1, 1].forEach((side) => {
        const hx = side * hingeXSpan;
        const lidKnuckle = new THREE.Mesh(new THREE.CylinderGeometry(hingeRadius, hingeRadius, 7.2, 20).rotateZ(Math.PI / 2), lidMat);
        lidKnuckle.position.set(hx, 0, 0);
        lidPivot.add(lidKnuckle);
      });

      // Upper Lid-Mounted M3 Latch Pivot Ears + Complete Wrap-Around Cam Latch
      const latchPinMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.85, roughness: 0.25 });
      latchOffsets.forEach((lx) => {
        const fZ = lidOffsetZ + ammoShellY / 2;

        // 1. Dual Lid M3 Pivot Ears (Wall Root + Rounded Outer Barrel around Pin)
        [-8.6, 8.6].forEach((cx) => {
          // Rectangular base anchored into the lid wall
          const earBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 8.8, 4.2), lidMat);
          earBase.position.set(lx + cx, 6.0, fZ + 2.1);
          lidPivot.add(earBase);

          // Rounded outer ear boss concentric with the M3 pin
          const earBossGeo = new THREE.CylinderGeometry(4.4, 4.4, 3.6, 20);
          earBossGeo.rotateZ(Math.PI / 2);
          const earBoss = new THREE.Mesh(earBossGeo, lidMat);
          earBoss.position.set(lx + cx, 6.0, fZ + 4.2);
          lidPivot.add(earBoss);
        });

        // 2. M3x20mm Stainless Screw Pin (Sits cleanly flush inside the outer ear bosses)
        const pinGeo = new THREE.CylinderGeometry(1.65, 1.65, 21.0, 16);
        pinGeo.rotateZ(Math.PI / 2);
        const pinMesh = new THREE.Mesh(pinGeo, latchPinMat);
        pinMesh.position.set(lx, 6.0, fZ + 4.2);
        lidPivot.add(pinMesh);

        // 3. Orange Latch Top Rounded Pivot Barrel (Wraps 360° around the M3 pin!)
        const latchBarrelGeo = new THREE.CylinderGeometry(3.6, 3.6, 13.2, 20);
        latchBarrelGeo.rotateZ(Math.PI / 2);
        const latchBarrel = new THREE.Mesh(latchBarrelGeo, accentMat);
        latchBarrel.position.set(lx, 6.0, fZ + 4.2);
        lidPivot.add(latchBarrel);

        // 4. Orange Cam-Action Latch Spine (Connects seamlessly from top barrel down to lip)
        const latchBody = new THREE.Mesh(new THREE.BoxGeometry(13.2, 15.6, 3.4), accentMat);
        latchBody.position.set(lx, -1.8, fZ + 5.3);
        lidPivot.add(latchBody);

        // 5. Inner Upper Hook Shoulder (Bridges latch body to lid wall above base wedge)
        const latchShoulder = new THREE.Mesh(new THREE.BoxGeometry(13.2, 10.0, 2.6), accentMat);
        latchShoulder.position.set(lx, 1.0, fZ + 3.5);
        lidPivot.add(latchShoulder);

        // 6. Bottom Outward Finger-Pull Release Lip
        const latchLip = new THREE.Mesh(new THREE.BoxGeometry(13.2, 2.4, 5.2), accentMat);
        latchLip.position.set(lx, -9.2, fZ + 6.2);
        lidPivot.add(latchLip);

        // 7. Tactile Grip Ridges on Orange Latch Face
        [1.2, -1.8, -4.8].forEach((ry) => {
          const ridge = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.0, 0.9), accentMat); // Changed lidMat to accentMat
          ridge.position.set(lx, ry, fZ + 7.1);
          lidPivot.add(ridge);
        });
      });

      // Map 2D Procedural Texture to Lid Surface (Transparent Decal — No Rectangular Patch!)
      if (currentCalSpec && (ammoLidTitle.trim() !== '' || showAmmoRoundCount || enableAmmoLidBorder)) {
        const badgeTexture = createBadgeTexture({
          caliberSpec: currentCalSpec,
          customText: ammoLidTitle,
          showRoundCount: showAmmoRoundCount,
          fontFamily: ammoLidFont,
          lidColorHex: activeAmmoLidColor.hex,
          accentColorHex: activeAmmoLatchColor.hex,
          rounds: ammoTotalRounds,
          showBorder: enableAmmoLidBorder
        });
        const badgeMat = new THREE.MeshStandardMaterial({
          map: badgeTexture,
          transparent: true,
          alphaTest: 0.05,
          roughness: 0.4,
          metalness: 0.1,
          polygonOffset: true,
          polygonOffsetFactor: -1
        });
        const badge = new THREE.Mesh(
          new THREE.PlaneGeometry(ammoShellX * 0.78, ammoShellY * 0.58),
          badgeMat
        );
        badge.rotation.x = -Math.PI / 2;
        badge.position.set(0, 12.05, lidOffsetZ);
        lidPivot.add(badge);
      }
      ammoGroup.add(lidPivot);

      // 5. TRAY, MAGNET POCKETS (BASE + TRAY), & CARTRIDGES / SHOTGUN SHELLS
      const footH = 4.5;
      let trayWorldY = floorT + footH + ammoTrayZ / 2; // Seated cleanly on feet above floorT
      let trayWorldZ = 0;

      if (ammoTrayPose === 'extracted') trayWorldY = baseZ + ammoTrayZ + 18;
      else if (ammoTrayPose === 'bench') {
        trayWorldY = ammoTrayZ / 2 + footH;
        trayWorldZ = ammoShellY + 28;
      }

      const trayGroup = new THREE.Group();
      trayGroup.position.set(0, trayWorldY, trayWorldZ);
      const trayMesh = new THREE.Mesh(new THREE.BoxGeometry(ammoTrayX, ammoTrayZ, ammoTrayY), trayMat);
      trayGroup.add(trayMesh);

      const mx = ammoTrayX / 2 - 7.5;
      const my = ammoTrayY / 2 - 7.5;

      // Always 4 corner magnets (smooth peel-off on all sizes)
      const magCoords = [[-mx, -my], [mx, -my], [-mx, my], [mx, my]];

      // 2 solid PETG anti-sag center feet on large trays (no magnets)
      if (Math.max(ammoShellX, ammoShellY) >= 150) {
        const centerFootCoords = ammoShellX >= ammoShellY ? [[0, -my], [0, my]] : [[-mx, 0], [mx, 0]];
        centerFootCoords.forEach(([fx, fy]) => {
          const cFoot = new THREE.Mesh(new THREE.CylinderGeometry(activeMagnetDia / 2 + 2.2, 7.25, footH, 16), trayMat);
          cFoot.position.set(fx, -ammoTrayZ / 2 - footH / 2, fy);
          trayGroup.add(cFoot);
        });
      }

      // 4 inboard 10x3mm silicone pad feet on tray
      const sfx = ammoTrayX >= ammoTrayY ? Math.max(8.5, mx - 16.5) : mx;
      const sfy = ammoTrayX >= ammoTrayY ? my : Math.max(8.5, my - 16.5);
      const padMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 });
      [[-sfx, -sfy], [sfx, -sfy], [-sfx, sfy], [sfx, sfy]].forEach(([fx, fy]) => {
        const sFoot = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7.4, footH, 16), trayMat);
        sFoot.position.set(fx, -ammoTrayZ / 2 - footH / 2, fy);
        trayGroup.add(sFoot);
        const padMesh = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 1.0, 16), padMat);
        padMesh.position.set(fx, -ammoTrayZ / 2 - footH - 0.5, fy);
        trayGroup.add(padMesh);
      });

      magCoords.forEach(([fx, fy]) => {
        // Tray Standoff Foot
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(activeMagnetDia / 2 + 2.2, 7.25, footH, 16), trayMat); // Changed from accentMat to trayMat
        foot.position.set(fx, -ammoTrayZ / 2 - footH / 2, fy);
        trayGroup.add(foot);

        // Base Floor Embedded Magnet Boss (Always physically present in Base Floor)
        const baseBoss = new THREE.Mesh(new THREE.CylinderGeometry(activeMagnetDia / 2 + 2.2, activeMagnetDia / 2 + 2.2, 0.6, 16), baseMat); // Changed from accentMat to baseMat
        baseBoss.position.set(fx, floorT + 0.3, fy);
        baseShellGroup.add(baseBoss);

        if (showMagnetXray) {
          // 1. Tray Foot Magnet (Dynamically Sized 2mm thick)
          const trayMag = new THREE.Mesh(new THREE.CylinderGeometry(activeMagnetDia / 2, activeMagnetDia / 2, 2.0, 16), magTrayMat);
          trayMag.position.set(fx, -ammoTrayZ / 2 - footH + 1.0, fy); // Center of 2mm depth
          trayGroup.add(trayMag);

          // 2. Base Shell Floor Magnet (Dynamically Sized 2mm thick)
          const baseMag = new THREE.Mesh(new THREE.CylinderGeometry(activeMagnetDia / 2, activeMagnetDia / 2, 2.0, 16), magBaseMat);
          baseMag.position.set(fx, floorT - 1.0, fy); // Center of 2mm depth
          ammoGroup.add(baseMag);

          // Magnetic Flux Alignment Line
          const pts = [
            new THREE.Vector3(fx, floorT, fy),
            new THREE.Vector3(fx, trayWorldY - ammoTrayZ / 2 - footH, fy + trayWorldZ)
          ];
          const forceLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), xrayLineMat);
          forceLine.computeLineDistances();
          ammoGroup.add(forceLine);
        }
      });

      // 6. TRAY, HOLES, AND CALIBER-ACCURATE CARTRIDGES
      if (currentCalSpec) {
        const leftCols = Math.ceil(clampedAmmoCols / 2);
        const centerSplitGap = 6.5;
        const basePitch = currentCalSpec.pitch;
        const rad = currentCalSpec.holeDia / 2 - 0.15;

        // Clean, tight tray width with NO empty phantom column on the right!
        const spineAllowance = clampedAmmoCols > 1 ? centerSplitGap : 0;
        const effectiveTrayW = (clampedAmmoCols * basePitch) + spineAllowance + 6.4;
        const effectiveTrayD = (clampedAmmoRows * basePitch) + 6.4;

        // Every column sits flush from left wall to right wall with the 6.5mm spine between leftCols and rightCols
        const getColCenterX = (c) => {
          const colOffset = (clampedAmmoCols > 1 && c >= leftCols) ? centerSplitGap : 0;
          return (-effectiveTrayW / 2) + 3.2 + (basePitch / 2) + (c * basePitch) + colOffset;
        };

        // Spine X coordinate sits directly in the 6.5mm channel between leftCols and rightCols
        const spineCenterX = clampedAmmoCols > 1
          ? (-effectiveTrayW / 2) + 3.2 + (leftCols * basePitch) + (centerSplitGap / 2)
          : 0;

        const holeMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
        const pocketBottomY = -ammoTrayZ / 2 + 2.4;
        const roundOal = currentCalSpec.oal || 29.7;
        const calUpper = (currentCalSpec.name + ' ' + (currentCalSpec.short || '')).toUpperCase();
        const is12Ga = calUpper.includes('12GA') || calUpper.includes('12 GA');
        const is20Ga = calUpper.includes('20GA') || calUpper.includes('20 GA');
        const isShotgun = is12Ga || is20Ga || currentCalSpec.category === 'Shotgun';

        // --- HOLE POCKETS ---
        for (let c = 0; c < clampedAmmoCols; c++) {
          const cx = getColCenterX(c);
          for (let r = 0; r < clampedAmmoRows; r++) {
            const cy = (-effectiveTrayD / 2) + 3.2 + (basePitch / 2) + (r * basePitch);
            const hole = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.2, rad + 0.2, 0.2, 16), holeMat);
            hole.position.set(cx, ammoTrayZ / 2 + 0.05, cy);
            trayGroup.add(hole);
          }
        }

        // --- 1. CALIBER-ACCURATE CARTRIDGES (SHOTGUN SHELLS vs RIFLE/PISTOL) ---
        if (showAmmoRounds) {
          const roundBrassMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.22 });
          const copperMat = new THREE.MeshStandardMaterial({ color: 0xb87333, metalness: 0.75, roughness: 0.28 });
          // Authentic Red hull for 12GA, Sporting Yellow hull for 20GA!
          const hullMat = new THREE.MeshStandardMaterial({
            color: is20Ga ? 0xeab308 : 0xd91c24,
            roughness: 0.45,
            metalness: 0.05
          });
          const primerMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.9, roughness: 0.18 });
          const primerGapMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 });

          const rRad = Math.max(2, ((currentCalSpec.holeDia || 10.3) - 0.5) / 2);
          const totalLen = roundOal;
          const caseLen = totalLen * 0.65;
          const bulletLen = totalLen * 0.35;
          const rimHeight = 1.2;
          const topY = pocketBottomY + totalLen;

          for (let c = 0; c < clampedAmmoCols; c++) {
            const cx = getColCenterX(c);
            for (let r = 0; r < clampedAmmoRows; r++) {
              const cy = (-effectiveTrayD / 2) + 3.2 + (basePitch / 2) + (r * basePitch);
              const roundGroup = new THREE.Group();

              if (isShotgun) {
                // Realistic Shotgun Shell: 8mm high-polish brass head at top + vibrant Red/Yellow ribbed plastic hull!
                const brassHeadLen = 8.5;
                const redHullLen = totalLen - rimHeight - brassHeadLen;

                // Slightly wider radius (0.98) so the red plastic hull is clearly visible above the tray pocket!
                const hullGeo = new THREE.CylinderGeometry(rRad * 0.96, rRad * 0.96, redHullLen, 24);
                const hullMesh = new THREE.Mesh(hullGeo, hullMat);
                hullMesh.position.y = pocketBottomY + redHullLen / 2;
                roundGroup.add(hullMesh);

                const brassHeadGeo = new THREE.CylinderGeometry(rRad * 0.99, rRad * 0.99, brassHeadLen, 24);
                const brassHeadMesh = new THREE.Mesh(brassHeadGeo, roundBrassMat);
                brassHeadMesh.position.y = pocketBottomY + redHullLen + brassHeadLen / 2;
                roundGroup.add(brassHeadMesh);

                // Extruded Brass Rim Flange at the top
                const shotgunRimGeo = new THREE.CylinderGeometry(rRad * 1.05, rRad * 1.02, rimHeight, 24);
                const shotgunRimMesh = new THREE.Mesh(shotgunRimGeo, roundBrassMat);
                shotgunRimMesh.position.y = topY - rimHeight / 2;
                roundGroup.add(shotgunRimMesh);
              } else {
                // Standard Rifle/Pistol Bullet
                const tipGeo = new THREE.ConeGeometry(rRad * 0.88, bulletLen, 16);
                tipGeo.rotateX(Math.PI);
                const tipMesh = new THREE.Mesh(tipGeo, copperMat);
                tipMesh.position.y = pocketBottomY + bulletLen / 2;
                roundGroup.add(tipMesh);

                const caseGeo = new THREE.CylinderGeometry(rRad * 0.96, rRad * 0.92, caseLen, 20);
                const caseMesh = new THREE.Mesh(caseGeo, roundBrassMat);
                caseMesh.position.y = pocketBottomY + bulletLen + caseLen / 2;
                roundGroup.add(caseMesh);

                const rimGeo = new THREE.CylinderGeometry(rRad * 0.98, rRad * 0.98, rimHeight, 20);
                const rimMesh = new THREE.Mesh(rimGeo, roundBrassMat);
                rimMesh.position.y = topY - rimHeight / 2;
                roundGroup.add(rimMesh);
              }

              const pocketRingGeo = new THREE.CylinderGeometry(rRad * 0.44, rRad * 0.44, 0.25, 16);
              const pocketRingMesh = new THREE.Mesh(pocketRingGeo, primerGapMat);
              pocketRingMesh.position.y = topY + 0.05;
              roundGroup.add(pocketRingMesh);

              const primerGeo = new THREE.CylinderGeometry(rRad * 0.38, rRad * 0.38, 0.35, 16);
              const primerMesh = new THREE.Mesh(primerGeo, primerMat);
              primerMesh.position.y = topY + 0.1;
              roundGroup.add(primerMesh);

              roundGroup.position.set(cx, 0, cy);
              trayGroup.add(roundGroup);
            }
          }
        }

        // --- 2. DUAL-LEG T-HANDLE ---
        const handleMat = new THREE.MeshStandardMaterial({ color: activeAmmoLatchColor.hex, roughness: 0.35, metalness: 0.1 });
        const handleGroup = new THREE.Group();
        const trayTopY = ammoTrayZ / 2;
        const fingerClearance = 14.0;
        const roundTopY = pocketBottomY + roundOal;

        const handleTopY = Math.max(trayTopY + 14.0, roundTopY + fingerClearance);
        const shaftHeight = handleTopY - trayTopY;
        const barWidth = Math.min(effectiveTrayW * 0.45, Math.max(28, basePitch * 2.2));

        handleGroup.position.x = spineCenterX;

        const spineBridgeGeo = new THREE.BoxGeometry(6.5, 2.4, clampedAmmoRows * basePitch);
        const spineBridgeMesh = new THREE.Mesh(spineBridgeGeo, handleMat);
        spineBridgeMesh.position.set(0, trayTopY + 1.2, 0);
        handleGroup.add(spineBridgeMesh);

        [-2.0, 2.0].forEach((xOff) => {
          const postGeo = new THREE.BoxGeometry(2.4, shaftHeight, 5.0);
          const postMesh = new THREE.Mesh(postGeo, handleMat);
          postMesh.position.set(xOff, trayTopY + shaftHeight / 2, 0);
          handleGroup.add(postMesh);
        });

        const tBarGeo = new THREE.BoxGeometry(barWidth, 4.8, 8.5);
        const tBarMesh = new THREE.Mesh(tBarGeo, handleMat);
        tBarMesh.position.set(0, handleTopY, 0);
        handleGroup.add(tBarMesh);

        for (let i = -2; i <= 2; i++) {
          const ridgeGeo = new THREE.BoxGeometry(1.4, 1.0, 7.8);
          const ridgeMesh = new THREE.Mesh(ridgeGeo, handleMat);
          ridgeMesh.position.set(i * 4.5, handleTopY + 2.7, 0);
          handleGroup.add(ridgeMesh);
        }

        trayGroup.add(handleGroup);
        ammoGroup.add(trayGroup);
        group.add(ammoGroup);
      }


      if (showDimensions) {
        const wSprite = createDimensionSprite(`${ammoShellX} mm ${t('dimW')}`);
        wSprite.position.set(0, 10, ammoShellY / 2 + 20);
        group.add(wSprite);
        const lSprite = createDimensionSprite(`${ammoShellY} mm ${t('dimL')}`);
        lSprite.position.set(ammoShellX / 2 + 20, 10, 0);
        group.add(lSprite);
      }
    } else if (activeTab === 'cargo') {
      // ==========================================
      // THE CARGO MATRIX (TACTICAL BOLTED UPGRADE)
      // ==========================================
      const boxMat = new THREE.MeshStandardMaterial({
        color: activeCargoBoxColor.hex,
        roughness: activeCargoBoxColor.roughness ?? 0.45,
        metalness: activeCargoBoxColor.metalness ?? 0.08
      });
      const textMat = new THREE.MeshStandardMaterial({ color: activeCargoTextColor.hex, roughness: 0.4 });
      const latchMat = new THREE.MeshStandardMaterial({ color: activeCargoLatchColor.hex, roughness: 0.4 }); // New material!
      const steelMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });

      const totalZ = cargoHeight * 2;
      const lidZ = 12.0;
      const baseZ = totalZ - lidZ;
      const wallT = 2.4;
      const floorT = 2.4;
      const ribThick = 1.8;
      const ribWidth = 10.0;
      const cargoGroup = new THREE.Group();

      // 1. ARMORED BASE SHELL (WITH COMPARTMENT GRID)
      const baseShellGroup = new THREE.Group();
      const baseFloor = new THREE.Mesh(new THREE.BoxGeometry(cargoWidth, floorT, cargoLength), boxMat);
      baseFloor.position.y = floorT / 2;
      baseShellGroup.add(baseFloor);

      const wallH = baseZ - floorT;
      const wFront = new THREE.Mesh(new THREE.BoxGeometry(cargoWidth, wallH, wallT), boxMat);
      wFront.position.set(0, floorT + wallH / 2, cargoLength / 2 - wallT / 2);
      const wBack = wFront.clone();
      wBack.position.set(0, floorT + wallH / 2, -cargoLength / 2 + wallT / 2);
      baseShellGroup.add(wFront, wBack);

      const wLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, cargoLength - wallT * 2), boxMat);
      wLeft.position.set(-cargoWidth / 2 + wallT / 2, floorT + wallH / 2, 0);
      const wRight = wLeft.clone();
      wRight.position.set(cargoWidth / 2 - wallT / 2, floorT + wallH / 2, 0);
      baseShellGroup.add(wLeft, wRight);

      // Compartment Grid
      const innerW = cargoWidth - wallT * 2;
      const innerL = cargoLength - wallT * 2;
      const cw = (innerW - wallT * (cargoCompX - 1)) / cargoCompX;
      const cl = (innerL - wallT * (cargoCompY - 1)) / cargoCompY;

      if (cargoCompX > 1) {
        for (let i = 1; i < cargoCompX; i++) {
          const xPos = -innerW / 2 + i * (cw + wallT) - wallT / 2;
          const divX = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, innerL), boxMat);
          divX.position.set(xPos, floorT + wallH / 2, 0);
          baseShellGroup.add(divX);
        }
      }
      if (cargoCompY > 1) {
        for (let j = 1; j < cargoCompY; j++) {
          const zPos = -innerL / 2 + j * (cl + wallT) - wallT / 2;
          const divZ = new THREE.Mesh(new THREE.BoxGeometry(innerW, wallH, wallT), boxMat);
          divZ.position.set(0, floorT + wallH / 2, zPos);
          baseShellGroup.add(divZ);
        }
      }

      // Exterior Ribs
      [-1, 1].forEach((dir) => {
        const sideRibL = new THREE.Mesh(new THREE.BoxGeometry(ribThick, baseZ - 2, ribWidth), boxMat);
        sideRibL.position.set(-cargoWidth / 2 - ribThick / 2, (baseZ - 2) / 2, dir * (cargoLength * 0.26));
        const sideRibR = sideRibL.clone();
        sideRibR.position.set(cargoWidth / 2 + ribThick / 2, (baseZ - 2) / 2, dir * (cargoLength * 0.26));
        baseShellGroup.add(sideRibL, sideRibR);

        const fbRibFront = new THREE.Mesh(new THREE.BoxGeometry(ribWidth, baseZ - 2, ribThick), boxMat);
        fbRibFront.position.set(dir * (cargoWidth * 0.36), (baseZ - 2) / 2, cargoLength / 2 + ribThick / 2);
        baseShellGroup.add(fbRibFront);
        const heelShape = new THREE.Shape();
        heelShape.moveTo(0, 0);
        heelShape.lineTo(12.0, 0);
        heelShape.lineTo(12.0, 3.0);
        heelShape.lineTo(1.8, baseZ - 2.0);
        heelShape.lineTo(0, baseZ - 2.0);
        heelShape.closePath();
        const heelGeo = new THREE.ExtrudeGeometry(heelShape, { depth: ribWidth, bevelEnabled: false });
        heelGeo.rotateY(Math.PI / 2);
        const heelMesh = new THREE.Mesh(heelGeo, boxMat);
        heelMesh.position.set(dir * (cargoWidth * 0.36) - ribWidth / 2, 0, -cargoLength / 2);
        baseShellGroup.add(heelMesh);
      });

      // 2. TRUE DUAL M3 REAR CORNER HINGES (Base Clevis Ears + M3 Bolts)
      const hingeRadius = 4.2;
      const hingeXSpan = cargoWidth * 0.28;
      const hingeY = baseZ;
      const hingeZ = -cargoLength / 2 - 4.6;

      [-1, 1].forEach((side) => {
        const hx = side * hingeXSpan;

        // Dual Base Ears (6.0mm wide, spaced 13.6mm apart)
        [-6.8, 6.8].forEach((earOff) => {
          const baseKnuckle = new THREE.Mesh(new THREE.CylinderGeometry(hingeRadius, hingeRadius, 6.0, 20).rotateZ(Math.PI / 2), boxMat);
          baseKnuckle.position.set(hx + earOff, hingeY, hingeZ);
          baseShellGroup.add(baseKnuckle);
        });

        // M3x20mm Stainless Steel Screw (1 per hinge assembly)
        const m3HingePin = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 20.0, 16).rotateZ(Math.PI / 2), steelMat);
        m3HingePin.position.set(hx, hingeY, hingeZ);
        baseShellGroup.add(m3HingePin);
      });

      // Base Latches
      const numLatches = cargoWidth >= 130 ? 2 : 1;
      const latchOffsets = numLatches === 2 ? [-cargoWidth * 0.23, cargoWidth * 0.23] : [0];
      latchOffsets.forEach((lx) => {
        const latchGroup = new THREE.Group();
        latchGroup.position.set(lx, baseZ, cargoLength / 2);

        const wedgeMesh = new THREE.Mesh(new THREE.BoxGeometry(12.8, 5.2, 3.2), boxMat);
        wedgeMesh.position.set(0, -5.5, 1.6);
        latchGroup.add(wedgeMesh);

        [-8.6, 8.6].forEach((cx) => {
          const shroudMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 10.5, 6.2), boxMat);
          shroudMesh.position.set(cx, -5.8, 3.1);
          latchGroup.add(shroudMesh);
        });
        baseShellGroup.add(latchGroup);
      });

      cargoGroup.add(baseShellGroup);

      // 2. SHALLOW VAULT LID
      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, hingeY, hingeZ);
      lidPivot.rotation.x = THREE.MathUtils.degToRad(-foldAngle || 0);

      const lidOffsetZ = -hingeZ;
      const lidRoof = new THREE.Mesh(new THREE.BoxGeometry(cargoWidth, 3.0, cargoLength), boxMat);
      lidRoof.position.set(0, lidZ - 1.5, lidOffsetZ);
      lidPivot.add(lidRoof);

      const lidWFront = new THREE.Mesh(new THREE.BoxGeometry(cargoWidth, 9.0, wallT), boxMat);
      lidWFront.position.set(0, 4.5, lidOffsetZ + cargoLength / 2 - wallT / 2);
      const lidWBack = lidWFront.clone();
      lidWBack.position.set(0, 4.5, lidOffsetZ - cargoLength / 2 + wallT / 2);
      lidPivot.add(lidWFront, lidWBack);

      const lidWLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, 9.0, cargoLength - wallT * 2), boxMat);
      lidWLeft.position.set(-cargoWidth / 2 + wallT / 2, 4.5, lidOffsetZ);
      const lidWRight = lidWLeft.clone();
      lidWRight.position.set(cargoWidth / 2 - wallT / 2, 4.5, lidOffsetZ);
      lidPivot.add(lidWLeft, lidWRight);

      // Lid Exterior Ribs
      [-1, 1].forEach((dir) => {
        const lidRibL = new THREE.Mesh(new THREE.BoxGeometry(ribThick, 10.5, ribWidth), boxMat);
        lidRibL.position.set(-cargoWidth / 2 - ribThick / 2, 5.5, lidOffsetZ + dir * (cargoLength * 0.26));
        const lidRibR = lidRibL.clone();
        lidRibR.position.set(cargoWidth / 2 + ribThick / 2, 5.5, lidOffsetZ + dir * (cargoLength * 0.26));
        lidPivot.add(lidRibL, lidRibR);

        const frontLidRib = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 1.8), boxMat);
        frontLidRib.position.set(dir * (cargoWidth * 0.36), 7, lidOffsetZ + cargoLength / 2 + 0.9);
        lidPivot.add(frontLidRib);

        const backLidRib = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 1.8), boxMat);
        backLidRib.position.set(dir * (cargoWidth * 0.36), 7, lidOffsetZ - cargoLength / 2 - 0.9);
        lidPivot.add(backLidRib);
      });

      // Dual Lid Hinge Knuckles (7.2mm wide)
      [-1, 1].forEach((side) => {
        const hx = side * hingeXSpan;
        const lidKnuckle = new THREE.Mesh(new THREE.CylinderGeometry(hingeRadius, hingeRadius, 7.2, 20).rotateZ(Math.PI / 2), boxMat);
        lidKnuckle.position.set(hx, 0, 0);
        lidPivot.add(lidKnuckle);
      });

      // Lid Latches
      const latchPinMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.85, roughness: 0.25 });
      latchOffsets.forEach((lx) => {
        const fZ = lidOffsetZ + cargoLength / 2;

        [-8.6, 8.6].forEach((cx) => {
          const earBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 8.8, 4.2), boxMat);
          earBase.position.set(lx + cx, 6.0, fZ + 2.1);
          lidPivot.add(earBase);

          const earBoss = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 3.6, 20).rotateZ(Math.PI / 2), boxMat);
          earBoss.position.set(lx + cx, 6.0, fZ + 4.2);
          lidPivot.add(earBoss);
        });

        const pinMesh = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 21.0, 16).rotateZ(Math.PI / 2), latchPinMat);
        pinMesh.position.set(lx, 6.0, fZ + 4.2);
        lidPivot.add(pinMesh);

        const latchBarrel = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 13.2, 20).rotateZ(Math.PI / 2), latchMat);
        latchBarrel.position.set(lx, 6.0, fZ + 4.2);
        lidPivot.add(latchBarrel);

        const latchBody = new THREE.Mesh(new THREE.BoxGeometry(13.2, 15.6, 3.4), latchMat);
        latchBody.position.set(lx, -1.8, fZ + 5.3);
        lidPivot.add(latchBody);

        const latchShoulder = new THREE.Mesh(new THREE.BoxGeometry(13.2, 10.0, 2.6), latchMat);
        latchShoulder.position.set(lx, 1.0, fZ + 3.5);
        lidPivot.add(latchShoulder);

        const latchLip = new THREE.Mesh(new THREE.BoxGeometry(13.2, 2.4, 5.2), latchMat);
        latchLip.position.set(lx, -9.2, fZ + 6.2);
        lidPivot.add(latchLip);

        [1.2, -1.8, -4.8].forEach((ry) => {
          const ridge = new THREE.Mesh(new THREE.BoxGeometry(11.0, 1.0, 0.9), latchMat); // Changed boxMat to latchMat
          ridge.position.set(lx, ry, fZ + 7.1);
          lidPivot.add(ridge);
        });
      });

      // Text Inlay
      const lidTex = createCargoLidTexture(cargoText, activeCargoTextColor.hex, cargoFont, cargoBorder);
      const lidLabelPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(cargoWidth - 24, cargoLength - 24),
        new THREE.MeshStandardMaterial({
          map: lidTex,
          transparent: true,
          roughness: activeCargoTextColor.roughness ?? 0.5,
          metalness: activeCargoTextColor.metalness ?? 0.08,
          polygonOffset: true,
          polygonOffsetFactor: -1
        })
      );
      lidLabelPlane.rotation.x = -Math.PI / 2;
      lidLabelPlane.position.set(0, 12.05, lidOffsetZ);
      lidPivot.add(lidLabelPlane);

      cargoGroup.add(lidPivot);
      group.add(cargoGroup);

      if (showDimensions) {
        const wSprite = createDimensionSprite(`${cargoWidth} mm ${t('dimW')}`);
        wSprite.position.set(0, 8, cargoLength / 2 + 20);
        group.add(wSprite);

        const lSprite = createDimensionSprite(`${cargoLength} mm ${t('dimL')}`);
        lSprite.position.set(cargoWidth / 2 + 36, 8, 0);
        group.add(lSprite);

        const hSprite = createDimensionSprite(`${totalZ} mm ${t('dimH')}`);
        hSprite.position.set(-cargoWidth / 2 - 36, totalZ / 2, 0);
        group.add(hSprite);
      }
    } else if (activeTab === 'orbital') {
      // ==========================================
      // THE ORBITAL MATRIX V2.2 (KINEMATIC 3D PREVIEW)
      // ==========================================
      const plateMat = new THREE.MeshStandardMaterial({ color: activeOrbitalPlateColor.hex, roughness: 0.55 });
      const trayMat = new THREE.MeshStandardMaterial({ color: activeOrbitalTrayColor.hex, roughness: 0.5 });
      const accentMat = new THREE.MeshStandardMaterial({ color: activeOrbitalAccentColor.hex, roughness: 0.35 });

      const size = orbitalSize;
      const half = size / 2;
      const chamf = 5.0;
      const plateBotH = 10.0;
      const plateTopH = 6.0;
      const zClear = 0.35;
      const trayFloor = 6.3;
      const trayH = orbitalDepth + trayFloor;
      const trayGap = 0.4;
      const trayXY = half - trayGap / 2;
      const trayWall = 2.6;
      const knobD = size >= 150 ? 34 : 26;
      const knobH = 12;

      const zTrayBot = plateBotH + zClear;
      const zLidBot = zTrayBot + trayH + zClear;

      const makeChamferShape = (w, h, c) => {
        const s = new THREE.Shape();
        s.moveTo(-w / 2 + c, -h / 2);
        s.lineTo(w / 2 - c, -h / 2);
        s.lineTo(w / 2, -h / 2 + c);
        s.lineTo(w / 2, h / 2 - c);
        s.lineTo(w / 2 - c, h / 2);
        s.lineTo(-w / 2 + c, h / 2);
        s.lineTo(-w / 2, h / 2 - c);
        s.lineTo(-w / 2, -h / 2 + c);
        s.closePath();
        return s;
      };

      const orbitalGroup = new THREE.Group();

      // 1. Bottom Base Plate
      const botGeo = new THREE.ExtrudeGeometry(makeChamferShape(size, size, chamf), {
        depth: plateBotH,
        bevelEnabled: true,
        bevelThickness: 0.8,
        bevelSize: 0.8,
        bevelSegments: 1,
      });
      botGeo.rotateX(-Math.PI / 2);
      const botMesh = new THREE.Mesh(botGeo, plateMat);
      botMesh.position.y = 0.8;
      orbitalGroup.add(botMesh);

      // 2. Kinematic 4-Tray Swing-Out Math (Working-prototype 0-deg pressure-angle collinear cam-slot)
      const pinMargin = 7.0;
      const pivX = pinMargin;
      const pivY = half - pinMargin;
      const basePinX = half - pinMargin;
      const basePinY = half - pinMargin;
      const openRad = THREE.MathUtils.degToRad(orbitalOpenAngle);
      const ang = -openRad;

      const pxRot = pivX * Math.cos(ang) - pivY * Math.sin(ang);
      const pyRot = pivX * Math.sin(ang) + pivY * Math.cos(ang);
      const vx = basePinX - pxRot;
      const vy = basePinY - pyRot;
      const trayRot = Math.atan2(vy, vx);

      const buildSingleTray = (trayDivCount) => {
        const tGroup = new THREE.Group();
        const cx = trayGap / 2 + trayXY / 2;
        const cz = -(trayGap / 2 + trayXY / 2); // OpenSCAD +Y maps to Three.js -Z

        // Solid tray floor
        const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(trayXY, trayFloor, trayXY), trayMat);
        floorMesh.position.set(cx, trayFloor / 2, cz);
        tGroup.add(floorMesh);

        // 4 Outer Walls
        const wallH = orbitalDepth;
        const wallY = trayFloor + wallH / 2;
        const wN = new THREE.Mesh(new THREE.BoxGeometry(trayXY, wallH, trayWall), trayMat);
        wN.position.set(cx, wallY, -(trayGap / 2 + trayWall / 2));
        const wS = wN.clone();
        wS.position.set(cx, wallY, -(trayGap / 2 + trayXY - trayWall / 2));
        const wW = new THREE.Mesh(new THREE.BoxGeometry(trayWall, wallH, trayXY - trayWall * 2), trayMat);
        wW.position.set(trayGap / 2 + trayWall / 2, wallY, cz);
        const wE = wW.clone();
        wE.position.set(trayGap / 2 + trayXY - trayWall / 2, wallY, cz);
        tGroup.add(wN, wS, wW, wE);

        // Optional Internal Fused Divider (Split 2-Bin along X axis, matching OpenSCAD)
        if (orbitalSize > 100 && trayDivCount >= 2) {
          const d1 = new THREE.Mesh(new THREE.BoxGeometry(trayXY - trayWall * 2, wallH - 1.5, 1.6), trayMat);
          d1.position.set(cx, trayFloor + (wallH - 1.5) / 2, cz);
          tGroup.add(d1);
        }

        return tGroup;
      };

      [0, 90, 180, 270].forEach((deg, idx) => {
        const quadGroup = new THREE.Group();
        quadGroup.rotation.y = THREE.MathUtils.degToRad(deg);

        const pivotGroup = new THREE.Group();
        pivotGroup.position.set(pxRot, zTrayBot, -pyRot);
        pivotGroup.rotation.y = trayRot;

        const trayMesh = buildSingleTray(orbitalTrayDividers[idx] ?? orbitalDividers);
        trayMesh.position.set(-pivX, 0, pivY);
        pivotGroup.add(trayMesh);

        quadGroup.add(pivotGroup);
        orbitalGroup.add(quadGroup);
      });

      // 3. Top Lid + Recessed Tactical Frame + Optional Text + 8-Flute Knurled Knob
      const lidGroup = new THREE.Group();
      lidGroup.position.y = zLidBot;
      lidGroup.rotation.y = -openRad;

      const topGeo = new THREE.ExtrudeGeometry(makeChamferShape(size, size, chamf), {
        depth: plateTopH,
        bevelEnabled: true,
        bevelThickness: 0.8,
        bevelSize: 0.8,
        bevelSegments: 1,
      });
      topGeo.rotateX(-Math.PI / 2);
      const topMesh = new THREE.Mesh(topGeo, plateMat);
      topMesh.position.y = 0.8;
      lidGroup.add(topMesh);

      // 8-Flute Scalloped Knurled Knob (exact 2D ray-circle scalloped profile matching OpenSCAD)
      const knobR = knobD / 2;
      const fluteCenterR = knobR + 1.0;
      const fluteR = 2.75;
      const knobShape = new THREE.Shape();
      const knobSegs = 128;
      for (let i = 0; i <= knobSegs; i++) {
        const theta = (i / knobSegs) * Math.PI * 2;
        let r = knobR;
        for (let f = 0; f < 8; f++) {
          const fAng = (f * Math.PI * 2) / 8;
          const dAng = theta - fAng;
          const b = fluteCenterR * Math.cos(dAng);
          const disc = b * b - (fluteCenterR * fluteCenterR - fluteR * fluteR);
          if (disc > 0 && b > 0) {
            const hitR = b - Math.sqrt(disc);
            if (hitR < r) r = hitR;
          }
        }
        const px = Math.cos(theta) * r;
        const py = Math.sin(theta) * r;
        if (i === 0) knobShape.moveTo(px, py);
        else knobShape.lineTo(px, py);
      }
      knobShape.closePath();

      const knobGeo = new THREE.ExtrudeGeometry(knobShape, {
        depth: knobH - 1.5,
        bevelEnabled: true,
        bevelThickness: 1.5,
        bevelSize: 1.0,
        bevelSegments: 2,
      });
      knobGeo.rotateX(-Math.PI / 2);
      const knobBody = new THREE.Mesh(knobGeo, accentMat);
      knobBody.position.y = plateTopH + 1.6;
      lidGroup.add(knobBody);

      // Subtle concentric V-groove accent ring on top of knob
      const grooveRingMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(activeOrbitalAccentColor.hex).multiplyScalar(0.55),
        roughness: 0.75,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const grooveRing = new THREE.Mesh(
        new THREE.RingGeometry(knobD * 0.24, knobD * 0.28, 48),
        grooveRingMat
      );
      grooveRing.rotation.x = -Math.PI / 2;
      grooveRing.position.y = plateTopH + knobH + 1.65;
      lidGroup.add(grooveRing);

      // Optional Flush Lid Text Inlay
      if (orbitalLidText.trim() !== '') {
        const txtTex = createCargoLidTexture(orbitalLidText, activeOrbitalAccentColor.hex, orbitalLidFont, false);
        const txtPlane = new THREE.Mesh(
          new THREE.PlaneGeometry(size - 28, (size - knobD) * 0.42),
          new THREE.MeshStandardMaterial({ map: txtTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -1 })
        );
        txtPlane.rotation.x = -Math.PI / 2;
        txtPlane.position.set(0, plateTopH + 1.65, knobD / 2 + (half - knobD / 2) * 0.48);
        lidGroup.add(txtPlane);
      }

      orbitalGroup.add(lidGroup);
      group.add(orbitalGroup);

      if (showDimensions) {
        const wSprite = createDimensionSprite(`${size} × ${size} mm`);
        wSprite.position.set(0, 8, half + 24);
        group.add(wSprite);
        const hSprite = createDimensionSprite(`${orbitalTotalHeightMm} mm ${t('dimH')}`);
        hSprite.position.set(half + 32, orbitalTotalHeightMm / 2, 0);
        group.add(hSprite);
      }
    }
  }, [
    activeTab,
    tiers,
    drawersPerTier,
    tierBays,
    getBaysForTier,
    benchLidStyle,
    enableAmmoLidBorder,
    width,
    depth,
    height,
    enableLabelSlot,
    labelWidth,
    labelHeight,
    labelFont,
    labels,
    drawerDividers,
    getDividerForDrawer,
    activeCasingColor,
    activeDrawerColor,
    activeBenchLatchColor,
    explodedView,
    xrayMode,
    showDimensions,
    singleTierHeightMm,
    totalStackedHeightMm,
    isOverP1SLimit,
    cargoWidth,
    cargoLength,
    cargoHeight,
    cargoCompX,
    cargoCompY,
    activeCargoBoxColor,
    activeCargoTextColor,
    activeCargoLatchColor,
    cargoText,
    cargoFont,
    cargoBorder,
    foldAngle,
    ammoCaliber,
    ammoCols,
    ammoRows,
    activeAmmoBaseColor,
    activeAmmoLidColor,
    activeAmmoTrayColor,
    activeAmmoLatchColor,
    ammoHingeAngle,
    ammoTrayPose,
    showAmmoRounds,
    showMagnetXray,
    clampedAmmoCols,
    clampedAmmoRows,
    ammoTotalRounds,
    ammoShellX,
    ammoShellY,
    ammoShellZ,
    ammoTrayX,
    ammoTrayY,
    ammoTrayZ,
    ammoLidTitle,
    ammoLidFont,
    showAmmoRoundCount,
    currentCalSpec,
    orbitalSize,
    orbitalDepth,
    orbitalDividers,
    orbitalTrayDividers,
    orbitalLidText,
    orbitalLidFont,
    activeOrbitalPlateColor,
    activeOrbitalTrayColor,
    activeOrbitalAccentColor,
    orbitalOpenAngle,
    orbitalTotalHeightMm,
    t
  ]);

  useEffect(() => {
    drawerPivotsRef.current.forEach((item) => {
      const isIndividuallyOpen = !!openDrawersMap[item.drawerKey];
      const explodedSlide = explodedView ? 0.35 + (item.boxIndex * 0.18) : 0;
      const ratio = Math.max(swingOpenAmount, isIndividuallyOpen ? 0.92 : 0, explodedSlide);
      item.targetZ = ratio * (item.maxPull || 95);
    });
  }, [swingOpenAmount, openDrawersMap, explodedView, drawersPerTier, tierBays]);
  // ADD SUCCESS VIEW HERE
  if (isSuccessPage) {
    return (
      <div className="flex flex-col items-center justify-center h-[100dvh] w-full bg-[#0b0f19] text-[#e2e8f0] font-sans p-6 text-center">
        <div className="max-w-md w-full bg-[#111827] border border-[#38bdf8]/40 rounded-2xl p-8 shadow-2xl space-y-4">
          <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto text-2xl font-bold">
            ✓
          </div>
          <h1 className="text-xl font-black text-white uppercase tracking-wider">{t('paymentSuccessTitle')}</h1>
          <p className="text-xs text-[#94a3b8] leading-relaxed">
            {t('paymentSuccessBody')}
          </p>
          <a
            href="/"
            className="block w-full py-2.5 rounded-lg bg-[#38bdf8] text-[#0b0f19] font-bold text-xs uppercase tracking-wider hover:bg-[#7dd3fc] transition-all"
          >
            {t('createAnotherMatrix')}
          </a>
        </div>
      </div>
    );
  }

  // YOUR EXISTING MAIN RETURN STAYS HERE

  return (
    <div className="flex flex-col-reverse md:flex-row h-[100dvh] w-full overflow-hidden bg-[#0b0f19] text-[#e2e8f0] font-sans select-none">
      <style>{`
        .box-studio-slider {
          -webkit-appearance: none;
          appearance: none;
          height: 6px;
          background: #334155;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
        }
        .box-studio-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 16px;
          height: 16px;
          border-radius: 9999px;
          background: #f43f5e;
          border: 2.5px solid #ffffff;
          cursor: pointer;
        }
      `}</style>

      {/* ADMIN ORDER RECALL & CHANNEL SWITCHER MODAL */}
      {adminMode && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-[#38bdf8]/40 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#1e293b] pb-3">
              <div className="flex items-center gap-2 text-[#38bdf8] font-bold text-sm">
                <Lock size={16} />
                <span>{adminUnlocked ? 'Admin Control Center' : 'Admin Security Gate'}</span>
              </div>
              <button onClick={() => setAdminMode(false)} className="text-[#94a3b8] hover:text-white text-sm font-bold">
                ✕
              </button>
            </div>

            {!adminUnlocked ? (
              <div className="space-y-3 text-center py-2">
                <p className="text-xs text-[#94a3b8]">
                  Sign in with an authorized administrator Google account to unlock customer order lookup and OpenSCAD exports:
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const provider = new GoogleAuthProvider();
                      const result = await signInWithPopup(auth, provider);
                      const email = result.user.email;

                      // PUT YOUR EXACT ADMIN GMAIL ADDRESS HERE:
                      const AUTHORIZED_ADMINS = ['info@glitchygrizzly.com', 'info@field-matrix.ca'];

                      if (AUTHORIZED_ADMINS.includes(email)) {
                        setAdminUnlocked(true);
                        setStatusBanner({ type: 'success', text: `Welcome Admin (${email})` });
                      } else {
                        alert(`Access Denied: ${email} is not authorized as an admin.`);
                        await auth.signOut();
                      }
                    } catch (err) {
                      console.error("Google Admin Auth Error:", err);
                      alert(`Admin Sign-In Error (${err.code || 'Error'}): ${err.message}`);
                    }
                  }}
                  className="w-full py-2.5 rounded-lg bg-white text-slate-900 font-bold text-xs flex items-center justify-center gap-2 hover:bg-slate-100 transition-all shadow cursor-pointer"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  Sign in with Google (Admin)
                </button>
                {isLocalDevHost && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminUnlocked(true);
                      setStatusBanner({ type: 'success', text: 'Local Dev Admin Unlocked (localhost)' });
                    }}
                    className="w-full py-2.5 rounded-lg bg-amber-500/20 border border-amber-400/60 text-amber-200 font-bold text-xs flex items-center justify-center gap-2 hover:bg-amber-500/30 transition-all cursor-pointer"
                  >
                    <Unlock size={14} />
                    Dev Admin Bypass (Localhost Only)
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {/* CHANNEL MODE PREVIEW SWITCHER */}
                <div className="p-3 rounded-lg bg-[#0b0f19] border border-[#1e293b] space-y-2">
                  <div className="text-[11px] font-bold text-[#38bdf8] uppercase tracking-wider">
                    Storefront Funnel Mode Preview
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleChannelMode(true)}
                      className={`py-1.5 px-2 rounded text-xs font-bold border transition-all ${isEtsyMode
                        ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]'
                        : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8]'
                        }`}
                    >
                      Etsy Preset Mode (?source=etsy)
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleChannelMode(false)}
                      className={`py-1.5 px-2 rounded text-xs font-bold border transition-all ${!isEtsyMode
                        ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                        : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8]'
                        }`}
                    >
                      Direct Custom Mode (Square)
                    </button>
                  </div>

                  {isEtsyMode && (
                    <div className="pt-2 border-t border-[#1e293b] space-y-2">
                      <div className="text-[10px] font-bold text-[#fda4af] uppercase tracking-wider">
                        Etsy Buyer View Simulator (Locked Links)
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { label: 'All Tabs', slug: null },
                          { label: '/bench', slug: 'bench' },
                          { label: '/cargo', slug: 'cargo' },
                          { label: '/orbital', slug: 'orbital' },
                        ].map((item) => {
                          const isSelected = lockedProductSlug === item.slug && !lockedAmmoCategory;
                          return (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => {
                                setLockedProductSlug(item.slug);
                                setLockedAmmoCategory(null);
                                if (item.slug) setActiveTab(item.slug);
                              }}
                              className={`py-1 px-1.5 rounded text-[10px] font-bold border transition-all ${isSelected
                                ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]'
                                : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[9px] text-[#94a3b8] uppercase tracking-wider">
                        Ammo Category Locks (/ammo?cal=…)
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[
                          { label: 'Rimfire', cat: 'Rimfire', calId: '22lr' },
                          { label: 'Pistol', cat: 'Pistol', calId: '9mm' },
                          { label: 'Rifle', cat: 'Rifle', calId: '308win' },
                          { label: 'Shotgun', cat: 'Shotgun', calId: '12ga' },
                        ].map((item) => {
                          const isSelected = lockedProductSlug === 'ammo' && lockedAmmoCategory === item.cat;
                          return (
                            <button
                              key={item.cat}
                              type="button"
                              onClick={() => {
                                setActiveTab('ammo');
                                setLockedProductSlug('ammo');
                                setLockedAmmoCategory(item.cat);
                                handleSelectAmmoCaliber(item.calId);
                              }}
                              className={`py-1 px-1.5 rounded text-[10px] font-bold border transition-all ${isSelected
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* FILAMENT STOCK MANAGER (3-STATE LIVE FIRESTORE CONTROL) */}
                <div className="p-3 rounded-lg bg-[#0b0f19] border border-[#1e293b] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#38bdf8] uppercase tracking-wider">
                      Filament Stock (Click to Cycle)
                    </span>
                    <div className="flex items-center gap-2 text-[9px] text-[#94a3b8]">
                      <span className="text-emerald-400">● In Stock</span>
                      <span className="text-amber-400">● Backorder</span>
                      <span className="text-rose-400">✕ Sold Out</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {BAMBU_PETG_COLORS.map((col) => {
                      const st = filamentStock[col.id] || 'in_stock';
                      return (
                        <button
                          key={`adm_stk_${col.id}`}
                          type="button"
                          onClick={() => cycleFilamentStock(col.id)}
                          className={`px-2 py-1 rounded border text-[10px] font-semibold flex items-center justify-between gap-1 transition-all ${st === 'sold_out'
                            ? 'bg-rose-950/60 border-rose-500/70 text-rose-200'
                            : st === 'backorder'
                              ? 'bg-amber-950/60 border-amber-500/70 text-amber-200'
                              : 'bg-[#151e31] border-[#1e293b] text-[#cbd5e1] hover:border-slate-500'
                            }`}
                        >
                          <span className="flex items-center gap-1.5 truncate">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                              style={{ backgroundColor: col.hex }}
                            />
                            <span className="truncate">{col.name}</span>
                          </span>
                          <span className="text-[9px] font-mono shrink-0">
                            {st === 'sold_out' ? 'OUT' : st === 'backorder' ? 'BO' : 'OK'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={backorderEta}
                      onChange={(e) => setBackorderEta(e.target.value)}
                      placeholder="3–5 business days"
                      className="flex-1 bg-[#111827] border border-[#1e293b] rounded px-2.5 py-1.5 text-[11px] text-white"
                      title="Backorder ETA shown to customers"
                    />
                    <button
                      type="button"
                      disabled={stockSaving}
                      onClick={handleSaveFilamentStock}
                      className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold shrink-0"
                    >
                      {stockSaving ? 'Saving...' : 'Save Stock'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-[#94a3b8]">
                    Recall Customer Design Code (<span className="text-white font-mono">BENCH-XXXXXX</span> or <span className="text-white font-mono">CARGO-XXXXXX</span>):
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={recallCode}
                      onChange={(e) => setRecallCode(e.target.value)}
                      placeholder="CARGO-XXXXXX"
                      className="flex-1 bg-[#0b0f19] border border-[#1e293b] rounded-lg px-3 py-2 text-sm font-mono text-white uppercase"
                    />
                    <button
                      onClick={handleAdminRecall}
                      className="px-4 py-2 rounded-lg bg-[#38bdf8] text-[#0b0f19] font-bold text-xs hover:bg-[#7dd3fc]"
                    >
                      Load Order
                    </button>
                  </div>
                </div>

                <div className="pt-2 border-t border-[#1e293b] flex justify-between items-center">
                  <span className="text-[11px] text-emerald-400 font-semibold">✓ Admin .SCAD Unlocked</span>
                  <button
                    onClick={() => {
                      setAdminMode(false);
                      setModalTab('scad');
                      setShowModal(true);
                    }}
                    className="px-3 py-1.5 rounded bg-[#f43f5e] text-white text-xs font-bold"
                  >
                    Open .SCAD Generator
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SPEC SHEET & ADMIN-ONLY OPENSCAD GENERATOR MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111827] border border-[#1e293b] rounded-xl max-w-2xl w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-5 py-3.5 bg-[#0f172a] border-b border-[#1e293b] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#38bdf8] uppercase tracking-wider flex items-center gap-2">
                  <span>
                    {currentProductMeta.name} • Code: <span className="text-white">{designCode}</span>
                  </span>
                  {adminUnlocked && (
                    <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/50 text-[10px] text-emerald-300">
                      ADMIN UNLOCKED
                    </span>
                  )}
                </h3>
                <p className="text-[11px] text-[#94a3b8]">
                  {isEtsyMode
                    ? `${t('modalEtsySubPrefix')} "${activeTab === 'bench'
                      ? sizePreset
                      : activeTab === 'ammo'
                        ? `${ammoTotalRounds} ${t('rdsLabel')} (${currentCalSpec.short})`
                        : activeTab === 'orbital'
                          ? orbitalTierName
                          : cargoPreset
                    }" ${t('modalEtsySubSuffix')}`
                    : t('modalDirectSub')}
                </p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-[#94a3b8] hover:text-white text-sm font-bold px-2">
                ✕
              </button>
            </div>

            {adminUnlocked && currentProductMeta.hasOpenScadGenerator && (
              <div className="px-5 pt-3 bg-[#111827] flex flex-wrap items-center justify-between gap-2 border-b border-[#1e293b]">
                <div className="flex gap-2">
                  <button
                    onClick={() => setModalTab('spec')}
                    className={`pb-2 px-3 text-xs font-bold border-b-2 transition-colors ${modalTab === 'spec' ? 'border-[#38bdf8] text-[#38bdf8]' : 'border-transparent text-[#94a3b8]'
                      }`}
                  >
                    {lang === 'fr' ? 'Résumé de configuration' : 'Customer Spec Summary'}
                  </button>
                  <button
                    onClick={() => setModalTab('scad')}
                    className={`pb-2 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-colors ${modalTab === 'scad' ? 'border-[#f43f5e] text-[#fecdd3]' : 'border-transparent text-[#94a3b8]'
                      }`}
                  >
                    <Code size={13} /> Admin OpenSCAD (.scad)
                  </button>
                </div>

                {modalTab === 'scad' && (
                  <div className="flex items-center gap-1 pb-2 flex-wrap">
                    <span className="text-[10px] text-[#94a3b8] mr-1">Export Part:</span>
                    {(activeTab === 'ammo'
                      ? [
                        { id: 'full', label: 'All Parts Laid Out' },
                        { id: 'base_only', label: 'Base Shell' },
                        { id: 'lid_only', label: 'Vault Lid (Print Upside-Down)' },
                        { id: 'text_only', label: 'Lid Inlay (Text & Border)' },
                        { id: 'tray_only', label: 'Standing Tray' },
                        { id: 'handle_only', label: 'T-Handle (Flat)' },
                        { id: 'latch_only', label: 'Cam Latches (Flat)' },
                        { id: 'tpu_pad', label: 'TPU Rattle Pad (5.5mm)' }
                      ]
                      : activeTab === 'bench'
                        ? [
                          { id: 'full', label: 'Entire Model (Multi-Color)' },
                          { id: 'shell_only', label: 'Tier Shell (.scad)' },
                          { id: 'drawer_only', label: 'Drawer + Grid (.scad)' },
                          { id: 'lid_only', label: `Top Lid (Style ${benchLidStyle})` },
                          { id: 'latch_only', label: 'Cam-Latch (.scad)' },
                          { id: 'label_only', label: 'Slide-In Labels (.scad)' }
                        ]
                        : [
                          { id: 'full', label: 'Full 3MF' },
                          { id: 'box_only', label: 'Base Only' },
                          { id: 'lid_only', label: 'Lid Only' },
                          { id: 'text_only', label: 'Inlay Only' },
                          { id: 'latch_only', label: 'Latches Only' }
                        ]
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setScadExportMode(m.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${scadExportMode === m.id
                          ? 'bg-[#f43f5e] text-white'
                          : 'bg-[#151e31] text-[#94a3b8] hover:text-white border border-[#1e293b]'
                          }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {adminUnlocked && currentProductMeta.hasOpenScadGenerator && modalTab === 'scad' && (
              <div className="px-5 py-3 min-h-[44px] flex-shrink-0 bg-[#090d16] border-b border-[#1e293b] text-[11px] font-mono text-[#38bdf8] break-all leading-relaxed">
                Save Filename:{' '}
                <span className="text-white">
                  {activeTab === 'ammo'
                    ? getAmmoScadFilename(scadExportMode)
                    : activeTab === 'bench'
                      ? getBenchScadFilename(scadExportMode)
                      : activeTab === 'orbital' ? getOrbitalScadFilename(scadExportMode)
                        : getCargoScadFilename(scadExportMode)}
                </span>
              </div>
            )}

            <div className="p-4 overflow-y-auto flex-1 bg-[#0b0f19] m-4 rounded-lg border border-[#1e293b]">
              {adminUnlocked && currentProductMeta.hasOpenScadGenerator && modalTab === 'scad' ? (
                <pre className="text-xs font-mono text-[#e2e8f0] whitespace-pre-wrap leading-relaxed">
                  {activeTab === 'ammo'
                    ? generateAmmoMatrixScad(scadExportMode)
                    : activeTab === 'bench'
                      ? generateBenchV2ScadFromApp(scadExportMode)
                      : activeTab === 'orbital'
                        ? generateOrbitalScadFromApp(scadExportMode)
                        : generateScadCode(scadExportMode)}
                </pre>
              ) : isEtsyMode || adminUnlocked ? (
                <pre className="text-xs font-mono text-[#e2e8f0] whitespace-pre-wrap leading-relaxed">
                  {generateSpecSheet()}
                </pre>
              ) : (() => {
                const toIn = (mm) => (mm / 25.4).toFixed(1);
                const dims =
                  activeTab === 'bench'
                    ? { w: width, d: depth, h: totalStackedHeightMm }
                    : activeTab === 'ammo'
                      ? { w: ammoShellX, d: ammoShellY, h: ammoShellZ }
                      : activeTab === 'orbital' ? { w: orbitalSize, d: orbitalSize, h: orbitalTotalHeightMm }
                        : { w: cargoWidth, d: cargoLength, h: cargoHeight * 2 };

                const lidStyleNames = {
                  0: t('lidName0'),
                  1: t('lidName1'),
                  2: t('lidName2'),
                  3: t('lidName3'),
                };

                const colorChips =
                  activeTab === 'bench'
                    ? [
                      { label: t('partShellsLid'), color: activeCasingColor },
                      ...(tiers > 0 ? [{ label: t('partDrawers'), color: activeDrawerColor }] : []),
                      { label: t('partAccents'), color: activeBenchLatchColor },
                    ]
                    : activeTab === 'ammo'
                      ? [
                        { label: t('partBaseShell'), color: activeAmmoBaseColor },
                        { label: t('partVaultLid'), color: activeAmmoLidColor },
                        { label: t('partAmmoTray'), color: activeAmmoTrayColor },
                        { label: t('partLatchesInlay'), color: activeAmmoLatchColor },
                      ]
                      : activeTab === 'orbital'
                        ? [
                          { label: t('partPlates'), color: activeOrbitalPlateColor },
                          { label: t('part4Trays'), color: activeOrbitalTrayColor },
                          { label: t('partKnobInlay'), color: activeOrbitalAccentColor },
                        ]
                        : [
                          { label: t('partBody'), color: activeCargoBoxColor },
                          { label: t('partLidInlay'), color: activeCargoTextColor },
                          { label: t('partLatches'), color: activeCargoLatchColor },
                        ];

                return (
                  <div className="space-y-4 text-xs text-[#e2e8f0]">
                    {/* Top Summary Banner */}
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1e293b]">
                      <div>
                        <div className="text-sm font-black text-white uppercase tracking-wide">
                          {currentProductMeta.name}
                        </div>
                        <div className="text-[11px] text-[#94a3b8] mt-0.5">
                          {activeTab === 'bench'
                            ? tiers === 0
                              ? `${t('standaloneLid')} • ${lidStyleNames[benchLidStyle]}`
                              : `${sizePreset} • ${tiers} ${tiers === 1 ? t('tierSingular') : t('tierPlural')} (${totalBenchDrawers} ${t('drawersWord')})`
                            : activeTab === 'ammo'
                              ? `${currentCalSpec.name} • ${ammoTotalRounds} ${t('roundsWord')} (${clampedAmmoCols}×${clampedAmmoRows})`
                              : activeTab === 'orbital'
                                ? `${orbitalTierName} • ${t('trays4')} (${orbitalDepth} mm)`
                                : `${cargoPreset} ${t('caseWord')} • ${t('gridWord')} ${cargoCompX}×${cargoCompY} (${cargoCompX * cargoCompY} ${t('compartmentsWord')})`}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        {isEtsyMode ? (
                          <div className="inline-block px-2.5 py-0.5 rounded bg-[#3b1526] border border-[#f43f5e]/60 text-xs font-bold text-[#fecdd3]">
                            Etsy:{' '}
                            {activeTab === 'bench'
                              ? tiers === 0
                                ? t('lidOnly')
                                : benchLidStyle === 0
                                  ? `${t('addonShort')} ${height}mm`
                                  : sizePreset
                              : activeTab === 'ammo'
                                ? `${ammoTotalRounds} ${t('rdsLabel')}`
                                : activeTab === 'orbital'
                                  ? orbitalTierName
                                  : cargoPreset}
                          </div>
                        ) : (
                          <div className="text-lg font-black text-[#38bdf8]">
                            ${calculatePrice().toFixed(2)}
                          </div>
                        )}
                        <div className="text-[10px] font-mono text-[#64748b] mt-0.5">
                          Ref: {designCode}
                        </div>
                      </div>
                    </div>

                    {/* Dimensions & Specs Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-lg bg-[#111827] border border-[#1e293b]">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8] mb-1">
                          {t('assembledDimensions')}
                        </div>
                        <div className="font-mono font-bold text-white">
                          {dims.w} × {dims.d} × {dims.h} mm
                        </div>
                        <div className="text-[11px] text-[#94a3b8] mt-0.5">
                          {toIn(dims.w)}{t('inchUnit')} {t('dimW')} × {toIn(dims.d)}{t('inchUnit')} {t('dimD')} × {toIn(dims.h)}{t('inchUnit')} {t('dimH')}
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-[#111827] border border-[#1e293b]">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8] mb-1">
                          {t('buildDetails')}
                        </div>
                        {activeTab === 'bench' ? (
                          <div className="space-y-0.5 text-[11px] text-[#cbd5e1]">
                            <div>{t('topLidLabel')} <span className="text-white font-semibold">{lidStyleNames[benchLidStyle]}</span></div>
                            <div>{t('labelsColon')} <span className="text-white font-semibold">{enableLabelSlot && tiers > 0 ? t('slideInEmbossed') : t('noneWord')}</span></div>
                          </div>
                        ) : activeTab === 'ammo' ? (
                          <div className="space-y-0.5 text-[11px] text-[#cbd5e1]">
                            <div>{t('lidTextColon')} <span className="text-white font-semibold">{ammoLidTitle.trim() || `(${t('noneWord')})`}</span></div>
                            <div>{t('roundCountColon')} <span className="text-white font-semibold">{showAmmoRoundCount ? `${ammoTotalRounds} ${t('rdsShort')}` : t('hiddenWord')}</span></div>
                          </div>
                        ) : activeTab === 'orbital' ? (
                          <div className="space-y-0.5 text-[11px] text-[#cbd5e1]">
                            <div>{t('lidTextColon')} <span className="text-white font-semibold">{orbitalLidText.trim() || `(${t('noneWord')})`}</span></div>
                            <div>
                              {t('orbitalDividersTitle').replace('2. ', '')}:{' '}
                              <span className="text-white font-semibold">
                                {orbitalHasMixedDividers
                                  ? `${orbitalSplitCount}/4 ${lang === 'fr' ? 'Divisés' : 'Split'}`
                                  : orbitalSplitCount === 4
                                    ? t('split2Bin')
                                    : t('open1Bin')}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-0.5 text-[11px] text-[#cbd5e1]">
                            <div>{t('lidTextColon')} <span className="text-white font-semibold">{cargoText.trim() || `(${t('noneWord')})`}</span></div>
                            <div>{t('borderInlayColon')} <span className="text-white font-semibold">{cargoBorder ? t('yesWord') : t('noWord')}</span></div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* PETG Color Palette Summary */}
                    <div className="p-3 rounded-lg bg-[#111827] border border-[#1e293b]">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8] mb-2">
                        {t('selectedPetgColors')}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {colorChips.map((chip) => {
                          const isBo = chip.color && filamentStock[chip.color.id] === 'backorder';
                          return (
                            <div
                              key={chip.label}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-[#0b0f19] border ${isBo ? 'border-amber-500/60' : 'border-[#1e293b]'}`}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                                style={{ backgroundColor: chip.color?.hex }}
                              />
                              <div>
                                <div className="text-[9px] text-[#94a3b8] leading-none">{chip.label}</div>
                                <div className="text-[11px] font-semibold text-white leading-tight mt-0.5 flex items-center gap-1">
                                  {colorName(chip.color)}
                                  {isBo && (
                                    <span className="text-[9px] font-mono px-1 rounded bg-amber-500/20 text-amber-300">
                                      {lang === 'fr' ? 'En cmd' : 'Restocking'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {getActiveBackorderedColors().length > 0 && (
                        <div className="mt-2.5 px-2.5 py-1.5 rounded-md bg-amber-500/10 border border-amber-500/40 text-[11px] text-amber-200">
                          <span className="font-bold text-amber-300">
                            {lang === 'fr' ? '⏳ Délai de réapprovisionnement :' : '⏳ Restocking Lead Time:'}
                          </span>{' '}
                          {getActiveBackorderedColors().map((c) => colorName(c)).join(', ')}{' '}
                          {lang === 'fr'
                            ? `est présentement en commande — prévoir ~${backorderEta} supplémentaires avant l'expédition.`
                            : `is currently on order — please allow ~${backorderEta} extra before shipping.`}
                        </div>
                      )}
                    </div>

                    {/* Bench Drawer Labels & Grids Quick-Check */}
                    {activeTab === 'bench' && tiers > 0 && (
                      <div className="p-3 rounded-lg bg-[#111827] border border-[#1e293b]">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8] mb-2">
                          {t('drawerGridsLabels')}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {Array.from({ length: tiers }).map((_, tRev) => {
                            const tierIdx = tiers - 1 - tRev;
                            const tBays = getBaysForTier(tierIdx);
                            return Array.from({ length: tBays }).map((__, b) => {
                              const key = `tier_${tierIdx}_box_${b}`;
                              const div = getDividerForDrawer(tierIdx, b);
                              const lbl = enableLabelSlot ? (labels[key] || '').trim() : '';
                              return (
                                <div
                                  key={key}
                                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#0b0f19] border border-[#1e293b] text-[11px]"
                                >
                                  <span className="text-[#94a3b8]">
                                    T{tierIdx + 1}·B{b + 1}:{' '}
                                    <span className="text-white font-semibold">
                                      {lbl || t('blankWord')}
                                    </span>
                                  </span>
                                  <span className="font-mono text-[10px] text-[#38bdf8]">
                                    {div.h}×{div.v}
                                  </span>
                                </div>
                              );
                            });
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="px-5 py-3.5 bg-[#0f172a] border-t border-[#1e293b] flex flex-wrap items-center justify-between gap-2">
              {adminUnlocked && currentProductMeta.hasOpenScadGenerator && modalTab === 'scad' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      safeCopyText(
                        activeTab === 'ammo'
                          ? generateAmmoMatrixScad(scadExportMode)
                          : activeTab === 'bench'
                            ? generateBenchV2ScadFromApp(scadExportMode)
                            : activeTab === 'orbital'
                              ? generateOrbitalScadFromApp(scadExportMode)
                              : generateScadCode(scadExportMode)
                      );
                      setScadCopied(true);
                      setTimeout(() => setScadCopied(false), 2000);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#1e293b] hover:bg-[#334155] text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    {scadCopied ? <CheckCircle size={14} className="text-emerald-400" /> : <Copy size={14} />}
                    {scadCopied ? 'Copied .SCAD!' : 'Copy .SCAD Code'}
                  </button>
                  <button
                    onClick={handleDownloadScad}
                    className="px-3.5 py-2 rounded-lg bg-[#38bdf8] text-[#0b0f19] font-bold text-xs flex items-center gap-1.5"
                  >
                    <Download size={14} /> Download {scadExportMode.toUpperCase()} .SCAD
                  </button>
                </div>
              ) : isEtsyMode || adminUnlocked ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => {
                      safeCopyText(designCode);
                      saveDesignToFirestore(designCode);
                      setCodeCopied(true);
                      setTimeout(() => setCodeCopied(false), 2500);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#38bdf8]/15 border border-[#38bdf8]/50 hover:bg-[#38bdf8]/25 text-[#38bdf8] font-bold text-xs flex items-center gap-1.5"
                  >
                    {codeCopied ? <CheckCircle size={15} className="text-emerald-400" /> : <Copy size={15} />}
                    {codeCopied ? `${t('copiedCode')} (${designCode})!` : `${t('copyCode')}: ${designCode}`}
                  </button>
                  <button
                    onClick={() => {
                      safeCopyText(generateSpecSheet());
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-[#1e293b] hover:bg-[#334155] text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    {copied ? <CheckCircle size={15} className="text-emerald-400" /> : <Copy size={15} />}
                    {copied ? t('copiedSpec') : t('copySpec')}
                  </button>
                </div>

              ) : null}

              {isEtsyMode ? (
                <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
                  <a
                    href={
                      activeTab === 'ammo'
                        ? (currentProductMeta.etsyUrlsByCategory?.[currentCalSpec?.category] || currentProductMeta.etsyUrl)
                        : currentProductMeta.etsyUrl
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleCheckoutActionClick}
                    className="px-5 py-2 rounded-lg bg-[#f43f5e] hover:bg-[#fb7185] text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    {codeCopied
                      ? `${t('codeCopiedSelectOnEtsy')} "${activeTab === 'bench'
                        ? sizePreset
                        : activeTab === 'ammo'
                          ? `${ammoTotalRounds} Rds (${currentCalSpec.short})`
                          : activeTab === 'orbital'
                            ? orbitalTierName
                            : cargoPreset
                      }" ${t('onEtsy')}`
                      : `${t('copyAndFinishEtsy')} (${activeTab === 'bench'
                        ? sizePreset
                        : activeTab === 'ammo'
                          ? `${ammoTotalRounds} Rds`
                          : activeTab === 'orbital'
                            ? orbitalTierName
                            : cargoPreset
                      })`}{' '}
                    <ExternalLink size={14} />
                  </a>

                  {/* Etsy Multi-Item Helper Hint */}
                  <div className="flex items-start gap-2 w-full text-xs text-slate-400 bg-slate-800/50 p-2.5 rounded-lg border border-slate-700/50">
                    <span className="text-blue-400 text-sm leading-none">💡</span>
                    <p>
                      <strong className="text-slate-300">{t('etsyMultiTitle')}</strong><br />
                      {t('etsyMultiBody')}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
                  {/* Direct Shipping Notice (Matches Square createCheckoutLink exactly) */}
                  {(() => {
                    const qtyForShipping = cart.length > 0 ? cart.reduce((s, it) => s + (it.quantity || 1), 0) : 1;
                    const shippingTotal = (13.95 + Math.max(0, qtyForShipping - 1) * 3.50).toFixed(2);
                    return (
                      <div className="flex items-center justify-between gap-3 w-full px-3 py-1.5 rounded-lg bg-[#0b1120] border border-[#1e293b] text-[11px] text-[#cbd5e1]">
                        <span className="text-[#94a3b8]">
                          {lang === 'fr'
                            ? 'Livraison Canada (Provinces seulement) :'
                            : 'Canada Shipping (Provinces Only):'}
                        </span>
                        <span className="font-mono font-bold text-[#38bdf8] shrink-0">
                          {lang === 'fr'
                            ? `${shippingTotal.replace('.', ',')} $ CAD (+3,50 $/supp.)`
                            : `$${shippingTotal} CAD (+$3.50/extra)`}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Mini Cart Summary Pills (shows when 1 or more items are in the cart) */}
                  {cart.length > 0 && (
                    <div className="flex flex-wrap items-center justify-end gap-1.5 bg-slate-900/90 border border-slate-700 px-3 py-1.5 rounded-lg text-xs text-slate-200 shadow-md">
                      <span className="font-semibold text-slate-400 mr-1">{t('cartColon')}</span>
                      {cart.map((item) => (
                        <div
                          key={item.designCode}
                          className="flex items-center gap-1.5 bg-slate-800 border border-slate-600 px-2 py-0.5 rounded text-[11px]"
                        >
                          <span className="font-mono text-emerald-400">{item.designCode}</span>
                          <span className="text-slate-400">(${item.price.toFixed(2)})</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(item.designCode, -1)}
                            className="px-1.5 hover:bg-slate-700 rounded text-slate-300 font-bold"
                            title={t('decreaseQty')}
                          >
                            -
                          </button>
                          <span className="font-bold text-white">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateCartQty(item.designCode, 1)}
                            className="px-1.5 hover:bg-slate-700 rounded text-slate-300 font-bold"
                            title={t('increaseQty')}
                          >
                            +
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Action Buttons: Add to Cart + Checkout */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddToCart}
                      className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow"
                    >
                      {t('addCurrentBuild')} (${calculatePrice().toFixed(2)})
                    </button>

                    <button
                      type="button"
                      disabled={isCheckingOut}
                      onClick={handleCheckoutActionClick}
                      className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold flex items-center gap-2 transition-all shadow-lg"
                    >
                      {isCheckingOut
                        ? t('redirectingSquare')
                        : cart.length > 0
                          ? `${t('checkoutCart')} (${cart.reduce((s, i) => s + i.quantity, 0)} ${cart.reduce((s, i) => s + i.quantity, 0) === 1 ? t('item') : t('items')} — $${cart
                            .reduce((s, i) => s + i.price * i.quantity, 0)
                            .toFixed(2)})`
                          : `${t('buyCurrentBuild')} ($${calculatePrice().toFixed(2)})`}{' '}
                      <ExternalLink size={14} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LEFT SIDEBAR CONTROLS */}
      <aside className="w-full md:w-[390px] lg:w-[400px] shrink-0 h-[56dvh] md:h-full min-h-0 bg-[#111827] border-t md:border-t-0 md:border-r border-[#1e293b] flex flex-col z-20 shadow-2xl">
        <div className="px-4 py-3 border-b border-[#1e293b] bg-[#0f172a]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* Cube icon for 5-click admin unlock */}
              <div
                onClick={handleLogoSecretClick}
                className="w-8 h-8 rounded-lg bg-[#38bdf8]/15 border border-[#38bdf8]/40 flex items-center justify-center text-[#38bdf8] cursor-pointer"
              >
                <Package size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-black tracking-wider text-sm text-white uppercase">
                    Field Matrix 3D
                  </span>
                  {isEtsyMode && (
                    <span className="px-1.5 py-0.5 rounded bg-[#3b1526] border border-[#f43f5e]/50 text-[9px] font-bold text-[#fecdd3] uppercase">
                      {t('etsyBadge')}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#38bdf8] font-medium">
                  <a
                    href="https://www.field-matrix.ca"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline"
                  >
                    Field Matrix
                  </a>{' '}
                  • <span className="text-[#94a3b8]">{t('tagline')}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* EN | FR Language Toggle */}
              <div className="inline-flex rounded-lg bg-[#090d16] border border-[#1e293b] p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => toggleLang('en')}
                  className={`px-1.5 py-1 rounded transition-colors ${lang === 'en' ? 'bg-[#38bdf8] text-[#0b0f19]' : 'text-[#94a3b8] hover:text-white'}`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => toggleLang('fr')}
                  className={`px-1.5 py-1 rounded transition-colors ${lang === 'fr' ? 'bg-[#38bdf8] text-[#0b0f19]' : 'text-[#94a3b8] hover:text-white'}`}
                >
                  FR
                </button>
              </div>

              {adminUnlocked && (
                <button
                  onClick={() => setAdminMode(true)}
                  className="px-2.5 py-1.5 bg-slate-800 text-amber-400 rounded-lg shadow hover:bg-slate-700 transition border border-amber-500/40 flex items-center gap-1 text-xs font-medium"
                >
                  <span>🔑</span>
                  <span>Admin</span>
                </button>
              )}
            </div>
          </div>

          {/* DYNAMIC PRODUCT CATALOG SELECTOR */}
          {!lockedProductSlug && (
            <div className="grid grid-cols-2 gap-1.5 bg-[#090d16] p-1 rounded-lg border border-[#1e293b] mt-2.5">
              {Object.values(PRODUCT_CATALOG).map((prod) => (
                <button
                  key={prod.id}
                  onClick={() => setActiveTab(prod.id)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-semibold whitespace-nowrap transition-all ${activeTab === prod.id
                    ? 'bg-[#1e293b] text-[#38bdf8] border border-[#38bdf8]/40'
                    : 'text-[#94a3b8] hover:text-white'
                    }`}
                >
                  {prod.id === 'bench' ? (
                    <Sliders size={13} />
                  ) : prod.id === 'ammo' ? (
                    <Shield size={13} className="text-amber-400" />
                  ) : prod.id === 'orbital' ? (
                    <Disc size={13} className="text-emerald-400" />
                  ) : (
                    <Box size={13} />
                  )}{' '}
                  {prod.name.replace('The ', '')}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5 custom-scrollbar">
          {activeTab === 'bench' ? (
            <>
              {/* 4 BENCH MATRIX PRESET SIZES */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#94a3b8] px-0.5">
                  <span className="font-bold uppercase tracking-wider text-[#38bdf8]">
                    {isEtsyMode ? t('selectEtsyTier') : t('presetStartingSizes')}
                  </span>
                  <span className="text-[#fecdd3] font-semibold">
                    {BENCH_PRESETS[sizePreset] ? t(`benchPreset${sizePreset}`) : t('customBuild')}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {Object.keys(BENCH_PRESETS).map((presetKey) => (
                    <button
                      key={presetKey}
                      onClick={() => applyBenchPreset(presetKey)}
                      className={`py-1.5 px-1 rounded-lg border text-xs font-bold transition-all ${sizePreset === presetKey
                        ? 'bg-[#3b1526] border-[#f43f5e]/80 text-[#fecdd3] shadow'
                        : 'bg-[#0f172a] border-[#1e293b] text-[#94a3b8] hover:text-white'
                        }`}
                    >
                      {presetKey}
                    </button>
                  ))}
                </div>
              </div>

              {/* V2 CONFIGURATION: LID STYLE, COLUMNS, TIER HEIGHT */}
              <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl">
                <button
                  onClick={() => toggleSection('config')}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-bold tracking-widest uppercase text-[#38bdf8] border-b border-[#1e293b]"
                >
                  <span className="flex items-center gap-1.5">
                    <Sliders size={13} /> {t('benchArch')}
                  </span>
                  {openSections.config ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {openSections.config && (
                  <div className="p-3.5 space-y-3.5">
                    {/* 1. BUILD MODE SELECTOR (VISIBLE IN BOTH ETSY & DIRECT MODES!) */}
                    <div>
                      <div className="text-xs font-semibold mb-1.5 text-[#38bdf8]">
                        {t('selectBuildType')}
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          {
                            id: 'stack',
                            label: t('fullStack'),
                            active: tiers > 0 && benchLidStyle > 0,
                            onClick: () => {
                              if (tiers === 0) setTiers(BENCH_PRESETS[sizePreset]?.tiers || 2);
                              if (benchLidStyle === 0) setBenchLidStyle(BENCH_PRESETS[sizePreset]?.lidStyle || 2);
                            }
                          },
                          {
                            id: 'addon',
                            label: t('addonTier'),
                            active: tiers > 0 && benchLidStyle === 0,
                            onClick: () => {
                              setSizePreset('AddOn');
                              setTiers(1);
                              setBenchLidStyle(0); // No Lid needed for expansion tiers!
                            }
                          },
                          {
                            id: 'lidonly',
                            label: t('lidOnly'),
                            active: tiers === 0,
                            onClick: () => {
                              setSizePreset('LidOnly');
                              setTiers(0);
                              if (benchLidStyle === 0) setBenchLidStyle(3);
                            }
                          }
                        ].map((mode) => (
                          <button
                            key={mode.id}
                            type="button"
                            onClick={mode.onClick}
                            className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-all ${mode.active
                              ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3] shadow'
                              : 'bg-[#090d16] border-[#1e293b] text-[#94a3b8] hover:text-white'
                              }`}
                          >
                            {mode.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2. TOP LID STYLE (HIDDEN WHEN IN "+1 ADD-ON TIER" MODE) */}
                    {benchLidStyle > 0 && (
                      <div>
                        <div className="text-xs font-semibold mb-1.5">
                          {t('topLidStyle')}
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {[
                            { id: 1, label: t('worktopLid') },
                            { id: 2, label: t('organizerLid') },
                            { id: 3, label: t('carryHandle') }
                          ].map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setBenchLidStyle(st.id)}
                              className={`py-1.5 px-2 rounded border text-[11px] font-bold transition-all ${benchLidStyle === st.id
                                ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]'
                                : 'bg-[#090d16] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* DIRECT-ONLY FOOTPRINT & CUSTOM SIZE (WIDTH & DEPTH) */}
                    {!isEtsyMode && (
                      <div className="p-2.5 rounded-lg bg-[#090d16]/90 border border-[#1e293b] space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[#38bdf8]">
                            {lang === 'fr' ? 'Empreinte sur mesure (Direct)' : 'Footprint & Size (Direct)'}
                          </span>
                          <span className="font-mono text-[11px] text-[#fecdd3]">
                            {width} × {depth} mm
                          </span>
                        </div>

                        {/* Quick Footprint Presets */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setWidth(200);
                              setDepth(150);
                            }}
                            className={`py-1.5 px-2 rounded border text-[10px] font-bold transition-all ${width === 200 && depth === 150
                              ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                              : 'bg-[#0f172a] border-[#1e293b] text-[#94a3b8] hover:text-white'
                              }`}
                          >
                            {lang === 'fr' ? 'Standard (200×150)' : 'Standard (200×150)'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (benchLidStyle !== 0 && tiers > 0) setSizePreset('Custom');
                              setWidth(200);
                              setDepth(202);
                            }}
                            className={`py-1.5 px-2 rounded border text-[10px] font-bold transition-all ${width === 200 && depth === 202
                              ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]'
                              : 'bg-[#0f172a] border-[#1e293b] text-[#94a3b8] hover:text-white'
                              }`}
                          >
                            {lang === 'fr' ? 'Profond 190mm+ (200×202)' : 'Deep 190mm+ (200×202)'}
                          </button>
                        </div>

                        {/* Width Slider (160 - 230mm, P1S safe) */}
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <span className="text-[#94a3b8]">{lang === 'fr' ? 'Largeur du boîtier' : 'Shell Width'}</span>
                            <span className="font-mono font-bold text-white">{width} mm</span>
                          </div>
                          <input
                            type="range"
                            min="160"
                            max="230"
                            step="2"
                            value={width}
                            onChange={(e) => {
                              if (benchLidStyle !== 0 && tiers > 0) setSizePreset('Custom');
                              setWidth(parseInt(e.target.value, 10));
                            }}
                            className="w-full box-studio-slider"
                          />
                        </div>

                        {/* Depth Slider (120 - 215mm, P1S safe) */}
                        <div>
                          <div className="flex justify-between text-[11px] mb-0.5">
                            <span className="text-[#94a3b8]">{lang === 'fr' ? 'Profondeur du boîtier' : 'Shell Depth'}</span>
                            <span className="font-mono font-bold text-white">{depth} mm</span>
                          </div>
                          <input
                            type="range"
                            min="120"
                            max="215"
                            step="1"
                            value={depth}
                            onChange={(e) => {
                              if (benchLidStyle !== 0 && tiers > 0) setSizePreset('Custom');
                              setDepth(parseInt(e.target.value, 10));
                            }}
                            className="w-full box-studio-slider"
                          />
                        </div>

                        {/* Dual Side Latches indicator for deep builds (>= 180mm) */}
                        {depth >= 180 && (
                          <div className="flex items-center justify-between text-[10px] px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                            <span className="font-semibold">
                              {lang === 'fr' ? '✓ Doubles loquets latéraux auto' : '✓ Auto Dual Side Latches'}
                            </span>
                            <span className="font-mono text-[9px] text-emerald-200">
                              {lang === 'fr' ? '4 / étage' : '4 / tier'}
                            </span>
                          </div>
                        )}

                        {/* Live Usable Drawer Interior Readout */}
                        {tiers > 0 && (() => {
                          const innerD = (depth - 11.3).toFixed(1);
                          const uniqueBays = [...new Set(Array.from({ length: tiers }, (_, tIdx) => getBaysForTier(tIdx)))].sort((a, b) => a - b);
                          const widthSummary = uniqueBays
                            .map((b) => {
                              const innerW = ((width - 2.4 * (b + 1)) / b - 8.0).toFixed(1);
                              return uniqueBays.length > 1 ? `${b}B:${innerW}` : `${innerW}`;
                            })
                            .join(' / ');
                          return (
                            <div className="flex items-center justify-between text-[10px] pt-1 border-t border-[#1e293b]/80">
                              <span className="text-[#64748b]">
                                {lang === 'fr' ? 'Intérieur tiroir (L×P):' : 'Drawer Interior (W×L):'}
                              </span>
                              <span className="font-mono font-semibold text-[#38bdf8]">
                                {widthSummary} × {innerD} mm
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {/* 3. DRAWER BAYS & TIER HEIGHT (HIDDEN WHEN IN "LID ONLY" MODE) */}
                    {tiers > 0 && (
                      <>
                        <div>
                          <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                            <span>{t('drawerBaysPerTier')}</span>
                            {hasMixedTierBays && (
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#38bdf8]">
                                {tierBaysSummary}
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {[
                              { cols: 1, label: t('bay1') },
                              { cols: 2, label: t('bay2') },
                              { cols: 3, label: t('bay3') }
                            ].map((c) => (
                              <button
                                key={c.cols}
                                type="button"
                                onClick={() => {
                                  setDrawersPerTier(c.cols);
                                  setTierBays({});
                                }}
                                className={`py-1.5 px-2 rounded border text-[11px] font-bold transition-all ${!hasMixedTierBays && drawersPerTier === c.cols
                                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                                  : 'bg-[#090d16] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                  }`}
                              >
                                {c.label}
                              </button>
                            ))}
                          </div>
                          {tiers > 1 && (
                            <div className="mt-2 p-2 rounded-lg bg-[#090d16]/90 border border-[#1e293b] space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
                                {lang === 'fr' ? 'Ou personnaliser par étage' : 'Or customize per tier'}
                              </div>
                              {Array.from({ length: tiers }).map((_, tRev) => {
                                const tierIdx = tiers - 1 - tRev;
                                const tBays = getBaysForTier(tierIdx);
                                const posTag =
                                  tierIdx === tiers - 1
                                    ? (lang === 'fr' ? 'Haut' : 'Top')
                                    : tierIdx === 0
                                      ? (lang === 'fr' ? 'Bas' : 'Bottom')
                                      : '';
                                return (
                                  <div key={`cfg_tb_${tierIdx}`} className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-semibold text-[#cbd5e1]">
                                      {t('tierSingular')} {tierIdx + 1}
                                      {posTag && <span className="text-[10px] text-[#64748b] ml-1">({posTag})</span>}
                                    </span>
                                    <div className="grid grid-cols-3 gap-1 w-32">
                                      {[1, 2, 3].map((n) => (
                                        <button
                                          key={`cfg_tb_${tierIdx}_${n}`}
                                          type="button"
                                          onClick={() => setTierBays((p) => ({ ...p, [tierIdx]: n }))}
                                          className={`py-0.5 rounded border text-[10px] font-bold transition-all ${tBays === n
                                            ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                                            : 'bg-[#0f172a] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                            }`}
                                        >
                                          {n}B
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Allow Tier Height selection in Direct Mode OR whenever "+1 Add-On Tier" is active! */}
                        {(!isEtsyMode || benchLidStyle === 0) && (
                          <div>
                            <div className="text-xs font-semibold mb-1.5">
                              {t('tierShellHeight')}
                            </div>
                            <div className="grid grid-cols-4 gap-1.5">
                              {[35, 50, 70, 100].map((hVal) => (
                                <button
                                  key={hVal}
                                  type="button"
                                  onClick={() => {
                                    if (benchLidStyle !== 0) setSizePreset('Custom');
                                    setHeight(hVal);
                                  }}
                                  className={`py-1.5 rounded border text-xs font-bold ${height === hVal
                                    ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]'
                                    : 'bg-[#090d16] border-[#1e293b] text-[#94a3b8]'
                                    }`}
                                >
                                  {hVal}mm
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Stacked Tiers Slider (1 to 4 Tiers): Direct Mode OR Add-On Mode */}
                        {!isEtsyMode && (
                          <div>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-semibold">
                                {benchLidStyle === 0 ? t('expansionTiersToAdd') : t('stackedShellTiers')}
                              </span>
                              <span className="text-[#fecdd3] font-bold">
                                {tiers} {tiers === 1 ? t('tierSingular') : t('tierPlural')} ({totalStackedHeightMm}mm {t('total')})
                              </span>
                            </div>
                            <input
                              type="range"
                              min="1"
                              max="4"
                              value={tiers}
                              onChange={(e) => {
                                if (benchLidStyle !== 0) setSizePreset('Custom');
                                setTiers(parseInt(e.target.value, 10));
                              }}
                              className="w-full box-studio-slider"
                            />
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* COLORS (13 BAMBU PETG SWATCHES) */}
              <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl">
                <button
                  onClick={() => toggleSection('colors')}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-[11px] font-bold tracking-widest uppercase text-[#38bdf8] border-b border-[#1e293b]"
                >
                  <span className="flex items-center gap-1.5">
                    <Palette size={13} /> {t('colorsTitle')}
                  </span>
                  {openSections.colors ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {openSections.colors && (() => {
                  const colorTabs = [
                    {
                      id: 'casing',
                      label: t('partShellsLid'),
                      activeColor: activeCasingColor,
                      selectedId: casingColorId,
                      onSelect: setCasingColorId,
                    },
                    ...(tiers > 0
                      ? [
                        {
                          id: 'drawer',
                          label: t('partDrawers'),
                          activeColor: activeDrawerColor,
                          selectedId: drawerColorId,
                          onSelect: setDrawerColorId,
                        },
                      ]
                      : []),
                    {
                      id: 'latch',
                      label: t('partAccents'),
                      activeColor: activeBenchLatchColor,
                      selectedId: benchLatchColorId,
                      onSelect: setBenchLatchColorId,
                    },
                  ];

                  const activeTabObj =
                    colorTabs.find((tabItem) => tabItem.id === benchColorTab) || colorTabs[0];

                  return (
                    <div className="p-3.5 space-y-3">
                      {/* Part Selector Tabs (each shows a live color dot) */}
                      <div
                        className={`grid gap-1.5 ${colorTabs.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
                          }`}
                      >
                        {colorTabs.map((tab) => {
                          const isActive = activeTabObj.id === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setBenchColorTab(tab.id)}
                              className={`px-2 py-1.5 rounded-lg border text-left transition-all ${isActive
                                ? 'bg-[#3b1526] border-[#f43f5e] text-white shadow'
                                : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                                  style={{ backgroundColor: tab.activeColor.hex }}
                                />
                                <span className="text-[10px] font-bold truncate">
                                  {tab.label}
                                </span>
                              </div>
                              <div className="text-[9px] text-[#cbd5e1] truncate mt-0.5 pl-4">
                                {colorName(tab.activeColor)}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Shared 13-Color PETG Swatch Grid */}
                      {renderPetgSwatchGrid(activeTabObj.id, activeTabObj.selectedId, activeTabObj.onSelect)}
                    </div>
                  );
                })()}
              </div>

              {/* SLIDE-IN U-TRACK LABELS & FUSED INTERNAL GRIDS */}
              {tiers > 0 && (
                <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] flex items-center gap-1.5">
                      <Tag size={13} /> {t('labelsTitle')}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEnableLabelSlot(!enableLabelSlot)}
                      className={`w-9 h-5 rounded-full relative ${enableLabelSlot ? 'bg-[#f43f5e]' : 'bg-[#334155]'}`}
                    >
                      <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${enableLabelSlot ? 'translate-x-4' : ''}`} />
                    </button>
                  </div>


                  <div className="bg-[#151e31] p-2.5 rounded-lg border border-[#1e293b] flex items-center justify-between text-xs">
                    <span className="text-[11px] font-semibold text-[#38bdf8]">{t('batchGridLabel')}</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-[#94a3b8]">{t('rowShort')}</span>
                      {[1, 2, 3, 4].map((n) => (
                        <button
                          key={`bh_${n}`}
                          onClick={() => applyBatchDividers(n, batchV)}
                          className={`w-5 h-5 rounded text-[10px] font-bold ${batchH === n ? 'bg-[#f43f5e] text-white' : 'bg-[#0b0f19] text-[#94a3b8]'}`}
                        >
                          {n}
                        </button>
                      ))}
                      <span className="text-[10px] text-[#94a3b8] ml-2">{t('colShort')}</span>
                      {[1, 2, 3, 4].map((n) => (
                        <button
                          key={`bv_${n}`}
                          onClick={() => applyBatchDividers(batchH, n)}
                          className={`w-5 h-5 rounded text-[10px] font-bold ${batchV === n ? 'bg-[#f43f5e] text-white' : 'bg-[#0b0f19] text-[#94a3b8]'}`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {Array.from({ length: tiers }).map((_, tRev) => {
                      const tierIdx = tiers - 1 - tRev;
                      const tBays = getBaysForTier(tierIdx);
                      const maxChars = getMaxLabelCharsForBays(tBays);
                      return (
                        <div key={tierIdx} className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-[#38bdf8]">
                              {t('tierSingular')} {tierIdx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <span className="text-[9px] text-[#64748b] uppercase mr-0.5">{t('bayLabel')}s:</span>
                              {[1, 2, 3].map((n) => (
                                <button
                                  key={`tb_${tierIdx}_${n}`}
                                  type="button"
                                  onClick={() => setTierBays((p) => ({ ...p, [tierIdx]: n }))}
                                  className={`w-5 h-4 rounded text-[10px] font-bold transition-colors ${tBays === n
                                    ? 'bg-[#38bdf8]/25 border border-[#38bdf8] text-[#38bdf8]'
                                    : 'bg-[#0b0f19] border border-[#1e293b] text-[#64748b] hover:text-white'
                                    }`}
                                  title={`${n} ${n === 1 ? 'Bay' : 'Bays'}`}
                                >
                                  {n}
                                </button>
                              ))}
                            </div>
                          </div>
                          {Array.from({ length: tBays }).map((__, b) => {
                            const key = `tier_${tierIdx}_box_${b}`;
                            const div = getDividerForDrawer(tierIdx, b);
                            return (
                              <div key={b} className="p-2 rounded bg-[#151e31] border border-[#1e293b] space-y-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[10px] text-[#94a3b8] w-12">{t('bayLabel')} {b + 1}:</span>
                                  <input
                                    type="text"
                                    maxLength={maxChars}
                                    placeholder={`${t('labelPlaceholderPrefix')} ${maxChars})`}
                                    value={labels[key] || ''}
                                    onChange={(e) =>
                                      setLabels((p) => ({
                                        ...p,
                                        [key]: e.target.value.toUpperCase().slice(0, maxChars)
                                      }))
                                    }
                                    className="flex-1 bg-[#0b0f19] border border-[#1e293b] rounded px-2 py-1 text-xs text-white font-mono"
                                  />
                                </div>
                                <div className="flex items-center justify-between pl-12 text-[10px]">
                                  <div className="flex items-center gap-1">
                                    <span className="text-[#64748b]">{t('rowsLabel')}</span>
                                    {[1, 2, 3, 4].map((n) => (
                                      <button
                                        key={n}
                                        onClick={() => setDividerForDrawer(tierIdx, b, 'h', n)}
                                        className={`w-4 h-4 rounded ${div.h === n ? 'bg-[#f43f5e] text-white' : 'bg-[#0b0f19] text-[#64748b]'}`}
                                      >
                                        {n}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[#64748b]">{t('colsLabel')}</span>
                                    {[1, 2, 3, 4].map((n) => (
                                      <button
                                        key={n}
                                        onClick={() => setDividerForDrawer(tierIdx, b, 'v', n)}
                                        className={`w-4 h-4 rounded ${div.v === n ? 'bg-[#f43f5e] text-white' : 'bg-[#0b0f19] text-[#64748b]'}`}
                                      >
                                        {n}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : activeTab === 'ammo' ? (
            /* ================= AMMOMATRIX LEFT PANEL CONTROLS ================= */
            <div className="space-y-4">
              {/* 1. CALIBER SELECTOR (GROUPED BY CATEGORY) */}
              <div className="bg-[#0f172a] p-3 rounded-xl border border-[#1e293b]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t('caliberSpec')}</span>
                  <span className="text-[10px] font-mono text-amber-400">{currentCalSpec?.category ? t(`cat${currentCalSpec.category}`) : ''}</span>
                </div>
                <div className="space-y-3 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
                  {[
                    { id: 'Rimfire', label: t('rimfireGroup') },
                    { id: 'Pistol', label: t('pistolGroup') },
                    { id: 'Rifle', label: t('rifleGroup') },
                    { id: 'Shotgun', label: t('shotgunGroup') }
                  ]
                    .filter((group) => !(isEtsyMode && lockedAmmoCategory && group.id !== lockedAmmoCategory))
                    .map((group) => {
                      const groupCalibers = Object.values(AMMO_CALIBERS).filter(
                        (cal) => cal.category === group.id
                      );
                      return (
                        <div key={group.id} className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#38bdf8] border-b border-[#1e293b] pb-1">
                            {group.label}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            {groupCalibers.map((cal) => (
                              <button
                                key={cal.id}
                                onClick={() => handleSelectAmmoCaliber(cal.id)}
                                className={`text-left p-2 rounded-lg border transition-all ${ammoCaliber === cal.id
                                  ? 'bg-amber-500/15 border-amber-500/60 text-white'
                                  : 'bg-[#151e31] border-[#1e293b] text-slate-300 hover:border-slate-600'
                                  }`}
                              >
                                <div className="font-bold text-xs">{cal.short}</div>
                                <div className="text-[9px] text-slate-500 mt-0.5 truncate">{cal.name}</div>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* 2. PRESET SIZES & SLIDERS */}
              <div className="bg-[#0f172a] p-3 rounded-xl border border-[#1e293b]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">{t('boxCapacity')}</div>
                <div className="grid grid-cols-3 gap-2">
                  {activeAmmoPresets.map((preset) => {
                    const isActive = clampedAmmoCols === preset.cols && clampedAmmoRows === preset.rows;
                    return (
                      <button
                        key={preset.id}
                        onClick={() => handleSelectAmmoPreset(preset)}
                        className={`p-2 rounded-lg border text-center transition-all ${isActive
                          ? 'bg-amber-500 text-slate-900 border-amber-400 font-bold shadow-md'
                          : 'bg-[#151e31] border-[#1e293b] text-slate-300 hover:border-slate-500'
                          }`}
                      >
                        <div className="text-xs uppercase tracking-wider">{preset.label}</div>
                      </button>
                    );
                  })}
                </div>

                {!isEtsyMode && (
                  <div className="mt-4 pt-3 border-t border-[#1e293b] space-y-3">
                    <div className="flex justify-between text-xs text-amber-400 font-mono">
                      <span>{t('colsLabel')} {clampedAmmoCols}</span>
                      <span>{t('rowsLabel')} {clampedAmmoRows}</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={maxSafeCols}
                      step={2}
                      value={clampedAmmoCols}
                      onChange={(e) => {
                        setAmmoPreset('custom');
                        setAmmoCols(Math.max(2, Math.round(Number(e.target.value) / 2) * 2));
                      }}
                      style={{
                        background: `linear-gradient(to right, #f59e0b 0%, #f59e0b ${((clampedAmmoCols - 2) / Math.max(1, maxSafeCols - 2)) * 100}%, #1e293b ${((clampedAmmoCols - 2) / Math.max(1, maxSafeCols - 2)) * 100}%, #1e293b 100%)`
                      }}
                      className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-amber-500"
                    />
                    <input
                      type="range"
                      min={3}
                      max={maxSafeRows}
                      step={1}
                      value={clampedAmmoRows}
                      onChange={(e) => {
                        setAmmoPreset('custom');
                        setAmmoRows(Number(e.target.value));
                      }}
                      style={{
                        background: `linear-gradient(to right, #f59e0b 0%, #f59e0b ${((clampedAmmoRows - 3) / Math.max(1, maxSafeRows - 3)) * 100}%, #1e293b ${((clampedAmmoRows - 3) / Math.max(1, maxSafeRows - 3)) * 100}%, #1e293b 100%)`
                      }}
                      className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-amber-500"
                    />
                  </div>
                )}
              </div>

              {/* 3. COLORS & LID TEXT */}
              <div className="bg-[#0f172a] p-3 rounded-xl border border-[#1e293b] space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t('ammoColorsText')}</span>
                </div>

                {(() => {
                  const ammoColorTabs = [
                    {
                      id: 'base',
                      label: t('partBaseShell'),
                      activeColor: activeAmmoBaseColor,
                      selectedId: ammoBaseColorId,
                      onSelect: setAmmoBaseColorId,
                    },
                    {
                      id: 'lid',
                      label: t('partVaultLid'),
                      activeColor: activeAmmoLidColor,
                      selectedId: ammoLidColorId,
                      onSelect: setAmmoLidColorId,
                    },
                    {
                      id: 'tray',
                      label: t('partAmmoTray'),
                      activeColor: activeAmmoTrayColor,
                      selectedId: ammoTrayColorId,
                      onSelect: setAmmoTrayColorId,
                    },
                    {
                      id: 'latch',
                      label: t('partLatchesInlay'),
                      activeColor: activeAmmoLatchColor,
                      selectedId: ammoLatchColorId,
                      onSelect: setAmmoLatchColorId,
                    },
                  ];

                  const activeAmmoTabObj =
                    ammoColorTabs.find((tabItem) => tabItem.id === ammoColorTab) || ammoColorTabs[0];

                  return (
                    <div className="space-y-3">
                      {/* 2x2 Part Selector Tabs */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {ammoColorTabs.map((tab) => {
                          const isActive = activeAmmoTabObj.id === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setAmmoColorTab(tab.id)}
                              className={`px-2 py-1.5 rounded-lg border text-left transition-all ${isActive
                                ? 'bg-[#3b1526] border-[#f43f5e] text-white shadow'
                                : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                                  style={{ backgroundColor: tab.activeColor?.hex }}
                                />
                                <span className="text-[10px] font-bold truncate">
                                  {tab.label}
                                </span>
                              </div>
                              <div className="text-[9px] text-[#cbd5e1] truncate mt-0.5 pl-4">
                                {colorName(tab.activeColor)}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Shared 13-Color PETG Swatch Grid */}
                      {renderPetgSwatchGrid(`ammo_${activeAmmoTabObj.id}`, activeAmmoTabObj.selectedId, activeAmmoTabObj.onSelect)}
                    </div>
                  );
                })()}

                {/* Custom Lid Text & Font Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    <label className="text-slate-400">{t('customLidTextFont')}</label>
                    <span className="font-mono text-amber-400">
                      {ammoLidTitle.trim().length} / {ammoMaxLidChars} {t('chars')}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={ammoMaxLidChars}
                      value={ammoLidTitle.trim() === '' ? '' : ammoLidTitle}
                      onChange={(e) => {
                        const val = e.target.value.toUpperCase().slice(0, ammoMaxLidChars);
                        // If they delete everything, pass a single space to prevent 3D/CAD engine crashes!
                        setAmmoLidTitle(val === '' ? ' ' : val);
                      }}
                      placeholder={`${t('lidTitlePlaceholder')} ${ammoMaxLidChars})`}
                      className="flex-1 bg-[#151e31] border border-[#1e293b] rounded p-2 text-xs text-white font-mono"
                    />
                    <select
                      value={ammoLidFont}
                      onChange={(e) => setAmmoLidFont(e.target.value)}
                      className="w-28 bg-[#151e31] border border-[#1e293b] rounded p-2 text-xs text-slate-200"
                    >
                      <option value="Impact">Impact</option>
                      <option value="Arial Black">Arial Black</option>
                      <option value="Trebuchet MS">Trebuchet</option>
                      <option value="Courier New">Courier</option>
                    </select>
                  </div>
                </div>

                {/* Auto Round Counter Toggle */}
                <label className="flex items-center justify-between p-2 bg-[#151e31] rounded border border-[#1e293b] cursor-pointer">
                  <span className="text-xs text-slate-300">
                    {t('autoRoundCount')} <span className="text-amber-400 font-mono">({ammoTotalRounds} {t('rdsShort')})</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={showAmmoRoundCount}
                    onChange={(e) => setShowAmmoRoundCount(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 cursor-pointer"
                  />
                </label>
                {/* ---> THE NEW BORDER TOGGLE <--- */}
                <div className="flex items-center gap-2 mt-1 bg-[#0f172a] border border-[#1e293b] rounded p-2">
                  <input
                    type="checkbox"
                    checked={enableAmmoLidBorder}
                    onChange={(e) => setEnableAmmoLidBorder(e.target.checked)}
                    className="form-checkbox h-4 w-4 text-[#f43f5e] rounded bg-[#090d16] border-[#1e293b] focus:ring-[#f43f5e] focus:ring-offset-[#0f172a]"
                  />
                  <span className="text-xs text-[#cbd5e1] font-medium tracking-wide">
                    {t('drawAccentBorder')}
                  </span>
                </div>
              </div>
            </div>
          ) : activeTab === 'cargo' ? (
            /* ==========================================
               THE CARGO MATRIX SIDEBAR CONTROLS
            ========================================== */
            <div className="space-y-3.5">
              {/* 4 CARGO MATRIX PRESET SIZES */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-[#94a3b8] px-0.5">
                  <span className="font-bold uppercase tracking-wider text-[#38bdf8]">
                    {isEtsyMode ? t('selectEtsyCaseSize') : t('presetCaseSizes')}
                  </span>
                  <span className="text-[#fecdd3] font-semibold">
                    {CARGO_PRESETS[cargoPreset] ? `${CARGO_PRESETS[cargoPreset].width}×${CARGO_PRESETS[cargoPreset].length}×${CARGO_PRESETS[cargoPreset].height * 2}mm` : t('customSize')}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {Object.keys(CARGO_PRESETS).map((presetKey) => (
                    <button
                      key={presetKey}
                      onClick={() => applyCargoPreset(presetKey)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-bold transition-all ${cargoPreset === presetKey
                        ? 'bg-[#3b1526] border-[#f43f5e]/80 text-[#fecdd3] shadow'
                        : 'bg-[#0f172a] border-[#1e293b] text-[#94a3b8] hover:text-white'
                        }`}
                    >
                      {presetKey}
                    </button>
                  ))}
                </div>
              </div>

              {/* CUSTOM LID TEXT & BORDER */}
              <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#38bdf8] flex items-center gap-1.5">
                    <Tag size={13} /> {t('customLidTextFrame')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFoldAngle(foldAngle > 45 ? 0 : 110)}
                    className="px-2 py-0.5 rounded bg-[#3b1526] border border-[#f43f5e]/50 text-[10px] font-bold text-[#fecdd3]"
                  >
                    {foldAngle > 45 ? t('closeLid0') : t('openBox110')}
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold mb-1">
                    <label>{t('lidInlayText')}</label>
                    <span className="text-[10px] font-mono text-[#38bdf8]">
                      {cargoText.length} / {cargoMaxLidChars} {t('chars')}
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={cargoMaxLidChars}
                    value={cargoText}
                    onChange={(e) => setCargoText(e.target.value.slice(0, cargoMaxLidChars))}
                    placeholder={`${t('cargoTextPlaceholder')} ${cargoMaxLidChars} ${t('chars')})...`}
                    className="w-full bg-[#0b0f19] border border-[#1e293b] rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#38bdf8]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{t('fontFamily')}</span>
                  <select
                    value={cargoFont}
                    onChange={(e) => setCargoFont(e.target.value)}
                    className="bg-[#0b0f19] border border-[#1e293b] rounded-lg px-2.5 py-1 text-xs text-white"
                  >
                    <option value="Impact">Impact Heavy</option>
                    <option value="Inter">Inter Bold</option>
                    <option value="JetBrains Mono">JetBrains Mono</option>
                    <option value="Arial Black">Arial Black</option>
                  </select>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[#1e293b]">
                  <span className="text-xs font-semibold flex items-center">
                    {t('lidBorderFrame')}
                    <InfoPopover
                      title={t('lidBorderPopoverTitle')}
                      text={t('lidBorderPopoverText')}
                    />
                  </span>
                  <button
                    type="button"
                    onClick={() => setCargoBorder(!cargoBorder)}
                    className={`w-9 h-5 rounded-full transition-colors relative ${cargoBorder ? 'bg-[#f43f5e]' : 'bg-[#334155]'
                      }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${cargoBorder ? 'translate-x-4' : ''
                        }`}
                    />
                  </button>
                </div>
              </div>

              {/* DIMENSIONS & COMPARTMENTS */}
              <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl p-3.5 space-y-3.5">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[#38bdf8] flex items-center gap-1.5">
                  <Box size={13} /> {isEtsyMode ? t('interiorCompGrid') : t('dimsAndComps')}
                </div>

                {isEtsyMode ? (
                  <div className="p-2.5 rounded-lg bg-[#151e31] border border-[#1e293b] text-[11px] text-[#cbd5e1] flex items-center justify-between">
                    <span>{t('presetCase')} ({cargoPreset}):</span>
                    <span className="font-mono font-bold text-[#38bdf8]">
                      {cargoWidth}{t('dimW')} × {cargoLength}{t('dimL')} × {cargoHeight * 2}{t('dimH')} mm
                    </span>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold">↔ {t('boxWidthX')}</span>
                        <span className="text-[#fecdd3] font-bold">{cargoWidth} mm</span>
                      </div>
                      <input
                        type="range"
                        min="50"
                        max="220"
                        value={cargoWidth}
                        onChange={(e) => {
                          setCargoPreset('Custom');
                          setCargoWidth(parseInt(e.target.value, 10));
                        }}
                        className="w-full box-studio-slider"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold">↗ {t('boxLengthY')}</span>
                        <span className="text-[#fecdd3] font-bold">{cargoLength} mm</span>
                      </div>
                      <input
                        type="range"
                        min="40"
                        max="180"
                        value={cargoLength}
                        onChange={(e) => {
                          setCargoPreset('Custom');
                          setCargoLength(parseInt(e.target.value, 10));
                        }}
                        className="w-full box-studio-slider"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold">↕ {t('totalCaseHeightZ')}</span>
                        <span className="text-[#fecdd3] font-bold">{cargoHeight * 2} mm (12mm {t('lidLabel')}, {cargoHeight * 2 - 12}mm {t('baseLabel')})</span>
                      </div>
                      <input
                        type="range"
                        min="24"
                        max="100"
                        step="2"
                        value={cargoHeight * 2}
                        onChange={(e) => {
                          setCargoPreset('Custom');
                          setCargoHeight(parseInt(e.target.value, 10) / 2);
                        }}
                        className="w-full box-studio-slider"
                      />
                    </div>
                  </>
                )}

                {/* Compartment Grid Sliders (Available in BOTH Etsy & Direct Modes) */}
                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[#1e293b]">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold">{t('columnsX')}</span>
                      <span className="text-[#38bdf8] font-bold">{cargoCompX}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="6"
                      value={cargoCompX}
                      onChange={(e) => setCargoCompX(parseInt(e.target.value, 10))}
                      className="w-full box-studio-slider"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold">{t('rowsY')}</span>
                      <span className="text-[#38bdf8] font-bold">{cargoCompY}</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="6"
                      value={cargoCompY}
                      onChange={(e) => setCargoCompY(parseInt(e.target.value, 10))}
                      className="w-full box-studio-slider"
                    />
                  </div>
                </div>
              </div>

              {/* CARGO MATRIX COLORS (13 SWATCHES) */}
              <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl p-3.5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[#38bdf8] flex items-center gap-1.5">
                    <Palette size={13} /> {t('colorsSwatches')}
                  </span>
                </div>

                {(() => {
                  const cargoColorTabs = [
                    {
                      id: 'box',
                      label: t('partBody'),
                      activeColor: activeCargoBoxColor,
                      selectedId: cargoBoxColorId,
                      onSelect: setCargoBoxColorId,
                    },
                    {
                      id: 'text',
                      label: t('partLidInlay'),
                      activeColor: activeCargoTextColor,
                      selectedId: cargoTextColorId,
                      onSelect: setCargoTextColorId,
                    },
                    {
                      id: 'latch',
                      label: t('partLatches'),
                      activeColor: activeCargoLatchColor,
                      selectedId: cargoLatchColorId,
                      onSelect: setCargoLatchColorId,
                    },
                  ];

                  const activeCargoTabObj =
                    cargoColorTabs.find((tabItem) => tabItem.id === cargoColorTab) || cargoColorTabs[0];

                  return (
                    <div className="space-y-3">
                      {/* 3-Column Part Selector Tabs */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {cargoColorTabs.map((tab) => {
                          const isActive = activeCargoTabObj.id === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setCargoColorTab(tab.id)}
                              className={`px-2 py-1.5 rounded-lg border text-left transition-all ${isActive
                                ? 'bg-[#3b1526] border-[#f43f5e] text-white shadow'
                                : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                                  style={{ backgroundColor: tab.activeColor?.hex }}
                                />
                                <span className="text-[10px] font-bold truncate">
                                  {tab.label}
                                </span>
                              </div>
                              <div className="text-[9px] text-[#cbd5e1] truncate mt-0.5 pl-4">
                                {colorName(tab.activeColor)}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Shared 13-Color PETG Swatch Grid */}
                      {renderPetgSwatchGrid(`cargo_${activeCargoTabObj.id}`, activeCargoTabObj.selectedId, activeCargoTabObj.onSelect)}
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : activeTab === 'orbital' ? (
            /* ==========================================
               THE ORBITAL MATRIX SIDEBAR CONTROLS
            ========================================== */
            <div className="space-y-3.5">
              <>
                {/* 1. MATRIX TIER (TRACE / TRAIL / PURSUIT / FRONTIER) & INTERNAL DIVIDERS */}
                <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl p-3.5 space-y-3">
                  <div>
                    <div className="text-xs font-semibold mb-1.5 text-[#38bdf8]">
                      {t('orbitalTierTitle')}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'Trace', size: 100, depth: 28, sub: `100mm • 28mm ${t('orbitalBinLabel')}` },
                        { id: 'Trail', size: 180, depth: 28, sub: `180mm • 28mm ${t('orbitalBinLabel')}` },
                        { id: 'Pursuit', size: 180, depth: 42, sub: `180mm • 42mm ${t('orbitalBinLabel')}` },
                        { id: 'Frontier', size: 180, depth: 56, sub: `180mm • 56mm ${t('orbitalBinLabel')}` },
                      ].map((tier) => {
                        const isActive = orbitalSize === tier.size && orbitalDepth === tier.depth;
                        return (
                          <button
                            key={tier.id}
                            type="button"
                            onClick={() => {
                              setOrbitalSize(tier.size);
                              setOrbitalDepth(tier.depth);
                              if (tier.size === 100) {
                                setOrbitalDividers(1);
                                setOrbitalTrayDividers([1, 1, 1, 1]);
                              }
                            }}
                            className={`py-1.5 px-2 rounded border text-left transition-all ${isActive
                              ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]'
                              : 'bg-[#090d16] border-[#1e293b] text-[#94a3b8] hover:text-white'
                              }`}
                          >
                            <div className="text-[11px] font-bold leading-tight">{tier.id}</div>
                            <div className="text-[9px] opacity-80">{tier.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold mb-1.5 text-[#38bdf8]">
                      <span>{t('orbitalDividersTitle')}</span>
                      {orbitalHasMixedDividers && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#38bdf8]">
                          {orbitalSplitCount}/4 {lang === 'fr' ? 'Divisés' : 'Split'}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { val: 1, label: t('open1Bin') },
                        { val: 2, label: t('split2Bin') },
                      ].map((div) => {
                        const isDisabled = orbitalSize === 100 && div.val > 1;
                        const isSelected = !orbitalHasMixedDividers && (div.val === 2 ? orbitalSplitCount === 4 : orbitalSplitCount === 0);
                        return (
                          <button
                            key={div.val}
                            type="button"
                            disabled={isDisabled}
                            onClick={() => !isDisabled && setAllOrbitalTrayDividers(div.val)}
                            className={`py-1.5 px-2 rounded border text-[11px] font-bold transition-all ${isDisabled
                              ? 'bg-[#090d16]/50 border-[#1e293b]/50 text-[#475569] cursor-not-allowed'
                              : isSelected
                                ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                                : 'bg-[#090d16] border-[#1e293b] text-[#94a3b8] hover:text-white'
                              }`}
                          >
                            {div.label}
                          </button>
                        );
                      })}
                    </div>
                    {orbitalSize > 100 && (
                      <div className="mt-2 p-2 rounded-lg bg-[#090d16]/90 border border-[#1e293b] space-y-1.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748b]">
                          {lang === 'fr' ? 'Ou choisir par plateau (cliquer pour diviser)' : 'Or customize per tray (tap to split)'}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {[
                            { idx: 1, num: 1, pos: lang === 'fr' ? 'Arrière-G' : 'Back-L' },
                            { idx: 0, num: 2, pos: lang === 'fr' ? 'Arrière-D' : 'Back-R' },
                            { idx: 2, num: 3, pos: lang === 'fr' ? 'Avant-G' : 'Front-L' },
                            { idx: 3, num: 4, pos: lang === 'fr' ? 'Avant-D' : 'Front-R' },
                          ].map((tray) => {
                            const isSplit = (orbitalTrayDividers[tray.idx] ?? 1) >= 2;
                            return (
                              <button
                                key={`orb_tray_${tray.idx}`}
                                type="button"
                                onClick={() => toggleOrbitalTrayDivider(tray.idx)}
                                className={`py-1.5 px-2 rounded border text-left transition-all flex items-center justify-between ${isSplit
                                  ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#38bdf8]'
                                  : 'bg-[#0f172a] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                  }`}
                              >
                                <span className="text-[10px] font-bold">
                                  {lang === 'fr' ? `Bac ${tray.num}` : `Bin ${tray.num}`}
                                  <span className="text-[9px] opacity-70 ml-1">({tray.pos})</span>
                                </span>
                                <span className="text-[9px] font-mono font-bold uppercase">
                                  {isSplit ? (lang === 'fr' ? '2B' : 'Split') : (lang === 'fr' ? '1B' : 'Open')}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {orbitalSize === 100 && (
                      <p className="text-[10px] text-[#94a3b8] mt-1.5">
                        {t('traceOpenNote')}
                      </p>
                    )}
                  </div>
                </div>

                {/* 3. 3-ZONE PETG COLOR PICKER */}
                <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl p-3.5 space-y-3">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-[#38bdf8] flex items-center gap-1.5">
                    <Palette size={13} /> {t('orbitalColorway')}
                  </div>
                  {(() => {
                    const tabs = [
                      { id: 'plate', label: t('partPlates'), activeColor: activeOrbitalPlateColor, selectedId: orbitalPlateColorId, onSelect: setOrbitalPlateColorId },
                      { id: 'tray', label: t('part4Trays'), activeColor: activeOrbitalTrayColor, selectedId: orbitalTrayColorId, onSelect: setOrbitalTrayColorId },
                      { id: 'accent', label: t('partKnobInlay'), activeColor: activeOrbitalAccentColor, selectedId: orbitalAccentColorId, onSelect: setOrbitalAccentColorId },
                    ];
                    const activeObj = tabs.find((tabItem) => tabItem.id === orbitalColorTab) || tabs[0];
                    return (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-1.5">
                          {tabs.map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setOrbitalColorTab(tab.id)}
                              className={`px-2 py-1.5 rounded-lg border text-left transition-all ${activeObj.id === tab.id
                                ? 'bg-[#3b1526] border-[#f43f5e] text-white shadow'
                                : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8] hover:text-white'
                                }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span className="w-2.5 h-2.5 rounded-full border border-white/30 shrink-0" style={{ backgroundColor: tab.activeColor.hex }} />
                                <span className="text-[10px] font-bold truncate">{tab.label}</span>
                              </div>
                              <div className="text-[9px] text-[#cbd5e1] truncate mt-0.5 pl-4">{colorName(tab.activeColor)}</div>
                            </button>
                          ))}
                        </div>
                        {renderPetgSwatchGrid(`orb_${activeObj.id}`, activeObj.selectedId, activeObj.onSelect)}
                      </div>
                    );
                  })()}
                </div>

                {/* 4. OPTIONAL FLUSH LID TEXT */}
                <div className="bg-[#0f172a]/90 border border-[#1e293b] rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[#38bdf8]">
                    <span className="flex items-center gap-1.5"><Tag size={13} /> {t('optionalLidText')}</span>
                    <span className="font-mono text-[10px] text-[#94a3b8]">{orbitalLidText.length}/16</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      maxLength={16}
                      value={orbitalLidText}
                      onChange={(e) => setOrbitalLidText(e.target.value.toUpperCase().slice(0, 16))}
                      placeholder={t('blankNoText')}
                      className="flex-1 bg-[#0b0f19] border border-[#1e293b] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                    />
                    <select
                      value={orbitalLidFont}
                      onChange={(e) => setOrbitalLidFont(e.target.value)}
                      className="w-24 bg-[#0b0f19] border border-[#1e293b] rounded-lg px-2 py-1.5 text-xs text-white"
                    >
                      <option value="Impact">Impact</option>
                      <option value="Arial Black">Arial</option>
                      <option value="Inter">Inter</option>
                    </select>
                  </div>
                </div>
              </>
            </div>
          ) : null}
        </div>

        {/* STICKY FOOTER */}
        <div className="shrink-0 p-3 pb-4 md:p-3.5 bg-[#0f172a] border-t border-[#1e293b] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#94a3b8]">
              {activeTab === 'bench'
                ? tiers === 0
                  ? `${t('lidOnly')} (${t('styleWord')} ${benchLidStyle}) • ${t('camLatches2')}`
                  : `${tiers} ${tiers === 1 ? t('tierSingular') : t('tierPlural')} • ${totalBenchDrawers} ${t('drawersWord')}${benchLidStyle === 0 ? ` ${t('noLidNote')}` : ''}`
                : activeTab === 'ammo'
                  ? `${ammoShellX}×${ammoShellY}×${ammoShellZ}mm • ${ammoTotalRounds} ${t('rdsLabel')} (${currentCalSpec.short})`
                  : activeTab === 'orbital'
                    ? `${orbitalSize}×${orbitalSize}×${orbitalTotalHeightMm}mm • ${t('trays4')} (${orbitalDepth}mm)`
                    : `${cargoWidth}×${cargoLength}×${cargoHeight * 2}mm • ${cargoCompX * cargoCompY} ${t('cellsWord')}`}
            </span>
            {isEtsyMode ? (
              <span className="px-2.5 py-0.5 rounded bg-[#3b1526] border border-[#f43f5e]/60 text-xs font-bold text-[#fecdd3]">
                Etsy:{' '}
                {activeTab === 'bench'
                  ? tiers === 0
                    ? t('lidOnly')
                    : benchLidStyle === 0
                      ? `${t('addonShort')} ${height}mm`
                      : sizePreset
                  : activeTab === 'ammo'
                    ? `${ammoTotalRounds} ${t('rdsLabel')}`
                    : activeTab === 'orbital'
                      ? orbitalTierName
                      : cargoPreset}
              </span>
            ) : (
              <span className="text-lg font-black text-[#38bdf8]">${calculatePrice().toFixed(2)}</span>
            )}
          </div>

          {!isEtsyMode && cart.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setModalTab('spec');
                setShowModal(true);
              }}
              className="w-full py-1.5 px-3 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-between transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <ShoppingCart size={14} />
                {t('viewCart')} ({cart.reduce((s, i) => s + i.quantity, 0)}{' '}
                {cart.reduce((s, i) => s + i.quantity, 0) === 1 ? t('item') : t('items')})
              </span>
              <span className="font-mono text-white">
                ${cart.reduce((s, i) => s + i.price * i.quantity, 0).toFixed(2)}
              </span>
            </button>
          )}
          <button
            onClick={handleOpenSpecModal}
            className="w-full py-2.5 px-4 rounded-lg font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 bg-[#f43f5e] hover:bg-[#fb7185] text-white shadow-lg"
          >
            <FileText size={15} />{' '}
            {isEtsyMode
              ? `${t('getEtsyCode')} (${activeTab === 'bench'
                ? sizePreset
                : activeTab === 'ammo'
                  ? `${ammoTotalRounds} Rds ${currentCalSpec.short}`
                  : activeTab === 'orbital'
                    ? orbitalTierName
                    : cargoPreset
              })`
              : `${t('reviewCheckout')} ($${calculatePrice().toFixed(2)})`}
          </button>
          <div className="flex items-center justify-center gap-2 pt-0.5 text-[10px] text-[#64748b]">
            <span>© {new Date().getFullYear()} Field Matrix</span>
            <span>•</span>
            <a
              href="https://www.field-matrix.ca/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#38bdf8] underline underline-offset-2 transition-colors"
            >
              {lang === 'fr' ? 'Politique de confidentialité' : 'Privacy Policy'}
            </a>
          </div>
        </div>
      </aside>

      {/* RIGHT 3D VIEWPORT */}
      <main className="flex-1 h-[44dvh] md:h-full min-h-0 flex flex-col relative bg-[#0d121d] overflow-hidden">
        {statusBanner && (
          <div
            className={`px-4 py-2 text-xs font-semibold flex items-center justify-between ${statusBanner.type === 'error' ? 'bg-red-900/90 text-red-100' : 'bg-emerald-900/90 text-emerald-100'
              }`}
          >
            <span>{statusBanner.text}</span>
            <button onClick={() => setStatusBanner(null)} className="ml-4 font-bold">
              ✕
            </button>
          </div>
        )}

        {/* ADD shrink-0 HERE AND REMOVE overflow-hidden */}
        <header className="relative shrink-0 bg-[#0f172a] border-b border-[#1e293b] px-2.5 md:px-4 py-2.5 flex flex-col gap-2.5 z-20">

          {/* TOP ROW: Logo on left, Bug Report on right */}
          <div className="flex items-center justify-between w-full shrink-0">

            <img
              src="/textlogo.png"
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = '/favicon.png';
              }}
              alt="FieldMatrix Logo"
              className="h-8 w-auto max-w-[220px] object-contain drop-shadow pointer-events-none"
            />

            {/* ---> BUG REPORT BUTTON <--- */}
            <a
              href={getBugReportMailto()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-700/80 border border-slate-700 rounded-lg transition-colors cursor-pointer"
              title={t('reportBugTitle')}
            >
              <svg
                className="w-3.5 h-3.5 text-amber-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="hidden sm:inline">{t('reportBug')}</span>
            </a>

          </div>

          {/* BOTTOM ROW: Controls pushed down safely in a scrollable bar */}
          <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap pb-1 w-full scrollbar-thin scrollbar-thumb-[#1e293b]">

            <span className="text-xs font-bold uppercase tracking-wider text-[#38bdf8] flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Sparkles size={14} /> {t('preview3d')}
            </span>

            {activeTab !== 'ammo' && (
              activeTab === 'bench' ? (
                <div className="flex items-center gap-2 bg-[#151e31] px-2.5 py-1 rounded-lg border border-[#1e293b] shrink-0">
                  <span className="text-[11px] font-semibold tabular-nums min-w-[115px]">
                    {t('slideDrawers')} ({Math.round(swingOpenAmount * 100)}%):
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.02"
                    value={swingOpenAmount}
                    onChange={(e) => setSwingOpenAmount(parseFloat(e.target.value))}
                    className="w-24 box-studio-slider"
                  />
                </div>
              ) : activeTab === 'orbital' ? (
                <div className="flex items-center gap-2 bg-[#151e31] px-2.5 py-1 rounded-lg border border-emerald-500/40 shrink-0">
                  <span className="text-[11px] font-semibold tabular-nums min-w-[118px] text-emerald-300">
                    {t('twistKnob')} ({Math.round((orbitalOpenAngle / 45) * 100)}%):
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="45"
                    step="0.5"
                    value={orbitalOpenAngle}
                    onChange={(e) => setOrbitalOpenAngle(parseFloat(e.target.value))}
                    className="w-24 box-studio-slider"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-[#151e31] px-2.5 py-1 rounded-lg border border-[#1e293b] shrink-0">
                  <span className="text-[11px] font-semibold tabular-nums min-w-[98px]">
                    {t('lidHinge')} ({foldAngle}°):
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="110"
                    step="5"
                    value={foldAngle}
                    onChange={(e) => setFoldAngle(parseInt(e.target.value, 10))}
                    className="w-24 box-studio-slider"
                  />
                </div>
              )
            )}

            {/* Flexible spacer to push the right-side buttons nicely */}
            <div className="flex-1 min-w-[20px]"></div>

            {activeTab === 'bench' && (
              <>
                <button
                  onClick={() => setExplodedView(!explodedView)}
                  className={`px-2 py-1 rounded text-xs border shrink-0 ${explodedView ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]' : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8]'
                    }`}
                >
                  {t('exploded')}
                </button>
                <button
                  onClick={() => setXrayMode(!xrayMode)}
                  className={`px-2 py-1 rounded text-xs border shrink-0 ${xrayMode ? 'bg-[#3b1526] border-[#f43f5e] text-[#fecdd3]' : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8]'
                    }`}
                >
                  {t('xray')}
                </button>
              </>
            )}

            <button
              onClick={() => setShowDimensions(!showDimensions)}
              className={`px-2 py-1 rounded text-xs border flex items-center gap-1 shrink-0 ${showDimensions ? 'bg-[#38bdf8]/15 border-[#38bdf8] text-[#38bdf8]' : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8]'
                }`}
            >
              <Eye size={12} /> {t('dimensions')}
            </button>

            <button
              type="button"
              onClick={() => setStudioBg((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className={`px-2 py-1 rounded text-xs border flex items-center gap-1 shrink-0 transition-colors ${studioBg === 'light'
                ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                : 'bg-[#151e31] border-[#1e293b] text-[#94a3b8] hover:text-white'
                }`}
            >
              {studioBg === 'light' ? <Moon size={12} /> : <Sun size={12} />}{' '}
              {studioBg === 'light' ? t('darkStudio') : t('lightStudio')}
            </button>

            <button
              onClick={fitCameraToModel}
              className="px-2 py-1 rounded text-xs bg-[#151e31] border border-[#1e293b] text-[#e2e8f0] flex items-center gap-1 shrink-0"
            >
              <Maximize2 size={12} /> {t('fit')}
            </button>

            <button
              onClick={() => {
                setSwingOpenAmount(0);
                setOrbitalOpenAngle(0);
                setOpenDrawersMap({});
                setFoldAngle(35);
                setAmmoHingeAngle(0);
                fitCameraToModel();
              }}
              className="px-2 py-1 rounded text-xs bg-[#151e31] border border-[#1e293b] text-[#94a3b8] flex items-center gap-1 shrink-0"
            >
              <RotateCcw size={12} /> {t('reset')}
            </button>

            {activeTab === 'ammo' && (
              <>
                <div className="flex items-center gap-2 px-3 py-1 rounded border bg-[#151e31] border-[#1e293b] text-xs text-[#94a3b8] shrink-0">
                  <span className="uppercase tracking-wider text-[10px] font-bold tabular-nums min-w-[102px]">
                    {t('lidHinge')} ({ammoHingeAngle}°)
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={110}
                    step={5}
                    value={ammoHingeAngle}
                    onChange={(e) => setAmmoHingeAngle(Number(e.target.value))}
                    className="w-24 accent-amber-500 cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-1 px-1 py-1 rounded border bg-[#151e31] border-[#1e293b] shrink-0">
                  <span className="text-[#94a3b8] text-[10px] uppercase font-bold tracking-wider px-2">{t('tray')}:</span>
                  {['seated', 'extracted', 'bench'].map((pose) => (
                    <button
                      key={pose}
                      onClick={() => setAmmoTrayPose(pose)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${ammoTrayPose === pose
                        ? 'bg-amber-500 text-slate-900'
                        : 'text-[#94a3b8] hover:text-white'
                        }`}
                    >
                      {pose === 'seated' ? t('poseSeated') : pose === 'extracted' ? t('poseExtracted') : t('poseBench')}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-1.5 cursor-pointer px-2 py-1 rounded border bg-[#151e31] border-[#1e293b] shrink-0">
                  <input
                    type="checkbox"
                    checked={showAmmoRounds}
                    onChange={(e) => setShowAmmoRounds(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span className="text-amber-400 text-[10px] font-bold uppercase tracking-wider">{t('showRounds')}</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer px-2 py-1 rounded border bg-[#151e31] border-[#1e293b] shrink-0">
                  <input
                    type="checkbox"
                    checked={showMagnetXray}
                    onChange={(e) => setShowMagnetXray(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span className="text-cyan-400 text-[10px] font-bold uppercase tracking-wider">{t('magnetXray')}</span>
                </label>
              </>
            )}
          </div>
        </header>

        <div className="flex-1 w-full min-h-0 relative overflow-hidden">
          {/* Three.js Canvas Mount */}
          <div
            ref={mountRef}
            className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
          />

          {/* Top-Left Assembled Dimensions HUD (mm + inches) */}
          {(() => {
            const d =
              activeTab === 'bench'
                ? { w: width, l: depth, h: totalStackedHeightMm }
                : activeTab === 'ammo'
                  ? { w: ammoShellX, l: ammoShellY, h: ammoShellZ }
                  : activeTab === 'orbital'
                    ? { w: orbitalSize, l: orbitalSize, h: orbitalTotalHeightMm }
                    : { w: cargoWidth, l: cargoLength, h: cargoHeight * 2 };
            const toIn = (mm) => (mm / 25.4).toFixed(1);

            return (
              <div className="pointer-events-none absolute top-3 left-3 z-10 px-3 py-2 rounded-lg bg-[#0f172a]/85 backdrop-blur-sm border border-[#1e293b] shadow-lg">
                <div className="text-[9px] font-bold uppercase tracking-wider text-[#38bdf8]">
                  {t('assembledSize')}
                </div>
                <div className="text-xs font-mono font-bold text-white leading-snug">
                  {d.w} × {d.l} × {d.h} mm
                </div>
                <div className="text-[10px] font-mono text-[#94a3b8]">
                  {toIn(d.w)}{t('inchUnit')} {t('dimW')} × {toIn(d.l)}{t('inchUnit')} {t('dimD')} × {toIn(d.h)}{t('inchUnit')} {t('dimH')}
                </div>
              </div>
            );
          })()}

          {/* Bottom-Center Dismissible 3D Controls Hint */}
          {showViewportHint && (
            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 max-w-[92%]">
              <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[#0f172a]/85 backdrop-blur-sm border border-[#38bdf8]/30 text-[11px] text-[#cbd5e1] shadow-lg whitespace-nowrap">
                <span>
                  {activeTab === 'bench' ? t('hintBench') : t('hintDefault')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowViewportHint(false)}
                  className="text-[#94a3b8] hover:text-white font-bold leading-none pl-1"
                  title={t('dismissHint')}
                >
                  ✕
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}