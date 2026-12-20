// Which level is being played: ?level=2 in the address. Level 1 is the house,
// level 2 adds the basement, the back garden with the treehouse and the roof.
export const LEVEL = new URLSearchParams(location.search).get('level') === '2' ? 2 : 1;
