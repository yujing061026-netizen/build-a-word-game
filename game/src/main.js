// Boot and the one loop: actions are read every frame, the clock advances in
// real time, and the renderer paints what is there. The game moves between
// five screens: title, play, paused, level-clear and game over.
//
// ?seed=N fixes the tile deals. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import {
  SCREEN_LEVEL,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createGame,
  nextLevel,
  shuffleTiles,
  startGame,
  tick,
  takeEvents,
  useHint,
} from './game.js';
import { createRandom } from './random.js';
import { createInput, ACTION_HINT, ACTION_MUTE, ACTION_NEXT_LEVEL, ACTION_PAUSE, ACTION_SHUFFLE, ACTION_START } from './input.js';
import { createSound } from './sound.js';
import { renderAll, renderFrame } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'word-fusion-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const game = createGame(createRandom(seed));
const sound = createSound();
const status = document.getElementById('status');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderAll(game, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let best = readBest();
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function rerender() {
    renderAll(game, best);
  }

  const input = createInput(game, sound, (kind) => {
    if (kind === 'render') rerender();
    else handleActions();
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = sound.toggleMute();
      document.getElementById('btn-mute').textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
      return;
    }
    if (actions & ACTION_START && (game.screen === SCREEN_TITLE || game.screen === SCREEN_OVER)) {
      sound.click();
      startGame(game);
      rerender();
      announce(`Playing. Level 1: forge ${game.targetCount} words in 90 seconds.`);
    } else if (actions & ACTION_NEXT_LEVEL && game.screen === SCREEN_LEVEL) {
      sound.click();
      nextLevel(game);
      rerender();
      announce(`Level ${game.level}. Forge ${game.targetCount} words.`);
    } else if (actions & ACTION_PAUSE && (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSED)) {
      sound.click();
      game.screen = game.screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      rerender();
      announce(game.screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    } else if (actions & ACTION_HINT && game.screen === SCREEN_PLAY) {
      if (useHint(game)) {
        sound.click();
        rerender();
        announce(`Clue: ${game.clue.text}`);
      } else {
        announce(game.hintsLeft <= 0 ? 'No clues left.' : 'No word left to clue.');
      }
    } else if (actions & ACTION_SHUFFLE && game.screen === SCREEN_PLAY) {
      sound.click();
      shuffleTiles(game);
      rerender();
    }
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event === 'fuse') sound.fuse();
      else if (event === 'fizzle') sound.fizzle();
      else if (event === 'level') sound.level();
      else if (event === 'over') sound.over();
      else if (event === 'tick') sound.tick();
    }
    if (events.length > 0) {
      if (game.screen === SCREEN_OVER) {
        if (game.score > best) {
          best = game.score;
          saveBest(best);
        }
        announce(`Game over. Score ${game.score}. Best ${best}.`);
      } else if (game.screen === SCREEN_LEVEL) {
        announce(`Level clear! Time bonus ${game.levelBonus}. Score ${game.score}.`);
      } else if (game.message) {
        announce(game.message);
      }
      rerender();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    handleActions();
    if (game.screen === SCREEN_PLAY) {
      tick(game, dt);
      const events = takeEvents(game);
      if (events.length > 0) handleEvents(events);
      else renderFrame(game, best);
      if (game.shake > 0) renderFrame(game, best);
    }
    if (game.screen === SCREEN_PAUSED || game.screen === SCREEN_TITLE) renderFrame(game, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.screen === SCREEN_PLAY) {
      game.screen = SCREEN_PAUSED;
      rerender();
      announce('Paused.');
    }
  });

  announce('Word Fusion. Pick two tiles to forge a compound word. Press Enter to start.');
  renderAll(game, best);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
