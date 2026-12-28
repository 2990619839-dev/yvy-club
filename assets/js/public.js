(() => {
  'use strict';

  const body = document.body;
  const liveUrl = body.dataset.liveUrl;
  const revisionUrl = body.dataset.revisionUrl;
  const eventsUrl = body.dataset.eventsUrl;
  let liveRevision = Number(body.dataset.revision) || 0;

  const rosterMount = document.getElementById('rosterMount');
  const contactMount = document.getElementById('contactMount');
  const heroTagline = document.getElementById('heroTagline');
  const heroCount = document.getElementById('heroCount');
  const liveStatus = document.getElementById('liveStatus');
  const toast = document.getElementById('siteToast');

  let toastTimer = 0;
  let refreshing = false;
  let refreshAgain = false;
  let checkingRevision = false;
  let eventSource = null;
  let sseFallback = false;
  let sseOpenTimer = 0;
  let pollTimer = 0;
  let pollDelay = 5000;

  function showToast(message) {
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('is-show');
    toastTimer = window.setTimeout(() => toast.classList.remove('is-show'), 2400);
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '--:--';
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
  }

  // ---------------------------------------------------------------------------
  // Voice cards: one active audio at a time, with a fresh Audio per card
  // ---------------------------------------------------------------------------

  let activeVoice = null;
  let activeAudio = null;
  let currentTimeLabel = null;
  let currentSeek = null;

  function voicePersonName(voice) {
    const card = voice.closest('.person-card');
    const name = card ? card.querySelector('.person-card__name') : null;
    return name ? name.textContent.trim() : '';
  }

  function setButtonLabel(voice, playing) {
    const button = voice.querySelector('.voice__toggle');
    if (!button) return;
    const name = voicePersonName(voice);
    button.setAttribute('aria-label', `${playing ? '暂停' : '播放'}${name ? ' ' + name + ' 的' : ''}语音介绍`);
    button.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }

  function resetVoiceUi(voice) {
    if (!voice) return;
    voice.classList.remove('is-playing');
    voice.classList.remove('is-active');
    setButtonLabel(voice, false);
    const seek = voice.querySelector('.voice__seek');
    const time = voice.querySelector('.voice__time');
    if (seek) {
      seek.value = '0';
      seek.disabled = true;
      seek.style.setProperty('--progress', '0%');
    }
    if (time) time.textContent = '00:00 / --:--';
  }

  function isCurrent(voice, audio) {
    return activeVoice === voice && activeAudio === audio;
  }

  function stopAudio() {
    const voice = activeVoice;
    const audio = activeAudio;
    activeVoice = null;
    activeAudio = null;
    currentTimeLabel = null;
    currentSeek = null;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    if (voice) resetVoiceUi(voice);
  }

  function activateVoice(voice) {
    if (activeVoice === voice && activeAudio) {
      if (activeAudio.paused) {
        const start = activeAudio.play();
        if (start && typeof start.catch === 'function') {
          start.catch(() => {
            if (!isCurrent(voice, activeAudio)) return;
            showToast('这段语音暂时无法播放。');
          });
        }
      } else {
        activeAudio.pause();
      }
      return;
    }

    stopAudio();

    const audio = new Audio();
    audio.preload = 'none';
    activeVoice = voice;
    activeAudio = audio;
    currentTimeLabel = voice.querySelector('.voice__time');
    currentSeek = voice.querySelector('.voice__seek');

    voice.classList.add('is-active');
    setButtonLabel(voice, false);
    if (currentTimeLabel) currentTimeLabel.textContent = '00:00 / --:--';
    if (currentSeek) {
      currentSeek.disabled = true;
      currentSeek.value = '0';
      currentSeek.style.setProperty('--progress', '0%');
    }

    audio.addEventListener('loadedmetadata', () => {
      if (!isCurrent(voice, audio) || !currentSeek) return;
      currentSeek.disabled = false;
      currentSeek.value = '0';
      currentSeek.style.setProperty('--progress', '0%');
      if (currentTimeLabel) {
        currentTimeLabel.textContent = `${formatTime(0)} / ${formatTime(audio.duration)}`;
      }
    });

    audio.addEventListener('timeupdate', () => {
      if (!isCurrent(voice, audio) || !currentSeek) return;
      const duration = audio.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      const ratio = Math.min(1, Math.max(0, audio.currentTime / duration));
      currentSeek.value = String(Math.round(ratio * 1000));
      currentSeek.style.setProperty('--progress', `${ratio * 100}%`);
      if (currentTimeLabel) {
        currentTimeLabel.textContent = `${formatTime(audio.currentTime)} / ${formatTime(duration)}`;
      }
    });

    audio.addEventListener('play', () => {
      if (!isCurrent(voice, audio)) return;
      voice.classList.add('is-playing');
      setButtonLabel(voice, true);
    });

    audio.addEventListener('pause', () => {
      if (!isCurrent(voice, audio)) return;
      voice.classList.remove('is-playing');
      setButtonLabel(voice, false);
    });

    audio.addEventListener('ended', () => {
      if (!isCurrent(voice, audio)) return;
      voice.classList.remove('is-playing');
      setButtonLabel(voice, false);
      audio.currentTime = 0;
      if (currentSeek) {
        currentSeek.value = '0';
        currentSeek.style.setProperty('--progress', '0%');
      }
      if (currentTimeLabel) {
        currentTimeLabel.textContent = `${formatTime(0)} / ${formatTime(audio.duration)}`;
      }
    });

    audio.addEventListener('error', () => {
      if (!isCurrent(voice, audio)) return;
      voice.classList.remove('is-playing');
      setButtonLabel(voice, false);
      showToast('这段语音暂时无法播放。');
    });

    audio.src = voice.dataset.audioUrl;
    audio.load();
    const start = audio.play();
    if (start && typeof start.catch === 'function') {
      start.catch(() => {
        if (!isCurrent(voice, audio)) return;
        voice.classList.remove('is-playing');
        setButtonLabel(voice, false);
        showToast('这段语音暂时无法播放。');
      });
    }
  }

  document.addEventListener('click', (event) => {
    const button = event.target.closest('.voice__toggle');
    if (!button) return;
    const voice = button.closest('.voice');
    if (!voice || !voice.dataset.audioUrl) return;
    activateVoice(voice);
  });

  document.addEventListener('input', (event) => {
    const seek = event.target.closest('.voice__seek');
    if (!seek || seek !== currentSeek || !activeVoice || !activeAudio) return;
    const duration = activeAudio.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    const ratio = Math.min(1, Math.max(0, Number(seek.value) / 1000));
    activeAudio.currentTime = ratio * duration;
    seek.style.setProperty('--progress', `${ratio * 100}%`);
    if (currentTimeLabel) {
      currentTimeLabel.textContent = `${formatTime(ratio * duration)} / ${formatTime(duration)}`;
    }
  });

  // ---------------------------------------------------------------------------
  // Live updates: SSE for instant pushes, polling as a safety net
  // ---------------------------------------------------------------------------

  function applyLive(data) {
    if (!data || typeof data.revision !== 'number' || data.revision <= liveRevision) return;
    if (!rosterMount || !contactMount) return;

    stopAudio();
    rosterMount.innerHTML = data.rosterHtml;
    contactMount.innerHTML = data.contactHtml;
    if (heroTagline) heroTagline.textContent = data.tagline || '';
    if (heroCount) {
      heroCount.textContent = `${data.count} 位成员`;
      heroCount.hidden = data.count === 0;
    }
    liveRevision = data.revision;
    body.dataset.revision = String(liveRevision);
    if (liveStatus) liveStatus.textContent = '名册已更新。';
  }

  async function refreshLive() {
    if (!liveUrl) return;
    if (refreshing) {
      refreshAgain = true;
      return;
    }
    refreshing = true;
    try {
      const response = await window.fetch(liveUrl, {
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return;
      const data = await response.json();
      applyLive(data);
    } catch (error) {
      // Keep the current view. SSE or the next polling pass will try again.
    } finally {
      refreshing = false;
      if (refreshAgain) {
        refreshAgain = false;
        refreshLive();
      }
    }
  }

  async function refreshRevision() {
    if (!revisionUrl) {
      await refreshLive();
      return;
    }
    if (checkingRevision || refreshing) return;
    checkingRevision = true;
    try {
      const response = await window.fetch(revisionUrl, {
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data.revision === 'number' && data.revision > liveRevision) {
        await refreshLive();
      }
    } catch (error) {
      // Keep the current view. The next poll will try again.
    } finally {
      checkingRevision = false;
    }
  }

  function closeEvents() {
    window.clearTimeout(sseOpenTimer);
    sseOpenTimer = 0;
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
  }

  function setPollDelay(ms) {
    if (pollDelay === ms) return;
    pollDelay = ms;
    schedulePoll();
  }

  function schedulePoll() {
    window.clearTimeout(pollTimer);
    pollTimer = window.setTimeout(async () => {
      if (!document.hidden) await refreshRevision();
      schedulePoll();
    }, pollDelay);
  }

  function connectEvents() {
    if (!eventsUrl || eventSource || document.hidden || sseFallback) return;
    if (!('EventSource' in window)) return;

    eventSource = new EventSource(eventsUrl);
    sseOpenTimer = window.setTimeout(() => {
      // A buffering tunnel can leave EventSource "connecting" forever. Give up
      // on SSE and use the lightweight polling fallback instead.
      if (eventSource && eventSource.readyState !== 1) {
        sseFallback = true;
        closeEvents();
        setPollDelay(2000);
      }
    }, 2500);
    eventSource.addEventListener('open', () => {
      window.clearTimeout(sseOpenTimer);
      sseOpenTimer = 0;
    });
    eventSource.addEventListener('revision', (event) => {
      try {
        const data = JSON.parse(event.data);
        if (typeof data.revision === 'number' && data.revision > liveRevision) {
          refreshLive();
        }
      } catch (error) {
        // Ignore malformed pings.
      }
    });
    eventSource.addEventListener('error', () => {
      // EventSource reconnects by itself. Polling keeps the content fresh meanwhile.
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      closeEvents();
    } else {
      refreshRevision();
      connectEvents();
    }
  });

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      refreshRevision();
      connectEvents();
    }
  });

  window.addEventListener('pagehide', closeEvents);
  schedulePoll();
  connectEvents();
})();
