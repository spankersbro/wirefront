// Keyboard, mouse and touch input (moved in WF-34).
import { G, keys, touchDrive, fire, mouseTurn } from './state.js';
import { ensureAudio, resumeAudio, toggleCommsMuted } from './audio.js';
import { canvas } from './scene.js';
// Enter on the title starts a game; main.js registers how.
let startHandler = function () {};
export function onStartKey(fn) {
  startHandler = fn;
}
window.addEventListener('keydown', function (ev) {
  keys[ev.key.toLowerCase()] = true;
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(ev.key.toLowerCase()) > -1) ev.preventDefault();
  if (ev.key === ' ') fire.held = true;
  var withModifier = ev.ctrlKey || ev.metaKey || ev.altKey;
  if (ev.key.toLowerCase() === 'm' && !ev.repeat && !withModifier && ev.target.tagName !== 'INPUT') toggleCommsMuted();
  if (ev.key.toLowerCase() === 'f' && !ev.repeat && !withModifier && ev.target.tagName !== 'INPUT') toggleFullscreen();
  if (ev.key === 'Enter') {
    if (G.state === 'title') startHandler();
  }
  ensureAudio();
  resumeAudio();
});
window.addEventListener('keyup', function (ev) {
  keys[ev.key.toLowerCase()] = false;
  if (ev.key === ' ') fire.held = false;
});
canvas.addEventListener('mousedown', function () {
  ensureAudio();
  resumeAudio();
  fire.held = true;
  if (document.pointerLockElement !== canvas) lockPointer();
});

// Mouse steering (WF-28): only with the pointer locked, so a mouse resting on the page does not turn the tank.
function lockPointer() {
  // Older browsers return undefined, newer ones a promise that rejects if the user left the lock moments ago.
  var request = canvas.requestPointerLock();
  if (request && request.catch) request.catch(function () {});
}
export function releasePointer() {
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}
document.addEventListener('mousemove', function (ev) {
  if (document.pointerLockElement === canvas) mouseTurn.dx += ev.movementX;
});

const fullscreenToggle = document.getElementById('fullscreenToggle');
fullscreenToggle.hidden = !document.fullscreenEnabled;
function toggleFullscreen() {
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen().catch(function () {});
}
fullscreenToggle.addEventListener('click', function (ev) {
  toggleFullscreen();
  // A mouse click leaves focus on the button, and Space (fire) would then press it again.
  if (ev.detail > 0) fullscreenToggle.blur();
});
document.addEventListener('fullscreenchange', function () {
  fullscreenToggle.setAttribute('aria-pressed', String(!!document.fullscreenElement));
});
window.addEventListener('mouseup', function () {
  fire.held = false;
});

const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
if (isTouch) document.body.classList.add('touch');

const joyZone = document.getElementById('joyZone');
const joyNub = document.getElementById('joyNub');
let joyId = null,
  joyCenter = { x: 0, y: 0 };
joyZone.addEventListener(
  'touchstart',
  function (ev) {
    ensureAudio();
    resumeAudio();
    var t = ev.changedTouches[0];
    joyId = t.identifier;
    var r = joyZone.getBoundingClientRect();
    joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    ev.preventDefault();
  },
  { passive: false },
);
joyZone.addEventListener(
  'touchmove',
  function (ev) {
    for (var i = 0; i < ev.changedTouches.length; i++) {
      var t = ev.changedTouches[i];
      if (t.identifier !== joyId) continue;
      var dx = t.clientX - joyCenter.x,
        dy = t.clientY - joyCenter.y;
      var max = 42;
      var d = Math.min(Math.sqrt(dx * dx + dy * dy), max);
      var ang = Math.atan2(dy, dx);
      var nx = Math.cos(ang) * d,
        ny = Math.sin(ang) * d;
      joyNub.style.transform = 'translate(calc(-50% + ' + nx + 'px), calc(-50% + ' + ny + 'px))';
      touchDrive.turn = -nx / max;
      touchDrive.throttle = -ny / max;
    }
    ev.preventDefault();
  },
  { passive: false },
);
function endJoy(ev) {
  for (var i = 0; i < ev.changedTouches.length; i++) {
    if (ev.changedTouches[i].identifier === joyId) {
      joyId = null;
      touchDrive.turn = 0;
      touchDrive.throttle = 0;
      joyNub.style.transform = 'translate(-50%,-50%)';
    }
  }
}
joyZone.addEventListener('touchend', endJoy);
joyZone.addEventListener('touchcancel', endJoy);

const fireBtn = document.getElementById('fireBtn');
fireBtn.addEventListener(
  'touchstart',
  function (ev) {
    ensureAudio();
    resumeAudio();
    fire.held = true;
    ev.preventDefault();
  },
  { passive: false },
);
fireBtn.addEventListener(
  'touchend',
  function (ev) {
    fire.held = false;
    ev.preventDefault();
  },
  { passive: false },
);
