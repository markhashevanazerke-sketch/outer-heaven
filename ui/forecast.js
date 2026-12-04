/* ═══════════════════════════════════════════════════════════════
   ПРОГНОЗ · погода на 72 часа вперёд + превентивные напоминания
   Метео-API в демо нет: будущие часы генерируются детерминированно
   (seed = абсолютный час), чтобы демо было воспроизводимым.
   Ядро ПРОГНОЗ напоминает ДО погоды:
   • сильный ветер  → деревья могут упасть на людей · Жасыл қор
   • ливень         → арыки/ливнёвки · помпы, через ~3 ч риск перелива
   • мороз          → вода · контроль труб
   Напоминание «стало известным» за 24 ч до события и попадает
   в ленту DeJa Vu как AGENT-PRED · weather_alert.
   ═══════════════════════════════════════════════════════════════ */
"use strict";

const FC = { posted: new Set(), lastKey: null };

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* один будущий час (детерминированно по абсолютному часу) */
function fcHour(ms, base) {
  const r = mulberry32(Math.floor(ms / 3600e3) * 2654435761);
  const wave = 0.5 + 0.5 * Math.sin(ms / 1.26e6);
  let wind = 3 + 8 * wave + r() * 4;
  const h = cityDate(ms).getUTCHours();
  if (h >= 8 && h <= 14) wind += 3; // дневное усиление
  let precip = 0;
  let cond = r() > 0.3 ? "clear" : "cloudy";
  if (r() > 0.85) { precip = +(2 + r() * 11).toFixed(1); cond = "rain"; }
  const temp = +(base + (r() - 0.5) * 2.4).toFixed(1);
  return { ms, temp, precip, wind: +wind.toFixed(1), cond };
}

/* 72 часа вперёд от T → список предупреждений (не более 2, по времени) */
function fcFuture(T) {
  let base = 8;
  for (let i = state.weather.length - 1; i >= 0; i--) {
    if (state.weather[i].ms <= T) { base = state.weather[i].temp; break; }
  }
  const hours = [];
  let best = null;
  for (let i = 1; i <= 72; i++) {
    const w = fcHour(T + i * 3600e3, base);
    if (i >= 36 && i <= 48) { // сценарий: шквал через 1.5–2 дня (как в календаре штормов)
      const r = mulberry32(Math.floor((T + i * 3600e3) / 3600e3) * 97);
      w.wind = +Math.max(w.wind, 15 + r() * 5).toFixed(1);
    }
    if (!best || w.wind > best.wind) best = w;
    hours.push(w);
  }
  const list = [];
  if (best && best.wind >= 14) list.push({ kind: "wind", ms: best.ms, val: best.wind });
  let rain = null;
  for (let i = 0; i + 6 < hours.length; i++) {
    let s = 0;
    for (let j = i; j < i + 6; j++) s += hours[j].precip;
    if (s >= 12 && (!rain || s > rain.val)) rain = { ms: hours[i].ms, val: +s.toFixed(1) };
  }
  if (rain) list.push({ kind: "rain", ms: rain.ms, val: rain.val });
  let cold = null;
  for (const w of hours) if (w.temp <= -10 && (!cold || w.temp < cold.temp)) cold = { ms: w.ms, val: w.temp };
  if (cold) list.push({ kind: "cold", ms: cold.ms, val: cold.temp });
  list.sort((a, b) => a.ms - b.ms);
  return list.slice(0, 2);
}

const FC_TEXT = {
  wind: {
    icon: "wind", color: "#d97706",
    line: w => `ЖЕЛ <b>до ${Math.round(w.val)} м/с</b> · ${dmy(w.ms)} ${hhmm(w.ms)}`,
    note: "ағаштар адамдарға түсу қаупі · Жасыл қор: мектеп пен саябақ жанындағы ағаштарды тексерсін",
    alert: w => `жел ${Math.round(w.val)} м/с · ${dmy(w.ms)} ${hhmm(w.ms)} · алға алу: Жасыл қор ағаштарды тексереді`,
  },
  rain: {
    icon: "drop", color: "#17a2b8",
    line: w => `ЖАҢБЫР <b>${fmtNum(w.val.toFixed(1))} мм</b> · ${dmy(w.ms)} ${hhmm(w.ms)}`,
    note: "арықтар бақылауда · помпалар дайын (басталғаннан 3 сағтан соң толу қаупі)",
    alert: w => `жаңбыр ${fmtNum(w.val.toFixed(1))} мм · ${dmy(w.ms)} ${hhmm(w.ms)} · алға алу: ПОМПА дайын`,
  },
  cold: {
    icon: "flame", color: "#1287e8",
    line: w => `МӨРС <b>${Math.round(w.val)}°</b> · ${dmy(w.ms)} ${hhmm(w.ms)}`,
    note: "құбырлар мен ливнёвктер толу қаупінде · су бақылау күшейді",
    alert: w => `мөрс ${Math.round(w.val)}° · ${dmy(w.ms)} · алға алу: су бақылау`,
  },
};

function fcPostAlerts(list, T) {
  // напоминание «стало известным» за 24 ч до события — детерминированно
  for (const w of list) {
    const knownAt = w.ms - 24 * 3600e3;
    if (knownAt < state.T_START || knownAt > T) continue;
    const id = `EVT-FC-${Math.floor(w.ms / 3600e3)}-${w.kind}`;
    if (FC.posted.has(id)) continue;
    FC.posted.add(id);
    const txt = FC_TEXT[w.kind];
    const e = {
      id, incident_id: null, source: "AGENT-PRED", type: "weather_alert",
      object_id: null, vehicle_id: null, lat: null, lng: null,
      severity: w.kind === "wind" && w.val >= 18 ? "crit" : "warn",
      summary: txt.alert(w), payload: { pattern: "fc_" + w.kind, val: w.val },
      ms: knownAt, ts: isoPlus5(knownAt),
    };
    ingestEvent(e);
    state.events.splice(lowerBound(state.events, knownAt), 0, e); // вставка с сохранением сортировки
  }
}

function renderForecast() {
  const T = state.nowT || state.frontier;
  const key = Math.floor(T / 1800e3); // пересчёт раз в 30 «городских» минут
  if (key === FC.lastKey) return;
  FC.lastKey = key;
  const list = fcFuture(T);
  fcPostAlerts(list, T);

  const el = document.getElementById("fc-list");
  const sub = document.getElementById("fc-sub");
  if (el) {
    el.innerHTML = list.length
      ? list.map(w => {
          const t = FC_TEXT[w.kind];
          return `<div class="fc-item" style="--fc:${t.color}">
            <div class="fc-line"><i class="fc-ico">${ico(t.icon)}</i>${t.line(w)}</div>
            <div class="fc-note">${t.note}</div>
          </div>`;
        }).join("")
      : '<div class="fc-calm">72 сағат: тыныш · қауіп жоқ</div>';
  }
  if (sub) sub.textContent = list.length ? `${dmy(list[0].ms)} · алға алу` : "72 сағат · тыныш";

  const chip = document.getElementById("fc-chip");
  if (chip) {
    if (list.length) {
      const w = list[0], t = FC_TEXT[w.kind];
      chip.hidden = false;
      chip.style.setProperty("--fc", t.color);
      chip.innerHTML = `<i>${ico(t.icon)}</i>${w.kind === "wind" ? "ЖЕЛ " + Math.round(w.val) + " м/с" : w.kind === "rain" ? "ЖАҢБЫР " + fmtNum(w.val.toFixed(1)) + " мм" : "МӨРС " + Math.round(w.val) + "°"} · ${dmy(w.ms)}`;
      chip.title = t.note;
    } else chip.hidden = true;
  }
}

function fcBoot() {
  if (!state || !state.T_START) { setTimeout(fcBoot, 300); return; }
  setInterval(renderForecast, 1000);
  renderForecast();
}
fcBoot();
