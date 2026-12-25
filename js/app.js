// Общая логика и навигация между режимами.

(() => {
  const view = document.getElementById("view");
  const chordsNav = document.getElementById("chords-nav");

  // --- Режим «Аккорды» ------------------------------------------------------
  function renderChords() {
    view.innerHTML = `
      <div class="layout">
        <div class="grif-panel">
          <h2 id="grif-title">Выбери аккорд</h2>
          <div id="grif-holder"></div>
          <button id="play" class="btn">▶ Прослушать</button>
          <p id="notes" class="notes"></p>
        </div>
        <div id="card-holder" class="card-panel"></div>
      </div>`;

    // Кнопки группами по ноте: C, D, E, F, G, A, B; внутри — варианты ноты
    chordsNav.innerHTML = ROOT_ORDER.map((root) => {
      const btns = CHORDS.map((c, i) => c.root === root
        ? `<button class="chord-btn" data-i="${i}" data-name="${c.name.toLowerCase()}">${c.name}</button>`
        : "").join("");
      return `<div class="chord-group"><span class="group-name">${root}</span>${btns}</div>`;
    }).join("") + `<input id="search" class="search" placeholder="Поиск аккорда…" />`;

    let current = null;
    const holder = document.getElementById("grif-holder");
    const title = document.getElementById("grif-title");
    const notes = document.getElementById("notes");
    const cardHolder = document.getElementById("card-holder");

    function showChord(i) {
      current = CHORDS[i];
      title.textContent = current.name;
      holder.innerHTML = "";
      holder.appendChild(FRETBOARD.big(current, (s, f) => AUDIO.playChord(
        { s3: 0, s2: 0, s1: 0, [s]: f }, TUNING)));
      notes.textContent =
        `Ноты: ${FRETBOARD.noteNames(current, TUNING).join(", ")}` +
        (current.open ? " · открытые струны" : current.barre ? " · барэ" : "");
      cardHolder.innerHTML = "";
      cardHolder.appendChild(FRETBOARD.card(current));
      document.getElementById("play").onclick =
        () => AUDIO.playChord(current.positions, TUNING);
    }

    chordsNav.querySelectorAll(".chord-btn").forEach((b) => {
      b.addEventListener("click", () => {
        chordsNav.querySelectorAll(".chord-btn").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        showChord(Number(b.dataset.i));
      });
    });

    chordsNav.querySelector(".chord-btn").classList.add("active");
    showChord(0);
  }

  // --- Режим «Тренировка» ---------------------------------------------------
  function renderQuiz() {
    view.innerHTML = `
      <div class="layout layout-quiz">
        <div class="grif-panel">
          <h2>Собери аккорд: <span id="quiz-target">?</span></h2>
          <div id="grif-holder"></div>
          <p id="quiz-msg" class="notes"></p>
        </div>
        <div class="quiz-side">
          <p class="score">Правильно <b id="quiz-score">0</b> из <b id="quiz-total">0</b></p>
          <button id="quiz-main" class="btn">Ответить</button>
          <button id="quiz-new" class="btn btn-ghost">Пропустить</button>
          <button id="quiz-reset" class="btn btn-ghost">Сбросить счёт</button>
          <p class="notes">Кликай по клеткам, собери весь аккорд. Верное место — точка, промах — крестик. Открытые струны зажимать не нужно.</p>
        </div>
      </div>`;

    const holder = document.getElementById("grif-holder");
    const msg = document.getElementById("quiz-msg");
    const targetLabel = document.getElementById("quiz-target");
    const mainBtn = document.getElementById("quiz-main");

    let marks = {};        // верные отметки игрока: { s3: лад, ... }
    let wrongs = [];       // промахи: [{ s, fret }]
    let solved = false;    // аккорд подтверждён, ждём «Далее»

    const pressedStrings = () =>
      FRETBOARD.STRINGS.filter((s) => QUIZ.target.positions[s] > 0);

    function drawGrif() {
      holder.innerHTML = "";
      holder.appendChild(FRETBOARD.big({ positions: marks }, cellClick, wrongs));
    }

    function cellClick(s, fret) {
      if (solved) return;
      const wrongIdx = wrongs.findIndex((w) => w.s === s && w.fret === fret);
      if (wrongIdx >= 0) {
        wrongs.splice(wrongIdx, 1); // повторный клик по крестику — снять его
      } else if (QUIZ.target.positions[s] === fret) {
        marks[s] = fret;
      } else {
        wrongs.push({ s, fret });
      }
      drawGrif();
    }

    function updateMain() { mainBtn.textContent = solved ? "Далее" : "Ответить"; }

    function clearBoard() {
      marks = {}; wrongs = []; solved = false;
      updateMain(); drawGrif();
    }

    // Счёт приходит из модуля QUIZ
    QUIZ.onState = () => {
      document.getElementById("quiz-score").textContent = QUIZ.score;
      document.getElementById("quiz-total").textContent = QUIZ.total;
      targetLabel.textContent = QUIZ.target.name;
    };

    QUIZ.reset();
    clearBoard();

    mainBtn.onclick = () => {
      if (solved) {
        QUIZ.next();       // новый аккорд, onState обновит счёт и название
        clearBoard();
        msg.textContent = "Собери новый аккорд.";
        return;
      }
      QUIZ.addTotal();
      const target = QUIZ.target;
      const ok = pressedStrings().every((s) => marks[s] === target.positions[s]);
      if (ok && wrongs.length === 0) {
        QUIZ.addScore();
        solved = true;
        updateMain();
        msg.textContent = `✓ Весь аккорд ${target.name} собран! Нажми «Далее».`;
      } else {
        msg.textContent = "✗ Пока не то: снимай крестики (повторный клик), добирай нужные места точками.";
      }
    };

    document.getElementById("quiz-new").onclick = () => {
      QUIZ.addTotal();
      QUIZ.next();
      clearBoard();
      msg.textContent = "Пропущено. Собери новый аккорд.";
    };
    document.getElementById("quiz-reset").onclick = () => {
      QUIZ.reset();
      clearBoard();
      msg.textContent = "Новый раунд!";
    };
  }

  // --- Режим «Объясни» ------------------------------------------------------
  function renderAi() {
    view.innerHTML = `
      <div class="layout layout-ai">
        <div>
          <h2>Объясни аккорд</h2>
          <div class="ai-form">
            <select id="ai-chord"></select>
            <select id="ai-level">
              <option value="new">новичок — никогда не играл</option>
              <option value="some" selected>знаю пару аккордов</option>
              <option value="pro">играю уверенно</option>
            </select>
            <button id="ai-go" class="btn">Объяснить</button>
          </div>
          <div class="ai-form">
            <input id="ai-key" type="password" placeholder="Ключ Claude API (необязательно)" />
            <button id="ai-save" class="btn btn-ghost">Сохранить ключ</button>
          </div>
          <p class="notes">Без ключа — локальный разбор из данных тренажёра (он тоже зависит от уровня). С ключом — живое объяснение от нейросети.</p>
          <div id="ai-output" class="ai-output"></div>
        </div>
        <div id="ai-card" class="card-panel"></div>
      </div>`;

    const sel = document.getElementById("ai-chord");
    CHORDS.forEach((c) => sel.add(new Option(c.name, c.name)));
    const out = document.getElementById("ai-output");
    const keyInput = document.getElementById("ai-key");
    keyInput.value = AICARD.getKey();
    document.getElementById("ai-save").onclick = () => {
      AICARD.setKey(keyInput.value.trim());
      out.textContent = "Ключ сохранён (только в этом браузере).";
    };

    function showCard(idx) {
      const holder = document.getElementById("ai-card");
      holder.innerHTML = "";
      holder.appendChild(FRETBOARD.card(CHORDS[idx]));
    }
    let lastIdx = 0;
    sel.onchange = () => { lastIdx = sel.selectedIndex; showCard(lastIdx); };

    document.getElementById("ai-go").onclick = async () => {
      const chord = CHORDS[lastIdx];
      const level = document.getElementById("ai-level").value;
      showCard(lastIdx);
      out.textContent = "Пишу…";
      const key = AICARD.getKey();
      if (key) {
        try {
          out.textContent = await AICARD.aiExplanation(chord, level, key);
          return;
        } catch (e) {
          out.textContent = `Нейросеть недоступна (${e.message}). Показываю локальный разбор.\n\n`;
        }
      }
      out.textContent += AICARD.localExplanation(chord, level);
    };
  }

  // --- Режим «Порядок» — свой порядок аккордов --------------------------------
  const ORDER_KEY = "balalayka-study-order";

  function defaultOrder() {
    const withStep = CHORDS.filter((c) => c.step)
      .sort((a, b) => a.step - b.step).map((c) => c.name);
    const rest = CHORDS.filter((c) => !c.step).map((c) => c.name);
    return [...withStep, ...rest];
  }

  function loadOrder() {
    try {
      const saved = JSON.parse(localStorage.getItem(ORDER_KEY));
      if (Array.isArray(saved) && saved.every((n) => CHORDS.some((c) => c.name === n))) {
        return saved;
      }
    } catch (e) { /* повреждённое хранилище — берём порядок по умолчанию */ }
    return defaultOrder();
  }

  function renderOrder() {
    view.innerHTML = `
      <div class="layout">
        <div class="grif-panel order-panel">
          <h2>Порядок изучения</h2>
          <p class="notes">Собери свой порядок: жми аккорд, чтобы добавить в список.
          В списке можно менять порядок (▲▼) и удалять (×). Порядок сохраняется
          в браузере и остаётся при следующем открытии. Схемы — рядом.</p>
          <div class="order-add" id="order-add"></div>
          <ol id="order-list" class="order-list"></ol>
          <div class="ai-form">
            <button id="order-play" class="btn">▶ Прослушать порядок</button>
            <button id="order-reset" class="btn btn-ghost">Вернуть порядок по умолчанию</button>
          </div>
          <p id="order-msg" class="notes"></p>
        </div>
        <div id="order-cards" class="card-panel order-cards"></div>
      </div>`;

    let order = loadOrder();
    const listEl = document.getElementById("order-list");
    const addEl = document.getElementById("order-add");
    const cardsEl = document.getElementById("order-cards");
    const msg = document.getElementById("order-msg");

    const chordByName = (n) => CHORDS.find((c) => c.name === n);

    function save() { localStorage.setItem(ORDER_KEY, JSON.stringify(order)); }

    function drawAdd() {
      addEl.innerHTML = CHORDS.map((c) =>
        `<button class="chord-btn" data-add="${c.name}">${c.name}</button>`).join("");
      addEl.querySelectorAll("[data-add]").forEach((b) => {
        b.addEventListener("click", () => {
          order.push(b.dataset.add); save(); draw();
        });
      });
    }

    function draw() {
      listEl.innerHTML = order.length
        ? order.map((n, i) => `
          <li class="order-row">
            <span class="step-num">${i + 1}</span><b>${n}</b>
            <button class="order-ctl" data-up="${i}" title="Выше">▲</button>
            <button class="order-ctl" data-down="${i}" title="Ниже">▼</button>
            <button class="order-ctl" data-del="${i}" title="Убрать">×</button>
          </li>`).join("")
        : `<li class="order-row order-empty">Порядок пуст — добавь аккорды сверху.</li>`;
      listEl.querySelectorAll("[data-up]").forEach((b) => b.addEventListener("click", () => {
        const i = Number(b.dataset.up);
        if (i > 0) { [order[i - 1], order[i]] = [order[i], order[i - 1]]; save(); draw(); }
      }));
      listEl.querySelectorAll("[data-down]").forEach((b) => b.addEventListener("click", () => {
        const i = Number(b.dataset.down);
        if (i < order.length - 1) { [order[i], order[i + 1]] = [order[i + 1], order[i]]; save(); draw(); }
      }));
      listEl.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
        order.splice(Number(b.dataset.del), 1); save(); draw();
      }));

      // Схемы аккордов порядка, рядом с списком
      cardsEl.innerHTML = "";
      if (!order.length) {
        cardsEl.innerHTML = `<p class="notes">Схемы появятся, когда добавишь аккорды.</p>`;
      }
      order.forEach((n, i) => {
        const wrap = document.createElement("div");
        wrap.className = "order-card";
        wrap.innerHTML = `<span class="step-num">${i + 1}</span>`;
        wrap.appendChild(FRETBOARD.card(chordByName(n)));
        cardsEl.appendChild(wrap);
      });
    }

    drawAdd();
    draw();

    document.getElementById("order-play").onclick = () => {
      if (!order.length) { msg.textContent = "Сначала добавь аккорды в список."; return; }
      msg.textContent = "Играю порядок: " + order.join(" → ");
      AUDIO.playSequence(order.map((n) => chordByName(n).positions), TUNING);
    };
    document.getElementById("order-reset").onclick = () => {
      order = defaultOrder(); save(); draw();
      msg.textContent = "Вернул порядок по умолчанию (от Руслана): " + order.slice(0, 6).join(", ") + "…";
    };
  }

  // --- Режим «Виды строёв балалайки» -----------------------------------------
  function renderTuning() {
    view.innerHTML = `
      <div class="grif-panel tuning-panel">
        <h2>Виды строёв балалайки</h2>
        <p>Тренажёр использует <b>гитарный строй</b> — его же называют <b>народный</b> или
        <b>деревенский</b>. Название «гитарный» идёт от семиструнной русской гитары:
        у неё первые три струны настроены мажорным трезвучием — так же, как тут.</p>
        <p>Строй тренажёра (настройка от ля&nbsp;первой&nbsp;октавы — 440&nbsp;Гц):</p>
        <table class="tuning-table">
          <tr><th>Струна</th><th>Нота</th><th>Частота</th></tr>
          <tr><td>3-я (басовая)</td><td>до первой октавы</td><td>≈ 262 Гц</td></tr>
          <tr><td>2-я (средняя)</td><td>ми первой октавы</td><td>≈ 330 Гц</td></tr>
          <tr><td>1-я (тонкая)</td><td>соль первой октавы</td><td>≈ 392 Гц</td></tr>
        </table>
        <p>С таким строем удобно начинать: <b>три открытые струны — уже готовый мажорный аккорд
        (до&nbsp;мажор)</b>, а барэ на любом ладу даёт новый мажор. Не классический строй примы —
        но самый частый в деревенской традиционной игре.</p>
        <table class="tuning-table">
          <tr><th>Строй</th><th>Открытые струны (от нижней к верхней)</th><th>Комментарий</th></tr>
          <tr>
            <td><b>Гитарный</b> (народный, деревенский)</td>
            <td>до — ми — соль <span class="note">(первая октава)</span></td>
            <td>строй этого тренажёра: открытые струны — готовый до-мажор</td>
          </tr>
          <tr>
            <td><b>Балалаечный</b> (академический, классический)</td>
            <td>ми — ми — ля</td>
            <td>классический строй примы</td>
          </tr>
          <tr>
            <td><b>Минорный</b> (манорный — народное название)</td>
            <td>до — ми♭ — соль</td>
            <td>открытые струны дают минорное трезвучие, пример — до&nbsp;минор</td>
          </tr>
          <tr>
            <td><b>Разлад</b></td>
            <td>ре —&nbsp;ми — соль</td>
            <td></td>
          </tr>
          <tr>
            <td><b>Скрипичный</b> (мандолиновый)</td>
            <td>соль — ре — ля <span class="note">(соль малой октавы, ре и ля — первой)</span></td>
            <td>звучание близко к мандолине</td>
          </tr>
        </table>
        <p class="notes">Ноты перечислены от нижней струны к верхней. Октавы для гитарного
        и скрипичного строёв указаны; для остальных уточняются по материалам Руслана.</p>
      </div>`;
  }

  // --- Переключение вкладок ---------------------------------------------------
  const RENDERERS = { chords: renderChords, quiz: renderQuiz, order: renderOrder, ai: renderAi, tuning: renderTuning };
  document.querySelectorAll("[data-tab]").forEach((t) => {
    t.addEventListener("click", () => {
      document.querySelectorAll("[data-tab]").forEach((x) => x.classList.remove("active"));
      t.classList.add("active");
      const mode = t.dataset.tab;
      chordsNav.style.display = mode === "chords" ? "flex" : "none";
      if (!RENDERERS[mode]) return;
      view.innerHTML = "";
      RENDERERS[mode]();
    });
  });

  document.addEventListener("input", (e) => {
    if (e.target.id === "search") {
      const q = e.target.value.toLowerCase();
      chordsNav.querySelectorAll(".chord-btn").forEach((b) => {
        b.style.display = b.dataset.name.includes(q) ? "" : "none";
      });
      // Группа целиком прячется, если скрыты все её кнопки
      chordsNav.querySelectorAll(".chord-group").forEach((g) => {
        const visible = [...g.querySelectorAll(".chord-btn")]
          .some((b) => b.style.display !== "none");
        g.style.display = visible ? "" : "none";
      });
    }
  });

  renderChords();
})();
