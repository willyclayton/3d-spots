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
      text: '26 January 1887: the digging begins.' },
    { title: 'Foundations', dur: 12, run: watch(dayOf(1887, 5, 10), 10, V(N.sx * 110, 38, N.sz * 25), V(N.sx * 50, -4, N.sz * 50)),
      text: 'Compressed-air caissons near the Seine; sixteen masonry blocks.' },
    { title: 'The first iron', dur: 12, run: watch(dayOf(1887, 8, 10), 10, V(-120, 22, 95), V(-45, 8, 45)),
      text: '1 July 1887: the pillars start to rise, every part made in advance.' },
    { title: 'Propping the pillars', dur: 12, run: watch(dayOf(1887, 10, 1), 10, V(-160, 35, -20), V(-35, 18, 0)),
      text: 'Twelve 30 m timber scaffolds hold up the leaning legs.' },
    { title: 'The junction', dur: 14, run: watch(dayOf(1887, 12, 8), 12, V(-150, 60, 140), V(0, 40, 0)),
      text: '7 December 1887: the girders join the four pillars.' },
    { title: 'Sand boxes and jacks', dur: 9, run: watch(dayOf(1888, 1, 20), 6, V(S.sx * 60, 8, S.sz * 85), V(S.sx * 48, 2, S.sz * 48)),
      text: 'Sand boxes and jacks set each pillar to the millimetre.' },
    { title: 'The first floor', dur: 12, run: watch(dayOf(1888, 4, 5), 10, V(-110, 85, 120), V(0, 55, 0)),
      text: '1 April 1888: the first floor, 57.6 m up.' },
    { title: 'Creeper cranes', dur: 13, run: watch(dayOf(1888, 6, 10), 11, V(N.sx * 70, 95, N.sz * -25), V(N.sx * 25, 80, N.sz * 25)),
      text: 'Steam cranes climb the lift tracks inside the legs.' },
    { title: 'The second floor', dur: 12, run: watch(dayOf(1888, 8, 15), 10, V(-160, 130, 130), V(0, 105, 0)),
      text: '14 August 1888: the second floor, 115.7 m.' },
    { title: 'Up the shaft', dur: 15, run: watch(dayOf(1889, 1, 15), 13, V(-170, 210, 160), V(0, 200, 0)),
      text: 'Through the winter the shaft passes 200 m.' },
    { title: 'The campanile', dur: 13, run: watch(dayOf(1889, 3, 28), 11, V(-70, 300, 60), V(0, 287, 0)),
      text: 'The third floor at 276 m, the lantern, the final paint.' },
    { title: '31 March 1889', dur: 11, run: watch(dayOf(1889, 4, 1), 3, V(-38, 312, 25), V(0, 304, 0)),
      text: '31 March 1889: the flag at 312 m, the world’s tallest structure.' },
    { title: 'The Exposition opens', dur: 12, run: watch(dayOf(1889, 5, 15), 5, V(650, 90, 80), V(0, 140, 0)),
      text: '15 May 1889: the Exposition opens.' },
    { title: 'Your turn', dur: 0, run: async () => { app.clock.pause(); await view('default')(); },
      text: 'Press play, drag the date, or pick a view.' },
  ];
}
