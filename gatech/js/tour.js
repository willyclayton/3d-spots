// The guided tour: the campus in order of its history. At each stop the
// clock runs on to the year while the camera moves to watch it.
import * as THREE from 'three';

export function gtTour(app, { view }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const watch = (year, secs, pos, target) => async () => {
    if (app.state.mode !== 'orbit') app.setMode('orbit');
    app.ui.hideInfo();
    app.clock.animateTo(year, secs);
    await app.flyTo(pos, target);
  };
  const g = app.terrain.field || { cx: 177, cz: 14 };

  return [
    { title: 'North Avenue, 1885', dur: 8,
      run: async () => { app.clock.pause(); app.clock.set(1885); await app.flyTo(V(260, 160, 330), V(-10, 0, -20)); },
      text: '13 October 1885: Georgia charters a technical school on the edge of Atlanta.' },
    { title: 'The school opens, 1888', dur: 11, run: watch(1888, 6, V(95, 42, 160), V(-15, 12, 0)),
      text: 'October 1888: the Academic Building (Tech Tower) and the Shop, with twin towers.' },
    { title: 'The Shop burns, 1892', dur: 9, run: watch(1892.2, 4, V(-140, 45, 90), V(-30, 10, -10)),
      text: 'Fire takes the Shop and its spire; it is rebuilt the same year.' },
    { title: 'The Hill fills in, 1898–1912', dur: 13, run: watch(1912, 10, V(160, 70, 140), V(10, 8, -20)),
      text: 'Knowles dormitory, the textile school, Swann, Lyman Hall, the Carnegie library.' },
    { title: 'Grant Field, 1913', dur: 12, run: watch(1925, 9, V(g.cx + 210, 70, g.cz + 120), V(g.cx, 4, g.cz)),
      text: 'Students build the first stands in 1913; by 1925 it holds 30,000.' },
    { title: 'East Campus, the 1920s–30s', dur: 12, run: watch(1939, 9, V(560, 120, 80), V(300, 5, -60)),
      text: 'Brown, Harris, Brittain Dining Hall, Cloudman; Howell and Harrison in 1939.' },
    { title: 'Techwood Homes, 1936', dur: 11, run: watch(1937, 3, V(330, 110, 520), V(60, 0, 280)),
      text: 'The first public housing in America opens beside the campus.' },
    { title: 'After the war, 1947', dur: 11, run: watch(1953, 8, V(-60, 130, 40), V(-150, 0, -200)),
      text: 'Veterans, new halls, the Architecture Building (1952), the Price Gilbert Library (1953).' },
    { title: 'The Coliseum, 1956', dur: 10, run: watch(1956.4, 4, V(380, 120, -760), V(185, 10, -860)),
      text: 'Alexander Memorial Coliseum opens under its 82 m dome.' },
    { title: 'The modern campus, 1959–1972', dur: 14, run: watch(1972, 11, V(-20, 260, 50), V(-300, 0, -380)),
      text: 'Skiles, Van Leer, Howey, the Student Center; West Campus rises beyond.' },
    { title: 'The Olympic Village, 1996', dur: 14, run: watch(1996.5, 9, V(-600, 380, -150), V(-650, 0, -600)),
      text: 'The athletes’ village: new halls, the Aquatic Center, the Campanile.' },
    { title: 'Tech Green and Tech Square, 2003', dur: 13, run: watch(2003.5, 6, V(80, 220, -60), V(250, 10, -380)),
      text: 'Hightower comes down for Tech Green; Technology Square opens across the Connector.' },
    { title: 'Clough, Kendeda, Coda', dur: 12, run: watch(2019.5, 8, V(-120, 240, -360), V(-200, 0, -520)),
      text: 'The learning commons (2011), the Living Building (2019), Coda in Tech Square (2019).' },
    { title: 'Today', dur: 10, run: async () => { app.clock.animateTo(2026, 4); await view('default')(); },
      text: 'The campus today: about 400 acres in the middle of Atlanta.' },
    { title: 'Your turn', dur: 0, run: async () => { app.clock.pause(); },
      text: 'Drag the year, type one, press play, or click any building.' },
  ];
}
