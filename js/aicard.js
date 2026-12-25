// Режим «Объясни»: локальный разбор аккорда + опционально ответ нейросети.
// Ключ API хранится только в localStorage браузера и в репозиторий не попадает.

const AICARD = (() => {
  const AI_MODEL = "claude-fable-5-2";
  const STORE_KEY = "balalayka-api-key";

  const LEVEL_TEXT = {
    new: "ученик никогда не играл на балалайке",
    some: "ученик немного умеет, знает пару аккордов",
    pro: "ученик играет уверенно",
  };

  const stringName = (s) =>
    s === "s3" ? "басовая" : s === "s2" ? "средняя" : "тонкая";

  // Локальный разбор — работает без интернета, зависит от уровня
  function localExplanation(chord, level) {
    const notes = FRETBOARD.noteNames(chord, TUNING);
    const parts = FRETBOARD.STRINGS.map((s, i) => {
      const fret = chord.positions[s];
      return fret === 0
        ? `${stringName(s)} струна — открытая (${notes[i]})`
        : `${stringName(s)} струна — ${fret}-й лад (${notes[i]})`;
    });
    const lines = [
      `Аккорд ${chord.name}: ноты ${[...new Set(notes)].join(", ")}.`,
      `Схема: ${parts.join("; ")}.`,
    ];
    if (chord.open) {
      lines.push(`Этот аккорд звучит на открытых струнах — зажимать ничего не нужно.`);
    }
    if (chord.barre) {
      lines.push(`Все три струны зажимаются одним пальцем на ${chord.positions.s1}-м ладу — это «барэ». Ставь палец ближе к ладовому порожку и не дави на среднюю струну.`);
    }
    if (level === "new") {
      lines.push(`Упражнение: сначала просто трижды медленно проведи большим пальцем по всем трём струнам — так, чтобы каждая звучала. Когда звук выровняется, поставь пальцы по схеме и повтори.`);
      lines.push(`Не дави сильнее, чем нужно: достаточно веса пальца, лишнее напряжение мешает и руке, и звуку.`);
    } else if (level === "some") {
      lines.push(`Упражнение: медленно три раза пройди схему снизу вверх и сверху вниз, затем сыграй этот аккорд подряд с соседним по списку — так легче запомнить переходы.`);
    } else {
      lines.push(`Упражнение: сыграй четыре такта по смене ${chord.name} с аккордом, который берёшь чаще всего. Проверь себя: средняя струна должна звучать так же чисто, как крайние.`);
    }
    return lines.join("\n\n");
  }

  // Ответ нейросети (Claude API). Ключ — из localStorage; без ключа вернёт null.
  async function aiExplanation(chord, level, key) {
    const prompt = [
      `Ты преподаватель игры на балалайке. Объясни, как брать аккорд ${chord.name}.`,
      `${LEVEL_TEXT[level] || "уровень ученика неизвестен"}.`,
      `Схема аппликатуры (тройка в порядке басовая/средняя/тонкая, 0 — открытая): ` +
        `${FRETBOARD.STRINGS.map((s) => chord.positions[s]).join("/")}. ` +
        `Открытые струны настроены на до, ми и соль (гитарный строй).`,
      `Сначала в 3–4 предложения объясни, как брать и на что обратить внимание ` +
        `с учётом этого уровня, затем дай одно короткое упражнение. ` +
        `Живым языком, без канцелярита.`,
    ].join(" ");

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: AI_MODEL,
        max_tokens: 600,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Ошибка API: ${res.status}`);
    const data = await res.json();
    return data.content.map((b) => b.text).join("");
  }

  function getKey() { return localStorage.getItem(STORE_KEY) || ""; }
  function setKey(k) { k ? localStorage.setItem(STORE_KEY, k) : localStorage.removeItem(STORE_KEY); }

  return { localExplanation, aiExplanation, getKey, setKey };
})();
