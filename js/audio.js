// ============================================================
// Audio Manager for "./assets/audio/heather.mp3"
// iOS Safari & Android Chrome Safe + Smooth 2s Fade-In
// ============================================================

export function createAudioManager({ pillEl, labelEl }) {
  const TARGET_VOLUME = 0.55;
  const FADE_MS = 2000;

  const audio = new Audio();
  audio.src = './assets/audio/heather.mp3';
  audio.loop = true;
  audio.preload = 'metadata';
  audio.playsInline = true;

  let isAvailable = true;
  let isUnlocked = false;
  let isMuted = false;
  let fadeRaf = null;

  function updateUI() {
    if (!pillEl || !labelEl) return;
    if (!isAvailable) {
      pillEl.classList.add('is-unavailable');
      return;
    }

    const playing = isUnlocked && !isMuted && !audio.paused;
    pillEl.classList.toggle('is-playing', playing);
    pillEl.classList.toggle('is-active', playing);
    pillEl.setAttribute('aria-pressed', String(playing));
    labelEl.textContent = playing ? '🎵 Heather • پخش' : '🎵 Heather • سکوت';
  }

  function cancelFade() {
    if (fadeRaf !== null) {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = null;
    }
  }

  function fadeInVolume(duration = FADE_MS) {
    cancelFade();
    try {
      audio.volume = 0;
    } catch {
      return;
    }
    const start = performance.now();

    function step(now) {
      if (isMuted || audio.paused) return;
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 2);
      try {
        audio.volume = TARGET_VOLUME * eased;
      } catch {
        return;
      }
      if (p < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
      }
    }

    fadeRaf = requestAnimationFrame(step);
  }

  async function unlockAndStart({ restart = true } = {}) {
    if (!isAvailable) return false;
    isMuted = false;
    audio.muted = false;

    if (restart) {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore seek errors before metadata loads
      }
    }

    try {
      audio.volume = 0;
    } catch {
      // iOS Safari treats audio.volume as read-only
    }

    try {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        await playPromise;
      }
      isUnlocked = true;
      fadeInVolume(FADE_MS);
      updateUI();
      return true;
    } catch {
      updateUI();
      return false;
    }
  }

  async function toggle() {
    if (!isAvailable) return;

    if (!isUnlocked || audio.paused) {
      isMuted = false;
      audio.muted = false;
      try {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          await playPromise;
        }
        isUnlocked = true;
        fadeInVolume(900);
      } catch {
        // Blocked until user interaction
      }
      updateUI();
      return;
    }

    isMuted = !isMuted;
    audio.muted = isMuted;
    if (!isMuted) {
      try {
        audio.volume = TARGET_VOLUME;
      } catch {
        // Ignore on iOS
      }
    }
    updateUI();
  }

  audio.addEventListener('error', () => {
    isAvailable = false;
    cancelFade();
    updateUI();
  });

  audio.addEventListener('ended', updateUI);
  audio.addEventListener('pause', updateUI);
  audio.addEventListener('play', updateUI);

  if (pillEl) {
    pillEl.addEventListener('click', () => {
      toggle();
    });
  }

  updateUI();

  return {
    unlockAndStart,
    toggle,
    isMuted: () => isMuted || !isAvailable,
  };
}
