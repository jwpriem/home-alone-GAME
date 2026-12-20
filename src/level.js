// Which level is being played: ?level=2 or ?level=3 in the address. Level 1 is the house,
// level 2 adds the basement, the back garden with the treehouse and the roof, level 3 is the street.
const q = new URLSearchParams(location.search).get('level');
export const LEVEL = q === '3' ? 3 : q === '2' ? 2 : 1;
export const MAX_LEVEL = 3;
