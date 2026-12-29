(() => {
  'use strict';

  const audio = document.getElementById('siteBgm');
  const toggle = document.getElementById('bgmToggle');
  if (!audio || !toggle) return;

  const toast = document.getElementById('siteToast');
  const NORMAL_GAIN = 1;
  const DUCKED_GAIN = 0.34;

  let context = null;
  let gainNode = null;
  let ducking = false;
  let hintTimer = 0;

  function showHint(message, duration = 4200) {
    if (!toast) return;
    window.clearTimeout(hintTimer);
    toast.textContent = message;
    toast.classList.add('is-show');
    hintTimer = window.setTimeout(() => toast.classList.remove('is-show'), duration);
  }

  function setPlaying(playing) {
    toggle.classList.toggle('is-playing', playing);
    toggle.setAttribute('aria-pressed', playing ? 'true' : 'false');
    toggle.setAttribute('aria-label', playing ? '暂停背景音乐' : '播放背景音乐');
  }

  function setGain(target, immediate = false) {
    if (gainNode && context) {
      const now = context.currentTime;
      gainNode.gain.cancelScheduledValues(now);
      if (immediate) {
        gainNode.gain.setValueAtTime(target, now);
      } else {
        gainNode.gain.setTargetAtTime(target, now, 0.12);
      }
      return;
    }
    audio.volume = target;
  }

  function ensureAudioGraph() {
    if (context || gainNode) return true;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    try {
      context = new AudioContextClass();
      const source = context.createMediaElementSource(audio);
      gainNode = context.createGain();
      gainNode.gain.value = NORMAL_GAIN;
      source.connect(gainNode).connect(context.destination);
      return true;
    } catch (error) {
      context = null;
      gainNode = null;
      return false;
    }
  }

  function syncDucking() {
    const shouldDuck = Boolean(document.querySelector('.voice.is-playing'));
    if (shouldDuck === ducking) return;
    ducking = shouldDuck;
    toggle.dataset.ducked = String(ducking);
    setGain(ducking ? DUCKED_GAIN : NORMAL_GAIN);
  }

  async function startMusic() {
    const hasGraph = ensureAudioGraph();
    if (hasGraph && context && context.state === 'suspended') {
      try {
        await context.resume();
      } catch (error) {
        // Fall through to media playback; the ducking fallback may still work.
      }
    }
    try {
      audio.volume = 1;
      await audio.play();
      syncDucking();
      if (!gainNode) {
        // Browsers without Web Audio can still lower a media element's volume
        // on desktop; iOS does not honor this property, hence the Web Audio path.
        setGain(ducking ? DUCKED_GAIN : NORMAL_GAIN, true);
      }
    } catch (error) {
      setPlaying(false);
      showHint('背景音乐暂时无法播放，请稍后再试。');
    }
  }

  toggle.addEventListener('click', () => {
    if (audio.paused) {
      startMusic();
    } else {
      audio.pause();
    }
  });

  const entryButton = document.getElementById('entryButton');
  if (entryButton) {
    entryButton.addEventListener('click', () => {
      if (audio.paused) startMusic();
    });
  }

  audio.addEventListener('play', () => setPlaying(true));
  audio.addEventListener('pause', () => setPlaying(false));
  audio.addEventListener('ended', () => setPlaying(false));

  const voiceObserver = new MutationObserver(syncDucking);
  document.querySelectorAll('.voice').forEach((voice) => {
    voiceObserver.observe(voice, { attributes: true, attributeFilter: ['class'] });
  });
  syncDucking();

  if (!document.getElementById('entryGate')) {
    window.addEventListener(
      'load',
      () => {
        // Browsers (especially iOS/WeChat) block sound autoplay; the visible
        // button is the reliable way to start the background music.
        showHint('♪ 点右上角 BGM 播放背景音乐');
      },
      { once: true }
    );
  }
})();
