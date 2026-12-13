import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ---------- Data & Constants ---------- */
const SHEET_URL = new URL('../Images/stride-sheet.webp', import.meta.url).href;
const SW = 2688;
const SH = 1520;
const BH = (849 + 8) / (403 + 8); // ~2.085158

const FLAVOURS = [
  {
    name: 'Peanut Cocoa',
    lines: ['PEANUT', 'COCOA'],
    color: '#b79474',
    box: [98, 145, 403, 849],
    bit: 1,
    ingredients: 'Peanuts, oats, dates, cocoa, pea protein, sea salt.'
  },
  {
    name: 'Berry Oat',
    lines: ['BERRY', 'OAT'],
    color: '#ab9ac4',
    box: [620, 145, 402, 849],
    bit: 0,
    ingredients: 'Oats, blueberries, raspberries, dates, pea protein, almonds.'
  },
  {
    name: 'Salted Caramel',
    lines: ['SALTED', 'CARAMEL'],
    color: '#d1ad6c',
    box: [1137, 145, 402, 849],
    bit: 2,
    ingredients: 'Dates, cashews, oats, pea protein, sea salt, vanilla.'
  },
  {
    name: 'Mint Chip',
    lines: ['MINT', 'CHIP'],
    color: '#94bdb4',
    box: [1661, 145, 402, 849],
    bit: 3,
    ingredients: 'Oats, dark chocolate, almonds, pea protein, peppermint oil.'
  },
  {
    name: 'Strawberry',
    lines: ['STRAW', 'BERRY'],
    color: '#d396a7',
    box: [2184, 145, 403, 849],
    bit: 4,
    ingredients: 'Oats, strawberries, dates, cashews, pea protein, lemon.'
  }
];

const BITS = [
  [650, 1090, 340, 305],
  [110, 1125, 280, 255],
  [1175, 1110, 320, 285],
  [1680, 1085, 380, 305],
  [2280, 1095, 250, 295]
];

const HERO_BITS = [
  { x: 0.12, y: 0.20, size: 120, rot: -18, bit: 0 },
  { x: 0.86, y: 0.18, size: 96, rot: 22, bit: 2 },
  { x: 0.07, y: 0.74, size: 84, rot: 12, bit: 3 },
  { x: 0.655, y: 0.15, size: 78, rot: -10, bit: 4 },
  { x: 0.205, y: 0.885, size: 70, rot: 30, bit: 1 }
];

const ARC_SLOTS = [
  { dx: 0, dy: 0, h: 430, rz: 0, ry: 0 },
  { dx: 245, dy: 24, h: 330, rz: 4, ry: 16 },
  { dx: 452, dy: 44, h: 312, rz: 8, ry: 26 },
  { dx: 660, dy: 80, h: 296, rz: 12, ry: 34 },
  { dx: 860, dy: 118, h: 280, rz: 15, ry: 40 }
];

const STEPS = [
  { num: '01', head: 'REAL FOOD,<br>FIRST!', cap: "Oats, nuts, fruit.<br>Nothing you can't say.", ry: 0 },
  { num: '02', head: 'PRESSED,<br>NOT BAKED!', cap: 'Real ingredients.<br>Clean energy.', ry: 180 },
  { num: '03', head: 'WRAPPED<br>SAME DAY.', cap: 'Cold-pressed at dawn.<br>Sealed by noon.', ry: 360 },
  { num: '04', head: null, cap: '12 grams of plant protein.<br>No crash.', ry: 720 }
];

/* ---------- Utilities & Easing ---------- */
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mod5 = (j) => ((j % 5) + 5) % 5;
const easeSineInOut = (t) => -(Math.cos(Math.PI * clamp(t)) - 1) / 2;

function cubicBezier(p1x, p1y, p2x, p2y) {
  const cx = 3 * p1x, bx = 3 * (p2x - p1x) - cx, ax = 1 - cx - bx;
  const cy = 3 * p1y, by = 3 * (p2y - p1y) - cy, ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const sampleDX = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-5) break;
      const d = sampleDX(t);
      if (Math.abs(d) < 1e-5) break;
      t -= err / d;
    }
    t = clamp(t);
    let lo = 0, hi = 1;
    if (Math.abs(sampleX(t) - x) > 1e-4) {
      for (let i = 0; i < 12; i++) {
        t = (lo + hi) * 0.5;
        if (sampleX(t) < x) lo = t; else hi = t;
      }
    }
    return sampleY(t);
  };
}

const easeGlide = cubicBezier(0.25, 0.75, 0.2, 1);
const easeSweep = cubicBezier(0.16, 1, 0.3, 1);

function sprStyle(box, pad = 0) {
  const x = box[0] - pad;
  const y = box[1] - pad;
  const w = box[2] + 2 * pad;
  const h = box[3] + 2 * pad;
  return {
    size: `${(SW / w) * 100}% ${(SH / h) * 100}%`,
    pos: `${(x / (SW - w)) * 100}% ${(y / (SH - h)) * 100}%`
  };
}

function applySprite(el, box, pad = 0) {
  const s = sprStyle(box, pad);
  el.style.backgroundSize = s.size;
  el.style.backgroundPosition = s.pos;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `rgb(${r},${g},${b})`;
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- DOM References ---------- */
const body = document.body;
const canvas = document.getElementById('gl');
const introEl = document.getElementById('intro');
const introVideo = document.getElementById('introVideo');
const skipBtn = document.getElementById('skip');
const navEl = document.getElementById('nav');
const brandEl = navEl.querySelector('.brand');
const pillEl = navEl.querySelector('.pill');
const pillHl = navEl.querySelector('.pill-hl');
const pillLinks = [...pillEl.querySelectorAll('a')];
const navRightEl = navEl.querySelector('.nav-right');
const bagBtn = document.getElementById('bagBtn');
const bagBadge = document.getElementById('bagBadge');
const cartSummary = document.getElementById('cartSummary');
const cartClear = document.getElementById('cartClear');

const flavorsEl = document.getElementById('flavors');
const revealEl = document.getElementById('reveal');
const ringsEl = document.getElementById('rings');
const bitsEl = document.getElementById('bits');
const arcEl = document.getElementById('arc');
const playBtn = document.getElementById('play');
const titleEl = document.getElementById('title');
const titleWrap = document.getElementById('titleWrap');
const countEl = document.getElementById('count');
const autoBtn = document.getElementById('auto');
const autoIcon = document.getElementById('autoIcon');

const insideEl = document.getElementById('inside');
const inDarkEl = document.getElementById('inDark');
const inFront = document.getElementById('inFront');
const inFrontFrame = document.getElementById('inFrontFrame');
const inNumEl = document.getElementById('inNum');
const inBarEl = document.getElementById('inBar');
const inHeadEl = document.getElementById('inHead');
const inIconsEl = document.getElementById('inIcons');
const inIconBtns = [...inIconsEl.querySelectorAll('.in-icon')];
const inCapEl = document.getElementById('inCap');
const stormEl = document.getElementById('storm');

const shopEl = document.getElementById('shop');
const cardsEl = document.getElementById('cards');

const rangeEl = document.getElementById('range');
const glowEl = document.getElementById('glow');
const slotEls = [...glowEl.querySelectorAll('.slot')];
const thumbsEl = document.getElementById('thumbs');
const buyBtn = document.getElementById('buy');
const buyLabel = document.getElementById('buyLabel');

/* ---------- State ---------- */
const motionMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
let reducedMotion = motionMQ.matches;

let vw = window.innerWidth;
let vh = window.innerHeight;
let heroH = flavorsEl.getBoundingClientRect().height || vh;

let heroEntered = false;
let introStamped = false;
let videoStarted = false;

let pos = -2.6;
let target = 1;
let activeFlav = 1; // Berry Oat
let autoplayOn = !reducedMotion;
let lastInteraction = performance.now();
let heroVisRatio = 1;

let slideAnim = null;
let revealAnim = null;
let counterTimers = [];
let isDragging = false;
let dragInfo = null;

let currentStep = 0;
let flipTween = null;
let currentFlipRy = 0;
let stepTextTimer = null;

let cartCount = 0;
let packSlots = [null, null, null];
let packTouched = false;
let autoFillStarted = false;
let autoFillTimers = [];
let buyResetTimer = null;
let snappedCardOnce = false;

const cardTilts = FLAVOURS.map(() => ({ x: 0, y: 0 }));
let pokeTween = null;

/* ---------- Populate DOM Sprites ---------- */
const heroBitNodes = HERO_BITS.map((b, i) => {
  const div = document.createElement('div');
  div.className = 'bit spr';
  div.dataset.bit = String(b.bit);
  const box = BITS[b.bit];
  applySprite(div, box, 0);
  div.style.left = `${b.x * 100}%`;
  div.style.top = `${b.y * 100}%`;
  div.style.width = `calc(${b.size} * var(--u) * var(--bit-s, 1))`;
  div.style.aspectRatio = `${box[2]} / ${box[3]}`;
  div.style.transform = `translate(-50%, -50%) rotate(${b.rot}deg)`;
  bitsEl.appendChild(div);
  return { el: div, cfg: b, idx: i };
});

function updateMobileBitScale() {
  bitsEl.style.setProperty('--bit-s', vw < 820 ? '1.3' : '1');
}
updateMobileBitScale();

const stormSeeds = [];
const rngStorm = seeded(4201);
for (let i = 0; i < 20; i++) {
  const el = document.createElement('div');
  el.className = 'storm-piece spr';
  stormEl.appendChild(el);
  stormSeeds.push({
    el,
    angle: rngStorm() * Math.PI * 2,
    ph: i / 20 + rngStorm() * 0.03,
    spin: (rngStorm() < 0.5 ? -1 : 1) * (180 + rngStorm() * 180),
    sizeFactor: 0.7 + rngStorm() * 0.7,
    useSelected: i < 14,
    randomBit: Math.floor(rngStorm() * BITS.length),
    box: BITS[0]
  });
}

function refreshStormBits() {
  const selBit = FLAVOURS[activeFlav].bit;
  for (const p of stormSeeds) {
    const bitIdx = p.useSelected ? selBit : p.randomBit;
    p.box = BITS[bitIdx];
    applySprite(p.el, p.box, 0);
  }
}
refreshStormBits();

const cardEls = FLAVOURS.map((f, idx) => {
  const card = document.createElement('article');
  card.className = 'card' + (idx === activeFlav ? ' live' : '');
  card.style.backgroundColor = f.color;
  card.style.transitionDelay = `${idx * 80}ms`;
  card.dataset.idx = String(idx);

  const h3 = document.createElement('h3');
  h3.className = 'card-name';
  h3.innerHTML = f.lines.join('<br>');

  const pk = document.createElement('div');
  pk.className = 'pk spr';
  applySprite(pk, f.box, 4);

  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'add-btn';
  add.setAttribute('aria-label', `Add a bag of ${f.name} to the cart`);
  add.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>';

  card.append(h3, pk, add);
  cardsEl.appendChild(card);

  card.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = card.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width, 0, 1) - 0.5;
    const y = clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5;
    cardTilts[idx].x = x;
    cardTilts[idx].y = y;
    card.classList.add('settled');
    card.style.transitionDelay = '0ms';
    card.style.transform = `translateY(-8px) rotateX(${-y * 12}deg) rotateY(${x * 12}deg)`;
    card.style.boxShadow = '0 24px 40px -18px rgba(40,30,20,.35)';
  });

  const resetCardTilt = () => {
    cardTilts[idx].x = 0;
    cardTilts[idx].y = 0;
    card.classList.remove('pressed');
    card.style.transform = '';
    card.style.boxShadow = '';
  };

  card.addEventListener('pointerleave', resetCardTilt);
  card.addEventListener('pointercancel', resetCardTilt);

  card.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.add-btn')) return;
    card.classList.add('pressed');
  });

  window.addEventListener('pointerup', () => {
    card.classList.remove('pressed');
  });

  card.addEventListener('click', (e) => {
    if (e.target.closest('.add-btn')) return;
    if (idx === activeFlav && document.documentElement.classList.contains('gl')) {
      if (!reducedMotion) pokeTween = { start: performance.now(), dur: 500 };
    } else if (!reducedMotion) {
      pk.classList.remove('poking');
      void pk.offsetWidth;
      pk.classList.add('poking');
    }
  });

  add.addEventListener('click', (e) => {
    e.stopPropagation();
    flyToCart([pk], 1);
  });

  return { card, pk, add };
});

const thumbBadgeEls = FLAVOURS.map((f, idx) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'thumb';
  btn.setAttribute('aria-label', `Add ${f.name} bar to 3-pack`);

  const box = document.createElement('span');
  box.className = 'thumb-box';
  box.style.backgroundColor = f.color;

  const bar = document.createElement('span');
  bar.className = 'thumb-bar spr';
  applySprite(bar, f.box, 4);

  const badge = document.createElement('span');
  badge.className = 'thumb-badge';
  badge.setAttribute('aria-hidden', 'true');

  box.append(bar, badge);

  const label = document.createElement('span');
  label.className = 'thumb-name';
  label.textContent = f.name;

  btn.append(box, label);
  thumbsEl.appendChild(btn);

  btn.addEventListener('click', () => {
    markPackTouched();
    const emptyIdx = packSlots.indexOf(null);
    if (emptyIdx !== -1) {
      setPackSlot(emptyIdx, idx, true);
    }
  });

  return badge;
});

/* ---------- Title & Counter Helpers ---------- */
const measureCtx = document.createElement('canvas').getContext('2d');

function measureArchivoWidth(text) {
  measureCtx.font = '400 100px "Archivo Black", sans-serif';
  return measureCtx.measureText(text.toUpperCase()).width || 100;
}

function fitHeroTitle() {
  const name = FLAVOURS[activeFlav].name.toUpperCase();
  if (vh <= 500 && vw > vh) {
    titleEl.style.fontSize = '36px';
  } else if (vw < 820) {
    const words = name.split(' ');
    const longestW = Math.max(...words.map(measureArchivoWidth));
    const maxPx = clamp(vw * 0.125, 40, 64);
    const fitPx = ((vw - 36) * 100) / longestW;
    titleEl.style.fontSize = `${Math.min(maxPx, fitPx)}px`;
  } else {
    const u = Math.min(vw / 1440, vh / 900);
    const w = measureArchivoWidth(name);
    titleEl.style.fontSize = `${Math.min(96 * u, (760 * u * 100) / w)}px`;
  }
  const r = titleEl.getBoundingClientRect();
  document.documentElement.style.setProperty('--title-h', `${Math.round(r.height)}px`);
}

function buildTitleLayer(name) {
  const layer = document.createElement('span');
  layer.className = 'title-layer';
  const words = name.toUpperCase().split(' ');
  let charIndex = 0;
  for (const word of words) {
    const wSpan = document.createElement('span');
    wSpan.className = 'word';
    for (const ch of word) {
      const cSpan = document.createElement('span');
      cSpan.className = 'ch';
      cSpan.textContent = ch;
      cSpan.dataset.ci = String(charIndex++);
      wSpan.appendChild(cSpan);
    }
    layer.appendChild(wSpan);
  }
  return layer;
}

function setTitleImmediate(idx) {
  titleWrap.replaceChildren(buildTitleLayer(FLAVOURS[idx].name));
  fitHeroTitle();
}

function animateTitleSwap(idx, dir) {
  const name = FLAVOURS[idx].name;
  if (reducedMotion) {
    setTitleImmediate(idx);
    return;
  }
  const oldLayers = [...titleWrap.querySelectorAll('.title-layer')];
  const outSign = dir >= 0 ? -110 : 110;
  const inSign = dir >= 0 ? 110 : -110;

  for (const oldLayer of oldLayers) {
    oldLayer.classList.add('out');
    const oldChars = [...oldLayer.querySelectorAll('.ch')];
    if (oldChars.length === 0) {
      oldLayer.remove();
      continue;
    }
    oldChars.forEach((ch, i) => {
      const anim = ch.animate(
        [
          { transform: 'translateY(0%)', opacity: 1 },
          { transform: `translateY(${outSign}%)`, opacity: 0 }
        ],
        {
          duration: 300,
          delay: i * 11,
          easing: 'cubic-bezier(.45,0,.75,.3)',
          fill: 'forwards'
        }
      );
      if (i === oldChars.length - 1) {
        anim.onfinish = () => oldLayer.remove();
      }
    });
  }

  const newLayer = buildTitleLayer(name);
  titleWrap.appendChild(newLayer);
  fitHeroTitle();
  const newChars = [...newLayer.querySelectorAll('.ch')];
  newChars.forEach((ch, i) => {
    ch.style.opacity = '0';
    ch.style.transform = `translateY(${inSign}%)`;
    const anim = ch.animate(
      [
        { transform: `translateY(${inSign}%)`, opacity: 0 },
        { transform: 'translateY(0%)', opacity: 1 }
      ],
      {
        duration: 620,
        delay: 120 + i * 22,
        easing: 'cubic-bezier(.22,1,.36,1)',
        fill: 'forwards'
      }
    );
    anim.onfinish = () => {
      ch.style.opacity = '';
      ch.style.transform = '';
      anim.cancel();
    };
  });
}

function formatCount(idx) {
  return String(idx + 1).padStart(2, '0');
}

function animateCounterSwap(idx, dir) {
  const label = formatCount(idx);
  counterTimers.forEach(clearTimeout);
  counterTimers = [];
  if (reducedMotion) {
    countEl.textContent = label;
    return;
  }
  const outDy = dir >= 0 ? '-10px' : '10px';
  const inDy = dir >= 0 ? '14px' : '-14px';
  countEl.getAnimations().forEach((a) => a.cancel());
  countEl.animate(
    [
      { translate: '0 0', opacity: 1 },
      { translate: `0 ${outDy}`, opacity: 0 }
    ],
    { duration: 220, easing: 'cubic-bezier(.5,0,.75,0)', fill: 'forwards' }
  );
  counterTimers.push(setTimeout(() => {
    countEl.textContent = label;
    const anim = countEl.animate(
      [
        { translate: `0 ${inDy}`, opacity: 0 },
        { translate: '0 0', opacity: 1 }
      ],
      { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }
    );
    anim.onfinish = () => {
      countEl.style.translate = '';
      countEl.style.opacity = '';
      anim.cancel();
    };
  }, 60));
}

setTitleImmediate(activeFlav);
countEl.textContent = formatCount(activeFlav);

/* ---------- Autoplay Toggle ---------- */
function renderAutoIcon() {
  autoBtn.setAttribute('aria-pressed', String(autoplayOn));
  if (autoplayOn) {
    autoIcon.innerHTML = '<rect x="2" y="1.5" width="2.2" height="7" rx="1"/><rect x="5.8" y="1.5" width="2.2" height="7" rx="1"/>';
  } else {
    autoIcon.innerHTML = '<path d="M2.5 1.5L8.5 5L2.5 8.5Z"/>';
  }
}
renderAutoIcon();

autoBtn.addEventListener('click', () => {
  autoplayOn = !autoplayOn;
  lastInteraction = performance.now();
  renderAutoIcon();
});

/* ---------- Nav & Smooth Scrolling ---------- */
const sections = ['flavors', 'inside', 'shop', 'range'].map((id) => document.getElementById(id));
let lastHlLeft = -1;
let lastHlWidth = -1;

function updateNavState(force = false) {
  const scrollTrigger = vh * 0.35;
  let activeId = 'flavors';
  for (const sec of sections) {
    if (sec.getBoundingClientRect().top <= scrollTrigger) {
      activeId = sec.id;
    }
  }
  let activeLink = pillLinks[0];
  for (const a of pillLinks) {
    const isAct = a.dataset.sec === activeId;
    a.classList.toggle('active', isAct);
    if (isAct) activeLink = a;
  }

  const l = activeLink.offsetLeft;
  const w = activeLink.offsetWidth;
  if (force || l !== lastHlLeft || w !== lastHlWidth) {
    lastHlLeft = l;
    lastHlWidth = w;
    pillHl.style.left = `${l}px`;
    pillHl.style.width = `${w}px`;
  }

  const navMid = (navEl.offsetHeight || 64) * 0.5;
  const shopR = shopEl.getBoundingClientRect();
  const rangeR = rangeEl.getBoundingClientRect();
  const overRange = rangeR.top <= navMid;
  const overShop = !overRange && shopR.top <= navMid && shopR.bottom > navMid;
  navEl.classList.toggle('dark', overRange);
  navEl.classList.toggle('light', overShop);
}

let wheelTarget = window.scrollY;
let wheelCurrent = window.scrollY;
let wheelGliding = false;
const isFinePointer = window.matchMedia('(pointer: fine)').matches;

function stopWheelGlide() {
  wheelGliding = false;
  wheelTarget = window.scrollY;
  wheelCurrent = window.scrollY;
}

window.addEventListener('wheel', (e) => {
  if (reducedMotion || !isFinePointer || body.classList.contains('locked')) return;
  if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  if (!wheelGliding) {
    wheelCurrent = window.scrollY;
    wheelTarget = window.scrollY;
    wheelGliding = true;
  }
  const mult = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vh : 1;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
  wheelTarget = clamp(wheelTarget + e.deltaY * mult, 0, maxScroll);
}, { passive: false });

window.addEventListener('keydown', () => {
  if (wheelGliding) stopWheelGlide();
});
window.addEventListener('pointerdown', () => {
  if (wheelGliding) stopWheelGlide();
});

function smoothScrollToY(y) {
  stopWheelGlide();
  window.scrollTo({ top: y, behavior: reducedMotion ? 'auto' : 'smooth' });
}

document.querySelectorAll('#nav a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    const id = link.getAttribute('href').slice(1);
    const targetEl = document.getElementById(id);
    if (!targetEl) return;
    e.preventDefault();
    const top = window.scrollY + targetEl.getBoundingClientRect().top;
    smoothScrollToY(top);
  });
});

document.getElementById('offBtn').addEventListener('click', () => {
  const top = window.scrollY + rangeEl.getBoundingClientRect().top;
  smoothScrollToY(top);
});
document.getElementById('dibsBtn').addEventListener('click', () => {
  const top = window.scrollY + shopEl.getBoundingClientRect().top;
  smoothScrollToY(top);
});

/* ---------- Cart & Fly-to-Cart ---------- */
function updateCartUI(bounceBadge = false) {
  bagBtn.setAttribute('aria-label', `Shopping basket, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`);
  bagBadge.textContent = String(cartCount);
  bagBadge.classList.toggle('visible', cartCount > 0);
  cartSummary.textContent = `${cartCount} ${cartCount === 1 ? 'item' : 'items'} in your basket.`;

  if (bounceBadge && cartCount > 0 && !reducedMotion) {
    bagBadge.animate(
      [
        { transform: 'scale(0)' },
        { transform: 'scale(1.5)', offset: 0.6 },
        { transform: 'scale(1)' }
      ],
      { duration: 350, easing: 'cubic-bezier(.22,.8,.24,1)' }
    );
  }
}

cartClear.addEventListener('click', () => {
  cartCount = 0;
  updateCartUI(false);
});

function flyToCart(sourceEls, countDelta) {
  if (reducedMotion) {
    cartCount += countDelta;
    updateCartUI(false);
    return;
  }

  const bagRect = bagBtn.getBoundingClientRect();
  const bx = bagRect.left + bagRect.width / 2;
  const by = bagRect.top + bagRect.height / 2;

  let remaining = sourceEls.length;
  sourceEls.forEach((srcEl, i) => {
    const sr = srcEl.getBoundingClientRect();
    const cs = getComputedStyle(srcEl);
    const clone = document.createElement('div');
    clone.className = 'fly-bar spr';
    clone.style.left = `${sr.left}px`;
    clone.style.top = `${sr.top}px`;
    clone.style.width = `${sr.width}px`;
    clone.style.height = `${sr.height}px`;
    clone.style.backgroundSize = cs.backgroundSize;
    clone.style.backgroundPosition = cs.backgroundPosition;
    document.body.appendChild(clone);

    const sx = sr.left + sr.width / 2;
    const sy = sr.top + sr.height / 2;
    const dx = bx - sx;
    const dy = by - sy;
    const k = Math.min(0.2, 30 / Math.max(1, sr.height));
    const lift = Math.min(160, 0.35 * Math.abs(dy) + 60);

    const anim = clone.animate(
      [
        { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1 },
        {
          transform: `translate(${0.4 * dx}px, ${0.4 * dy - lift}px) scale(${0.45 + k}) rotate(-10deg)`,
          opacity: 1,
          offset: 0.45
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-18deg)`,
          opacity: 0.15
        }
      ],
      {
        duration: 900,
        delay: i * 120,
        easing: 'cubic-bezier(.5,0,.2,1)',
        fill: 'forwards'
      }
    );

    anim.onfinish = () => {
      clone.remove();
      bagBtn.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.18)', offset: 0.5 },
          { transform: 'scale(1)' }
        ],
        { duration: 320, easing: 'ease-out' }
      );
      remaining--;
      if (remaining === 0) {
        cartCount += countDelta;
        updateCartUI(true);
      }
    };
  });
}

/* ---------- Section 4: 3-Pack Builder ---------- */
function markPackTouched() {
  packTouched = true;
  autoFillTimers.forEach(clearTimeout);
  autoFillTimers = [];
}

function pulseGlow(flavIdx) {
  const [r, g, b] = hexToRgb(FLAVOURS[flavIdx].color);
  glowEl.style.setProperty('--g', `rgba(${r},${g},${b},0.72)`);
  if (!reducedMotion) {
    glowEl.classList.remove('pulsing');
    void glowEl.offsetWidth;
    glowEl.classList.add('pulsing');
  }
}

function renderBuilder() {
  const counts = [0, 0, 0, 0, 0];
  let filledCount = 0;

  slotEls.forEach((slot, i) => {
    const fIdx = packSlots[i];
    const barEl = slot.querySelector('.slot-bar');
    const rmBtn = slot.querySelector('.slot-rm');
    if (fIdx === null) {
      slot.classList.remove('filled');
      rmBtn.disabled = true;
      rmBtn.setAttribute('aria-label', `Empty slot ${i + 1}`);
    } else {
      counts[fIdx]++;
      filledCount++;
      slot.classList.add('filled');
      applySprite(barEl, FLAVOURS[fIdx].box, 4);
      rmBtn.disabled = false;
      rmBtn.setAttribute('aria-label', `Remove ${FLAVOURS[fIdx].name} from slot ${i + 1}`);
    }
  });

  thumbBadgeEls.forEach((badge, idx) => {
    const c = counts[idx];
    if (c === 0) {
      badge.classList.remove('active');
      badge.textContent = '';
    } else if (c === 1) {
      badge.classList.add('active');
      badge.textContent = '✓';
    } else {
      badge.classList.add('active');
      badge.textContent = String(c);
    }
  });

  if (!buyResetTimer) {
    const rem = 3 - filledCount;
    buyBtn.disabled = rem > 0;
    buyLabel.textContent = rem > 0 ? `Pick ${rem} More` : 'Add To Cart';
  }
}

function setPackSlot(slotIdx, flavIdx, withPulse = true) {
  packSlots[slotIdx] = flavIdx;
  renderBuilder();
  if (withPulse && flavIdx !== null) {
    pulseGlow(flavIdx);
  }
}

slotEls.forEach((slot, i) => {
  slot.querySelector('.slot-rm').addEventListener('click', () => {
    if (packSlots[i] === null) return;
    markPackTouched();
    setPackSlot(i, null, false);
  });
});

buyBtn.addEventListener('click', () => {
  if (packSlots.includes(null) || buyResetTimer) return;
  markPackTouched();
  const sourceBars = slotEls.map((s) => s.querySelector('.slot-bar'));
  flyToCart(sourceBars, 1);

  setTimeout(() => {
    packSlots = [null, null, null];
    renderBuilder();
    buyBtn.classList.add('added');
    buyBtn.disabled = true;
    buyLabel.textContent = 'Added to cart';
    buyResetTimer = setTimeout(() => {
      buyResetTimer = null;
      buyBtn.classList.remove('added');
      renderBuilder();
    }, 1600);
  }, 60);
});

renderBuilder();

/* ---------- IntersectionObservers ---------- */
const heroObs = new IntersectionObserver((entries) => {
  for (const e of entries) heroVisRatio = e.intersectionRatio;
}, { threshold: [0, 0.25, 0.5, 0.6, 0.8, 1] });
heroObs.observe(flavorsEl);

const shopObs = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      shopEl.classList.add('revealed');
      shopObs.disconnect();
    }
  }
}, { threshold: 0.18 });
shopObs.observe(shopEl);

const rangeObs = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      rangeEl.classList.add('revealed');
      if (!packTouched && !autoFillStarted && e.intersectionRatio >= 0.3) {
        autoFillStarted = true;
        const f0 = activeFlav;
        const seq = [f0, (f0 + 1) % 5, (f0 + 2) % 5];
        const delays = reducedMotion ? [0, 0, 0] : [250, 410, 570];
        seq.forEach((flav, slotIdx) => {
          autoFillTimers.push(setTimeout(() => {
            if (!packTouched && packSlots[slotIdx] === null) {
              setPackSlot(slotIdx, flav, true);
            }
          }, delays[slotIdx]));
        });
      }
    }
  }
}, { threshold: [0.18, 0.3] });
rangeObs.observe(rangeEl);

/* ---------- Section 2 Step & Crossfade Helpers ---------- */
function stepHeadHTML(stepIdx, flavIdx) {
  if (stepIdx < 3) return STEPS[stepIdx].head;
  const words = FLAVOURS[flavIdx].name.toUpperCase().split(' ');
  return words.map((w) => (w.length > 9 ? `<span class="sm">${w}</span>` : w)).join('<br>');
}

function crossfadeEl(el, newHTML) {
  if (el._fadeTimer) {
    clearTimeout(el._fadeTimer);
    el._fadeTimer = null;
  }
  if (reducedMotion) {
    el.innerHTML = newHTML;
    return;
  }
  el.getAnimations().forEach((a) => a.cancel());
  el.animate(
    [
      { transform: 'translateY(0px)', opacity: 1 },
      { transform: 'translateY(-10px)', opacity: 0 }
    ],
    { duration: 240, easing: 'ease-in', fill: 'forwards' }
  );
  el._fadeTimer = setTimeout(() => {
    el._fadeTimer = null;
    el.getAnimations().forEach((a) => a.cancel());
    el.innerHTML = newHTML;
    const anim = el.animate(
      [
        { transform: 'translateY(14px)', opacity: 0 },
        { transform: 'translateY(0px)', opacity: 1 }
      ],
      { duration: 460, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }
    );
    anim.onfinish = () => {
      el.style.transform = '';
      el.style.opacity = '';
      anim.cancel();
    };
  }, 40);
}

function applyStepChange(newStep) {
  currentStep = newStep;
  inIconBtns.forEach((btn, idx) => btn.classList.toggle('active', idx === newStep));
  const targetRy = STEPS[newStep].ry;
  if (stepTextTimer) clearTimeout(stepTextTimer);

  if (reducedMotion) {
    flipTween = null;
    currentFlipRy = targetRy;
    inNumEl.textContent = STEPS[newStep].num;
    inHeadEl.innerHTML = stepHeadHTML(newStep, activeFlav);
    inCapEl.innerHTML = STEPS[newStep].cap;
    return;
  }

  const halfTurns = clamp(Math.abs(targetRy - currentFlipRy) / 180, 0.4, 2);
  const dur = 720 * halfTurns;
  flipTween = { from: currentFlipRy, to: targetRy, start: performance.now(), dur };
  const textDelay = 0.38 * Math.min(dur, 720);
  stepTextTimer = setTimeout(() => {
    crossfadeEl(inNumEl, STEPS[newStep].num);
    crossfadeEl(inHeadEl, stepHeadHTML(newStep, activeFlav));
    crossfadeEl(inCapEl, STEPS[newStep].cap);
  }, textDelay);
}

inIconBtns.forEach((btn, stepIdx) => {
  btn.addEventListener('click', () => {
    const insideTop = window.scrollY + insideEl.getBoundingClientRect().top;
    const travel = Math.max(1, insideEl.offsetHeight - vh);
    const pMid = (stepIdx + 0.5) * 0.19;
    smoothScrollToY(insideTop + pMid * travel);
  });
});

/* ---------- Three.js 3D Setup ---------- */
let renderer, scene, camera;
const frontTextures = new Array(5).fill(null);
const backTextures = new Array(5).fill(null);
let poolBars = [];
let travellerBar = null;
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();

function buildBarGeometries() {
  const frontGeo = new THREE.PlaneGeometry(1, BH, 30, 64);
  const posAttr = frontGeo.attributes.position;
  const uvAttr = frontGeo.attributes.uv;
  const CR = 0.062;

  for (let i = 0; i < posAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    const ex = Math.abs(2 * u - 1);
    const ev = Math.min(v, 1 - v);
    let z;
    if (ev < CR) {
      z = 0.006 + 0.006 * Math.abs(Math.sin(u * Math.PI * 34));
    } else {
      const across = Math.pow(Math.max(0, 1 - Math.pow(ex, 2.6)), 0.62);
      const along = Math.pow(clamp((ev - CR) / 0.11, 0, 1), 0.7);
      z = 0.012 + 0.118 * across * along + 0.004 * Math.sin(23 * u + 31 * v) * across;
    }
    posAttr.setZ(i, z);
  }
  frontGeo.computeVertexNormals();

  const backGeo = frontGeo.clone();
  const bPos = backGeo.attributes.position;
  const bUv = backGeo.attributes.uv;
  for (let i = 0; i < bPos.count; i++) {
    bPos.setZ(i, -bPos.getZ(i));
    bUv.setX(i, 1 - bUv.getX(i));
  }
  const idxAttr = backGeo.index;
  for (let i = 0; i < idxAttr.count; i += 3) {
    const tmp = idxAttr.array[i + 1];
    idxAttr.array[i + 1] = idxAttr.array[i + 2];
    idxAttr.array[i + 2] = tmp;
  }
  idxAttr.needsUpdate = true;
  backGeo.computeVertexNormals();

  return { frontGeo, backGeo };
}

function createShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(1, 1.9);
  const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 124);
  grad.addColorStop(0, 'rgba(30,18,40,0.55)');
  grad.addColorStop(0.5, 'rgba(30,18,40,0.25)');
  grad.addColorStop(1, 'rgba(30,18,40,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrapLines(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(test).width <= maxW) {
      cur = test;
    } else {
      if (cur) lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function buildFlavourTextures(img) {
  const sc = img.naturalWidth / SW;
  const scY = img.naturalHeight / SH;

  FLAVOURS.forEach((f, idx) => {
    const [bx, by, bw, bh] = f.box;
    const W = Math.round((bw + 8) * 1.5 * 0.75);
    const H = Math.round(W * BH);
    const sx = (bx - 4) * sc;
    const sy = (by - 4) * scY;
    const sw = (bw + 8) * sc;
    const sh = (bh + 8) * scY;

    const fc = document.createElement('canvas');
    fc.width = W;
    fc.height = H;
    const fctx = fc.getContext('2d');
    fctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    const fTex = new THREE.CanvasTexture(fc);
    fTex.colorSpace = THREE.SRGBColorSpace;
    fTex.anisotropy = 8;
    frontTextures[idx] = fTex;

    const bc = document.createElement('canvas');
    bc.width = W;
    bc.height = H;
    const ctx = bc.getContext('2d');

    ctx.save();
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, H);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const sealH = H * 0.075;
    ctx.fillStyle = f.color;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(0, 0, W, sealH);
    ctx.fillRect(0, H - sealH, W, sealH);
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, sealH, W, H - sealH * 2);

    ctx.globalAlpha = 1;
    const sheen = ctx.createLinearGradient(0, 0, W, 0);
    sheen.addColorStop(0, 'rgba(0,0,0,0.10)');
    sheen.addColorStop(0.28, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(0.5, 'rgba(0,0,0,0)');
    sheen.addColorStop(0.8, 'rgba(0,0,0,0.04)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, sealH, W, H - sealH * 2);
    ctx.restore();

    const ink = mixHex(f.color, '#1c1a1f', 0.78);
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `400 ${0.085 * W}px "Archivo Black", sans-serif`;
    ctx.fillText('STRIDE', W * 0.5, H * 0.15);

    ctx.font = `500 ${0.042 * W}px "DM Mono", monospace`;
    ctx.fillText(`${f.name.toUpperCase()} · 50 G`, W * 0.5, H * 0.185);

    const px = W * 0.15, py = H * 0.215, pw = W * 0.70, ph = H * 0.36;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundRectPath(ctx, px, py, pw, ph, 0.03 * W);
    ctx.fill();

    const padX = px + 0.045 * W;
    const rightX = px + pw - 0.045 * W;
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.font = `400 ${0.058 * W}px "Archivo Black", sans-serif`;
    ctx.fillText('NUTRITION', padX, py + 0.032 * H);

    ctx.font = `400 ${0.032 * W}px "DM Mono", monospace`;
    ctx.fillText('Serving size 1 bar (50 g)', padX, py + 0.064 * H);

    ctx.fillRect(padX, py + 0.082 * H, rightX - padX, Math.max(1.5, 0.002 * H));

    const rows = [
      ['Calories', '210', 500],
      ['Protein', '12 g', 500],
      ['Total fat', '9 g', 400],
      ['Carbohydrate', '22 g', 400],
      ['Fibre', '6 g', 400],
      ['Sugars', '8 g', 400],
      ['Salt', '0.2 g', 400]
    ];
    rows.forEach(([label, val, weight], ri) => {
      const ry = py + (0.114 + ri * 0.034) * H;
      ctx.fillStyle = ink;
      ctx.font = `${weight} ${0.032 * W}px "DM Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText(label, padX, ry);
      ctx.textAlign = 'right';
      ctx.fillText(val, rightX, ry);
      if (ri < rows.length - 1) {
        ctx.fillStyle = 'rgba(28,26,31,0.16)';
        ctx.fillRect(padX, ry + 0.017 * H, rightX - padX, 1);
      }
    });

    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.font = `500 ${0.034 * W}px "DM Mono", monospace`;
    ctx.fillText('INGREDIENTS', px, H * 0.62);

    ctx.font = `400 ${0.034 * W}px "DM Mono", monospace`;
    const ingLines = wrapLines(ctx, f.ingredients, pw);
    ingLines.forEach((line, li) => {
      ctx.fillText(line, px, H * 0.648 + li * (0.022 * H));
    });

    const bwCard = W * 0.52, bhCard = H * 0.105, bxCard = (W - bwCard) * 0.5, byCard = H * 0.735;
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    roundRectPath(ctx, bxCard, byCard, bwCard, bhCard, 0.02 * W);
    ctx.fill();

    ctx.fillStyle = ink;
    const rngBar = seeded(777 + idx * 31);
    let curX = bxCard + bwCard * 0.09;
    const endX = bxCard + bwCard * 0.91;
    const barY = byCard + bhCard * 0.14;
    const barH = bhCard * 0.56;
    while (curX < endX - 2) {
      const wBar = Math.max(1.2, (0.006 + rngBar() * 0.016) * W);
      if (curX + wBar <= endX) ctx.fillRect(curX, barY, wBar, barH);
      curX += wBar + (0.006 + rngBar() * 0.014) * W;
    }
    ctx.font = `400 ${0.027 * W}px "DM Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`5 060918 42010${idx + 1}`, W * 0.5, byCard + bhCard * 0.84);

    ctx.font = `500 ${0.034 * W}px "DM Mono", monospace`;
    ctx.fillText('PRESSED, NOT BAKED!', W * 0.5, H * 0.885);

    const bTex = new THREE.CanvasTexture(bc);
    bTex.colorSpace = THREE.SRGBColorSpace;
    bTex.anisotropy = 8;
    backTextures[idx] = bTex;
  });
}

function createBarInstance(frontGeo, backGeo, shadowGeo, shadowTex) {
  const group = new THREE.Group();
  group.rotation.order = 'ZYX';

  const matProps = {
    transparent: true,
    alphaTest: 0.5,
    roughness: 0.45,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.42
  };
  const frontMat = new THREE.MeshPhysicalMaterial(matProps);
  const backMat = new THREE.MeshPhysicalMaterial(matProps);

  const frontMesh = new THREE.Mesh(frontGeo, frontMat);
  const backMesh = new THREE.Mesh(backGeo, backMat);
  group.add(frontMesh, backMesh);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.renderOrder = -1;

  scene.add(shadowMesh);
  scene.add(group);

  return {
    group,
    frontMesh,
    backMesh,
    frontMat,
    backMat,
    shadowMesh,
    shadowMat,
    flavourIdx: -1
  };
}

function setBarFlavour(bar, flavIdx) {
  if (bar.flavourIdx === flavIdx && bar.frontMat.map) return;
  if (frontTextures[flavIdx] && backTextures[flavIdx]) {
    bar.frontMat.map = frontTextures[flavIdx];
    bar.backMat.map = backTextures[flavIdx];
    bar.frontMat.needsUpdate = true;
    bar.backMat.needsUpdate = true;
    bar.flavourIdx = flavIdx;
  }
}

function placeBar(bar, st) {
  if (!st || st.op <= 0.01 || !bar.frontMat.map) {
    bar.group.visible = false;
    bar.shadowMesh.visible = false;
    return;
  }
  bar.group.visible = true;
  bar.shadowMesh.visible = true;

  const s = st.h / BH;
  const sx = st.sx ?? 1;
  const sy = st.sy ?? 1;
  const wx = st.x - vw / 2;
  const wy = vh / 2 - st.y;
  const wz = st.z || 0;

  bar.group.position.set(wx, wy, wz);
  bar.group.scale.set(s * sx, s * sy, s);
  const rxRad = (st.rx || 0) * (Math.PI / 180);
  const ryRad = (st.ry || 0) * (Math.PI / 180);
  const rzRad = -(st.rz || 0) * (Math.PI / 180);
  bar.group.rotation.set(rxRad, ryRad, rzRad, 'ZYX');

  bar.frontMat.opacity = st.op;
  bar.backMat.opacity = st.op;

  bar.shadowMesh.position.set(wx, wy - 0.05 * st.h, wz - 0.32 * st.h);
  bar.shadowMesh.rotation.set(0, 0, rzRad);
  bar.shadowMesh.scale.set(
    s * sx * Math.max(0.3, Math.abs(Math.cos(ryRad))),
    s * sy,
    1
  );
  bar.shadowMat.opacity = 0.5 * st.op * (st.shadow ?? 1);
}

/* ---------- Arc Geometry & State ---------- */
function heroMetrics() {
  const isPhone = vw < 820;
  const u = isPhone
    ? Math.min(vw / 560, heroH / 980)
    : Math.min(vw / 1440, vh / 900);
  const cx = vw / 2;
  let cy = heroH / 2 - 78 * u;
  if (isPhone) {
    cy = heroH <= 500 && vw > heroH
      ? heroH * 0.42
      : heroH < 620
        ? heroH * 0.37
        : heroH * 0.4;
  }
  const spread = isPhone ? 1.02 : 1;
  return { isPhone, u, cx, cy, spread };
}

function evalArcState(j, posNow, now, metrics, fadeMul = 1) {
  const k = j - posNow;
  const ak = Math.min(4, Math.abs(k));
  const sign = k < 0 ? -1 : 1;
  const idx0 = Math.min(3, Math.floor(ak));
  const idx1 = idx0 + 1;
  const frac = ak - idx0;

  const s0 = ARC_SLOTS[idx0];
  const s1 = ARC_SLOTS[idx1];
  const dx = lerp(s0.dx, s1.dx, frac) * sign * metrics.spread;
  const dy = lerp(s0.dy, s1.dy, frac);
  const h = lerp(s0.h, s1.h, frac) * metrics.u;
  const rz = lerp(s0.rz, s1.rz, frac) * sign;
  const ry = lerp(s0.ry, s1.ry, frac) * sign;
  const z = -Math.abs(k) * 34 * metrics.u;

  const kOp = ak <= 3.3 ? 1 : clamp(1 - (ak - 3.3) / 0.6);
  const op = kOp * fadeMul;

  let x = metrics.cx + dx * metrics.u;
  let y = metrics.cy + dy * metrics.u;
  let finalRz = rz;

  if (!reducedMotion) {
    const b = Math.sin((now / 4600) * Math.PI * 2 + 1.37 * j);
    y -= (0.5 * b + 0.5) * 9 * metrics.u;
    finalRz += 0.4 * b;
  }

  return { x, y, h, rz: finalRz, ry, rx: 0, z, op, sx: 1, sy: 1, shadow: 1 };
}

function lerpState(a, b, t) {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    h: lerp(a.h, b.h, t),
    rz: lerp(a.rz, b.rz, t),
    ry: lerp(a.ry, b.ry, t),
    rx: lerp(a.rx, b.rx, t),
    z: lerp(a.z, b.z, t),
    op: lerp(a.op, b.op, t),
    sx: lerp(a.sx, b.sx, t),
    sy: lerp(a.sy, b.sy, t),
    shadow: lerp(a.shadow, b.shadow, t)
  };
}

/* ---------- Flavour Change & Circle Reveal ---------- */
function finishRevealNow() {
  if (!revealAnim) return;
  document.documentElement.style.setProperty('--flav', revealAnim.color);
  revealEl.style.setProperty('--rv', 'transparent');
  revealEl.style.webkitMaskImage = '';
  revealEl.style.maskImage = '';
  revealAnim = null;
}

function startReveal(color) {
  finishRevealNow();
  if (reducedMotion) {
    document.documentElement.style.setProperty('--flav', color);
    return;
  }
  const m = heroMetrics();
  const R = 1.45 * Math.max(
    Math.hypot(m.cx, m.cy),
    Math.hypot(vw - m.cx, m.cy),
    Math.hypot(m.cx, heroH - m.cy),
    Math.hypot(vw - m.cx, heroH - m.cy)
  );
  revealEl.style.setProperty('--rv', color);
  revealAnim = { color, start: performance.now(), dur: 420, cx: m.cx, cy: m.cy, R };
}

function triggerTwelvePercentEffects(newIdx, dir) {
  cardEls.forEach(({ card }, i) => card.classList.toggle('live', i === newIdx));
  refreshStormBits();
  if (currentStep === 3) {
    crossfadeEl(inHeadEl, stepHeadHTML(3, newIdx));
  }
  animateTitleSwap(newIdx, dir);
  animateCounterSwap(newIdx, dir);
  startReveal(FLAVOURS[newIdx].color);
}

function goTo(newTarget, customDur = null) {
  const roundedTo = Math.round(newTarget);
  const prevRounded = Math.round(target);
  const dir = roundedTo >= prevRounded ? 1 : -1;
  const newFlav = mod5(roundedTo);

  if (slideAnim && !slideAnim.effectsFired) {
    slideAnim.effectsFired = true;
    triggerTwelvePercentEffects(slideAnim.nextFlav, slideAnim.dir);
  }
  finishRevealNow();

  const flavChanged = newFlav !== activeFlav;
  activeFlav = newFlav;
  target = roundedTo;
  lastInteraction = performance.now();

  if (reducedMotion) {
    pos = target;
    slideAnim = null;
    if (flavChanged) {
      triggerTwelvePercentEffects(newFlav, dir);
    }
    return;
  }

  const slotsDist = Math.abs(target - pos);
  const dur = customDur ?? (650 + Math.max(0, slotsDist - 1) * 160);
  slideAnim = {
    from: pos,
    to: target,
    start: performance.now(),
    dur,
    ease: easeGlide,
    effectsFired: !flavChanged,
    nextFlav: newFlav,
    dir
  };
}

/* ---------- Controls: Next, Keyboard, Pointer Drag & Tap ---------- */
playBtn.addEventListener('click', () => {
  goTo(target + 1);
});

window.addEventListener('keydown', (e) => {
  if (!heroEntered || heroVisRatio < 0.5) return;
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    goTo(target + 1);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    goTo(target - 1);
  }
});

function raycastHeroBars(clientX, clientY) {
  if (!camera) return null;
  pointerNDC.x = (clientX / vw) * 2 - 1;
  pointerNDC.y = -(clientY / vh) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);
  const meshes = [];
  for (const b of poolBars) {
    if (b.group.visible) meshes.push(b.frontMesh, b.backMesh);
  }
  if (travellerBar && travellerBar.group.visible && Math.abs(target - pos) < 4) {
    meshes.push(travellerBar.frontMesh, travellerBar.backMesh);
  }
  const hits = raycaster.intersectObjects(meshes, false);
  return hits.length ? hits[0].object.userData.barIndex : null;
}

arcEl.addEventListener('pointermove', (e) => {
  if (isDragging) {
    lastInteraction = performance.now();
    return;
  }
  if (e.pointerType === 'mouse' && heroEntered) {
    const hitJ = raycastHeroBars(e.clientX, e.clientY);
    arcEl.style.cursor = hitJ !== null ? 'pointer' : 'grab';
  }
});

arcEl.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !heroEntered) return;
  lastInteraction = performance.now();
  dragInfo = {
    id: e.pointerId,
    startX: e.clientX,
    lastX: e.clientX,
    lastT: performance.now(),
    pos0: pos,
    vel: 0,
    active: false
  };
});

window.addEventListener('pointermove', (e) => {
  if (!dragInfo || e.pointerId !== dragInfo.id) return;
  const now = performance.now();
  lastInteraction = now;
  const dxTotal = e.clientX - dragInfo.startX;

  if (!dragInfo.active) {
    if (Math.abs(dxTotal) <= 6) return;
    dragInfo.active = true;
    isDragging = true;
    slideAnim = null;
    body.classList.add('dragging');
    try { arcEl.setPointerCapture(e.pointerId); } catch {}
  }

  const m = heroMetrics();
  const slotPx = 245 * m.u * m.spread;
  pos = dragInfo.pos0 - dxTotal / Math.max(40, slotPx);

  const dt = Math.max(1, now - dragInfo.lastT);
  const instVel = -(e.clientX - dragInfo.lastX) / (Math.max(40, slotPx) * dt);
  dragInfo.vel = lerp(dragInfo.vel, instVel, 0.4);
  dragInfo.lastX = e.clientX;
  dragInfo.lastT = now;
});

function endArcPointer(e, isCancel) {
  if (!dragInfo || e.pointerId !== dragInfo.id) return;
  const info = dragInfo;
  dragInfo = null;

  if (info.active) {
    isDragging = false;
    body.classList.remove('dragging');
    try { arcEl.releasePointerCapture(e.pointerId); } catch {}
    if (isCancel && Math.abs(pos - Math.round(pos)) < 0.02) {
      goTo(Math.round(pos), 120);
      return;
    }
    const flickSlots = clamp(info.vel * 220, -2, 2);
    const snapTo = Math.round(pos + flickSlots);
    const snapDur = Math.max(380, 650 * Math.min(1, Math.abs(snapTo - pos) + 0.35));
    goTo(snapTo, snapDur);
  } else if (!isCancel) {
    const hitJ = raycastHeroBars(e.clientX, e.clientY);
    if (hitJ !== null && hitJ !== target) {
      goTo(hitJ);
    }
  }
}

window.addEventListener('pointerup', (e) => endArcPointer(e, false));
window.addEventListener('pointercancel', (e) => endArcPointer(e, true));

/* ---------- Intro & Hero Entrance ---------- */
function enterHero(instant = false) {
  if (heroEntered) return;
  heroEntered = true;
  body.classList.remove('locked');
  lastInteraction = performance.now();

  if (instant) {
    introEl.hidden = true;
    navEl.classList.remove('pre-enter');
    ringsEl.classList.remove('pre-enter');
    playBtn.classList.remove('pre-enter');
    countEl.classList.remove('pre-enter');
    autoBtn.classList.remove('pre-enter');
    pos = 1;
    target = 1;
    heroBitNodes.forEach(({ el }) => { el.style.opacity = '0.55'; });
    updateNavState(true);
    return;
  }

  introEl.classList.add('fading');
  setTimeout(() => { introEl.hidden = true; }, 360);

  navEl.classList.remove('pre-enter');
  const pillIsFixedBottom = getComputedStyle(pillEl).position === 'fixed';
  if (!pillIsFixedBottom) {
    navEl.animate(
      [{ transform: 'translateY(-110%)' }, { transform: 'translateY(0)' }],
      { duration: 900, easing: 'cubic-bezier(.22,.9,.24,1)' }
    );
  } else {
    [brandEl, navRightEl].forEach((el) => {
      el.animate(
        [{ transform: 'translateY(-140%)' }, { transform: 'translateY(0)' }],
        { duration: 900, easing: 'cubic-bezier(.22,.9,.24,1)' }
      );
    });
    pillEl.animate(
      [{ transform: 'translate(-50%, 160%)' }, { transform: 'translate(-50%, 0)' }],
      { duration: 900, easing: 'cubic-bezier(.22,.9,.24,1)' }
    );
  }

  ringsEl.classList.remove('pre-enter');
  ringsEl.animate(
    [
      { opacity: 0, transform: 'translate(-50%, -50%) scale(0.85)' },
      { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' }
    ],
    { duration: 1100, easing: 'ease-out' }
  );

  [
    [playBtn, 500],
    [countEl, 620],
    [autoBtn, 740]
  ].forEach(([el, delay]) => {
    el.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 600, delay, easing: 'ease-out', fill: 'backwards' }
    );
    el.classList.remove('pre-enter');
  });

  pos = -2.6;
  target = 1;
  slideAnim = {
    from: -2.6,
    to: 1,
    start: performance.now(),
    dur: 1700,
    ease: easeSweep,
    effectsFired: true,
    nextFlav: 1,
    dir: 1
  };

  heroBitNodes.forEach(({ el, idx }) => {
    el.animate(
      [{ opacity: 0 }, { opacity: 0.6 }],
      { duration: 900, delay: 300 + 90 * idx, easing: 'ease-out', fill: 'forwards' }
    );
    const dx = (idx % 2 === 0 ? 1 : -1) * (12 + (idx % 3));
    const dy = -(22 + 3 * idx);
    const drot = (idx % 2 === 0 ? 1 : -1) * (10 + (idx % 3));
    el.animate(
      [
        { transform: 'translate(0px, 0px) rotate(0deg)' },
        { transform: `translate(${dx}px, ${dy}px) rotate(${drot}deg)` },
        { transform: 'translate(0px, 0px) rotate(0deg)' }
      ],
      {
        duration: 7000 + 900 * idx,
        iterations: Infinity,
        easing: 'ease-in-out',
        composite: 'add'
      }
    );
  });

  updateNavState(true);
}

function showIntroStamp() {
  if (introStamped || heroEntered) return;
  introStamped = true;
  try { introVideo.pause(); } catch {}
  introEl.classList.add('stamped');
  setTimeout(() => enterHero(false), 380 + 650);
}

if (reducedMotion) {
  enterHero(true);
} else {
  skipBtn.addEventListener('click', () => enterHero(false));

  const startVideo = () => {
    if (videoStarted || introStamped || heroEntered) return;
    videoStarted = true;
    try { introVideo.currentTime = 0.55; } catch {}
    const p = introVideo.play();
    if (p && p.catch) p.catch(() => showIntroStamp());
  };

  if (introVideo.readyState >= 3) {
    startVideo();
  } else {
    introVideo.addEventListener('canplay', startVideo, { once: true });
  }

  introVideo.addEventListener('timeupdate', () => {
    if (introVideo.currentTime >= 4.6) showIntroStamp();
  });
  introVideo.addEventListener('ended', showIntroStamp, { once: true });
  introVideo.addEventListener('error', showIntroStamp, { once: true });

  setTimeout(() => {
    if (!videoStarted && !introStamped && !heroEntered) showIntroStamp();
  }, 3500);

  setTimeout(() => {
    if (!heroEntered) enterHero(false);
  }, 9000);
}

/* ---------- Resize & Camera Calibration ---------- */
function handleResize() {
  vw = window.innerWidth;
  vh = window.innerHeight;
  heroH = flavorsEl.getBoundingClientRect().height || vh;

  canvas.style.height = `${vh}px`;

  const usePhoneFrame = vw < 820 && !(vh <= 500 && vw > vh);
  const k = usePhoneFrame ? Math.min(vw / 390, vh / 780) : Math.min(vw / 1440, vh / 900);
  document.documentElement.style.setProperty('--k', String(k));

  if (renderer && camera) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, vw < 820 ? 1.75 : 2));
    renderer.setSize(vw, vh, false);
    const D = clamp(1500 * Math.min(vw / 1440, vh / 900), 1000, 2200);
    camera.position.set(0, 0, D);
    camera.fov = 2 * Math.atan((vh / 2) / D) * (180 / Math.PI);
    camera.aspect = vw / vh;
    camera.near = 10;
    camera.far = 4 * D;
    camera.updateProjectionMatrix();
  }

  updateMobileBitScale();
  fitHeroTitle();
  updateNavState(true);
  requestAnimationFrame(() => updateNavState(true));
}

window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', handleResize);
}

motionMQ.addEventListener('change', (e) => {
  reducedMotion = e.matches;
  if (reducedMotion) {
    autoplayOn = false;
    renderAutoIcon();
  }
  updateMobileBitScale();
});

/* ---------- WebGL Initialization ---------- */
function initWebGL() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, vw / vh, 10, 6000);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
  keyLight.position.set(-0.6, 0.9, 1.4);
  scene.add(keyLight);

  const { frontGeo, backGeo } = buildBarGeometries();
  const shadowGeo = new THREE.PlaneGeometry(1.25, 1.04 * BH);
  const shadowTex = createShadowTexture();

  for (let i = 0; i < 11; i++) {
    poolBars.push(createBarInstance(frontGeo, backGeo, shadowGeo, shadowTex));
  }
  travellerBar = createBarInstance(frontGeo, backGeo, shadowGeo, shadowTex);

  document.documentElement.classList.add('gl');
  handleResize();
}

initWebGL();
handleResize();

const fontsReady = Promise.all([
  document.fonts.load('400 100px "Archivo Black"'),
  document.fonts.load('400 32px "DM Mono"'),
  document.fonts.load('500 32px "DM Mono"'),
  document.fonts.load('700 32px "Inter"')
]);

const sheetImg = new Image();
sheetImg.crossOrigin = 'anonymous';
const sheetReady = new Promise((resolve) => {
  sheetImg.onload = () => resolve(sheetImg);
  sheetImg.onerror = () => resolve(null);
  sheetImg.src = SHEET_URL;
});

Promise.all([fontsReady, sheetReady]).then(([, img]) => {
  fitHeroTitle();
  updateNavState(true);
  if (img && renderer) {
    buildFlavourTextures(img);
  }
});

/* ---------- Main Frame Loop ---------- */
let prevNow = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(64, Math.max(1, now - prevNow));
  prevNow = now;

  if (wheelGliding) {
    wheelCurrent += (wheelTarget - wheelCurrent) * (1 - Math.exp(-dt / 120));
    window.scrollTo(0, wheelCurrent);
    if (Math.abs(wheelTarget - wheelCurrent) < 0.5) {
      window.scrollTo(0, wheelTarget);
      wheelGliding = false;
    }
  }

  if (
    autoplayOn &&
    !reducedMotion &&
    heroEntered &&
    !isDragging &&
    !slideAnim &&
    heroVisRatio >= 0.6 &&
    document.visibilityState === 'visible' &&
    now - lastInteraction >= 3200
  ) {
    lastInteraction = now;
    goTo(target + 1);
  }

  if (slideAnim) {
    const u = clamp((now - slideAnim.start) / slideAnim.dur);
    pos = lerp(slideAnim.from, slideAnim.to, slideAnim.ease(u));
    if (!slideAnim.effectsFired && u >= 0.12) {
      slideAnim.effectsFired = true;
      triggerTwelvePercentEffects(slideAnim.nextFlav, slideAnim.dir);
    }
    if (u >= 1) {
      pos = slideAnim.to;
      slideAnim = null;
    }
  }

  if (revealAnim) {
    const u = clamp((now - revealAnim.start) / revealAnim.dur);
    const r = revealAnim.R * easeGlide(u);
    const f = Math.max(60, 0.35 * r);
    const mask = `radial-gradient(circle at ${revealAnim.cx}px ${revealAnim.cy}px, #000 ${Math.max(0, r - f)}px, transparent ${r}px)`;
    revealEl.style.webkitMaskImage = mask;
    revealEl.style.maskImage = mask;
    if (u >= 1) finishRevealNow();
  }

  updateNavState(false);

  const insideR = insideEl.getBoundingClientRect();
  const shopR = shopEl.getBoundingClientRect();
  const travel = Math.max(1, insideR.height - vh);
  const p = clamp(-insideR.top / travel);
  const step = Math.min(3, Math.floor(Math.min(p, 0.759) / 0.19));
  const q = clamp((p - 0.76) / 0.24);

  if (step !== currentStep) {
    applyStepChange(step);
  }

  if (flipTween) {
    const u = clamp((now - flipTween.start) / flipTween.dur);
    currentFlipRy = lerp(flipTween.from, flipTween.to, easeSineInOut(u));
    if (u >= 1) {
      currentFlipRy = flipTween.to;
      flipTween = null;
    }
  }

  let pinY = 0;
  if (insideR.bottom <= 0 || insideR.top >= vh) {
    inFront.style.visibility = 'hidden';
  } else {
    inFront.style.visibility = 'visible';
    pinY = insideR.top > 0 ? insideR.top : (insideR.bottom < vh ? insideR.bottom - vh : 0);
    inFront.style.transform = `translate3d(0, ${pinY}px, 0)`;
  }

  const frontFade = 1 - clamp(4 * q);
  inFrontFrame.style.opacity = String(frontFade);
  inNumEl.style.opacity = String(frontFade);
  inDarkEl.style.opacity = String(clamp(3.5 * q) * 0.42);

  const inBarRect = inBarEl.getBoundingClientRect();
  const stormCx = inBarRect.left + inBarRect.width / 2;
  const stormCy = inBarRect.top + inBarRect.height / 2 - pinY;

  if (q <= 0 || q >= 1 || reducedMotion) {
    for (const piece of stormSeeds) {
      piece.el.style.opacity = '0';
    }
  } else {
    const R = 0.55 * Math.hypot(vw, vh);
    const baseSize = 0.085 * Math.min(vw, vh);
    const envOp = clamp(5 * q) * clamp(6 * (1 - q));
    for (const piece of stormSeeds) {
      const s = clamp((q - 0.45 * piece.ph) / 0.55);
      if (s <= 0 || s >= 1) {
        piece.el.style.opacity = '0';
        continue;
      }
      const radius = (0.06 + Math.pow(s, 1.5) * 0.95) * R;
      const px = stormCx + Math.cos(piece.angle) * radius;
      const py = stormCy + Math.sin(piece.angle) * radius * 0.8;
      const sc = (0.2 + 1.7 * s) * piece.sizeFactor;
      const rot = piece.spin * s;
      const w = baseSize;
      const h = baseSize * (piece.box[3] / piece.box[2]);
      piece.el.style.width = `${w}px`;
      piece.el.style.height = `${h}px`;
      piece.el.style.transform = `translate3d(${px - w / 2}px, ${py - h / 2}px, 0) scale(${sc}) rotate(${rot}deg)`;
      piece.el.style.opacity = String(Math.sin(Math.PI * s) * envOp);
    }
  }

  if (renderer && scene && camera) {
    const metrics = heroMetrics();
    const p1 = clamp(1 - insideR.top / vh);
    const p3 = clamp((vh - shopR.top) / (0.7 * vh));

    if (vw < 820 && !snappedCardOnce && p3 > 0) {
      snappedCardOnce = true;
      const liveCard = cardEls[activeFlav].card;
      cardsEl.scrollTo({
        left: liveCard.offsetLeft - (cardsEl.clientWidth - liveCard.offsetWidth) / 2,
        behavior: reducedMotion ? 'auto' : 'smooth'
      });
    }

    const poolFade = 1 - clamp(1.6 * p1);
    const jT = Math.round(target);
    const centerJ = Math.floor(pos);

    for (let slot = 0; slot < 11; slot++) {
      const j = centerJ - 5 + slot;
      const bar = poolBars[slot];
      if (j === jT || poolFade <= 0.01) {
        placeBar(bar, null);
        continue;
      }
      setBarFlavour(bar, mod5(j));
      bar.frontMesh.userData.barIndex = j;
      bar.backMesh.userData.barIndex = j;
      const st = evalArcState(j, pos, now, metrics, poolFade);
      placeBar(bar, st);
    }

    setBarFlavour(travellerBar, activeFlav);
    travellerBar.frontMesh.userData.barIndex = jT;
    travellerBar.backMesh.userData.barIndex = jT;

    const stateA = evalArcState(jT, pos, now, metrics, 1);

    const stormSpin = reducedMotion ? 0 : 720 * q;
    const bobY = reducedMotion ? 0 : Math.sin((now / 2600) * Math.PI * 2) * 6;
    const angleB = currentFlipRy + stormSpin;
    const stateB = {
      x: inBarRect.left + inBarRect.width / 2,
      y: inBarRect.top + inBarRect.height / 2 + bobY,
      h: inBarRect.height,
      rz: 14,
      ry: angleB,
      rx: 0,
      z: 0,
      op: 1,
      sx: 1,
      sy: 1,
      shadow: 1
    };

    const livePkRect = cardEls[activeFlav].pk.getBoundingClientRect();
    const tilt = cardTilts[activeFlav];
    let pokeSx = 1, pokeSy = 1;
    if (pokeTween) {
      const u = clamp((now - pokeTween.start) / pokeTween.dur);
      if (u < 0.3) {
        const t = u / 0.3;
        pokeSx = lerp(1, 1.06, t);
        pokeSy = lerp(1, 0.93, t);
      } else if (u < 0.6) {
        const t = (u - 0.3) / 0.3;
        pokeSx = lerp(1.06, 0.97, t);
        pokeSy = lerp(0.93, 1.04, t);
      } else {
        const t = (u - 0.6) / 0.4;
        pokeSx = lerp(0.97, 1, t);
        pokeSy = lerp(1.04, 1, t);
      }
      if (u >= 1) pokeTween = null;
    }

    const stateC = {
      x: livePkRect.left + livePkRect.width / 2,
      y: livePkRect.top + livePkRect.height / 2,
      h: livePkRect.height,
      rz: 0,
      ry: Math.round(angleB / 360) * 360 + tilt.x * 14,
      rx: -tilt.y * 14,
      z: 30,
      op: 1,
      sx: pokeSx,
      sy: pokeSy,
      shadow: 0.7
    };

    let travState = stateA;
    if (p1 > 0) travState = lerpState(travState, stateB, easeSineInOut(p1));
    if (p3 > 0) travState = lerpState(travState, stateC, easeSineInOut(p3));

    placeBar(travellerBar, travState);
    renderer.render(scene, camera);
  }
}

requestAnimationFrame(frame);
