/* ═══════════════════════════════════════════════════════════════
   СИМУЛЯЦИЯ · time-lapse «памяти города»
   Проигрывает записанную историю (13.10 → 12.11) на ускорении:
   карта, инциденты, техника, погода, KPI и часы идут строго по
   симулированному времени — каждое положение таймлайна = точная
   дата из данных. Достигнув «сейчас» — передаёт управление LIVE.
   ═══════════════════════════════════════════════════════════════ */
"use strict";

const SIM = { timer: null, playing: false, speed: 3600, dayEnd: 0 }; // скорость: городские мс на реальный мс
const SIM_SPEEDS = [
  { x: 300,   label: "5 мин/сек" },  // час города за 12 сек
  { x: 3600,  label: "1 сағ/сек" },  // сутки за 24 сек
  { x: 86400, label: "1 күн/сек" },  // 30 дней за 30 сек
];

function simBadge() {
  const lb = document.getElementById("live-badge");
  const tx = document.getElementById("live-txt");
  if (!lb || !tx) return;
  if (SIM.playing) { lb.className = "live-sim"; tx.textContent = `SIM ×${SIM.speed}`; }
  else {
    lb.className = state.mode === "LIVE" ? "live-on" : "live-replay";
    tx.textContent = state.mode === "LIVE" ? "LIVE" : "REWIND";
  }
}

function simStop(toLive) {
  SIM.playing = false;
  if (SIM.timer) { clearInterval(SIM.timer); SIM.timer = null; }
  const b = document.getElementById("sim-play");
  if (b) { b.textContent = "▶"; b.classList.remove("on"); }
  if (toLive) { setNowT(state.frontier, "LIVE"); simBadge(); }
  else simBadge();
}

// СИМУЛЯЦИЯ · текущий день: играем только день, на котором стоим
// (с 00:00 до конца дня / до «сейчас»), история 30 дней — через таймлайн.

// полночь города (UTC+5) для момента ms — как в renderKPI
function simDayStart(ms) {
  const d = new Date(ms + 5 * 3600e3);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 5 * 3600e3;
}

function simTick() {
  // тик 100 мс → городское время advances на speed × 0.1 сек
  const t = state.nowT + SIM.speed * 100;
  const limit = Math.min(SIM.dayEnd, state.frontier);
  if (t >= limit) {
    if (SIM.dayEnd >= state.frontier) simStop(true); // догнали «сейчас» → LIVE
    else { setNowT(SIM.dayEnd - 1, "REPLAY"); simStop(false); } // конец дня → стоп
    return;
  }
  setNowT(t, "REPLAY");
}

// старт проигрывания дня с момента ds (00:00 города)
function simPlayDay(ds) {
  if (SIM.timer) { clearInterval(SIM.timer); SIM.timer = null; }
  SIM.dayEnd = Math.min(ds + 86400e3, state.frontier);
  setNowT(ds, "REPLAY");
  SIM.playing = true;
  const b = document.getElementById("sim-play");
  b.textContent = "⏸"; b.classList.add("on");
  simBadge();
  SIM.timer = setInterval(simTick, 100);
}

function simToggle() {
  if (SIM.playing) { simStop(false); return; }
  // день симуляции = день, на котором стоим (LIVE → день «сейчас»);
  // ▶ всегда проигрывает день с 00:00
  const ref = state.mode === "LIVE" ? state.frontier : state.nowT;
  simPlayDay(simDayStart(ref));
}

function simBoot() {
  if (!state || !state.T_START) { setTimeout(simBoot, 300); return; }
  const play = document.getElementById("sim-play");
  const speed = document.getElementById("sim-speed");
  play.addEventListener("click", simToggle);
  speed.addEventListener("click", () => {
    const i = (SIM_SPEEDS.findIndex(s => s.x === SIM.speed) + 1) % SIM_SPEEDS.length;
    SIM.speed = SIM_SPEEDS[i].x;
    speed.textContent = SIM_SPEEDS[i].label;
    if (SIM.playing) simBadge();
  });
  // ручное управление таймлайном — останавливает симуляцию
  document.getElementById("tl-slider").addEventListener("input", () => {
    if (SIM.playing) simStop(false);
  });
  // «⏮ к текущему моменту» — тоже останавливает
  document.getElementById("btn-live").addEventListener("click", () => {
    if (SIM.playing) simStop(false);
  });
  // клик по дате на таймлайне — проиграть этот день (история)
  document.querySelectorAll(".tl-dates span[data-date]").forEach(sp => {
    sp.addEventListener("click", () => {
      const d = sp.dataset.date;
      const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, day = +d.slice(8, 10);
      let ds = Date.UTC(y, m, day) - 5 * 3600e3; // полночь города UTC+5
      if (ds + 86400e3 < state.T_START || ds >= state.frontier) return; // день вне памяти
      ds = Math.max(ds, state.T_START);
      simPlayDay(ds);
    });
  });
  play.title = "Симуляция: проиграть текущий день (карта точно по датам)";
}
simBoot();
