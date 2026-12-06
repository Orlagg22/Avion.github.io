// Noryx Studio — narración con voz de mujer (español, voz Aria es-MX).
// Audios pregrabados en public/narration/ (ver NARRACIONES.md y narration-scripts.json).
// Un solo elemento <audio> compartido: reproducir uno nuevo detiene el anterior.
// `auto` (interruptor general): cuando está activado, al cambiar de paso de la
// historia suena automáticamente la narración de ese paso, y al darle a
// Reproducir en una película suena automáticamente la narración de esa película
// (pausa, reanudación y salto van en paralelo a la imagen; ver main.js).
const BASE = `${import.meta.env.BASE_URL}narration/`;

export const NARRATION_FILES = {
  'story-00': 'story-00-hero.mp3',
  'story-01': 'story-01.mp3',
  'story-02': 'story-02.mp3',
  'story-03': 'story-03.mp3',
  'story-04': 'story-04.mp3',
  'story-05': 'story-05.mp3',
  'story-06': 'story-06.mp3',
  'story-07': 'story-07.mp3',
  'story-08': 'story-08.mp3',
  'story-09': 'story-09.mp3',
  'story-10': 'story-10.mp3',
  'story-11': 'story-11.mp3',
  'story-12': 'story-12.mp3',
  'story-13': 'story-13.mp3',
  'story-14': 'story-14.mp3',
  'story-15': 'story-15.mp3',
  'story-outro': 'story-outro.mp3',
  'story-making': 'story-making.mp3',
  'film-engine': 'film-engine.mp3',
  'film-aircraft': 'film-aircraft.mp3',
  'part-inlet': 'part-inlet.mp3',
  'part-fan': 'part-fan.mp3',
  'part-bypass': 'part-bypass.mp3',
  'part-lpc': 'part-lpc.mp3',
  'part-hpc': 'part-hpc.mp3',
  'part-combustor': 'part-combustor.mp3',
  'part-hpt': 'part-hpt.mp3',
  'part-lpt': 'part-lpt.mp3',
  'part-nozzle': 'part-nozzle.mp3',
  'part-lpShaft': 'part-lp-shaft.mp3',
  'part-hpShaft': 'part-hp-shaft.mp3',
};

export function createNarration({ onChange } = {}) {
  const audio = new Audio();
  audio.preload = 'auto';
  let currentId = null;
  let auto = true; // interruptor general: activado por defecto
  let enabled = true;
  let filmRate = 1; // velocidad de la película (0.5×/1×/1.5×); solo afecta a las narraciones de película

  const notify = () => onChange?.({ id: currentId, playing: !audio.paused && currentId != null, auto, enabled });
  const isFilm = (id) => id != null && id.startsWith('film-');

  function play(id) {
    const file = NARRATION_FILES[id];
    if (!file || !enabled) return false;
    if (currentId === id && !audio.paused) {
      audio.pause();
      notify();
      return true;
    }
    if (currentId === id && audio.paused && audio.currentTime > 0 && audio.currentTime < audio.duration) {
      audio.playbackRate = isFilm(id) ? filmRate : 1;
      audio.play().catch(() => {});
      notify();
      return true;
    }
    currentId = id;
    audio.src = BASE + file;
    audio.currentTime = 0;
    audio.playbackRate = isFilm(id) ? filmRate : 1;
    audio.play().catch(() => {});
    notify();
    return true;
  }

  /** Pausa sin reiniciar: reanudar sigue donde iba. */
  function pause() {
    if (!audio.paused) {
      audio.pause();
      notify();
    }
  }

  /** Reanuda la narración actual, si estaba en pausa a mitad. */
  function resume() {
    if (currentId && audio.paused) {
      audio.play().catch(() => {});
      notify();
    }
  }

  /** Salta a una fracción (0..1) del audio actual. */
  function seekTo(frac) {
    if (!currentId || !audio.duration || Number.isNaN(audio.duration)) return false;
    audio.currentTime = Math.min(1, Math.max(0, frac)) * audio.duration;
    return true;
  }

  /** Reproduce desde el principio, aunque ya esté sonando o en pausa. */
  function playFromStart(id) {
    const file = NARRATION_FILES[id];
    if (!file || !enabled) return false;
    if (currentId === id) {
      audio.currentTime = 0;
      audio.playbackRate = isFilm(id) ? filmRate : 1;
      audio.play().catch(() => {});
      notify();
      return true;
    }
    return play(id);
  }

  /** Reproduce desde una fracción (0..1) del audio (para arrancar a mitad de película). */
  function playAt(id, frac) {
    const file = NARRATION_FILES[id];
    if (!file || !enabled) return false;
    currentId = id;
    const start = () => {
      if (audio.duration && !Number.isNaN(audio.duration)) {
        audio.currentTime = Math.min(1, Math.max(0, frac)) * audio.duration;
      }
      audio.playbackRate = isFilm(id) ? filmRate : 1;
      audio.play().catch(() => {});
      notify();
    };
    audio.src = BASE + file;
    if (audio.readyState >= 1) start();
    else audio.addEventListener('loadedmetadata', start, { once: true });
    notify();
    return true;
  }

  /** Velocidad de las narraciones de película (sigue a la velocidad del transporte). */
  function setRate(r) {
    filmRate = r;
    if (isFilm(currentId)) audio.playbackRate = r;
  }

  function stop() {
    audio.pause();
    audio.currentTime = 0;
    audio.playbackRate = 1;
    currentId = null;
    notify();
  }

  function setAuto(v) {
    auto = !!v;
    if (!auto) stop();
    notify();
  }

  function setEnabled(v) {
    enabled = !!v;
    if (!enabled) stop();
    notify();
  }

  audio.addEventListener('ended', () => {
    currentId = null;
    notify();
  });
  audio.addEventListener('play', notify);
  audio.addEventListener('pause', notify);

  return {
    play,
    playAt,
    playFromStart,
    pause,
    resume,
    seekTo,
    setRate,
    stop,
    setAuto,
    setEnabled,
    get auto() {
      return auto;
    },
    get enabled() {
      return enabled;
    },
    get currentId() {
      return currentId;
    },
    get playing() {
      return currentId != null && !audio.paused;
    },
    get currentTime() {
      return audio.currentTime;
    },
    get duration() {
      return audio.duration;
    },
    /** Reproduce la narración de un paso solo si el modo automático está activo. */
    playAuto(id) {
      if (auto && enabled) play(id);
    },
  };
}

/** Crea un botón "🔊 Escuchar" que reproduce/pausa la narración indicada. */
export function listenButton(id, narration, label = 'Escuchar') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn dark small narrate-btn';
  b.dataset.narr = id;
  b.setAttribute('aria-label', `Escuchar narración: ${label}`);
  b.innerHTML = `<span class="ico">🔊</span> ${label}`;
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    narration.play(id);
  });
  return b;
}
