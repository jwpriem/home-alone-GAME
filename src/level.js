// Which level is being played: ?level=2, 3 or 4 in the address. Level 1 is the house,
// level 2 adds the basement, the back garden with the treehouse and the roof, level 3 is the street,
// level 4 is the grand hotel in the big city (a year later).
const q = Number(new URLSearchParams(location.search).get('level'));
export const MAX_LEVEL = 4;
export const LEVEL = q >= 1 && q <= MAX_LEVEL ? Math.floor(q) : 1;
