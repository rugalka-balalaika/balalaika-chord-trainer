// Звук: щипковый синтез Карплуса–Стронга (Web Audio API).
// Никаких внешних файлов — тембр легко править параметрами DAMP / GAIN.

const AUDIO = (() => {
  let ctx = null;
  let active = []; // начатые источники звука: новыми прерываем старые
  const DAMP = 0.996; // затухание струны (больше — дольше звучит)
  const GAIN = 0.5;
  const DUR = 1.6;    // длительность ноты, сек

  function ensureCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  // Остановить всё, что ещё играет (иначе наложения при быстрых кликах)
  function stopAll() {
    active.forEach((s) => { try { s.stop(); } catch (e) { /* уже остановлен */ } });
    active = [];
  }

  // Однократный щипок струны
  function pluck(freq, when) {
    const ac = ensureCtx();
    const sr = ac.sampleRate;
    const N = Math.max(2, Math.round(sr / freq));
    const len = Math.floor(sr * DUR);
    const buf = ac.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);

    // Кольцевой буфер струны: шумовой импульс + усредняющий фильтр
    const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const out = ring[idx];
      const nxt = (idx + 1) % N;
      ring[idx] = DAMP * 0.5 * (ring[idx] + ring[nxt]);
      data[i] = out;
      idx = nxt;
    }

    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.value = GAIN;
    src.connect(g).connect(ac.destination);
    src.start(when !== undefined ? when : ac.currentTime);
    active.push(src);
    src.onended = () => { active = active.filter((x) => x !== src); };
  }

  // Аккорд арпеджио: басовая → средняя → тонкая
  function playChord(positions, tuning) {
    stopAll();
    const ac = ensureCtx();
    const t0 = ac.currentTime + 0.03;
    const step = 0.16; // пауза между струнами
    [ "s3", "s2", "s1" ].forEach((s, i) => {
      const fret = positions[s];
      pluck(tuning[s] * Math.pow(2, fret / 12), t0 + i * step);
    });
  }

  // Порядок аккордов подряд (для вкладки «Порядок» и будущего «Наигрыша»):
  // один раз глушим старое и распределяем все аккорды по времени вперёд
  function playSequence(positionsList, tuning, perChord = 1.5) {
    stopAll();
    const ac = ensureCtx();
    let t = ac.currentTime + 0.03;
    positionsList.forEach((positions) => {
      [ "s3", "s2", "s1" ].forEach((s, i) => {
        pluck(tuning[s] * Math.pow(2, positions[s] / 12), t + i * 0.16);
      });
      t += perChord;
    });
  }

  return { playChord, playSequence };
})();
