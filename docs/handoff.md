# Handoff: Georgia Tech through time (1 December 2026)

## Where things stand

Live at `gatech/`. Since the last handoff: official dates from the Fact Books (70 buildings), the
1899 and 1911 neighbourhoods and streets from the Sanborn maps (749 demolished buildings), "Your
Tech years" (class year, dorm, share link and picture), people and traffic by era with game-day
crowds, 15 more yearbook photographs, and the GT switch (Georgia Tech's buildings in gold). All
tests pass; phone heap 199 MB. Details and the reasons behind each choice: `campus-guidebook.md`
(4.7.3b, 4.8b, 5.10b, 6.15, 6.16, pitfalls 10.2).

## What is left, most useful first

1. **Date the 1984–1999 buildings and the undated ~1,000.** The Fulton County assessor's
   *year built* per parcel would date most; it was blocked from the build machine. Try it first
   on any new network.
2. **More Sanborn sheets of 1911**: volume 1 sheets 47, 57, 60 and 73–88 (west of Cherry Street,
   the Hemphill neighbourhood, Home Park, Tenth Street, Spring Street). The tool takes a sheet
   with four control crossings and street centre lines (`SHEETS` in `tools/gen_sanborn.py`).
   That would also replace the schematic West Hemphill houses.
3. **Ends for 402 Sanborn buildings** shown only through 1911 or 1954: the 1928/1949 Atlanta
   aerial photographs (Georgia State University's collection) or the 1932 and 1950 Sanborn
   volumes, if a scan turns up elsewhere.
4. **Storeys from the Sanborn sheets** (the numbers in each building's corner) need OCR; heights
   are by material and size now.
5. **People**: walkers turn back at segment ends instead of following the walks; traffic ignores
   junctions. A route graph from `directions.js` could drive both.
6. **The Bill Moore Student Success Center**: the Fact Book says 1992, our sources 1996; and the
   other seven disagreements in `tools/data/factbook_report.md`.
7. **Photographs still missing** for Emerson, Old Civil Engineering, Guggenheim, Cloudman, Couch,
   the 1939–47 East Campus halls, the Naval Armory, Hightower, Price Gilbert and the fraternity
   houses (`tools/data/histphotos_report.md`).
8. Smaller: the stadium's upper-deck corners end square; the Clark Howell rows by Gresham
   Street; the cache-naming and docstring issues listed in guidebook 11.1.

## How to pick up

Read `CLAUDE.md`, then the guidebook's checklist (10.1) and pitfalls (10.2). Run
`python3 tools/stamp.py gatech` before every commit; run the tests in `tests/README.md` from a
scratch folder.
