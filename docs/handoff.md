# Handoff: Georgia Tech through time (1 December 2026, feedback pass)

## Where things stand

Live at `gatech/`. Since the last handoff: official dates from the Fact Books (70 buildings), the
1899 and 1911 neighbourhoods and streets from the Sanborn maps (749 demolished buildings), "Your
Tech years" (class year, dorm, share link and picture), people and traffic by era with game-day
crowds, 15 more yearbook photographs, and the GT switch (Georgia Tech's buildings in gold). All
tests pass; phone heap 199 MB. Details and the reasons behind each choice: `campus-guidebook.md`
(4.7.3b, 4.8b, 5.10b, 6.15, 6.16, pitfalls 10.2).

Later on 1 December: **why 1999→2000 jumps by about 2,000 buildings**. It is not a boom: 2000 is the
county's first aerial photograph, and the undated buildings appear from their first evidence.
2014 does the same (2,728 first traced in OpenStreetMap that year). The clock now says so in a
passing note whenever it crosses such a year, either way (guidebook 6.17). Buildings now
**weather with age**: rain run-off, damp, stains, roof ponding and algae, plus per-brick colour,
brick relief, concrete and siding close up (5.14). Card photographs from before the building are
left off; caches carry the site's name; tool docstrings fixed (11.1). The assessor's site still
resets the connection from this build machine.

Then: **street names** along the streets by year (6.18); **the campus map of 1972** (4.7.10,
`tools/gen_map1972.py`) dates nine Greek houses, the 2000 photograph two more (18 of 37 houses
stand in 1999, was 9); old Sanborn houses no longer stand inside campus buildings; trees and lamp
posts are off the streets; a Georgia Tech loading screen with "Best viewed on desktop" (6.19).

Then, from the owner's walk through the site (guidebook 6.20): the **year bar no longer changes
size** (a shared `.note` margin and a line that came and went); **two history tours**, a quick one
of the highlights (the default) and the full one, which now stays on the main campus (at most three
views a stop, no crossing the campus for one building); **street names** hidden while the tour
plays and following the camera every frame; the toolbar in order **Tour, Your years, Explore, Fly,
Street View, Directions**, Street View a mode you press on and off; **Fly no longer captures the
mouse** (drag to look, Esc lands); a **Reverse scroll** setting; **people** in greys, browns and
boaters with shirts and ties instead of black suits and tall black hats; **trees** in lobes, four
shapes a species.

Then: **walkers follow the walks through junctions and traffic drives through them** (5.10c):
route graphs, routes resampled into a float texture on the GPU, headings turning through corners,
no more cars popping at every segment end.

## What is left, most useful first

0. **The Greek houses the owner remembers from the 1980s** (17 of 37 houses stand in 1985). Ask the
   owner which chapters and where (a recollection is a source here, as for ΦΚΘ), and look for the
   chapters' house histories; the imagery comparison is in guidebook 11.1. The **Blue Print
   fraternity sections give each chapter's house address** by year (to 1980): match them to the
   footprints (OpenStreetMap's addresses, in the raw download) to date the houses (4.9c).
   **Photographs after 1930**: the owner said yes; 16 added from 1939–1955 (4.9c). Next: the
   1956–1962 and 1964–1970 volumes (no notice found) for the 1950s–60s buildings.
1. **Date the 1984–1999 buildings and the undated ~1,000, and shrink the 2000 and 2014 jumps.**
   The Fulton County assessor's *year built* per parcel would date most; its site
   (`iaspublicaccess.fultoncountyga.gov`) resets the connection from the build machine (tried again
   1 December; the county's GIS parcel layer has no year built). Try it first on any new
   network. Aerial photographs before 2000 (USGS 1993/1999 orthophotos, EarthExplorer) would move
   the 2000 wave earlier. Many of the 2014 wave may plainly stand on the 2000 photograph: re-run
   the aerial comparison on them (it needs the 1.3 GB aerial cache).
2. **The chapters' houses of 1999 that are gone.** Where today's Greek house went up after 2000
   (TKE, ZTA, ΑΓΔ, ΔΥ and others), the 1972 map and the 2000 photograph show the older house the
   chapter lived in; OpenStreetMap does not have them. Trace them from the fitted map and add them
   as lost buildings, 1972 to 2000 (`tools/data/map1972_report.md`, "Open"). Then read the rest of
   the 1972 map (Home Park, Techwood) by eye: it could date hundreds of buildings before 2000.
3. **More Sanborn sheets of 1911**: volume 1 sheets 47, 57, 60 and 73–88 (west of Cherry Street,
   the Hemphill neighbourhood, Home Park, Tenth Street, Spring Street). The tool takes a sheet
   with four control crossings and street centre lines (`SHEETS` in `tools/gen_sanborn.py`).
   That would also replace the schematic West Hemphill houses.
4. **Ends for 402 Sanborn buildings** shown only through 1911 or 1954: the 1928/1949 Atlanta
   aerial photographs (Georgia State University's collection) or the 1932 and 1950 Sanborn
   volumes, if a scan turns up elsewhere.
5. **Storeys from the Sanborn sheets** (the numbers in each building's corner) need OCR; heights
   are by material and size now.
6. **People**: walkers and traffic now follow routes through junctions (guidebook 5.10c). Left:
   traffic stopping at signals and behind cars, walkers stepping aside for each other.
7. **The Bill Moore Student Success Center**: the Fact Book says 1992, our sources 1996; and the
   other seven disagreements in `tools/data/factbook_report.md`.
8. **Photographs still missing** for Emerson, Old Civil Engineering, Guggenheim, Cloudman, Couch,
   the 1939–47 East Campus halls, the Naval Armory, Hightower, Price Gilbert and the fraternity
   houses (`tools/data/histphotos_report.md`).
9. Smaller: the stadium's upper-deck corners end square; the Clark Howell rows by Gresham
   Street.
10. **Weathering** (5.14) is by age only; a building known to have been cleaned or re-clad could
   reset it (a `cleaned` year in the history table). Pale stone and painted trim do not weather
   yet.

## How to pick up

Read `CLAUDE.md`, then the guidebook's checklist (10.1) and pitfalls (10.2). Run
`python3 tools/stamp.py gatech` before every commit; run the tests in `tests/README.md` from a
scratch folder.
