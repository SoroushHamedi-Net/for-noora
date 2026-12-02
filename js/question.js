// ============================================================
// Stage 1: The Funny Question — Portal-Based Runaway "No"
// Reparents #btn-no into top-level #runaway-portal (zero transform/filter
// ancestors) so it NEVER disappears off-screen on Desktop or Mobile.
// ============================================================

import { nextNickname } from './nicknames.js';

export function createQuestionController({
  stageEl,
  cardEl,
  titleEl,
  portalEl,
  dockEl,
  yesBtn,
  noBtn,
  helperEl,
  toastEl,
  toastTextEl,
  skipBtn,
  confetti,
  onComplete,
}) {
  let attempts = 0;
  let completed = false;
  let autoTimer = null;
  let lastDodgeAt = 0;
  let lastTouchAt = 0;

  function setYesScale(scale, glowStrength) {
    if (!yesBtn) return;
    yesBtn.style.transform = `scale(${scale})`;
    if (glowStrength > 0) {
      yesBtn.style.boxShadow = `0 14px ${28 + glowStrength * 14}px rgba(255, 106, 169, ${0.45 + glowStrength * 0.2}), inset 0 2px 4px rgba(255, 255, 255, 0.95)`;
    } else {
      yesBtn.style.boxShadow = '';
    }
  }

  function inflateRect(rect, pad) {
    return {
      left: rect.left - pad,
      top: rect.top - pad,
      right: rect.right + pad,
      bottom: rect.bottom + pad,
    };
  }

  function rectsIntersect(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function getViewportMetrics() {
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const btnW = Math.max(noBtn ? noBtn.offsetWidth : 0, 130);
    const btnH = Math.max(noBtn ? noBtn.offsetHeight : 0, 44);
    const minX = 16;
    const maxX = Math.max(minX, vw - btnW - 16);
    const minY = 72; // Stays cleanly below top audio pill
    const maxY = Math.max(minY, vh - btnH - 24);
    return { vw, vh, btnW, btnH, minX, maxX, minY, maxY };
  }

  function sampleBestCandidate({ areaMinX, areaMaxX, areaMinY, areaMaxY, btnW, btnH, forbidden, curX, curY }) {
    const valid = [];
    for (let i = 0; i < 40; i++) {
      const x = areaMinX + Math.random() * Math.max(0, areaMaxX - areaMinX);
      const y = areaMinY + Math.random() * Math.max(0, areaMaxY - areaMinY);
      const box = { left: x, top: y, right: x + btnW, bottom: y + btnH };
      let hits = false;
      for (let z = 0; z < forbidden.length; z++) {
        if (rectsIntersect(box, forbidden[z])) {
          hits = true;
          break;
        }
      }
      if (!hits) {
        valid.push({ x, y, dist: Math.hypot(x - curX, y - curY) });
      }
    }
    if (valid.length === 0) return null;
    valid.sort((a, b) => b.dist - a.dist);
    const pool = Math.min(5, valid.length);
    return valid[Math.floor(Math.random() * pool)];
  }

  function findSafeCoords(curX, curY) {
    const { vw, btnW, btnH, minX, maxX, minY, maxY } = getViewportMetrics();
    const yesRect = yesBtn.getBoundingClientRect();
    const titleRect = titleEl ? titleEl.getBoundingClientRect() : null;
    const cardRect = cardEl ? cardEl.getBoundingClientRect() : null;

    // Preferred play area: expanded card box on desktop, full safe viewport on mobile
    let playMinX = minX;
    let playMaxX = maxX;
    let playMinY = minY;
    let playMaxY = maxY;

    if (vw >= 600 && cardRect) {
      playMinX = Math.max(minX, Math.min(maxX, cardRect.left - 48));
      playMaxX = Math.max(playMinX, Math.min(maxX, cardRect.right + 48 - btnW));
      playMinY = Math.max(minY, Math.min(maxY, cardRect.top - 60));
      playMaxY = Math.max(playMinY, Math.min(maxY, cardRect.bottom + 60 - btnH));
    }

    const forbiddenPrimary = [inflateRect(yesRect, 24)];
    if (titleRect) forbiddenPrimary.push(inflateRect(titleRect, 12));

    let picked = sampleBestCandidate({
      areaMinX: playMinX,
      areaMaxX: playMaxX,
      areaMinY: playMinY,
      areaMaxY: playMaxY,
      btnW,
      btnH,
      forbidden: forbiddenPrimary,
      curX,
      curY,
    });

    // Fallback: sample across full safe viewport avoiding only YES (+16px)
    if (!picked) {
      picked = sampleBestCandidate({
        areaMinX: minX,
        areaMaxX: maxX,
        areaMinY: minY,
        areaMaxY: maxY,
        btnW,
        btnH,
        forbidden: [inflateRect(yesRect, 16)],
        curX,
        curY,
      });
    }

    // Deterministic grid fallback if random sampling missed on ultra-cramped screens
    if (!picked) {
      const avoid = inflateRect(yesRect, 16);
      const gridValid = [];
      for (let r = 0; r <= 6; r++) {
        for (let c = 0; c <= 5; c++) {
          const x = minX + ((maxX - minX) * c) / 5;
          const y = minY + ((maxY - minY) * r) / 6;
          const box = { left: x, top: y, right: x + btnW, bottom: y + btnH };
          if (!rectsIntersect(box, avoid)) {
            gridValid.push({ x, y, dist: Math.hypot(x - curX, y - curY) });
          }
        }
      }
      if (gridValid.length > 0) {
        gridValid.sort((a, b) => b.dist - a.dist);
        picked = gridValid[0];
      }
    }

    const finalX = picked ? picked.x : minX;
    const finalY = picked ? picked.y : maxY;
    return {
      x: Math.max(minX, Math.min(maxX, finalX)),
      y: Math.max(minY, Math.min(maxY, finalY)),
    };
  }

  function dockNoButton() {
    if (!noBtn) return;
    if (dockEl && noBtn.parentElement !== dockEl) {
      dockEl.appendChild(noBtn);
    }
    noBtn.classList.remove('is-dodging');
    noBtn.style.position = '';
    noBtn.style.left = '';
    noBtn.style.top = '';
    noBtn.style.right = '';
    noBtn.style.bottom = '';
    noBtn.style.margin = '';
    noBtn.style.pointerEvents = '';
    noBtn.style.direction = '';
    noBtn.style.zIndex = '';
    noBtn.style.opacity = '';
    noBtn.style.visibility = '';
    noBtn.style.transform = '';
  }

  function clampPortaledNoButton() {
    if (!noBtn || !portalEl || noBtn.parentElement !== portalEl) return;
    const { minX, maxX, minY, maxY } = getViewportMetrics();
    const curLeft = parseFloat(noBtn.style.left) || minX;
    const curTop = parseFloat(noBtn.style.top) || minY;
    noBtn.style.left = `${Math.round(Math.max(minX, Math.min(maxX, curLeft)))}px`;
    noBtn.style.top = `${Math.round(Math.max(minY, Math.min(maxY, curTop)))}px`;
  }

  function dodgeNoButton() {
    if (completed || attempts >= 4 || !noBtn) return;
    const now = performance.now();
    if (now - lastDodgeAt < 180) return;
    lastDodgeAt = now;

    attempts += 1;
    const nick = nextNickname();

    if (attempts === 1 && helperEl) {
      helperEl.textContent = `جدی جدی گفتی زیاده ${nick}؟ 🤨 دوباره فکر کن!`;
    } else if (attempts === 2 && helperEl) {
      helperEl.textContent = `اصلاً این دکمه خرابه ${nick}، اون یکی رو بزن! 😌✨`;
    } else if (attempts === 3 && helperEl) {
      helperEl.textContent = `واقعاً داری دنبال «آره خب زیاده» می‌دویی ${nick}؟ 😂 بیا حقیقت رو قبول کن دیگه!`;
    } else if (attempts === 4) {
      // Surrender: re-attach cleanly into .question-actions
      dockNoButton();
      noBtn.classList.add('is-converted');
      const span = noBtn.querySelector('span');
      if (span) span.textContent = 'شوخی کردم، هیچ‌کس مثل تو نیست 💅💖';
      if (helperEl) {
        helperEl.textContent = `دیدی ${nick}؟ هیچ راه فراری نیست 😏🎀`;
      }
      setYesScale(1.16, 2);
      return;
    }

    const noScale = attempts === 1 ? 1 : attempts === 2 ? 0.92 : 0.86;
    const yesScale = attempts === 1 ? 1 : attempts === 2 ? 1.08 : 1.16;
    const glow = attempts === 1 ? 0 : attempts === 2 ? 1 : 2;
    setYesScale(yesScale, glow);

    const rect = noBtn.getBoundingClientRect();

    // Detach into top-level #runaway-portal on Attempt 1 (or if not yet portaled)
    if (portalEl && noBtn.parentElement !== portalEl) {
      portalEl.appendChild(noBtn);
      noBtn.classList.add('is-dodging');
      noBtn.style.position = 'fixed';
      noBtn.style.left = `${rect.left}px`;
      noBtn.style.top = `${rect.top}px`;
      noBtn.style.right = 'auto';
      noBtn.style.bottom = 'auto';
      noBtn.style.margin = '0';
      noBtn.style.pointerEvents = 'auto';
      noBtn.style.direction = 'rtl';
      noBtn.style.zIndex = '81';
      noBtn.style.opacity = '1';
      noBtn.style.visibility = 'visible';
      void noBtn.offsetWidth; // Force layout flush before transitioning
    }

    const target = findSafeCoords(rect.left, rect.top);
    noBtn.style.left = `${Math.round(target.x)}px`;
    noBtn.style.top = `${Math.round(target.y)}px`;
    noBtn.style.transform = `scale(${noScale})`;
  }

  function triggerYesCelebration() {
    if (completed) return;
    completed = true;

    dockNoButton();
    if (noBtn) noBtn.disabled = true;
    if (yesBtn) yesBtn.disabled = true;

    confetti?.burst({ count: 95, originX: 0.5, originY: 0.45, spread: 1.15 });
    setTimeout(() => {
      confetti?.burst({ count: 55, originX: 0.25, originY: 0.55, spread: 0.9 });
      confetti?.burst({ count: 55, originX: 0.75, originY: 0.55, spread: 0.9 });
    }, 260);

    if (toastTextEl) {
      toastTextEl.textContent = `آفرین ${nextNickname()}! خودمم می‌دونستم بهترینِ دنیام 💖✨`;
    }
    if (toastEl) {
      toastEl.hidden = false;
    }

    autoTimer = setTimeout(() => {
      finishStage();
    }, 1800);
  }

  function finishStage() {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    dockNoButton();
    onComplete?.();
  }

  function reset() {
    if (autoTimer) {
      clearTimeout(autoTimer);
      autoTimer = null;
    }
    attempts = 0;
    completed = false;
    lastDodgeAt = 0;

    dockNoButton();

    if (helperEl) {
      helperEl.textContent = `راستشو بگو ${nextNickname()}، ولی حواست به دستت باشه!`;
    }
    if (toastEl) toastEl.hidden = true;

    if (yesBtn) {
      yesBtn.disabled = false;
      setYesScale(1, 0);
    }

    if (noBtn) {
      noBtn.disabled = false;
      noBtn.classList.remove('is-dodging', 'is-converted');
      const span = noBtn.querySelector('span');
      if (span) span.textContent = 'آره خب زیاده 😒';
    }
  }

  // Event Bindings
  yesBtn?.addEventListener('click', triggerYesCelebration);
  skipBtn?.addEventListener('click', finishStage);

  if (noBtn) {
    noBtn.addEventListener(
      'touchstart',
      e => {
        if (attempts < 4) {
          e.preventDefault();
          lastTouchAt = performance.now();
          dodgeNoButton();
        }
      },
      { passive: false }
    );

    noBtn.addEventListener('pointerdown', e => {
      if (attempts < 4 && e.pointerType !== 'mouse') {
        e.preventDefault();
        lastTouchAt = performance.now();
        dodgeNoButton();
      }
    });

    noBtn.addEventListener('mouseenter', () => {
      if (performance.now() - lastTouchAt < 500) return;
      if (attempts < 4) {
        dodgeNoButton();
      }
    });

    noBtn.addEventListener('click', e => {
      if (attempts < 4) {
        e.preventDefault();
        dodgeNoButton();
      } else {
        triggerYesCelebration();
      }
    });
  }

  window.addEventListener('resize', () => {
    if (!stageEl?.classList.contains('is-active')) return;
    clampPortaledNoButton();
  });

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', () => {
      if (!stageEl?.classList.contains('is-active')) return;
      clampPortaledNoButton();
    });
  }

  // Initialize dynamic nickname in helper text on load
  reset();

  return { reset, dockNoButton };
}
