// ============================================================
// Stage 2: Boutique Lookbook Quarter-Zip Closet
// Studio Photos + Preloader + Touch-Locked Interactive Collar Zipper
// + Cream Sweater Easter Egg + Care Label Modal + Nickname Rotation
// ============================================================

import { nextNickname } from './nicknames.js';

export const SWEATER_COLORS = {
  navy: {
    id: 'navy',
    name: 'آبی نفتی',
    hex: '#163348',
    src: './assets/images/sweater-navy.jpg',
  },
  pistachio: {
    id: 'pistachio',
    name: 'سبز پسته‌ای',
    hex: '#a4c5a3',
    src: './assets/images/sweater-pistachio.jpg',
  },
  charcoal: {
    id: 'charcoal',
    name: 'ذغالی',
    hex: '#2b2c30',
    src: './assets/images/sweater-charcoal.jpg',
  },
  iceblue: {
    id: 'iceblue',
    name: 'آبی یخی',
    hex: '#9fc2dc',
    src: './assets/images/sweater-iceblue.jpg',
  },
  cream: {
    id: 'cream',
    name: 'کرمی',
    hex: '#e5d7c4',
    src: './assets/images/sweater-cream.jpg',
  },
};

export function preloadSweaterImages() {
  Object.values(SWEATER_COLORS).forEach(color => {
    const img = new Image();
    img.src = color.src;
  });
}

export function createClosetController({
  subtitleEl,
  sweaterWrapEl,
  sweaterPhotoEl,
  zipperZoneEl,
  zipperWedgeEl,
  zipperPullEl,
  teethLeftEl,
  teethRightEl,
  teethStemEl,
  zipperHintEl,
  toastEl,
  swatchBtns,
  creamTagEl,
  careBtn,
  careModalEl,
  careOwnerEl,
  careCloseBtn,
  pickBtn,
  isSoundMuted,
  onPickSweater,
}) {
  let selectedColorId = 'navy';
  let zipProgress = 0.36; // 0 = fully zipped up, 1 = fully unzipped
  let isDraggingZip = false;
  let hintDismissed = false;
  let toastTimer = null;
  let creamBounceTimer = null;
  let transitionTimer = null;
  let switchTimer = null;
  let lastNotch = 0;
  let audioCtx = null;

  function playZipTick() {
    if (isSoundMuted?.()) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1120 + zipProgress * 420, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.022, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.022);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.024);
    } catch {
      // Optional sound — fail silently
    }
  }

  function setSweaterPhoto(colorId) {
    const color = SWEATER_COLORS[colorId] || SWEATER_COLORS.navy;
    if (!sweaterPhotoEl) return;
    if (sweaterPhotoEl.getAttribute('src') === color.src) return;

    if (switchTimer) clearTimeout(switchTimer);
    sweaterPhotoEl.classList.add('is-switching');
    sweaterPhotoEl.src = color.src;
    sweaterPhotoEl.alt = `سویشرت Quarter-Zip رنگ ${color.name}`;

    switchTimer = setTimeout(() => {
      sweaterPhotoEl.classList.remove('is-switching');
      switchTimer = null;
    }, 180);
  }

  function updateSwatchUI(activeId) {
    swatchBtns.forEach(btn => {
      const isActive = btn.dataset.colorId === activeId;
      btn.classList.toggle('is-selected', isActive);
      btn.setAttribute('aria-checked', String(isActive));
    });
  }

  function showToast(text, duration = 2700) {
    if (!toastEl) return;
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.textContent = text;
    toastEl.hidden = false;
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, duration);
  }

  // Update V-Shaped Collar Reveal, Metallic Teeth & Zipper Pull (0 .. 1)
  function setZipper(progress, { animate = false } = {}) {
    const p = Math.max(0, Math.min(1, progress));
    zipProgress = p;

    const pullTopPct = 10 + p * 80;
    const topLeftX = 48 - p * 28;
    const topRightX = 52 + p * 28;

    if (zipperWedgeEl) {
      zipperWedgeEl.style.transition = animate ? 'clip-path 180ms ease-out' : 'none';
      zipperWedgeEl.style.clipPath = `polygon(${topLeftX.toFixed(1)}% 4%, ${topRightX.toFixed(1)}% 4%, 50.8% ${pullTopPct.toFixed(1)}%, 49.2% ${pullTopPct.toFixed(1)}%)`;
    }

    if (zipperPullEl) {
      zipperPullEl.style.transition = animate ? 'top 180ms ease-out' : 'none';
      zipperPullEl.style.top = `${pullTopPct.toFixed(1)}%`;
    }

    const lx = (topLeftX / 100) * 84;
    const rx = (topRightX / 100) * 84;
    if (teethLeftEl) {
      teethLeftEl.setAttribute('x1', lx.toFixed(1));
      teethLeftEl.setAttribute('y2', pullTopPct.toFixed(1));
    }
    if (teethRightEl) {
      teethRightEl.setAttribute('x1', rx.toFixed(1));
      teethRightEl.setAttribute('y2', pullTopPct.toFixed(1));
    }
    if (teethStemEl) {
      teethStemEl.setAttribute('y1', pullTopPct.toFixed(1));
    }

    zipperZoneEl?.setAttribute('aria-valuenow', String(Math.round(p * 100)));

    const notch = Math.round(p * 12);
    if (notch !== lastNotch) {
      lastNotch = notch;
      if (isDraggingZip) playZipTick();
    }
  }

  function updateZipperFromClientY(clientY, animate = false) {
    if (!zipperZoneEl) return;
    const rect = zipperZoneEl.getBoundingClientRect();
    if (!rect.height) return;
    const minY = rect.top + rect.height * 0.1;
    const maxY = rect.top + rect.height * 0.9;
    const p = (clientY - minY) / Math.max(1, maxY - minY);
    setZipper(p, { animate });
  }

  function dismissZipHint() {
    if (!hintDismissed) {
      hintDismissed = true;
      zipperHintEl?.classList.add('is-hidden');
    }
  }

  if (zipperZoneEl) {
    zipperZoneEl.addEventListener('pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      isDraggingZip = true;
      dismissZipHint();
      try {
        zipperZoneEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events
      }
      updateZipperFromClientY(e.clientY, true);
    });

    zipperZoneEl.addEventListener('pointermove', e => {
      if (!isDraggingZip) return;
      e.preventDefault();
      e.stopPropagation();
      updateZipperFromClientY(e.clientY, false);
    });

    const endDrag = e => {
      if (!isDraggingZip) return;
      isDraggingZip = false;
      try {
        zipperZoneEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    zipperZoneEl.addEventListener('pointerup', endDrag);
    zipperZoneEl.addEventListener('pointercancel', endDrag);

    // Non-passive touchstart / touchmove guarantees iOS Safari & Android Chrome never scroll
    zipperZoneEl.addEventListener(
      'touchstart',
      e => {
        e.preventDefault();
        e.stopPropagation();
        dismissZipHint();
        if (e.touches[0]) {
          isDraggingZip = true;
          updateZipperFromClientY(e.touches[0].clientY, true);
        }
      },
      { passive: false }
    );

    zipperZoneEl.addEventListener(
      'touchmove',
      e => {
        e.preventDefault();
        e.stopPropagation();
        if (e.touches[0]) {
          updateZipperFromClientY(e.touches[0].clientY, false);
        }
      },
      { passive: false }
    );

    zipperZoneEl.addEventListener('touchend', () => {
      isDraggingZip = false;
    });

    zipperZoneEl.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        dismissZipHint();
        setZipper(zipProgress + 0.1, { animate: true });
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        dismissZipHint();
        setZipper(zipProgress - 0.1, { animate: true });
      }
    });
  }

  // Swatch Selection + Cream Sweater Easter Egg
  swatchBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const colorId = btn.dataset.colorId;
      if (!colorId) return;

      if (colorId === 'cream') {
        if (creamBounceTimer) clearTimeout(creamBounceTimer);

        setSweaterPhoto('cream');
        updateSwatchUI('cream');
        if (creamTagEl) creamTagEl.hidden = false;

        if (sweaterWrapEl) {
          sweaterWrapEl.classList.remove('is-shaking');
          void sweaterWrapEl.offsetWidth;
          sweaterWrapEl.classList.add('is-shaking');
        }

        showToast(`اینو که از قبل داشتی ${nextNickname()}! یه رنگ دیگه بردار خب 😅🧶`, 2900);

        creamBounceTimer = setTimeout(() => {
          setSweaterPhoto(selectedColorId);
          updateSwatchUI(selectedColorId);
          creamBounceTimer = null;
        }, 1100);
        return;
      }

      if (creamBounceTimer) {
        clearTimeout(creamBounceTimer);
        creamBounceTimer = null;
      }

      selectedColorId = colorId;
      setSweaterPhoto(colorId);
      updateSwatchUI(colorId);
    });
  });

  // Care Label Modal
  function openCareModal() {
    if (!careModalEl) return;
    if (careOwnerEl) {
      careOwnerEl.textContent = `نورا (${nextNickname()}) 🍓`;
    }
    careModalEl.hidden = false;
    careCloseBtn?.focus();
  }

  function closeCareModal() {
    if (!careModalEl) return;
    careModalEl.hidden = true;
  }

  careBtn?.addEventListener('click', openCareModal);
  careCloseBtn?.addEventListener('click', closeCareModal);
  careModalEl?.addEventListener('click', e => {
    if (e.target === careModalEl) closeCareModal();
  });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && careModalEl && !careModalEl.hidden) {
      closeCareModal();
    }
  });

  // Proceed to Stage 3
  pickBtn?.addEventListener('click', () => {
    if (transitionTimer) return;
    pickBtn.disabled = true;
    const chosen = SWEATER_COLORS[selectedColorId] || SWEATER_COLORS.navy;

    showToast(`مبارکت باشه ${nextNickname()}! بیا این مجازیش فعلاً مالِ تو... ولی یه هدیه دیگه هم مونده 💐`, 2100);

    transitionTimer = setTimeout(() => {
      transitionTimer = null;
      pickBtn.disabled = false;
      onPickSweater?.(chosen);
    }, 1350);
  });

  function refreshSubtitle() {
    if (subtitleEl) {
      subtitleEl.textContent = `۳ دسامبر بدون سویشرت که قبول نیست ${nextNickname()}... فعلاً این مجازیش مالِ تو 😉`;
    }
  }

  function reset() {
    if (creamBounceTimer) clearTimeout(creamBounceTimer);
    if (toastTimer) clearTimeout(toastTimer);
    if (transitionTimer) clearTimeout(transitionTimer);
    if (switchTimer) clearTimeout(switchTimer);
    creamBounceTimer = null;
    toastTimer = null;
    transitionTimer = null;
    switchTimer = null;

    selectedColorId = 'navy';
    setSweaterPhoto('navy');
    updateSwatchUI('navy');
    setZipper(0.36);
    refreshSubtitle();
    hintDismissed = false;
    zipperHintEl?.classList.remove('is-hidden');
    if (toastEl) toastEl.hidden = true;
    if (creamTagEl) creamTagEl.hidden = true;
    if (pickBtn) pickBtn.disabled = false;
    closeCareModal();
  }

  reset();

  return {
    reset,
    refreshSubtitle,
    getSelectedColor: () => SWEATER_COLORS[selectedColorId] || SWEATER_COLORS.navy,
  };
}
