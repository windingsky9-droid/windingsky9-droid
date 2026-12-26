// Two worlds that never were, dealt by the game from the same map.
export const HOUSES = {
  id: 'houses', name: 'The Twelve Houses', year: 1700, month: 3, day: 20, end: 2000, wide: 4,
  blurb: 'Twelve equal realms, one for each sign, and nothing between them. The quickest way into the game.',
  start: ['House of Aries', 'House of Cancer', 'House of Libra', 'House of Capricorn'],
  // sign: seat, colour
  seats: `Ari Berlin c8473d;Tau Mumbai b08a4a;Gem New York 5f9fdf;Can Lagos 3fa08a;Leo Mexico City e0a030;Vir Moscow 8fae5f;Lib Shanghai 7fb0e8;Sco São Paulo 8a3f6f;Sag Cairo d9703a;Cap Delhi 7f6a4f;Aqu Tokyo 4f6fd0;Pis Jakarta 5fbfb0`,
  people: { world: .09, 'Northern America': .06, Europe: .2 },
}
export const SHATTERED = {
  id: 'shattered', name: 'Shattered world', year: 1500, end: 2000,
  blurb: 'Every empire has fallen apart. About four hundred city-states start level, and any one of them can win.',
  start: [], people: { world: .06 }, count: 400,
}
