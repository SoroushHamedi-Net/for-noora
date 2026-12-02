// ============================================================
// Master App State Machine & Orchestrator
// Stages: 0 (Entry) -> 1 (Question) -> 2 (Closet) -> 3 (3D Bouquet) -> 4 (Date Pass)
// ============================================================

import { createAudioManager } from './audio.js';
import { createConfettiSystem } from './confetti.js';
import { createQuestionController } from './question.js';
import { createClosetController, preloadSweaterImages, SWEATER_COLORS } from './closet.js';
import { createLilyBouquetController } from './lily-bouquet.js';
import { nextNickname } from './nicknames.js';

// ============================================================
// Permanent Delicate Rasht Rain Canvas (All Stages)
// ============================================================
function startPermanentRashtRain(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;
  if (!canvas || !ctx) return { pause: () => {}, resume: () => {} };

  let rafId = null;
  let running = true;
  let drops = [];
  let splashes = [];
  let W = 0;
  let H = 0;
  let DPR = 1;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  function seedDrops() {
    const count = W < 520 ? 58 : 92;
    drops = Array.from({ length: count }, () => ({
      x: Math.random() * (W + 80),
      y: Math.random() * H,
      len: 16 + Math.random() * 26,
      speed: 3.1 + Math.random() * 3.8,
      drift: -0.65 - Math.random() * 0.45,
      alpha: 0.35 + Math.random() * 0.20,
      tint: Math.random() < 0.65 ? '255, 245, 252' : '255, 224, 242',
      splashFloor: H * (0.65 + Math.random() * 0.32),
      canSplash: Math.random() < 0.22,
    }));
  }

  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.x += d.drift;
      d.y += d.speed;

      if (d.canSplash && d.y >= d.splashFloor) {
        splashes.push({
          x: d.x,
          y: d.y,
          r: 1.5,
          alpha: 0.42,
        });
        d.x = Math.random() * (W + 80);
        d.y = -25 - Math.random() * 60;
        continue;
      }

      if (d.y > H + 30 || d.x < -40) {
        d.x = Math.random() * (W + 80);
        d.y = -25 - Math.random() * 60;
      }

      ctx.beginPath();
      ctx.strokeStyle = `rgba(${d.tint}, ${d.alpha})`;
      ctx.lineWidth = 1.15;
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + d.drift * 2.5, d.y + d.len);
      ctx.stroke();
    }

    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.r += 0.45;
      s.alpha -= 0.025;
      if (s.alpha <= 0) {
        splashes.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255, 245, 252, ${s.alpha})`;
      ctx.lineWidth = 0.85;
      ctx.ellipse(s.x, s.y, s.r * 1.4, s.r * 0.48, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    rafId = requestAnimationFrame(frame);
  }

  function start() {
    resize();
    seedDrops();
    if (rafId === null) {
      running = true;
      rafId = requestAnimationFrame(frame);
    }
  }

  function pause() {
    running = false;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function resume() {
    if (!running) {
      running = true;
      rafId = requestAnimationFrame(frame);
    }
  }

  window.addEventListener('resize', () => {
    resize();
    seedDrops();
  });

  start();

  return { pause, resume };
}

// ============================================================
// Initialize Application
// ============================================================
function initApp() {
  preloadSweaterImages();

  const stages = [
    document.getElementById('stage-0'),
    document.getElementById('stage-1'),
    document.getElementById('stage-2'),
    document.getElementById('stage-3'),
    document.getElementById('stage-4'),
  ];

  const themeMeta = document.querySelector('meta[name="theme-color"]');

  const appState = {
    currentStage: 0,
    selectedSweater: SWEATER_COLORS.navy,
    bouquetFullscreen: false,
  };

  // Systems
  const audio = createAudioManager({
    pillEl: document.getElementById('audio-pill'),
    labelEl: document.getElementById('audio-label'),
  });

  const confetti = createConfettiSystem(document.getElementById('confetti-canvas'));
  const rashtRain = startPermanentRashtRain(document.getElementById('rasht-rain-canvas'));
  const bouquet = createLilyBouquetController(document.getElementById('lily-canvas'));

  const finaleCardEl = document.getElementById('finale-card');
  const toggleBouquetViewBtn = document.getElementById('btn-toggle-bouquet-view');
  const ticketGuestNameEl = document.getElementById('ticket-guest-name');
  const ticketSweaterDot = document.getElementById('ticket-sweater-dot');
  const ticketSweaterName = document.getElementById('ticket-sweater-name');

  function setBackdropMode(velvet) {
    document.body.classList.toggle('mode-velvet', velvet);
    document.body.classList.toggle('mode-pastel', !velvet);
    if (themeMeta) {
      themeMeta.setAttribute('content', velvet ? '#0d0410' : '#ffd6eb');
    }
  }

  function updateTicketSweater(sweater) {
    appState.selectedSweater = sweater;
    if (ticketSweaterDot) {
      ticketSweaterDot.style.background = sweater.hex;
    }
    if (ticketSweaterName) {
      ticketSweaterName.textContent = `${sweater.name} 🧶`;
    }
  }

  function updateTicketGuest() {
    if (ticketGuestNameEl) {
      ticketGuestNameEl.textContent = `نورا — ${nextNickname()} 🍓`;
    }
  }

  function setBouquetFullscreen(hidden) {
    appState.bouquetFullscreen = hidden;
    finaleCardEl?.classList.toggle('is-hidden', hidden);
    if (toggleBouquetViewBtn) {
      toggleBouquetViewBtn.setAttribute('aria-pressed', String(hidden));
      const span = toggleBouquetViewBtn.querySelector('span');
      if (span) {
        span.textContent = hidden ? 'نمایش متن و دعوت‌نامه 💌' : 'تماشای کامل دسته گل 💐';
      }
    }
  }

  // Stage 1: Question
  const question = createQuestionController({
    stageEl: stages[1],
    cardEl: document.getElementById('question-card'),
    titleEl: document.getElementById('stage1-title'),
    portalEl: document.getElementById('runaway-portal'),
    dockEl: document.getElementById('no-slot'),
    yesBtn: document.getElementById('btn-yes'),
    noBtn: document.getElementById('btn-no'),
    helperEl: document.getElementById('question-helper'),
    toastEl: document.getElementById('yes-celebration-toast'),
    toastTextEl: document.getElementById('yes-celebration-text'),
    skipBtn: document.getElementById('btn-skip-to-closet'),
    confetti,
    onComplete: () => goToStage(2),
  });

  // Stage 2: Virtual Closet
  const closet = createClosetController({
    subtitleEl: document.getElementById('closet-subtitle'),
    sweaterWrapEl: document.getElementById('sweater-wrap'),
    sweaterPhotoEl: document.getElementById('sweater-photo'),
    zipperZoneEl: document.getElementById('zipper-zone'),
    zipperWedgeEl: document.getElementById('zipper-wedge'),
    zipperPullEl: document.getElementById('zipper-pull'),
    teethLeftEl: document.getElementById('teeth-left'),
    teethRightEl: document.getElementById('teeth-right'),
    teethStemEl: document.getElementById('teeth-stem'),
    zipperHintEl: document.getElementById('zipper-hint'),
    toastEl: document.getElementById('sweater-toast'),
    swatchBtns: Array.from(document.querySelectorAll('.swatch-btn')),
    creamTagEl: document.getElementById('cream-tag'),
    careBtn: document.getElementById('care-label-btn'),
    careModalEl: document.getElementById('care-modal'),
    careOwnerEl: document.getElementById('care-owner-val'),
    careCloseBtn: document.getElementById('btn-close-care'),
    pickBtn: document.getElementById('btn-pick-sweater'),
    isSoundMuted: () => audio.isMuted(),
    onPickSweater: chosen => {
      updateTicketSweater(chosen);
      setBouquetFullscreen(false);
      goToStage(3, { resetBloom: true });
    },
  });

  function goToStage(nextIndex, { resetBloom = false } = {}) {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const prevIndex = appState.currentStage;
    appState.currentStage = nextIndex;

    // Always re-dock #btn-no when leaving Stage 1
    if (prevIndex === 1 && nextIndex !== 1) {
      question.dockNoButton();
    }

    if (nextIndex === 2) {
      closet.refreshSubtitle();
    }
    if (nextIndex === 4) {
      updateTicketGuest();
    }

    stages.forEach((el, idx) => {
      if (!el) return;
      const active = idx === nextIndex;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-hidden', String(!active));
      el.inert = !active;
      if (active) {
        const scroller = el.querySelector('.stage-scroll');
        if (scroller) scroller.scrollTop = 0;
      }
    });

    setBackdropMode(nextIndex >= 3);

    if (nextIndex === 3) {
      bouquet.start({ resetBloom: resetBloom || prevIndex < 3 });
    } else {
      bouquet.pause();
    }
  }

  // Stage 0 -> Stage 1 (Open Gift & Unlock Audio)
  const openGiftBtn = document.getElementById('btn-open-gift');
  openGiftBtn?.addEventListener('click', () => {
    audio.unlockAndStart({ restart: true });
    confetti.burst({ count: 48, originX: 0.5, originY: 0.48, spread: 0.85 });
    goToStage(1);
  });

  // Stage 3: Toggle Full Bouquet View
  toggleBouquetViewBtn?.addEventListener('click', () => {
    setBouquetFullscreen(!appState.bouquetFullscreen);
  });

  // Stage 3 -> Stage 4 (Date Pass Ticket)
  const acceptDateBtn = document.getElementById('btn-accept-date');
  acceptDateBtn?.addEventListener('click', () => {
    confetti.burst({ count: 60, originX: 0.5, originY: 0.52, spread: 1.0 });
    goToStage(4);
  });

  // Stage 4: Back to Bouquet
  const backToBouquetBtn = document.getElementById('btn-back-to-bouquet');
  backToBouquetBtn?.addEventListener('click', () => {
    setBouquetFullscreen(false);
    goToStage(3, { resetBloom: false });
  });

  // Stage 4: Replay from Stage 0
  const replayAllBtn = document.getElementById('btn-replay-all');
  replayAllBtn?.addEventListener('click', () => {
    question.reset();
    closet.reset();
    bouquet.resetView();
    setBouquetFullscreen(false);
    updateTicketSweater(SWEATER_COLORS.navy);
    goToStage(0);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      rashtRain.pause();
      if (appState.currentStage === 3) bouquet.pause();
    } else {
      rashtRain.resume();
      if (appState.currentStage === 3) bouquet.start({ resetBloom: false });
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
