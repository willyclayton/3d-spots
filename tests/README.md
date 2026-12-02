# Render and interaction checks

Headless Chromium through Playwright. Each script serves the repository itself
(`page.route`, no server needed), opens `gatech/?still=2` (render on demand) and
writes its screenshots to the current folder, so run them from a scratch folder:

    cd /tmp/scratch && node ~/3d-spots/tests/tour_test.js main tour

| Script | What it checks |
| --- | --- |
| `probe.js <path> <out.png> "<js>"` | Load a page, run a snippet with `app`, render, screenshot (the general tool) |
| `eye.sh <out.png> <x> <z> <yawDeg> [year] [pitch]` | A view at eye level in walk mode (0 = north, 90 = west) |
| `review.js <seed> <prefix>` | Random campus buildings in seven eras, from the air and at eye level |
| `tour_test.js main\|full\|stadium <prefix>` | Every tour stop: are the buildings it adds on screen, does the clock only go forward; a screenshot per stop |
| `dir_test.js [from] [to]` | Walking directions: the steps, the route, the walk in street view |
| `ride_test.js` | The scooter ride: the ride bar, 1x/2x/4x pace, pause, keys ignored, End |
| `gallery_test.js` | A card's photographs full screen: tap, swipe, no links out, close |
| `touch_test.js` | Map gestures with real multi-touch: drag, flick, pinch, twist, tilt, taps |
| `tour_phone.js [width]` | Start the tour while walking a route: back to the map, route put away, everything on screen |
| `wave_test.js` | The notes for the years one source fills (2000, 2014, Home Park): forward and back, on screen, gone after 6.5 s; desktop and phone |
| `streets_test.js` | Street names: today's in 2026, no renamed street under today's name in 1950, only the Sanborn sheets' names in 1900, clear of the panels, none while walking; desktop and phone |
| `toolbar_test.js` | The toolbar fits the window at widths 390–1920 (no sideways scrolling, every button inside), the time of day in the toolbar or under More, never both |
| `stamp_test.js` | An old copy of the page reloads itself once; a current one does not |
| `phone_ui.js` | The controls at phone size: every view chip takes a tap (the GT switch turns on), no sideways scroll, screenshots |
| `buzz_test.js` | Dragging Buzz onto the map: street view, walking, the mini map |
| `perf_gc.js` / `perf_phone.js` | Load time, triangles by mesh, JS heap after GC (desktop / as an iPhone 13) |

`perf_*` need `--js-flags=--expose-gc` (set in the scripts). See
`docs/campus-guidebook.md`, section 7.
