// players.js - every player is made up. Change names and ratings here!
// Hitting and fielding ratings are 1-99: contact, power, speed, fielding, arm
const POSITIONS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'];

function hitter(name, pos, con, pow, spd, fld, arm) { return { name, pos, con, pow, spd, fld, arm }; }
// pitchers: velocity, control, break
function pitcher(name, velo, ctl, brk) { return { name, pos: 'P', velo, ctl, brk, con: 30, pow: 25, spd: 45, fld: 60, arm: 70 }; }

const HOME_ROSTER = {
  hitters: [
    hitter('Milo Vance', 'CF', 78, 52, 92, 80, 66),
    hitter('Dario Quill', 'SS', 82, 48, 80, 85, 78),
    hitter('Tex Halloran', '1B', 70, 88, 40, 62, 60),
    hitter('Bruno Kettle', 'DH', 55, 94, 32, 40, 50),
    hitter('Kenji Sato-Reyes', 'RF', 68, 76, 68, 74, 88),
    hitter('Ozzie Fern', '3B', 72, 68, 58, 76, 82),
    hitter('Cal Winters', 'LF', 66, 62, 72, 70, 64),
    hitter('Pip Larkin', '2B', 74, 40, 84, 82, 68),
    hitter('Gus Marlow', 'C', 60, 58, 36, 86, 80),
  ],
  pitchers: [
    pitcher('Ace Delgado', 92, 62, 58),
    pitcher('Wren Oakes', 64, 90, 66),
    pitcher('Felix Crane', 70, 66, 92),
  ],
};

const AWAY_ROSTER = {
  hitters: [
    hitter('Rudy Sparks', 'CF', 72, 45, 88, 78, 62),
    hitter('Lon Bishop', '2B', 76, 42, 76, 74, 66),
    hitter('Moose Tanner', '1B', 62, 86, 34, 56, 58),
    hitter('Victor Hale', 'DH', 58, 90, 38, 40, 52),
    hitter('Santi Cruz', 'RF', 70, 70, 64, 68, 80),
    hitter('Beau Rigby', '3B', 66, 66, 52, 70, 76),
    hitter('Nico Park', 'SS', 72, 50, 78, 80, 74),
    hitter('Otis Vale', 'LF', 62, 60, 66, 64, 60),
    hitter('Hank Doyle', 'C', 56, 54, 34, 78, 76),
  ],
  pitchers: [pitcher('Silas Thorn', 80, 72, 70)],
};
