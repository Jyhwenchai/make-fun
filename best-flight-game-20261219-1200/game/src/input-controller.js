// Keyboard + mouse-drag flight yoke + wheel throttle + canvas UI hit-testing.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { clamp } from './rng.js';

export function createInputController(canvas, callbacks) {
  const keys = new Set();
  const pointer = {
    dragging: false,
    originX: 0,
    originY: 0,
    x: 0,
    y: 0,
    hoverX: -1,
    hoverY: -1,
    rollAxis: 0,
    pitchAxis: 0,
  };
  let wheelAccumulator = 0;

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_HEIGHT,
    };
  }

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    callbacks.onUserGesture?.();

    if (!event.repeat) {
      if (code === 'KeyM') callbacks.onToggleMute?.();
      else if (code === 'KeyP' || code === 'Escape') callbacks.onPauseOrBack?.();
      else if (code === 'KeyR') callbacks.onRequestRestart?.();
      else if (code === 'KeyH') callbacks.onToggleHelp?.();
      else if (code === 'Enter') callbacks.onConfirmAction?.();
    }
    keys.add(code);
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onPointerDown(event) {
    callbacks.onUserGesture?.();
    const pos = toCanvasCoords(event);
    const hit = callbacks.onCanvasClick?.(pos.x, pos.y);
    if (hit) return;

    pointer.dragging = true;
    pointer.originX = pos.x;
    pointer.originY = pos.y;
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.rollAxis = 0;
    pointer.pitchAxis = 0;
  }

  function onPointerMove(event) {
    const pos = toCanvasCoords(event);
    pointer.hoverX = pos.x;
    pointer.hoverY = pos.y;
    if (!pointer.dragging) return;
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.rollAxis = clamp((pos.x - pointer.originX) / 135, -1, 1);
    pointer.pitchAxis = clamp((pointer.originY - pos.y) / 115, -1, 1);
  }

  function onPointerUp() {
    pointer.dragging = false;
    pointer.rollAxis = 0;
    pointer.pitchAxis = 0;
  }

  function onWheel(event) {
    event.preventDefault();
    callbacks.onUserGesture?.();
    wheelAccumulator += event.deltaY < 0 ? 1 : -1;
  }

  function onBlur() {
    keys.clear();
    onPointerUp();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  function sampleFlightControls() {
    let roll = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;

    let pitch = 0;
    if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
    if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;

    let throttleDelta = 0;
    if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyE') || keys.has('Equal')) {
      throttleDelta += 1;
    }
    if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyQ') || keys.has('Minus')) {
      throttleDelta -= 1;
    }

    if (pointer.dragging) {
      if (Math.abs(pointer.rollAxis) > Math.abs(roll)) roll = pointer.rollAxis;
      if (Math.abs(pointer.pitchAxis) > Math.abs(pitch)) pitch = pointer.pitchAxis;
    }

    const wheelDelta = wheelAccumulator;
    wheelAccumulator = 0;

    return {
      roll: clamp(roll, -1, 1),
      pitch: clamp(pitch, -1, 1),
      throttleDelta,
      wheelDelta,
      boost: keys.has('Space'),
    };
  }

  return {
    sampleFlightControls,
    getPointerHover: () => ({ x: pointer.hoverX, y: pointer.hoverY }),
    isKeyDown: (code) => keys.has(code),
    clearKeys: () => keys.clear(),
  };
}
