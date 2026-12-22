// In-process test for machines without a TCP listener or a usable Chromium.
// Node --experimental-vm-modules executes the JS served by the real HTTP handler.
import assert from 'node:assert/strict';
import { SourceTextModule, createContext } from 'node:vm';
import { PassThrough } from 'node:stream';
import { once } from 'node:events';
import { server } from '../serve.ts';
import { installCanvas } from './canvas-host.mjs';

async function get(url) {
  const response=new PassThrough();
  const chunks=[];
  response.writeHead=(code,headers)=>{
    assert.equal(code,200,url);
    assert.match(headers['content-type'],/text\/(html|javascript)/);
    return response;
  };
  response.on('data',chunk=>chunks.push(chunk));
  server.emit('request',{url},response);
  await once(response,'end');
  return Buffer.concat(chunks).toString();
}

const canvas=installCanvas();
const listeners=new Map();
const on=(key,fn)=>listeners.set(key,fn);
const output={};
let frame,now=1,voices=0;
const parameter=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
const audioNode=()=>({
  connect(){},disconnect(){},start(){voices++},stop(){},Q:parameter(),frequency:parameter(),gain:parameter(),
});
class MockAudioContext {
  sampleRate=44100;
  get currentTime() {return now/1000;}
  createGain() {return audioNode();}
  createBiquadFilter() {return audioNode();}
  createOscillator() {return audioNode();}
  createBufferSource() {return audioNode();}
  createBuffer(channels,len) {return {getChannelData:()=>new Float32Array(len)};}
}
Object.assign(document,{addEventListener:on,querySelector:()=>output});
Object.assign(canvas,{style:{},addEventListener:on,getBoundingClientRect:()=>({left:0,top:0,width:1280,height:800})});
const context=createContext({
  document,console,Path2D,DOMMatrix,URLSearchParams,location:{search:'?seed=1'},
  requestAnimationFrame:fn=>{frame=fn;},
  window:{addEventListener:on,AudioContext:MockAudioContext},
});
const modules=new Map();
function load(specifier,parent) {
  const identifier=new URL(specifier,parent.identifier).href;
  if(!modules.has(identifier)) {
    const code=get(new URL(identifier).pathname);
    modules.set(identifier,code.then(source=>new SourceTextModule(source,{context,identifier})));
  }
  return modules.get(identifier);
}
const index=await get('/?seed=1');
const entry=await load(index.match(/type="module" src="(.*?)"/)[1],{identifier:'http://localhost/'});
await entry.link(load);
await entry.evaluate();
console.log('Served HTML and',modules.size,'modules');

function tick(ms=195) {
  now+=ms;
  frame(now);
  return output.textContent;
}
function click(x,y) {
  listeners.get('pointerdown')({button:0,clientX:x,clientY:y});
  return tick();
}
function down(code) {listeners.get('keydown')({code,preventDefault(){}});}
function up(code) {listeners.get('keyup')({code});}
function press(code) {down(code); up(code); return tick();}

assert.match(tick(),/Dune Dash/);
assert.equal(voices,0);
assert.equal(click(810,710),'help');
assert.equal(press('KeyM'),'help');
assert.equal(press('KeyM'),'help');
assert.match(click(639,666),/Dune Dash/);
assert.equal(click(463,711),'3');
assert.equal(press('KeyP'),'pause');
assert.equal(press('KeyR'),'restart');
assert.equal(press('Escape'),'pause');
assert.equal(press('KeyP'),'3');
assert.equal(press('KeyR'),'restart');
assert.equal(click(788,466),'3');
const states=new Set();
down('ArrowUp');
for (let i=0;i<21;i++) states.add(tick());
assert.ok(states.has('1')&&states.has('2')&&states.has('3'));
assert.match(output.textContent,/Lap 1/);
assert.equal(press('KeyR'),'restart');
assert.match(click(490,466),/Lap 1/);
listeners.get('blur')();
assert.equal(tick(),'pause');
assert.match(click(489,465),/Lap 1/);
down('KeyW');
for(let i=0;i<900;i++) {
  if(i===10) {down('ArrowLeft'); down('ShiftRight');}
  if(i===21) {up('ArrowLeft'); up('ShiftRight');}
  if(i%3===0) {down('KeyE'); up('KeyE');}
  const status=tick();
  if(i%100===0) console.log(now,status);
  states.add(status.split(',')[0]);
  if(status.includes('Finished')) break;
}
up('KeyW');
assert.ok(states.has('Lap 2 of 3') && states.has('Lap 3 of 3'));
assert.match(output.textContent,/Finished/);
console.log(output.textContent,'Synthesized voice calls',voices);
assert.equal(click(904,600),'3');
assert.ok(voices>10);
console.log('Title, controls, confirm, cancel, countdown, pause, three laps, results and replay passed.');
