// Noryx Studio — narración con voz de mujer (español, voz Aria es-MX).
// Audios pregrabados en public/narration/ (ver NARRACIONES.md y narration-scripts.json).
// Un solo elemento <audio> compartido: reproducir uno nuevo detiene el anterior.
// `auto` (interruptor general): cuando está activado, al cambiar de paso de la
// historia suena automáticamente la narración de ese paso.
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

  const notify = () => onChange?.({ id: currentId, playing: !audio.paused && currentId != null, auto, enabled });

  function play(id) {
    const file = NARRATION_FILES[id];
    if (!file || !enabled) return false;
    if (currentId === id && !audio.paused) {
      audio.pause();
      notify();
      return true;
    }
    if (currentId === id && audio.paused && audio.currentTime > 0 && audio.currentTime < audio.duration) {
      audio.play().catch(() => {});
      notify();
      return true;
    }
    currentId = id;
    audio.src = BASE + file;
    audio.currentTime = 0;
    audio.play().catch(() => {});
    notify();
    return true;
  }

  function stop() {
    audio.pause();
    audio.currentTime = 0;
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
