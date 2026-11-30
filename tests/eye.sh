#!/bin/bash
# eye-level render in walk mode: eye.sh out.png x z yawDeg(0=N,90=W) [year] [pitch]
Y=${5:-2026}; PI=${6:-0}
timeout 300 node "$(dirname "$0")/probe.js" "gatech/?still=2&year=$Y" $1 "const p = app.camera.position.clone().set($2, 0, $3); app.walkFrom(p, $4); app.walk.pitch = $PI; app.walk.apply(); await new Promise(r=>setTimeout(r,1500)); return [app.state.mode, app.walk.feet.x.toFixed(1), app.walk.feet.z.toFixed(1)];" 1400 850 2>&1 | grep -v "404" | head -3
