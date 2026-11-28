// The guided tour: the construction in order. At each stop the build clock
// runs on to the next stage while the camera moves to watch it.
import * as THREE from 'three';
import { dayOf } from './data/site.js';
import { toWorldT } from './terrain.js';
import { PILLARS } from './profile.js';

export function eiffelTour(app, { view }) {
  const V = (a, y, b) => { const [x, z] = toWorldT(a, b); return new THREE.Vector3(x, y, z); };
  const pil = (id) => PILLARS.find((p) => p.id === id);
  // run the clock to `day` over `secs` while flying to (pos, target)
  const watch = (day, secs, pos, target) => async () => {
    if (app.state.mode !== 'orbit') app.setMode('orbit');
    app.clock.animateTo(day, secs);
    await app.flyTo(pos, target);
  };
  const N = pil('north'), S = pil('south');

  return [
    { title: 'The Champ de Mars, January 1887', dur: 9,
      run: async () => { app.clock.pause(); app.clock.set(0); await view('default')(); },
      text: 'A competition for the 1889 Exposition is won by Eiffel’s company. On 26 January 1887 the digging begins.' },
    { title: 'Foundations', dur: 12, run: watch(dayOf(1887, 5, 10), 10, V(N.sx * 110, 38, N.sz * 25), V(N.sx * 50, -4, N.sz * 50)),
      text: 'Near the Seine, iron caissons full of compressed air let men dig below the water. Sixteen masonry blocks rise.' },
    { title: 'The first iron', dur: 12, run: watch(dayOf(1887, 8, 10), 10, V(-120, 22, 95), V(-45, 8, 45)),
      text: '1 July 1887: the pillars start to rise. Every part was drawn, cut and drilled in the works at Levallois-Perret.' },
    { title: 'Propping the pillars', dur: 12, run: watch(dayOf(1887, 10, 1), 10, V(-160, 35, -20), V(-35, 18, 0)),
      text: 'The legs lean inwards over nothing. Twelve timber scaffolds 30 m high hold them up.' },
    { title: 'The junction', dur: 14, run: watch(dayOf(1887, 12, 8), 12, V(-150, 60, 140), V(0, 40, 0)),
      text: 'Four 45 m scaffolds carry the first-floor girders; on 7 December 1887 they join the four pillars together.' },
    { title: 'Sand boxes and jacks', dur: 9, run: watch(dayOf(1888, 1, 20), 6, V(S.sx * 60, 8, S.sz * 85), V(S.sx * 48, 2, S.sz * 48)),
      text: 'Each column stood on a box of sand and a hydraulic jack: let out a little sand and a whole pillar settles into line.' },
    { title: 'The first floor', dur: 12, run: watch(dayOf(1888, 4, 5), 10, V(-110, 85, 120), V(0, 55, 0)),
      text: '1 April 1888: the first floor is complete, 57.6 m up. The scaffolds come down.' },
    { title: 'Creeper cranes', dur: 13, run: watch(dayOf(1888, 6, 10), 11, V(N.sx * 70, 95, N.sz * -25), V(N.sx * 25, 80, N.sz * 25)),
      text: 'Small steam cranes climb the lift tracks inside the pillars, hoisting each part as the legs grow.' },
    { title: 'The second floor', dur: 12, run: watch(dayOf(1888, 8, 15), 10, V(-160, 130, 130), V(0, 105, 0)),
      text: '14 August 1888: the second floor, at 115.7 m. Above it the four legs are braced together into one shaft.' },
    { title: 'Up the shaft', dur: 15, run: watch(dayOf(1889, 1, 15), 13, V(-170, 210, 160), V(0, 200, 0)),
      text: 'Through the winter the shaft climbs past 200 m, the cranes riding the guides of the central lift.' },
    { title: 'The campanile', dur: 13, run: watch(dayOf(1889, 3, 28), 11, V(-70, 300, 60), V(0, 287, 0)),
      text: 'The third floor at 276 m, then four ribs rise to the lantern. A thick reddish-brown coat covers it all.' },
    { title: '31 March 1889', dur: 11, run: watch(dayOf(1889, 4, 1), 3, V(-38, 312, 25), V(0, 304, 0)),
      text: 'Eiffel climbs the 1,710 steps and raises the flag at the top, 312 m up: the tallest structure in the world.' },
    { title: 'The Exposition opens', dur: 12, run: watch(dayOf(1889, 5, 15), 5, V(650, 90, 80), V(0, 140, 0)),
      text: '15 May 1889: two years, two months and five days after the first spadeful, the gateway to the Exposition opens.' },
    { title: 'Your turn', dur: 0, run: async () => { app.clock.pause(); await view('default')(); },
      text: 'Press play to watch it rise again, drag the date, or open Places to visit each stage.' },
  ];
}
