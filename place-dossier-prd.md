# Place Dossier — Product Requirements Document

**Status:** Working prototype (v0.1)
**Owner:** Ana
**Last updated:** July 20, 2026

## 1. Summary

Place Dossier is a web app that generates a one-page summary of any town or city in the world — weather, geography and nature, nearby attractions, and recent local news — so that when Ana meets someone from a place she's unfamiliar with, she can quickly build context about where they're from.

## 2. Problem

Meeting people from unfamiliar places is a regular occurrence, and getting a rounded sense of a place today means checking four or five different sources (a weather app, Wikipedia, a maps app, a news search) and mentally stitching them together. There's no single place that answers "what's this town actually like?" in under a minute.

## 3. Goals

- Give a fast, single-screen answer to "tell me about this place" for any searchable town or city, including small towns that mainstream tools often miss.
- Require no accounts, API keys, or setup — usable immediately by opening a file.
- Be built in a way that can grow into a real, hosted product later (accounts, saved history, better data sources) without a rewrite.

### Non-goals (v1)

- User accounts, login, or multi-user data
- Paid data sources or API keys
- Native mobile app (a mobile-friendly web page is in scope; an installable app is not, yet)
- Editorial curation of content — this is aggregation, not original writing

## 4. Target users

- **Primary (now):** Ana, personal use, triggered by meeting someone new from another place.
- **Secondary (later):** friends Ana shares the link with; potential general users if this grows into a product.

## 5. Core user story

> As someone who just met a person from a town I don't know, I want to type that town's name and immediately see its weather, geography, nature, notable attractions, and recent news, so I have enough context to ask good questions and understand where they're coming from.

## 6. Current feature set (v0.1, implemented)

### 6.1 Search & geocoding
- Free-text search box with live autocomplete: results appear after 3+ characters (debounced), showing town, region, and country so ambiguous names (e.g. multiple "San Ramón"s) can be disambiguated before searching.
- Primary geocoder: Open-Meteo Geocoding API (no key required).
- Fallback geocoder: if the town isn't in Open-Meteo's database (common for smaller towns), the app resolves coordinates directly from Wikipedia's search + coordinates API.
- Query parsing handles "Town, Region" input by retrying with just the town name and re-ranking candidates against the region hint.
- If multiple equally-likely matches exist and the user didn't pick one via autocomplete, a manual picker is shown.

### 6.2 Weather
- Current conditions (temperature, feels-like, humidity, condition icon) and a 5-day forecast.
- Source: Open-Meteo Forecast API (no key required).

### 6.3 Geography & nature
- A descriptive summary pulled from the best-matching Wikipedia article, with a link to read more.

### 6.4 Nearby attractions & points of interest
- Wikipedia geosearch surfaces articles with coordinates near the resolved location, each linking out to its Wikipedia article and a Google Maps pin.
- Results are filtered to remove non-attraction noise: radio/TV stations and broadcast infrastructure, electoral/census/postal divisions, utility infrastructure (power, water, weather stations), corporate HQs, newspapers, K-12 schools (universities/colleges are kept), hospitals, cemeteries, and residential buildings.
- Filtering degrades gracefully — if the category lookup fails, results are shown unfiltered rather than empty.

### 6.5 Recent local news
- Source: GDELT Doc API (no key required), queried by place name.
- If the live feed is unavailable, falls back to a "Search Google News for [place]" link rather than showing an error.

### 6.6 Search history
- Recent searches are saved in the browser's local storage and shown as quick-access chips.

## 7. Technical architecture (current)

Single self-contained HTML file (`place-dossier.html`) — no build step, no server, no dependencies beyond the browser. All data comes from public, key-free APIs called directly from client-side JavaScript:

| Data | Source | Auth | Notes |
|---|---|---|---|
| Geocoding | Open-Meteo Geocoding API | None | Matches bare town names only, not "town, region" strings |
| Weather | Open-Meteo Forecast API | None | Current + 5-day forecast |
| Geography/nature summary | Wikipedia REST API (page summary) | None | |
| Attractions | Wikipedia Action API (geosearch + categories) | None | Two separate calls to avoid MediaWiki response-truncation on combined generator+prop queries |
| Fallback geocoding | Wikipedia Action API (search + coordinates) | None | Used when Open-Meteo has no match |
| News | GDELT Doc 2.0 API | None | Coverage is inconsistent for smaller towns |

**Known constraint:** opening the file directly (`file://`) causes Safari to block outbound fetch requests. Works in Chrome/Firefox as a local file, or in any browser when served over `http(s)`.

## 8. Known limitations

- **News coverage is uneven.** GDELT indexes global media broadly but has weak coverage of hyper-local news for small towns; the Google News fallback link partially compensates.
- **Attraction relevance depends on Wikipedia's category tagging,** which is inconsistent in quality outside major cities — the filter is a heuristic, not guaranteed accurate.
- **No persistence beyond the browser.** History is local-storage only; clearing browser data or switching devices loses it.
- **Single point of failure per data source** — if any one API is down or rate-limits, that section fails independently (by design, via `Promise.allSettled`), but there's no caching or retry.
- **No automated tests.** Verification so far has been manual, spot-checked against real searches (Porto, Montreal, San Ramón).

## 9. Roadmap

**Phase 2 — Hosting & polish**
- Deploy to a static host with a real URL (so it works from any device without the Safari `file://` issue).
- Mobile layout pass.
- Add a lightweight backend proxy to enable a higher-quality, paid news API without exposing a key client-side, and to cache repeat lookups.

**Phase 3 — Product growth**
- Optional accounts so search history and saved "people I've met" profiles persist across devices.
- Ability to attach a note to a place (e.g., "met Maria here, she mentioned the beaches").
- Rate limiting / caching layer once usage grows beyond personal scale, to stay within free-tier API limits.

## 10. Success criteria

Given this starts as a personal tool, success is currently qualitative:
- A search for a real town — including small or non-English-named ones — returns a usable, accurate summary without manual troubleshooting.
- The attractions list reads as genuinely relevant points of interest, not database noise.
- Ana reaches for this tool unprompted after meeting someone new, rather than doing the old manual multi-tab research process.

If this moves toward broader use, this section should be revisited with quantitative metrics (search success rate, weekly active use, time-to-summary).

## 11. Open questions

- Should news quality justify introducing a paid API key (and therefore a backend) sooner rather than later?
- Is a shareable "profile" per place (so multiple people met from the same town accumulate notes) in scope, or should each search stay stateless?
- What's the threshold for moving off local storage to real accounts — number of saved searches, or a specific trigger like a new device?
