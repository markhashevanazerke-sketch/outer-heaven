# KyzylordaOS · данные

Синтетические данные города Кызылорда для демо: **30 дней городской жизни**
(13.10.2026 00:00 → 12.11.2026 12:00, часовой пояс UTC+5), воспроизводимые
одной командой. Справочники — CSV (открываются в Excel), поток событий — JSONL
(стандартный формат телеметрии/логов: одна строка = одно событие).

## Состав

| Файл | Формат | Строк | Что это |
|---|---|---|---|
| `districts.csv` | CSV | 8 | Районы города (centroids) |
| `streets.csv` | CSV | 120 | Улицы (тип main/secondary/alley, длина) |
| `objects.csv` | CSV | 500 | Объекты: арыки, парки, ТП, школы, базары, ливнёвки, берег Сырдарьи |
| `cameras.csv` | CSV | 80 | Камеры: traffic/safety/ecology, статус |
| `vehicles.csv` | CSV | 24 | Техника: свиперы, МАЗ, 102, 103, электрики, помпы, ОБХ |
| `services.csv` | CSV | 8 | Службы (102/103/112/вода/зелёный фонд/энергия/дороги/камеры) + норма отклика |
| `weather.csv` | CSV | 733 | Погода почасово: температура, осадки, ветер, condition |
| `calendar.json` | JSON | — | Сценарный календарь: дождливые дни, хотспоты, 14 крупных инцидентов |
| `events_part1.jsonl` | JSONL | 5 167 | Поток событий 13.10–26.10 |
| `events_part2.jsonl` | JSONL | 7 048 | Поток событий 27.10–12.11 |
| `events.jsonl` | JSONL | **12 215** | Полный поток (merge частей) |

## Событие (формат JSONL)

```json
{"ts":"2026-10-14T10:15:00+05:00","id":"EVT-1000462","incident_id":"INC-1020",
 "source":"CAM-61","type":"detect","object_id":"OBJ-0256","vehicle_id":null,
 "lat":44.800056,"lng":65.716925,"severity":"warn",
 "summary":"cam-61: қоқыс анықталды · таралған","payload":{"label":"trash","conf":0.84}}
```

| Поле | Значение |
|---|---|
| `ts` | ISO 8601, +05:00 |
| `id` | EVT-1xxxxx (часть 1) / EVT-2xxxxx (часть 2) |
| `incident_id` | INC-xxxx — события одной цепочки; `null` — фоновый шум |
| `source` | CAM-NN · 102 · 103 · 112 · WATER-01..10 · CITIZEN · AGENT-DIAG · AGENT-FUSION · AGENT-DISP · AGENT-PRED · AGENT-CTRL · AGENT-ECON · AGENT-AUDIT |
| `type` | detect · call_102 · call_103 · citizen · sensor · weather_alert · decide · dispatch · move · verify · report · audit · patrol |
| `severity` | info · warn · crit |
| `summary` | телеграфная строка на казахском (то, что видно в ленте) |
| `payload` | детали: conf, distance_km, eta_min, response_min, tonnage_t, saved_kzt, level_pct… |

## Агентная цепочка (как живёт инцидент)

```
detect/call/sensor/citizen   →  +30–90с  decide (AGENT-DIAG)
        → +10–40с  dispatch (AGENT-DISP, выбирает ближайшую свободную машину)
        → 4–12 × move (телеметрия, расстояние убывает)
        → verify (AGENT-CTRL: «реально?» по камере)
        → report (AGENT-ECON: отклик, тоннаж, ₮)
        → audit (AGENT-AUDIT — только крупные инциденты, «почему так решили»)
```

## Сценарии, заложенные в историю

- **Хотспот**: свалка на «Базаре №2» (OBJ-0256) — 4 раза за месяц
  (14.10, 19.10, 26.10, 02.11) — паттерн для Прогноз-агента.
- **Переливы арыка** (OBJ-0001 и др.) — ровно через 3 часа после начала дождя
  (18.10, 27.10, 03.11, 10.11); перед каждым — эскалация AGENT-PRED
  («алға алу: ПОМПА дайын»).
- **Главный инцидент демо**: пожар на ТП-142 (OBJ-0116), 05.11 11:32 —
  камера видит дым → 2 машины (102 + электрик) → 23 шага, экономия ₮180 000.

## Пересоздать данные

```bash
cd ~/projects/kyzylorda-os/data
python3 gen/gen_reference.py    # 8 справочных файлов (seed 42)
python3 gen/gen_events_p1.py    # события 13.10–26.10 (seed 101)
python3 gen/gen_events_p2.py    # события 27.10–12.11 (seed 202)
cat events_part1.jsonl events_part2.jsonl > events.jsonl
```

Все генераторы детерминированы: повторный запуск даёт идентичные файлы (md5).

## Честно

Данные синтетические (в хакатоне реальные API 102/103/камер закрыты).
Реальные: география и реестры Кызылорды, погода-профиль региона, формат и
семантика потоков — production-совместимые.
