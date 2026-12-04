/* OUTER HEAVEN · pitch deck (3 минуты: 1.5 речь + 1.5 демо)
   тёмный black-site стиль: HUD-уголки, cyan/gold, Courier для данных */
const pptxgen = require("pptxgenjs");
const path = require("path");

const BG = "020409";
const PANEL = "081019";
const LINE = "1E3348";
const CYAN = "4DF3FF";
const GOLD = "FFD166";
const MINT = "00F5A0";
const RED = "FF3B5C";
const AMBER = "FFB020";
const TXT = "C9D4E0";
const DIM = "5A6A7D";
const FAINT = "333F4F";
const WHITE = "EEF4FA";

const F = "Arial";
const M = "Courier New";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.author = "Outer Heaven";
pres.title = "Outer Heaven — память города";

const W = 13.33, H = 7.5;

function bg(slide) {
  slide.background = { color: BG };
}

/* HUD-уголки (4 L-крюка) */
function corners(slide, x, y, w, h, color, size = 0.16, width = 1.2) {
  const L = (cx, cy, dx, dy) => {
    slide.addShape("line", { x: cx, y: cy, w: dx, h: 0, line: { color, width } });
    slide.addShape("line", { x: cx, y: cy, w: 0, h: dy, line: { color, width } });
  };
  L(x, y, size, size);                      // TL
  L(x + w - size, y, size, size);           // TR
  L(x, y + h - size, size, size);           // BL
  L(x + w - size, y + h - size, size, size);// BR
}

/* метка «▮ ТЕКСТ» — квадрат + текст с разрядкой */
function label(slide, text, x, y, color = CYAN) {
  slide.addShape("rect", { x, y: y + 0.07, w: 0.09, h: 0.13, fill: { color } });
  slide.addText(text, {
    x: x + 0.2, y, w: 7, h: 0.3, margin: 0, isTextBox: true,
    fontFace: M, fontSize: 11, bold: true, color, charSpacing: 4,
  });
}

/* ───────────────────────── СЛАЙД 1 · титул ───────────────────────── */
{
  const s = pres.addSlide();
  bg(s);
  corners(s, 0.35, 0.35, W - 0.7, H - 0.7, LINE, 0.3, 1.2);

  s.addImage({ path: path.join(__dirname, "logo_full.png"), x: 4.27, y: 0.75, w: 4.8, h: 3.2 });

  s.addText([
    { text: "OUTER ", options: { color: WHITE } },
    { text: "HEAVEN", options: { color: GOLD } },
  ], {
    x: 1.17, y: 4.15, w: 11, h: 0.85, margin: 0, isTextBox: true,
    align: "center", fontFace: F, fontSize: 46, bold: true, charSpacing: 10,
  });

  s.addText("ПАМЯТЬ ГОРОДА · ОДНО ЯДРО · ДЕЖА ВЮ", {
    x: 1.17, y: 5.1, w: 11, h: 0.4, margin: 0, isTextBox: true,
    align: "center", fontFace: M, fontSize: 14, color: CYAN, charSpacing: 4,
  });

  s.addText("СЕКРЕТ · ПРОЕКТ OH-01 · КЫЗЫЛОРДА · 2026", {
    x: 1.17, y: 6.85, w: 11, h: 0.3, margin: 0, isTextBox: true,
    align: "center", fontFace: M, fontSize: 10, color: FAINT, charSpacing: 3,
  });

  s.addNotes("Добрый день! Мы — команда из Кызылорды. Наш проект — Outer Heaven: память города и один мозг, который её читает. Ядро называется DeJa Vu — «де жа ву» — потому что оно всё это уже видело. Сейчас 90 секунд о том, что мы сделали, потом покажу живую систему.");
}

/* ───────────────────────── СЛАЙД 2 · проблема ───────────────────────── */
{
  const s = pres.addSlide();
  bg(s);
  corners(s, 0.35, 0.35, W - 0.7, H - 0.7, LINE, 0.26);

  label(s, "ПРОБЛЕМА", 0.6, 0.55);
  s.addText("Город слеп", {
    x: 0.6, y: 0.95, w: 10, h: 0.8, margin: 0, isTextBox: true,
    fontFace: F, fontSize: 40, bold: true, color: WHITE,
  });

  const rows = [
    ["01", "Звонки — это задержка", "Пока ищут, кто и как поедет, — минута за минутой уходит."],
    ["02", "Город не помнит", "Одна и та же проблема возвращается — снова и снова."],
    ["03", "Все действуют после", "Тушим пожар, а не не даём ему случиться."],
  ];
  const y0 = 2.35, rh = 1.35, gap = 0.22;
  rows.forEach(([num, t, d], i) => {
    const y = y0 + i * (rh + gap);
    s.addShape("rect", { x: 0.6, y, w: 12.13, h: rh, fill: { color: PANEL }, line: { color: LINE, width: 1 } });
    s.addText(num, {
      x: 0.9, y: y + 0.32, w: 1.0, h: 0.7, margin: 0, isTextBox: true,
      fontFace: M, fontSize: 30, bold: true, color: CYAN,
    });
    s.addText(t, {
      x: 2.1, y: y + 0.22, w: 10.2, h: 0.5, margin: 0, isTextBox: true,
      fontFace: F, fontSize: 22, bold: true, color: WHITE,
    });
    s.addText(d, {
      x: 2.1, y: y + 0.72, w: 10.2, h: 0.4, margin: 0, isTextBox: true,
      fontFace: F, fontSize: 14, color: DIM,
    });
  });

  s.addNotes("Вся проблема в трёх словах. Один: звонки — это задержка. Пока ищут, кто поедет, — минута за минутой. Два: город не помнит — одна и та же проблема возвращается снова и снова. Три: мы всегда действуем после — тушим пожар, а не не даём ему случиться.");
}

/* ───────────────────────── СЛАЙД 3 · решение ───────────────────────── */
{
  const s = pres.addSlide();
  bg(s);
  corners(s, 0.35, 0.35, W - 0.7, H - 0.7, LINE, 0.26);

  label(s, "РЕШЕНИЕ", 0.6, 0.5);
  s.addText([
    { text: "DeJa Vu", options: { color: CYAN } },
    { text: " — ядро города", options: { color: WHITE } },
  ], {
    x: 0.6, y: 0.9, w: 11.5, h: 0.75, margin: 0, isTextBox: true,
    fontFace: F, fontSize: 38, bold: true,
  });
  s.addText("Не шесть агентов. Один мозг — и шесть его функций.", {
    x: 0.6, y: 1.68, w: 11.5, h: 0.4, margin: 0, isTextBox: true,
    fontFace: F, fontSize: 15, color: DIM,
  });

  const caps = [
    ["ДИАГНОЗ", "видит · ставит приоритет", CYAN],
    ["ДИСПЕТЧЕР", "шлёт ближайшую машину", "7AA2FF"],
    ["КОНТРОЛЬ", "проверяет результат", MINT],
    ["ЭКОНОМИЯ", "считает минуты и ₸", GOLD],
    ["АУДИТ", "объясняет решения", "B48CFF"],
    ["ПРОГНОЗ", "видит завтра", "FF7AB8"],
  ];
  const cw = 1.93, chh = 1.75, gapx = 0.115;
  const x0 = (W - (6 * cw + 5 * gapx)) / 2;
  caps.forEach(([name, desc, col], i) => {
    const x = x0 + i * (cw + gapx);
    const y = 2.75;
    s.addShape("roundRect", { x, y, w: cw, h: chh, rectRadius: 0.06, fill: { color: PANEL }, line: { color: LINE, width: 1 } });
    s.addShape("ellipse", { x: x + cw / 2 - 0.045, y: y + 0.22, w: 0.09, h: 0.09, fill: { color: col }, line: { color: col, width: 0 } });
    s.addText(name, {
      x: x + 0.05, y: y + 0.42, w: cw - 0.1, h: 0.35, margin: 0, isTextBox: true,
      align: "center", fontFace: F, fontSize: 12.5, bold: true, color: WHITE, charSpacing: 1,
    });
    s.addText(desc, {
      x: x + 0.08, y: y + 0.85, w: cw - 0.16, h: 0.7, margin: 0, isTextBox: true,
      align: "center", fontFace: F, fontSize: 10, color: DIM,
    });
  });

  s.addText("СИГНАЛ  →  МАШИНА  →  РЕЗУЛЬТАТ  →  ДЕНЬГИ  →  ОБЪЯСНЕНИЕ  →  ЗАВТРА", {
    x: 0.6, y: 5.35, w: 12.13, h: 0.5, margin: 0, isTextBox: true,
    align: "center", fontFace: M, fontSize: 14, bold: true, color: CYAN, charSpacing: 2,
  });

  s.addText("Каждая функция видна на экране в реальном времени — и у каждой свои решения, которые можно проверить.", {
    x: 0.6, y: 6.0, w: 12.13, h: 0.4, margin: 0, isTextBox: true,
    align: "center", fontFace: F, fontSize: 12.5, color: FAINT,
  });

  s.addNotes("Наше решение — не шесть отдельных ИИ. Одно ядро — DeJa Vu — и шесть его функций. Диагноз: видит сигнал и ставит приоритет. Диспетчер: сам выбирает ближайшую машину и считает время приезда. Контроль: проверяет, что сделано, закрывает дело. Экономика: считает минуты и сэкономленные теңге. Аудит: объясняет каждое решение — это не чёрный ящик. Прогноз: видит завтра. Всё это вы увидите на живом экране.");
}

/* ───────────────────────── СЛАЙД 4 · память ───────────────────────── */
{
  const s = pres.addSlide();
  bg(s);
  corners(s, 0.35, 0.35, W - 0.7, H - 0.7, LINE, 0.26);

  label(s, "ПАМЯТЬ ГОРОДА", 0.6, 0.5);
  s.addText("Почему «де жа ву» — потому что уже видел", {
    x: 0.6, y: 0.9, w: 12, h: 0.7, margin: 0, isTextBox: true,
    fontFace: F, fontSize: 30, bold: true, color: WHITE,
  });

  // 2x2 статы
  const stats = [
    ["30", "ДНЕЙ ПАМЯТИ", CYAN],
    ["12 193", "СОБЫТИЙ В ЖУРНАЛЕ", GOLD],
    ["500", "ОБЪЕКТОВ НА КАРТЕ", WHITE],
    ["24", "МАШИНЫ ГОРОДА", WHITE],
  ];
  const sw = 2.7, shh = 1.55, sx0 = 0.6, sy0 = 2.0, sgap = 0.2;
  stats.forEach(([num, lab, col], i) => {
    const x = sx0 + (i % 2) * (sw + sgap);
    const y = sy0 + Math.floor(i / 2) * (shh + sgap);
    s.addShape("rect", { x, y, w: sw, h: shh, fill: { color: PANEL }, line: { color: LINE, width: 1 } });
    s.addText(num, {
      x: x + 0.2, y: y + 0.18, w: sw - 0.4, h: 0.75, margin: 0, isTextBox: true,
      fontFace: M, fontSize: 34, bold: true, color: col,
    });
    s.addText(lab, {
      x: x + 0.2, y: y + 0.98, w: sw - 0.4, h: 0.35, margin: 0, isTextBox: true,
      fontFace: F, fontSize: 10, color: DIM, charSpacing: 2,
    });
  });

  // паттерны: память → решение
  const rx = 6.6, rw = 6.1;
  s.addText("Как память превращается в решение", {
    x: rx, y: 1.95, w: rw, h: 0.45, margin: 0, isTextBox: true,
    fontFace: F, fontSize: 17, bold: true, color: WHITE,
  });
  const pats = [
    ["5 раз за месяц на одной точке", "обход — заранее"],
    ["завтра 06:00 · дождь 18 мм", "сегодня: арна бақылауда"],
    ["2-й вызов за 25 минут", "приоритет — выше"],
  ];
  pats.forEach(([cond, res], i) => {
    const y = 2.6 + i * 1.05;
    s.addShape("rect", { x: rx, y, w: rw, h: 0.85, fill: { color: PANEL }, line: { color: LINE, width: 1 } });
    s.addText([
      { text: cond + "   ", options: { color: TXT, fontFace: F, fontSize: 13.5, bold: true } },
      { text: "→  " + res, options: { color: CYAN, fontFace: M, fontSize: 12.5, bold: true } },
    ], { x: rx + 0.25, y: y + 0.22, w: rw - 0.5, h: 0.45, margin: 0, isTextBox: true });
  });

  s.addText("«Я это уже видел.»", {
    x: rx, y: 5.9, w: rw, h: 0.5, margin: 0, isTextBox: true,
    align: "right", fontFace: F, fontSize: 19, italic: true, color: FAINT,
  });

  s.addText("Карта — настоящий Кызылорда из OpenStreetMap: реальные улицы, арыки, реки и районы.", {
    x: 0.6, y: 6.55, w: 12.1, h: 0.35, margin: 0, isTextBox: true,
    fontFace: M, fontSize: 10.5, color: FAINT, charSpacing: 1,
  });

  s.addNotes("Почему «де жа ву»? Потому что ядро уже всё это видело. В его памяти 30 дней, 12 193 события, 500 объектов на реальной карте города из OpenStreetMap. И память превращается в решение: пять раз за месяц на одной точке — это паттерн, и машина едет туда заранее. Завтра в шесть утра дождь — значит, сегодня арык уже под наблюдением. Второй вызов за 25 минут — приоритет поднят автоматически.");
}

/* ───────────────────────── СЛАЙД 5 · демо ───────────────────────── */
{
  const s = pres.addSlide();
  bg(s);
  corners(s, 0.35, 0.35, W - 0.7, H - 0.7, LINE, 0.3, 1.2);

  s.addImage({ path: path.join(__dirname, "logo_full.png"), x: 8.3, y: 4.3, w: 4.4, h: 2.93, transparency: 78 });

  s.addText("Это не макет.", {
    x: 0.8, y: 2.3, w: 11, h: 0.9, margin: 0, isTextBox: true,
    fontFace: F, fontSize: 44, bold: true, color: WHITE,
  });
  s.addText("ЭТО ЖИВАЯ СИСТЕМА", {
    x: 0.8, y: 3.3, w: 11, h: 0.6, margin: 0, isTextBox: true,
    fontFace: M, fontSize: 22, bold: true, color: CYAN, charSpacing: 4,
  });
  s.addText("Смотрите на карту: красная точка → поехала машина → зелёная точка.", {
    x: 0.8, y: 4.35, w: 11.5, h: 0.5, margin: 0, isTextBox: true,
    fontFace: F, fontSize: 15, color: DIM,
  });

  s.addNotes("Это не макет — это живая система. Я открываю её прямо сейчас, и мы вместе посмотрим, что творится в городе.");
}

const out = path.join(__dirname, "OUTER_HEAVEN_deck.pptx");
pres.writeFile({ fileName: out }).then(() => console.log("written:", out));
