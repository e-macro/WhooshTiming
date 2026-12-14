---
name: openf1
description: OpenF1 API reference for this project — endpoint semantics, rate-limit strategy, and data quirks discovered by inspecting real responses. Use before adding or debugging anything that touches api.openf1.org.
---

# OpenF1 API — hard-won notes

Base: `https://api.openf1.org/v1`. Typed helpers: `src/lib/api/openf1.ts`.
Free tier is **historical only** (sessions become available ~30 min after they end).

**Golden rule of this file: every claim below was verified against real responses.** When
something behaves unexpectedly, `curl` the endpoint and look before theorising — several "bugs" in
this project turned out to be API semantics, and at least one confident hypothesis was wrong.

## Rate limits and the request queue

- **3 req/s and 30 req/min.** The per-minute cap is the one that actually bites.
- `get()` in `openf1.ts` serialises every request through a **promise-chain queue**
  (`REQUEST_INTERVAL_MS = 350`): each call links itself behind the current tail *synchronously*,
  then awaits. Booking the slot before the `await` is what prevents two callers grabbing the same
  slot.
- The queue paces **starts**, not completions — a slow response never blocks the next request.
- Retry policy (`providers.tsx`): 4xx is not retried **except 429**, which gets up to 4 attempts
  with growing delays. 5xx/network gets 2.
- During UI scrubbing, requests are throttled further by debouncing the *input* (window index in
  `useLocationWindows`), not by slowing the queue.

### Cache poisoning (a real incident)

`get()` uses `cache: "force-cache"`. The browser will happily cache a **429 response** and then
serve it from disk forever — symptom: repeated instant failures with `(disk cache)` and 1–2 ms
timing in DevTools, and retries that never reach the network. `get()` therefore retries once with
`cache: "reload"` when the first response is not ok. **Only cache success.**

## Date filtering: strict operators only

```
date>=  DOES NOT EXIST
date>   works
```

In a query string the **first `=` splits key from value**, so `date>=2024-…` is parsed as key
`date>` with value `2024-…`. Encoded properly (`URLSearchParams` → `date%3E`), only the
single-character operators work. Both `Z` and `+00:00` are accepted — same instant, different
spelling.

## Endpoint semantics

| Endpoint | Shape | Notes |
|---|---|---|
| `meetings`, `sessions` | one record per event | `sessions` has no `meeting_name`; join on `meeting_key`. `?year=` works here but **not** on `session_result`. |
| `position` | event-based | A record only when a position changes — **and classification reshuffles produce records for retired cars too**. Never use as an "is the car alive" signal. |
| `intervals` | ~every 4 s | `gap_to_leader` / `interval` are `number \| string \| null` — `"+1 LAP"` appears as a string, `null` early in the race before gaps settle. |
| `laps` | one per lap per driver | `date_start` is the lap start, so lap *completion* = `date_start + lap_duration`. `lap_duration` is often `null` for in/out laps **in races** — but see the practice-session caveat below, where it is usually a number and includes garage time. Also carries `segments_sector_1/2/3` and the speed-trap fields `i1_speed`, `i2_speed`, `st_speed`. |
| `pit` | one per stop | **`date` is the pit-lane exit, not entry.** Shift by `-pit_duration` to get the entry moment. **2026: only races and sprints have pit data** — every practice, qualifying, sprint qualifying and test day surveyed (2026-12-14, 6 weekends) answers `404`, while 2025 practices do have records. Treat pits as optional: a `404` here must mean "no stops", not break the page. |
| `stints` | lap ranges | `lap_end` may be `null` for an ongoing stint. Tyre age = `tyre_age_at_start + (currentLap - lap_start)`. Surveyed 2026-12-14 (6 practices 2025–26, Austin-2025 Q, Sakhir test day): every timed lap falls in **exactly one** stint, no `lap_end: null` in finished sessions. Compounds seen: `SOFT` / `MEDIUM` / `HARD`, plus `UNKNOWN` on test days. In practice most drivers run 2 compounds, some only 1. |
| `race_control` | messages | `category`: `Flag` / `SafetyCar` / `Drs` / `Other` / `SessionStatus`. `flag` is `null` for non-flag categories. `scope`: `Track` / `Sector` / `Driver` / `None`. |
| `location` | x/y/z at ~3.7 Hz | ~0.5M records per race — always fetch in windows. |
| `car_data` | ~3.6 Hz | `speed`, `throttle` (real 0–100 %), `brake` (**binary 0/100, not pressure**), `drs` (coded), `n_gear`, `rpm`. One lap ≈ 300 records. |
| `championship_drivers` / `championship_teams` | beta | Query by `session_key`. Gives `points_start` / `points_current` — no need to aggregate `session_result` yourself. |

## Practice laps include garage time — `is_pit_out_lap` does not catch it

Measured on Melbourne 2026 FP1 (`11227`), 487 laps across all drivers:

- fastest lap **80.267 s**; **37 laps longer than 5× that**, the worst **1497 s** (25 minutes)
- only **24** laps have `lap_duration === null`
- of the 41 laps over 3× the best, only **7** are flagged `is_pit_out_lap`

So in practice sessions a "lap" spans whatever happened between two crossings of the line,
including sitting in the garage. Filtering by `is_pit_out_lap === false` does **not** remove them,
and `lap_duration === null` is not the signal either.

Consequences:
- personal-best / fastest-lap logic is safe (a 1497 s lap never wins a minimum)
- anything that asks "is the driver **on** a lap right now" is **not** safe: the naive rule
  (cursor between `date_start` and `date_start + lap_duration`) marks a parked car as ON LAP for
  25 minutes. A representativeness bound is needed — e.g. within ~120 % of the session best,
  which on this session keeps 178 of 463 timed laps.

## Practice / qualifying are classified by best lap, not by `position`

`position` records exist for a practice session but do not mean what they mean in a race.
Melbourne 2026 FP1 (`11227`): the first records are `(#1, P1) (#3, P2) (#5, P3) (#6, P4)` —
driver-number order at the green light, not a classification.

The real order is by **best lap so far**. `session_result` confirms it exactly:

```
P1 #16 80.267   P2 #44 80.736   P3 #3 80.789   P4 #6 81.087
best-lap order:  #16, #44, #3, #6   ← identical
```

For a *replay* do not read `session_result` directly — it is the final classification and would
spoil the session from t=0. Compute the order at the cursor from laps completed so far; drivers
with no time yet sort to the bottom.

## Lap records do not chain, and `date_start` can be null

Melbourne 2026 FP1, HUL (#27): the gap between one lap's computed end (`date_start + duration`)
and the next lap's `date_start` ranges from **−4.9 s to +4.9 s**. Start and duration are measured
independently, so laps overlap or leave holes.

Consequences for any "what is the driver doing right now" logic derived from `laps`:
- a positive gap is real dead time — the driver is in the pit lane
- a negative gap means the first seconds of a lap still fall inside the previous lap's window, so
  the status shown at the start of a fast lap can be the *previous* lap's (e.g. OUT LAP)
- accuracy is therefore ±5 s at lap boundaries; `laps` cannot do better. If that ever matters,
  switch the "is he moving" question to `location` or `car_data` speed.

`date_start` is also **nullable** (one lap in this session). `new Date(null).getTime()` is `0`, so
such a record lands in a time index with a wildly negative `t`, breaking the sort that
`searchLatestIndex` depends on — silently. Filter on `date_start` too, not just `lap_duration`.

## The chequered flag is in the data — and there can be three of them

`race_control` carries `category: 'Flag'`, `flag: 'CHEQUERED'`, `scope: 'Track'`. Do not infer the
end of a session from "the leader completed the final lap":

- **Race** (Interlagos 2024): exactly one, and it is the *second-to-last* message of the session —
  only `SESSION FINISHED` follows.
- **Practice** (Melbourne FP1): exactly one, at `02:30:00` — the scheduled end. Practice ends on the
  clock, so a leader-based rule has nothing to work with.
- **Qualifying** (Melbourne): **three** — one per segment. These are ready-made Q1/Q2/Q3 boundaries,
  which matters because `qualifying_phase` never reports `1`.

`SESSION FINISHED` is equally non-unique: it also appears three times in qualifying. Neither
message means "the session is over"; both mean "this segment is over".

Consequence for `buildTrackStatus`: treating a chequered flag as a reason to stop consuming
messages is correct only for a race, and silently freezes qualifying on "chequered" from the end of
Q1 onwards.

### For "segment over", trust `SESSION FINISHED`, not the flag

Checked across ~75 qualifying sessions 2024–2026: the two arrive together (0.0–0.4 s apart) in the
normal case, but only `SESSION FINISHED` is reliable:

- **A segment that ends under a red flag has no chequered flag at all.** Mexico City 2024 Q2
  (`9621`): `RED FLAG` + `SESSION ABORTED` at 21:39:50, then `SESSION FINISHED` at 21:42:29 while
  the clock is already stopped, then Q3. Interlagos 2024 Q2 (`9627`) is the same. Track status
  stays `'red'` until the next segment starts.
- **Stray chequered flags after the end** — Zandvoort 2026 Q (`11349`) has six more, ~20 min after Q3.
- Consequence: a FINISHED that arrives with no running period open is still the "segment over"
  signal — a period builder that only closes open periods drops it.

`SESSION STARTED` can also lag the green light: Singapore 2026 SQ1 (`11379`) logs it 2.2 s after
`GREEN LIGHT - PIT EXIT OPEN` (other segments: ~0.1 s), so the summed running time falls short of
the regulation length and a countdown ends at `0:01`. Do not expect running time to add up to
exactly 18/15/12 min — Melbourne 2026 Q3 sums to 13:00.

### Practice: a red flag does NOT stop the clock

Checked across 2025–2026 practice: `ABORTED`/`STARTED` pairs appear under red flags exactly as in
qualifying, but the first `SESSION STARTED` → last `SESSION FINISHED` is **60:00 of wall time**
(±0.1 s) regardless. Melbourne 2025 FP1: two red flags, wall 60:00.005, summed running periods only
41:56. So summing periods (the qualifying model) under-counts practice by up to ~25 min.

- Practice ending under a red flag has **no `SESSION FINISHED`** (Suzuka 2025 FP2, Miami 2025 FP1,
  Spielberg 2026 FP1) — the last status is `ABORTED`.
- Outlier: Montreal 2026 FP1 (`11281`) runs 79:00 wall despite a 60:00 schedule.
- Pre-season test days (`Day 1/2/3`) have irregular status sequences (FINISHED without STARTED,
  STARTED twice) — do not build on them.

## The session is not over when one stream ends

Melbourne 2026 FP1: Bottas's session-best lap (1:24.022, matching `session_result` exactly)
completes at **t = 3 608 392 ms**, while the last `/position` record is at **3 608 365 ms** —
**27 ms earlier**.

Deriving the replay length from a single stream therefore makes real data unreachable: the cursor
never advances far enough for that personal best to be found, and the table shows the previous one
(1:24.671) with no error anywhere. Lap completion (`date_start + lap_duration`) and position
records are independent measurements and do not agree at the boundary.

Rule: the replay length is the **latest moment any rendered stream can produce**, not the end of
whichever stream you happened to pick.

## Deleted lap times live only in free text

Stewards delete lap times for track limits, but `/laps` keeps the deleted lap with its full
`lap_duration` — nothing in that endpoint marks it. The deletion exists only as a `race_control`
message, and the structured fields are useless for matching it:

```
driver_number = null   lap_number = null
"CAR 44 (HAM) TIME 1:36.101 DELETED - TRACK LIMITS AT TURN …"
"CAR 30 (LAW) LAP DELETED - TRACK LIMITS AT TURN 2 LAP 6 16:xx"
```

Melbourne 2026 qualifying (`11230`): 9 deletion messages, **0** with `driver_number` or
`lap_number` set, and only 3 of 9 name the time. Everything else — the car, and often the lap
number — is inside the free-text `message` in two different shapes.

So honouring deletions means parsing undocumented strings in two formats. **Deliberately not
done** (2026-09-28): the format can change silently, and a deleted lap only distorts anything when
it was the driver's best at that cursor moment. Revisit only if a visibly wrong classification
shows up.

**How often a deleted lap is a driver's best** (checked 2026-11-30, Austin 2025 qualifying,
session 9884): **2 of 20** drivers — #18 STR 1:33.878 (official best 1:34.540) and #23 ALB 1:33.670
(official 1:34.690), both `TIME … DELETED` in `race_control`. So any "fastest lap per driver"
feature (telemetry, phase 5) picks a deleted lap for ~10% of a qualifying grid. Cross-check:
`min(lap_duration)` per driver vs `min(session_result.duration[])`.

**How to match a deletion to a lap** (surveyed 2026-12-07: 9 qualifying sessions of 2025, 63
`DELETED` messages, 398 official segment results):

- `race_control.driver_number` is **`null` on every one** of these messages — the driver is only
  in the text, `CAR 18 (STR)`.
- The text's `LAP N` is **always `lap_number + 1`** of the matching `/laps` record (26/26) —
  race control counts laps differently. Never match by lap number.
- The text's `HH:MM:SS` (local time) lands inside the deleted lap only 14/26 times — not usable.
- **Match by driver + time**: `TIME 1:33.878` equals `lap_duration` exactly, uniquely in 26/26.
  Compare as integer milliseconds, not floats.
- `LAP DELETED` messages **without a time** need no handling: those laps never had a published
  time, so they are never a best lap. Excluding only the `TIME … DELETED` laps turned
  **3 mismatches into 0 of 398** against `session_result`.
- Odd variants exist and still parse: `CAR 1 (VER) TIME 10:27.997 DELETED - … (NEXT LAP)`,
  `CAR 22 (TSU) LAP DELETED - TRACK LIMITS AT TURN 15 (NEXT LAP PIT)` (no `LAP N` part at all).

## Session types: three values, five kinds of session

`session_type` only ever takes `Practice` / `Qualifying` / `Race`. A sprint weekend maps
`Sprint Qualifying` → `Qualifying` and `Sprint` → `Race`. That is exactly right for choosing the
*timing model*, but it cannot tell a Sprint from a Grand Prix — use `session_name` for anything
that depends on the specific session (sprint points, SQ1/SQ2/SQ3 labels).

## `qualifying_phase` never says 1

In `race_control` for Melbourne 2026 qualifying (`11230`) the distinct values are `2`, `3` and
`null` — there is no `1`. Q1 is not tagged; it is whatever precedes the first `2`. Deriving
segment boundaries therefore means "Q1 until the first phase 2 marker", not "read phase 1".

`session_result` for a qualifying session confirms the array shape:
`duration: [Q1, Q2, Q3]` and `gap_to_leader: [Q1, Q2, Q3]`, plus `dnf` / `dns` / `dsq` /
`number_of_laps`. Segment results are therefore ready-made — `race_control` is only needed for
*when* each segment started.

## Endpoints do not cover the same set of drivers

**Never assume that a driver listed by one endpoint appears in another.** `/v1/drivers` is the
*entry list*, not the set of drivers with data:

- China 2026 (`11245`) lists 22 drivers, but only **18** have any lap with a `lap_duration`;
  driver #1 — the *first* entry returned — has no lap records at all (`404`).
- Monaco 2026 (`11299`) has `location` for some drivers and time windows and not others.
- `position` records exist for retired cars long after they stop (classification reshuffles).

Consequence: any "pick the first driver" default must be taken from the **intersection** with the
data you actually need, not from `drivers[0]`. Drivers outside that intersection should be shown
but disabled, so the roster stays honest.

## Data quirks that caused real bugs

- **`(0,0,0)` in `location` is a sentinel**, not a position: it means "no signal". Retired cars
  either send that or keep sending **frozen real coordinates** — the stream never stops and never
  returns `null`. So "data ended" is not a usable retirement signal.
- **Retirement is detected from laps, not positions or location.** `isDriverOut()` asks: *how many
  laps has the leader completed since this driver last completed one?* A time threshold breaks on
  zero-lap crashes and under red flags; an absolute lap-gap breaks on lapped-but-running cars.
- **Session `date_start`/`date_end` is the scheduled slot** (often exactly 2 h), not the actual
  race length. Derive the real duration from the last `position` record.
- **Location quality varies per session.** HU-2026 (`11342`): 315 records per lap but only **26
  unique** coordinates; HU-2025 (`9928`) on the same circuit: 297/297. Hence `hasUsableOutline`
  gates the track map on the **ratio** of unique points (ratio, not an absolute count — point
  count scales with lap duration).
- **The highest `lap_number` in the data was never completed by anyone.** Spa 2026 (`11334`): raw
  max is **45**, max with a non-null `lap_duration` is **44** — the leader started lap 45 and the
  session ended. So any "list of laps" UI must be built from *completed* laps, not from the raw
  range. Trimming the last element instead is a positional hack that breaks when the count differs.
- **Sector durations are lengths, not marks.** The S2/S3 boundary is
  `duration_sector_1 + duration_sector_2`, cumulative.
- **`location` coverage can be patchy within a session.** Monaco 2026 (`11299`) returns 200 for
  some windows and **404 for most**, including the fastest-lap window — so a session that clearly
  has location data can still fail for the exact slice you ask for. Treat a 404 here as "no data",
  not as an error worth retrying, and make sure the UI can tell "request failed" apart from "still
  loading": `?? []` collapses both into an empty array and leaves the map spinning forever.
- **"No results" is always a `404`, never `[]`** — on every endpoint, with body
  `{"detail":"No results found."}`. Checked: `sessions?circuit_key=<unknown>`, `laps` of a
  cancelled session (`11257`), `laps` of a future one (`11392`). Our `get()` turns that into an
  `ApiError` with `status === 404`, so any code that iterates over candidates must catch it and
  treat it as "this candidate is empty", or one missing piece throws through the whole loop.

## Reference sessions for testing

- **Interlagos 2024 (`9636`)** — wet chaos: VSC, SC, red flag, retirements. Exercises every track
  status and DNF path.
- **Hungaroring 2026 (`11342`)** — degraded location feed; use to test the outline quality guard.
- **Spa 2026 (`11334`)** — the retirement spread, useful for any "is this driver available at lap
  N" logic: RUS #63 zero completed laps (broke the original time-based DNF logic), PER #11 out
  after lap 13, STR #18 after 25, ALO #14 after 42, BOT #77 after 43, everyone else 44.

## Window loading pattern

`location` (and any high-rate stream) is loaded lazily around the replay cursor:

- `WINDOW_MS = 120_000` — chosen so that at 30× playback the app issues ~15 req/min, half the cap.
  The formula: `requests/min = 1800 / WINDOW_SECONDS`.
- `useLocationWindows` computes the current window index from the cursor, **debounces it** (400 ms)
  so scrubbing does not fire a request per intermediate window, and feeds `useQueries`.
- `combine` memoises the flattened result, which keeps downstream `useMemo` indexes stable.
- Windows are deliberately **excluded from IndexedDB persistence** (`shouldDehydrateQuery`) — they
  are huge, lazy and cheap to refetch, unlike the blocking per-session queries.
