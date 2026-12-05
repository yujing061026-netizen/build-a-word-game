// Painting: every screen is plain DOM, rebuilt when the state changes, with
// the timer bar and the clock updated every frame. Big readable type, so the
// screenshots stay legible when shrunk.
import {
  SCREEN_LEVEL,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  LEVEL_SECONDS,
  levelProgress,
} from './game.js';

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function timerClass(seconds) {
  if (seconds <= 10) return 'timer danger';
  if (seconds <= 25) return 'timer warn';
  return 'timer';
}

function renderHud(game, best) {
  $('hud-score').textContent = String(game.score);
  $('hud-level').textContent = String(game.level);
  $('hud-combo').textContent = game.combo > 1 ? `×${Math.min(game.combo, 5)} combo` : '—';
  $('hud-best').textContent = String(Math.max(best, game.score));
  const bar = $('timer-fill');
  bar.style.width = `${Math.max(0, (game.timer / LEVEL_SECONDS) * 100).toFixed(1)}%`;
  bar.parentElement.className = timerClass(game.timer);
  $('timer-text').textContent = `${Math.ceil(Math.max(0, game.timer))}s`;
  const progress = $('level-fill');
  progress.style.width = `${Math.round(levelProgress(game) * 100)}%`;
  $('level-text').textContent = `${game.forgedThisLevel} / ${game.targetCount} words`;
  $('hint-count').textContent = String(game.hintsLeft);
}

function renderTiles(game) {
  const grid = $('tiles');
  grid.textContent = '';
  grid.classList.toggle('shake', game.shake > 0);
  game.tiles.forEach((tile, index) => {
    const button = el('button', 'tile', tile.text);
    button.type = 'button';
    button.dataset.tileId = String(tile.id);
    button.setAttribute('aria-label', `Tile ${tile.text}`);
    if (game.selected.includes(tile.id)) button.classList.add('selected');
    if (game.focus === index) button.classList.add('focused');
    grid.appendChild(button);
  });
}

function renderForged(game) {
  const list = $('forged-list');
  list.textContent = '';
  if (game.forged.length === 0) {
    list.appendChild(el('li', 'empty', 'No words forged yet — pick two tiles!'));
    return;
  }
  for (const entry of game.forged.slice(0, 8)) {
    const item = el('li', 'forged-item');
    item.appendChild(el('span', 'forged-word', entry.word));
    item.appendChild(el('span', 'forged-points', `+${entry.points}`));
    list.appendChild(item);
  }
}

function renderMessage(game) {
  const node = $('message');
  node.textContent = game.message;
  node.className = `message ${game.messageKind}`;
  const clue = $('clue');
  if (game.clue) {
    clue.textContent = `🔎 Clue: ${game.clue.text}`;
    clue.hidden = false;
  } else {
    clue.hidden = true;
  }
}

function showScreen(name) {
  for (const screen of ['title', 'play', 'paused', 'level', 'over']) {
    $(`screen-${screen}`).hidden = screen !== name;
  }
  $('hud').hidden = name !== 'play' && name !== 'paused';
}

/** Rebuild the parts that change on an action (selection, fuse, level...). */
export function renderAll(game, best) {
  showScreen(game.screen);
  if (game.screen === SCREEN_TITLE) {
    $('title-best').textContent = String(best);
    return;
  }
  if (game.screen === SCREEN_LEVEL) {
    $('level-bonus').textContent = `Time bonus +${game.levelBonus}`;
    $('level-score').textContent = String(game.score);
    $('next-level-label').textContent = `Start level ${game.level + 1}`;
    return;
  }
  if (game.screen === SCREEN_OVER) {
    $('final-score').textContent = String(game.score);
    $('final-level').textContent = String(game.level);
    $('final-words').textContent = String(game.wordsForgedTotal);
    $('final-combo').textContent = `×${Math.min(game.bestCombo, 5)}`;
    $('final-best').textContent = String(Math.max(best, game.score));
    $('new-best').hidden = game.score <= best;
    return;
  }
  renderHud(game, best);
  renderTiles(game);
  renderForged(game);
  renderMessage(game);
}

/** The per-frame update: clock, timer bar and shake decay only. */
export function renderFrame(game, best) {
  if (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSED) {
    renderHud(game, best);
    if (game.shake > 0) {
      game.shake = Math.max(0, game.shake - 0.06);
      if (game.shake === 0) $('tiles').classList.remove('shake');
    }
  }
}
