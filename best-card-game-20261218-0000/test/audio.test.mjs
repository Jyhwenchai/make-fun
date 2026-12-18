import assert from 'node:assert/strict';
import test from 'node:test';
import { SeaScore } from '../game/src/audio.js';

// A scheduling check, deliberately independent of an audio device.
test('Synthesis starts on interaction, routes through one mix, and schedules finite envelopes',()=>{
  let starts=0,stops=0,interval;
  const gains=[];
  const live=new Set();
  const at=(value,time)=>{
    assert.ok(Number.isFinite(value) && Number.isFinite(time) && time>=0);
  };
  const parameter=()=>({
    value:0,
    linearRampToValueAtTime:at,setValueAtTime:at,
    exponentialRampToValueAtTime(v,t){assert.ok(v>0);at(v,t)},
    setTargetAtTime(v,t,speed){assert.ok(speed>0);at(v,t);this.value=v}
  });
  const node=()=>({
    connect(other){assert.ok(other);return other},
    start(time=0,offset=0){at(offset,time);starts++;live.add(this)},
    stop(time){at(0,time);stops++;assert.ok(live.delete(this))}
  });
  class TestContext {
    constructor(){ this.destination=node();this.currentTime=1;this.sampleRate=22050;this.state='running' }
    createBuffer(n,len){assert.equal(n,1);return {getChannelData(){return new Float32Array(len)}}}
    createBufferSource(){return node()}
    createBiquadFilter(){return {...node(),frequency:parameter()}}
    createGain(){const gain=parameter();gains.push(gain);return {...node(),gain}}
    createDynamicsCompressor(){return node()}
    createOscillator(){return {...node(),frequency:parameter()}}
  }
  globalThis.AudioContext=TestContext;
  globalThis.window={AudioContext:TestContext,setInterval:fn=>{interval=fn}};
  const mix=new SeaScore();
  mix.play('click');
  assert.equal(starts,0);
  mix.unlock();
  assert.ok(starts>0);
  const initial=starts;
  mix.unlock();
  assert.equal(starts,initial);
  interval();
  assert.equal(starts-initial,4);
  for(const name of ['click','deal','cast','flip','hit','break','guard','heal','burn','repel','resonate','win','loss']) {
    const before=starts;
    mix.play(name);
    assert.ok(starts>before);
    assert.equal(starts-stops,2); // Only the surf and its LFO loop.
  }
  const before=starts;
  mix.mute(true);
  interval();
  mix.play('hit');
  assert.equal(gains[0].value,0);
  assert.equal(starts,before);
  mix.mute(false);
  assert.ok(gains[0].value>0);
});
