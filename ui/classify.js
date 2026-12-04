/* ═══════════════════════════════════════════════════════════════
   КЕЙС 109 · өтініштерді санаттау (классификация обращений)
   Функция ядра DeJa Vu: свободный текст жителя (kk/ru) →
   санат · басымдық · жауапты қызмет · ETA · жад (повторы).
   Правиловый классификатор: каждое решение объяснимо и аудируемо.
   ═══════════════════════════════════════════════════════════════ */
"use strict";

const RPRIO = ["info", "warn", "crit"];

/* Словарь санаттары: ключевые слова (каз + рус) → служба, базовый приоритет */
const RCATS = [
  { key: "qoqys",  name: "ҚОҚЫС",        color: "#e09a08",
    service: "Қоқыс қызметі",            veh: ["sweeper", "garbage_truck"], base: "warn",
    kw: ["қоқыс", "мусор", "свалка", "контейнер", "мешок", "зойық"] },
  { key: "su",     name: "СУ",           color: "#17a2b8",
    service: "Водоканал",                veh: ["pump", "road_crew"],       base: "warn",
    kw: ["су", "тон", "тону", "затоп", "подтопл", "таспан", "арық", "арна", "канализац", "құбыр", "протечк"] },
  { key: "jol",    name: "ЖОЛ",          color: "#8a93a6",
    service: "Дорожное хозяйство",       veh: ["road_crew"],               base: "warn",
    kw: ["жол", "асфальт", "дыра", "яма", "дорож", "тротуар", "бордюр"] },
  { key: "jaryq",  name: "ЖАРЫҚ",        color: "#f2a50c",
    service: "Энергетика · жарық",       veh: ["electrician"],             base: "info",
    kw: ["фонарь", "жарық", "лампа", "свет", "сөніп", "сөнбейді", "уличн"] },
  { key: "enrg",   name: "ЭНЕРГИЯ",      color: "#d97706",
    service: "Энергетика",               veh: ["electrician"],             base: "warn",
    kw: ["кабель", "өткізгіш", "трансформ", "короткое", "искра", "электр", "провод", "ТП-"] },
  { key: "kogan",  name: "КӨГАЛ",        color: "#1f9d55",
    service: "Жасыл қор",                veh: ["sweeper"],                 base: "info",
    kw: ["ағаш", "көгал", "газон", "жасыл", "ветка", "кустарник", "топырақ"] },
  { key: "safety", name: "ҚАУІПСІЗДІК",  color: "#d93049",
    service: "102 — полиция / ЧС",       veh: ["police_102"],              base: "crit",
    kw: ["дым", "жалын", "таңдай", "жарылыс", "драка", "жанжал", "дтп", "жарақат", "ұрық", "кража", "қауіп"] },
  { key: "med",    name: "МЕДИЦИНА",     color: "#1f9d55",
    service: "103 — скорая",             veh: ["ambulance_103"],           base: "warn",
    kw: ["әлсіздік", "ауырсыну", "жүрек", "қан", "құлап", "жатқан", "ауру", "слабость", "боль", "сердце"] },
];
const RFALL = { key: "jalpy", name: "ЖАЛПЫ", color: "#5d6f80",
                service: "112 — бірлескен диспетчерлік", veh: [], base: "info" };
/* reason из данных (data/events.jsonl, citizen) → санат */
const REASON2CAT = { "қоқыс": "qoqys", "су": "su", "жол": "jol", "жарық": "jaryq" };

const WCH = "a-zа-яёa-zәөүұіңһқғ"; // словообразующие буквы (kk+ru)
function kwHit(t, k) {
  // короткие слова (≤3) — только целиком (иначе «су» ловит «сусын»);
  // длинные — по подстроке (префиксы: «затоп» → затопило, «протечк» → протечка)
  if (k.length <= 3) {
    const esc = k.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
    return new RegExp("([^" + WCH + "]|^)" + esc + "([^" + WCH + "]|$)", "i").test(t);
  }
  return t.includes(k.toLowerCase());
}

/* Память города: сколько похожих обращений за последние 7 дней */
function reqMemCount(catKey, T) {
  const from = T - 7 * 86400e3;
  let n = 0;
  for (const e of state.events) {
    if (e.type !== "citizen" || e.ms < from || e.ms > T) continue;
    const r = e.payload && e.payload.reason;
    const ck = REASON2CAT[r] || r;
    if (ck === catKey) n++;
  }
  return n;
}

function classifyReq(text, T) {
  const t = " " + text.toLowerCase().trim() + " ";
  let best = null;
  for (const c of RCATS) {
    const hs = c.kw.filter(k => kwHit(t, k));
    if (hs.length && (!best || hs.length > best.hs.length)) best = { c, hs };
  }
  if (!best) {
    return { cat: RFALL, prio: RFALL.base, conf: "0,50", repeat: 0,
             note: "жад: қайталану жоқ",
             rule: "ереже: сәйкессіз → жалпы санат · 112" };
  }
  let prio = best.c.base;
  const repeat = reqMemCount(best.c.key, T);
  let note = repeat
    ? `жад: соңғы 7 күнде ${repeat}× ұқсас`
    : "жад: қайталану жоқ";
  if (repeat >= 2 && prio !== "crit") {
    prio = RPRIO[RPRIO.indexOf(prio) + 1];
    note += " → басымдық көтерілді";
  }
  const conf = Math.min(0.97, 0.80 + 0.04 * best.hs.length + (best.hs.length > 1 ? 0.05 : 0));
  return { cat: best.c, prio, conf: conf.toFixed(2).replace(".", ","), repeat, note,
           rule: `ереже: сөз «${best.hs.join("», «")}» → ${best.c.name}` };
}

/* Точка запроса = центр карты (демо: передвинул карту → подаёшь заявку) */
function reqPoint() {
  try {
    if (state.map && state.map.getCenter) {
      const c = state.map.getCenter();
      if (c) return { lat: c.lat, lng: c.lng };
    }
  } catch (e) { /* 3D-слой не готов — используем центр города */ }
  return { lat: CENTER[0], lng: CENTER[1] };
}

function reqObj(p) {
  let best = null, bd = 1.5; // км
  for (const o of state.objects) {
    const d = havKm(o, p);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

const REQ = { last: null };

function renderReqCard() {
  const card = document.getElementById("req-card");
  const L = REQ.last;
  if (!L) return;
  const { text, p, r, evId, obj } = L;
  let vehHtml = "";
  if (r.cat.veh.length) {
    const v = nearestVeh(r.cat.veh, p);
    if (v) {
      const d = havKm({ lat: +v.home_lat, lng: +v.home_lng }, p);
      const eta = Math.max(2, Math.round(d / (v.speed_kmh / 60)));
      vehHtml = `<div class="rq-row"><span class="rq-k">техника</span><span class="rq-v">${v.callsign} · ${kmf(d)} км · <b>ETA ${eta} мин</b></span></div>`;
    }
  }
  card.innerHTML = `
    <div class="rq-top">
      <span class="rq-cat" style="--rc:${r.cat.color}">${r.cat.name}</span>
      <span class="rq-prio p-${r.prio}">${r.prio === "crit" ? "CRIT" : r.prio === "warn" ? "WARN" : "INFO"}</span>
      <span class="rq-conf">сенімділік ${r.conf}</span>
    </div>
    <div class="rq-text">«${text}»</div>
    ${obj ? `<div class="rq-row"><span class="rq-k">орын</span><span class="rq-v">${obj.name}</span></div>` : ""}
    <div class="rq-row"><span class="rq-k">қызмет</span><span class="rq-v">${r.cat.service}</span></div>
    ${vehHtml}
    <div class="rq-row rq-mem"><span class="rq-k">жад</span><span class="rq-v">${r.note}</span></div>
    <div class="rq-audit">${r.rule} · ${evId}</div>`;
  card.hidden = false;
}

function submitReq() {
  const inp = document.getElementById("req-input");
  const text = inp.value.trim();
  if (!text) { inp.focus(); return; }
  const p = reqPoint();
  const r = classifyReq(text, state.frontier);
  const obj = reqObj(p);
  const e = {
    id: livId(), incident_id: null, source: "CITIZEN", type: "citizen",
    object_id: obj ? obj.id : null, vehicle_id: null,
    lat: p.lat, lng: p.lng, severity: r.prio,
    summary: `азамат өтініші: ${text}`,
    payload: { channel: "web", reason: r.cat.key },
    ms: state.frontier,
  };
  e.ts = isoPlus5(e.ms);
  ingestEvent(e);
  state.events.push(e);
  inp.value = "";
  REQ.last = { text, p, r, evId: e.id, obj };
  renderReqCard();
  setNowT(state.frontier, state.mode); // лента DeJa Vu получит запись сразу
}

/* Статистика и очередь прошлых обращений по требованию убраны из панели:
   остаётся только «народный комментарий» — ввод обращения и результат классификации. */

function reqBoot() {
  if (!state || !state.events.length) { setTimeout(reqBoot, 400); return; }
  document.getElementById("req-send").addEventListener("click", submitReq);
  document.getElementById("req-input").addEventListener("keydown", e => {
    if (e.key === "Enter") submitReq();
  });
}
reqBoot();
