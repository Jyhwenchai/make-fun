// Use the same poses for rendering, dealing and inverse-transform hit tests.
export function fanPose(index,count) {
  const d = index - (count-1)/2;
  const gap = count===7?123:count===6?143:166;
  return { x:640+d*gap, y:(count>5?650:643) + d*d*(count>5?3.1:3.7),
    scale:count===7?.74:count===6?.86:1, angle:d*(count>5?.039:.056) };
}

export function keeperPose(index,count) {
  const d=index-(count-1)/2;
  return { x:555+d*Math.min(111,482/Math.max(1,count-1)), y:91+d*d*2.4,
    scale:.645,angle:d*.051 };
}

export const intentPose = { x:943, y:143, scale:.8, angle:0 };
export function tablePose(second=false) {
  return second ? { x:551,y:339,scale:.91,angle:.113 } : { x:374,y:337,scale:.88,angle:-.145 };
}

export function containsCard(point,pose) {
  const dx=point.x-pose.x,dy=point.y-pose.y;
  const cos=Math.cos(pose.angle),sin=Math.sin(pose.angle);
  return Math.abs(dx*cos + dy*sin) <= 88*pose.scale &&
    Math.abs(dy*cos - dx*sin) <= 122*pose.scale;
}

export function inspectPose(pose) {
  return { x:Math.min(931,Math.max(349,pose.x)), y:594, angle:pose.angle*.26, scale:1.18 };
}
