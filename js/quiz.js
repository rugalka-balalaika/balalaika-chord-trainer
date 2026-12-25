// Режим тренировки: состояние «собери аккорд» — цель, счёт, смены аккорда.
// Логика проверки — в приложении (app.js); здесь только хранение и счёт.

const QUIZ = (() => {
  let target = null;
  let score = 0, total = 0;
  let onState = null; // колбэк обновления UI

  function next() {
    target = CHORDS[Math.floor(Math.random() * CHORDS.length)];
    if (onState) onState();
    return target;
  }

  function addScore() { score++; if (onState) onState(); }
  function addTotal() { total++; if (onState) onState(); }
  function reset() { score = 0; total = 0; next(); }

  return { next, addScore, addTotal, reset,
           get score() { return score; }, get total() { return total; },
           get target() { return target; },
           set onState(fn) { onState = fn; } };
})();
