// The skyline's towers, where a source describes them: the facade's material
// (as a colour), the crown, and the year. Heights and setbacks come from the
// USGS lidar survey or OpenStreetMap's parts, not from here.
//
// y: the year the article gives it was completed or opened; wall: the facade's
// colour (sRGB) for its material; glass: the tint of a curtain wall; crown: a
// top drawn by landmarks.js ('fins', 'twin', 'finial'); domeC: the colour of a
// domed roof part.
export const TOWERS = {
  // One Atlantic Center (the IBM Tower), 1987, Johnson/Burgee
  // pyr: its pyramid's eaves and peak above the ground (m), read off the lidar returns (the
  // survey caught only the pyramid's north faces, so the roof is not traced automatically)
  w39450314: { y: 1987, look: 'granite', wall: 'c09a8f', crown: 'finial', pyr: [213, 245], nm: 'One Atlantic Center',
    note: 'Philip Johnson and John Burgee’s 50-storey tower of 1987, built as the IBM Tower: clad in pink Spanish granite, with gothic flourishes under a copper pyramidal top with a gold peak.',
    src: 'One Atlantic Center, Wikipedia' },
  // 191 Peachtree Tower, 1991, Johnson/Burgee
  w261043963: { y: 1991, look: 'granite', wall: 'c7a99b', crown: 'twin', nm: '191 Peachtree Tower',
    note: 'Philip Johnson and John Burgee’s 50-storey tower of 1991: flame-finished Rosa Dante granite with grey-tinted glass, rising to two towers that each carry a crown lit at night.',
    src: '191 Peachtree Tower, Wikipedia' },
  // Georgia-Pacific Tower, 1982, SOM
  w479134200: { y: 1982, look: 'granite', wall: 'b4877c', nm: 'Georgia-Pacific Tower',
    note: 'Skidmore, Owings & Merrill’s 52-storey tower of 1982, stepping down to the ground like a stair, clad in pink granite quarried at Marble Falls, Texas.',
    src: 'Georgia-Pacific Tower, Wikipedia' },
  // 1180 Peachtree, 2006, Pickard Chilton
  w885660351: { y: 2006, look: 'glass', glass: '4d6b7f', crown: 'fins', nm: '1180 Peachtree',
    note: 'Pickard Chilton’s 41-storey glass tower of 2006, marked on the skyline by two sweeping glass fins that rise from its north and south walls.',
    src: '1180 Peachtree, Wikipedia' },
  // The Westin Peachtree Plaza, 1976, John Portman
  w42904130: { y: 1976, look: 'glass', glass: '524c46', nm: 'The Westin Peachtree Plaza',
    note: 'John Portman’s 73-storey hotel of 1976: a cylinder of reflective glass (some 5,600 flat panes), with a smaller cylinder up one side for its scenic lifts.',
    src: 'Westin Peachtree Plaza Hotel, Wikipedia' },
  // Hyatt Regency Atlanta, 1967, John Portman: the blue dome over the Polaris restaurant
  // parts: drawn from OpenStreetMap's parts, which carry the dome (lidar cannot trace a dome)
  w40808010: { y: 1967, look: 'concrete', domeC: '2f62b8', parts: true, nm: 'Hyatt Regency Atlanta',
    note: 'John Portman’s hotel of 1967, the first of his atrium hotels. On top, the revolving Polaris restaurant sits under the blue dome that gives the hotel its profile.',
    src: 'Hyatt Regency Atlanta, Wikipedia' },
  // Ten Peachtree Place, 1989, Michael Graves (Southern Company Gas)
  w164876035: { y: 1989, look: 'granite', wall: '8c4a3e', nm: 'Ten Peachtree Place',
    note: 'Michael Graves’s postmodern tower of 1989, home of Southern Company Gas: a red granite exterior against dark windows, with a 30-foot arch.',
    src: 'Ten Peachtree Place, Wikipedia' },
  // The Hurt Building, 1913
  w24232553: { y: 1913, look: 'oldbrick', wall: 'ddd3c0', nm: 'Hurt Building',
    note: 'J. E. R. Carpenter’s office building of 1913: piers of marble and glazed brick with ornamental terra cotta spandrels under a heavy decorative cornice, and a three-storey domed rotunda inside.',
    src: 'Hurt Building, Wikipedia' },
  // The Georgian Terrace Hotel, 1911
  w886041064: { y: 1911, look: 'oldbrick', wall: 'e2cf9f', nm: 'The Georgian Terrace Hotel',
    note: 'William Lee Stoddart’s Beaux-Arts hotel of 1911, of butter-coloured brick, marble and limestone, plain up to a cornice of highly decorative terracotta (a 19-storey wing was added in 1991).',
    src: 'Georgian Terrace Hotel, Wikipedia' },
  // Colony Square, 1975
  w536737548: { look: 'concrete', nm: '100 Colony Square',
    note: 'Part of Colony Square (1969–1975, Henri Jova), designed in a blend of New Formalism and Brutalism: precast and reinforced concrete frames and board-form concrete.',
    src: 'Colony Square, Wikipedia' },
  // Atlanta Marriott Marquis, 1985, John Portman
  w39448231: { y: 1985, look: 'concrete', nm: 'Atlanta Marriott Marquis',
    note: 'John Portman’s 47-storey hotel of 1985, Brutalist and neo-futurist, its curving concrete walls round one of the largest atriums in the world.',
    src: 'Atlanta Marriott Marquis, Wikipedia' },
  // Five Points Plaza, 1964
  w536776767: { y: 1964, look: 'concrete', nm: 'Five Points Plaza',
    note: 'A 17-storey office tower of 1964 noted for its Oriental design, one of the tallest post-tensioned concrete buildings in the United States when built.',
    src: 'Five Points Plaza, Wikipedia' },
};
