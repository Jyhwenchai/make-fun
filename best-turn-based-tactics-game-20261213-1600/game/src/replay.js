import {index} from './board.js';

// A seed 1 run. Each move is destination>target, * means use the skill,
// and an unaccompanied destination means wait. All enemy turns are live.
const cell=name=>index(name.charCodeAt(0)-65,Number(name.slice(1))-1);
function chapter(boon,commands) {
  const moves=commands.trim().split(/\s+/).map(command=>{
    const [to,target]=command.split('>');
    const skill=target?.startsWith('*')??false;
    return {dest:cell(to),skill,aimAt:target?cell(target.replace('*','')):null};
  });
  return {boon,moves};
}
export const recording=[
  chapter(null,`
    F6>F7 E4>*F7 E5>*F6 D4>*E3 D3>E3
    E7 C4>E3 D6 F6>G7 E6>*E6
    E7>F7 E4>F7 E8>*E7 D7>F7 F6>F7
    E7>F7 E4>*F7 D6 G7>H6 H7>H6`),
  chapter('edge',`
    E5>F5 E4>*H5 D6>*E5 E6>*G5 F5>G5
    E5 E4>H4 E7 E6>G5 F5>*F5
    D5 E4>H5 E5>*F5 E6>G5 F5>G5
    D5 E4>*H5 E5>G5 G5>*I5 F5
    E6 E4>H5 E5>*G5 D5 G5>H5
    H6>H7 E6>H7`),
  chapter('time',`
    D3>C3 E5>*G6 B4>*C5 D6>G6 G5>G6
    F4>G4 E4>I4 D4>*F4 D6>*G6 F6>G6
    I6>I5 E4>*G6 D5>*D6 D6>G6 F6>G6
    I4>*I3 E1>F4 D2>*E1 G5>F4 G4>*G4
    I2>H2 E4>*H4 G2>*I2 E6>G6 G4>H4
    H2 G5>I4 G2>*H2 H6 H5>*H5
    J4>I4 E4>*I4 J2>*J4 J5>I4 I3>I4`)
];
