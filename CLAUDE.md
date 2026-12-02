# 3D Spots: notes for Claude

A static site (GitHub Pages, no build step): explorable three.js models of places. Each spot is a
folder (`giza/`, `colosseum/`, `eiffel/`, `petra/`, `gatech/`) on a shared app shell (`shared/`).
three.js r170 is vendored (`vendor/`). Most recent work is **`gatech/`**: Georgia Tech's campus in
any year 1885–today.

Read first for gatech: **`docs/campus-guidebook.md`** (the how-to, pitfalls in 10.2, open items in
11.1, changelog in 11.2) and **`docs/handoff.md`** (what is left). Keep both current: new
material goes in as new subsections, never renumbering.

## Rules that are not negotiable

- **Never show a guessed date.** A building's year comes from a source (history table, the
  preservation plans, the Fact Books, OSM tags, Wikipedia, the city survey) or is evidence that it
  stood by then (a map, a photograph, lidar), and the card says which. Same for demolitions:
  shown through the last evidence it stood, and the card says the end is not recorded.
- **Run `python3 tools/stamp.py gatech` before every commit** that touches gatech code, styles
  or data (content-hashed URLs and the page's version check; phones keep old files otherwise).
- **Privacy**: never put the user's name or email in requests; tools use the generic
  User-Agent `3d-spots-history-tool/1.0 (static map research; generic client)`. Exception, agreed by the owner
  (2 December 2026): Wikimedia requests (`gen_commons.py`) give the public site's address as contact,
  because Wikimedia throttles clients without one; never the owner's name or email.
- **Network**: use only hosts the environment allows; do not work around a refusal (see the
  hosts table, guidebook 3.3). Downloads are untrusted: their own folder, `python3 -I`.
- **Agents**: review a subagent's output (captions, URLs, files) before committing it.
- Git: work on the session's branch; the user has authorized pushing to `main` too. No PRs
  unless asked. Commit messages end with the session's attribution lines.

## Working on gatech

- Frame: x east, z south, metres from Tech Tower. Records come from `buildCatalog`
  (`gatech/js/catalog.js`); `built`/`gone` are years (gone may be fractional: the renderer pulls a
  building down in the months before it); `undated` records appear from their evidence year.
- Data tools in `tools/` (`gen_*.py`) write `gatech/data/*.json` and a report in `tools/data/`;
  raw downloads cache in `tools/.<name>-cache/` (gitignored). Dumps for tools:
  `node tools/dump_catalog.mjs gatech --full > /tmp/cat.json` (the raw catalogue, without the
  data the tool itself makes).
- The Yearbook (year bar's book button): `tools/gen_yearbook.py`, runbook and rights in guidebook
  6.23; bad cut-outs go in `tools/data/yearbook_reject.txt`; coverage in `tools/data/yearbook_report.md`.
- Tests are headless Playwright scripts in `tests/` (see `tests/README.md`); run them from a
  scratch folder. Before a commit run at least `tour_test.js main tour`, `phone_ui.js`, and for
  anything heavy `perf_phone.js` (phone JS heap budget: about 199 MB). WebGL screenshots are
  slow: give them 150 s.
- Phones: every control must stay tappable at 390 px; panels become compact sheets
  (`@media (max-width: 760px)`); never cover the year bar or the toolbar.

## Pitfalls worth remembering (details in guidebook 10.2)

- The label layer exists only after `build()`; the shell resets the camera after `build()`
  (use `startView`).
- Keep only exact-size typed arrays in memory (a `subarray` keeps the whole doubled buffer).
- GPU-moved instances: pass instanced attributes on as varyings; they cast no shadows.
- A map may not be to scale everywhere (Sanborn 1899): fit on buildings that still stand.
- Lidar does not date buildings; the USGS maps omit houses (absence proves nothing for them).
- The Library of Congress has Atlanta's Sanborn atlases only to 1911; HathiTrust page images are
  behind a Cloudflare challenge.
