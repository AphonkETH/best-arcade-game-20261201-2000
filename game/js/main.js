// LUMEN DRIFT boot: wire the canvas, input and game together, then run the
// loop. With ?shot=title|play|chaos|over in the URL the game poses one
// deterministic scene instead (see shots.js) for screenshots.
import { Game } from './game.js';
import { Input } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const input = new Input(canvas);
const game = new Game(canvas, input);
// Debug handle for play-testing (harmless in play; the game never reads it).
window.__lumenDrift = game;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') ?? 1) || 1;
  stageShot(game, shot, seed);
  // A staged scene renders once and holds still: the screenshot catches
  // exactly the moment the game posed.
  game.render();
} else {
  const loop = (now) => {
    game.frame(now);
    window.requestAnimationFrame(loop);
  };
  window.requestAnimationFrame(loop);
}
