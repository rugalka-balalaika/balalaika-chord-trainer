// Отрисовка грифы (SVG): большая рабочая и мини-карточка в стиле «Просто наигрыши».
// Геометрия: лад f — клетка под номером f, клетка 1 примыкает к верхнему порожку.

const FRETBOARD = (() => {
  const STRINGS = ["s3", "s2", "s1"]; // слева направо: басовая → тонкая
  const MAX_FRET = 15;
  const COLS = 2; // клетки между струнами (как на карточках)

  // --- Основной тон ----------------------------------------------------------
  // Возвращает ключ струны, на которой звучит основной тон аккорда
  // (первая буква названия аккорда: Am → ля, G7 → соль).
  function rootString(chord) {
    const LETTERS = { C: "до", D: "ре", E: "ми", F: "фа", G: "соль", A: "ля", B: "си" };
    const base = LETTERS[chord.name[0]];
    if (!base) return null;
    const notes = noteNames(chord, TUNING);
    const i = STRINGS.findIndex((s, idx) => notes[idx] === base);
    return i >= 0 ? STRINGS[i] : null;
  }

  // --- Большая грифа -------------------------------------------------------
  // chord — объект с positions (может быть частичным, для пометок игрока).
  // wrongs — массив { s, fret } промахов: рисуются крестиками.
  function big(chord, onCellClick, wrongs = []) {
    const w = 250, left = 76, right = 188, top = 30, fh = 33;
    const h = top + MAX_FRET * fh + 24;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.classList.add("grif");

    let inner = "";
    // Лады: клетка лада f идёт ПРЯМО ПОД порожком, номер — с отступом от струн
    for (let f = 1; f <= MAX_FRET; f++) {
      const y = top + (f - 1) * fh;
      inner += `<rect x="${left}" y="${y}" width="${right - left}" height="${fh}"
        fill="${f % 2 ? "#f6ead2" : "#efdfc0"}" stroke="#b98a2f" stroke-width="1"
        class="cell"/>`;
      inner += `<text x="${left - 30}" y="${y + fh / 2 + 5}" class="fret-label">${f}</text>`;
    }
    // Верхний порожек и струны
    inner += `<rect x="${left - 4}" y="${top - 8}" width="${right - left + 8}" height="8" fill="#8a5a12"/>`;
    const xs = STRINGS.map((_, i) => left + (i * (right - left)) / (STRINGS.length - 1));
    xs.forEach((x, i) => {
      const wdt = 3.4 - i * 1.1; // басовая (слева) толще, тонкая справа
      inner += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + MAX_FRET * fh}"
        stroke="#4a3517" stroke-width="${wdt}"/>`;
    });
    svg.innerHTML = inner;

    // Основной тон аккорда — для кольца-выделения
    const root = chord.positions && chord.name ? rootString(chord) : null;

    // Точки аппликатуры, открытые струны, крестики промахов
    STRINGS.forEach((s, i) => {
      const fret = chord.positions[s];
      const x = xs[i];
      if (fret > 0) {
        const cy = top + (fret - 1) * fh + fh / 2;
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        let ring = "";
        if (s === root) ring = `<circle cx="${x}" cy="${cy}" r="16" fill="none" stroke="#8a5a12" stroke-width="2"/>`;
        g.innerHTML = `<circle cx="${x}" cy="${cy}" r="11" fill="#b01e1e" stroke="#7d1414"/>${ring}`;
        svg.appendChild(g);
      } else if (fret === 0) {
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        const isRoot = s === root;
        g.innerHTML = `<circle cx="${x}" cy="${top - 20}" r="5" fill="#3d7a2b"/>` +
          (isRoot ? `<circle cx="${x}" cy="${top - 20}" r="10" fill="none" stroke="#8a5a12" stroke-width="2"/>` : "");
        svg.appendChild(g);
      }
    });
    wrongs.forEach(({ s, fret }) => {
      const i = STRINGS.indexOf(s);
      if (i < 0 || fret < 1 || fret > MAX_FRET) return;
      const cy = top + (fret - 1) * fh + fh / 2;
      const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
      t.setAttribute("x", xs[i]); t.setAttribute("y", cy + 8);
      t.setAttribute("class", "wrong-mark");
      t.textContent = "✕";
      svg.appendChild(t);
    });

    // Клик по клетке → координаты (струна, лад)
    if (onCellClick) {
      svg.addEventListener("click", (e) => {
        const rect = svg.getBoundingClientRect();
        const y = ((e.clientY - rect.top) / rect.height) * h;
        const x = ((e.clientX - rect.left) / rect.width) * w;
        const fret = Math.floor((y - top) / fh) + 1;
        if (fret < 1 || fret > MAX_FRET) return;
        let best = 0, bestD = 1e9;
        xs.forEach((sx, i) => { const d = Math.abs(x - sx); if (d < bestD) { bestD = d; best = i; } });
        onCellClick(STRINGS[best], fret);
      });
    }
    return svg;
  }

  // --- Мини-карточка в стиле «Просто наигрыши» ------------------------------
  // Постоянный размер (4 ряда ладов), точки не задевают номера,
  // открытые струны — зелёные точки над оранжевой сеткой.
  function card(chord) {
    const pressed = STRINGS.map((s) => chord.positions[s]).filter((f) => f > 0);
    const ROWS = 4;
    let from = pressed.length ? Math.max(1, Math.min(...pressed) - 1) : 1;
    const maxP = pressed.length ? Math.max(...pressed) : 0;
    if (maxP - from + 1 > ROWS) from = Math.max(1, maxP - ROWS + 1); // окно покрывает аккорд
    const to = from + ROWS - 1;
    const hasOpen = STRINGS.some((s) => chord.positions[s] === 0);

    const cw = 78, chh = 62, left = 60, top = 18;
    const xs = [left, left + cw, left + 2 * cw];   // 3 струны: левый край, центр, правый край
    // Место под ряд открытых струн резервируется всегда — размер карточки постоянный
    const w = left + 2 * cw + 20, h = top + ROWS * (chh + 1) + 24 + 46;
    const gridTop = top + 24;

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.classList.add("chord-card");

    let inner = `<rect x="0" y="0" width="${w}" height="${h}" rx="14" fill="#f4f4f4"/>`;

    // Оранжевые клетки
    for (let r = 0; r < ROWS; r++) {
      const y = gridTop + r * (chh + 1);
      inner += `<text x="${left - 26}" y="${y + chh / 2 + 6}" class="card-fret">${from + r}</text>`;
      for (let c = 0; c < COLS; c++) {
        inner += `<rect x="${left + c * cw}" y="${y}" width="${cw}" height="${chh}"
          fill="#f09901" stroke="#d97f00" stroke-width="1"/>`;
      }
    }
    // Струны
    STRINGS.forEach((_, i) => {
      inner += `<line x1="${xs[i]}" y1="${gridTop}" x2="${xs[i]}" y2="${gridTop + ROWS * (chh + 1)}"
        stroke="#d97f00" stroke-width="1.5"/>`;
    });
    // Открытые струны — над сеткой (основной тон — с кольцом)
    const root = rootString(chord);
    if (hasOpen) {
      inner += `<text x="${left - 26}" y="${top + 16}" class="card-fret">0</text>`;
      STRINGS.forEach((s, i) => {
        if (chord.positions[s] === 0) {
          const isRoot = s === root;
          inner += `<circle cx="${xs[i]}" cy="${top + 12}" r="9" fill="#3d7a2b"/>` +
            (isRoot ? `<circle cx="${xs[i]}" cy="${top + 12}" r="15" fill="none" stroke="#8a5a12" stroke-width="2"/>` : "");
        }
      });
    }
    // Красные точки зажатых струн (основной тон — с кольцом)
    STRINGS.forEach((s, i) => {
      const f = chord.positions[s];
      if (f >= from && f <= to) {
        const y = gridTop + (f - from) * (chh + 1) + chh / 2;
        const isRoot = s === root;
        inner += `<circle cx="${xs[i]}" cy="${y}" r="13" fill="#bf0d0d"/>` +
          (isRoot ? `<circle cx="${xs[i]}" cy="${y}" r="19" fill="none" stroke="#8a5a12" stroke-width="2"/>` : "");
      }
    });
    inner += `<text x="${w / 2}" y="${h - 10}" text-anchor="middle" class="card-name">${chord.name}</text>`;
    svg.innerHTML = inner;
    return svg;
  }

  // --- Ноты аккорда ----------------------------------------------------------
  function noteNames(chord, tuning) {
    return STRINGS.map((s) => {
      const midi = Math.round(69 + 12 * Math.log2(tuning[s] / 440) + chord.positions[s]);
      return NOTE_NAMES[((midi % 12) + 12) % 12];
    });
  }

  return { big, card, noteNames, STRINGS };
})();
