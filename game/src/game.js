// The game itself: state, levels, fusing, scoring, timer and clues.
// No DOM here: render.js paints this state, input.js feeds it actions.
//
// How a round works: each level hides K compound words, split into two parts
// and shuffled into tiles. Click two tiles to fuse them. A real compound word
// scores; anything else fizzles. Forge all K target words before the timer
// runs out to clear the level. A streak of correct fusions multiplies the
// points; a clue names one hidden word for a bonus.
import { WORDS, buildDictionary, fuseWord } from './words.js';
import { sample, shuffled } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_LEVEL = 'level';
export const SCREEN_OVER = 'over';

export const LEVEL_SECONDS = 90;
export const TIME_BONUS_PER_FUSE = 4;
export const FIZZLE_PENALTY_SECONDS = 3;
export const CLUE_BONUS = 25;
export const MAX_COMBO_MULTIPLIER = 5;
export const HINTS_PER_GAME = 3;

/** Words a level asks for: 5 on level 1, one more each level, capped at 8. */
export function wordsPerLevel(level) {
  return Math.min(4 + level, 8);
}

const DICTIONARY = buildDictionary(WORDS);

let nextTileId = 1;

export function createGame(rand) {
  return {
    rand,
    screen: SCREEN_TITLE,
    level: 1,
    score: 0,
    combo: 0,
    bestCombo: 0,
    timer: LEVEL_SECONDS,
    best: 0,
    tiles: [],
    targets: [],
    forged: [],
    forgedThisLevel: 0,
    targetCount: wordsPerLevel(1),
    selected: [],
    focus: 0,
    hintsLeft: HINTS_PER_GAME,
    clue: null,
    message: '',
    messageKind: '',
    shake: 0,
    muted: false,
    levelBonus: 0,
    wordsForgedTotal: 0,
    // Events the shell reads each frame and clears: 'fuse' | 'fizzle' | 'level' | 'over' | 'tick'.
    events: [],
  };
}

/** Pick level targets: compounds whose parts are all unused in this level. */
function pickTargets(game, count, exclude) {
  const usedParts = new Set(exclude ?? []);
  const chosen = [];
  for (const word of shuffled(WORDS, game.rand)) {
    if (chosen.length >= count) break;
    if (usedParts.has(word.a) || usedParts.has(word.b)) continue;
    // A part must not already belong to another chosen word either.
    if (chosen.some((w) => w.a === word.a || w.a === word.b || w.b === word.a || w.b === word.b)) continue;
    usedParts.add(word.a);
    usedParts.add(word.b);
    chosen.push(word);
  }
  return chosen;
}

function dealTiles(game) {
  const parts = [];
  for (const word of game.targets) {
    parts.push({ text: word.a, word });
    parts.push({ text: word.b, word });
  }
  game.tiles = shuffled(parts, game.rand).map((tile) => ({ id: nextTileId++, ...tile }));
  game.selected = [];
  game.focus = 0;
}

export function startGame(game) {
  game.level = 1;
  game.score = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.timer = LEVEL_SECONDS;
  game.forged = [];
  game.wordsForgedTotal = 0;
  game.hintsLeft = HINTS_PER_GAME;
  game.clue = null;
  game.message = '';
  game.messageKind = '';
  startLevel(game);
  game.screen = SCREEN_PLAY;
}

export function startLevel(game) {
  game.targetCount = wordsPerLevel(game.level);
  game.targets = pickTargets(game, game.targetCount);
  game.forgedThisLevel = 0;
  game.timer = LEVEL_SECONDS;
  game.clue = null;
  dealTiles(game);
  game.message = `Level ${game.level}: forge ${game.targetCount} words!`;
  game.messageKind = 'info';
}

function anyPairLeft(game) {
  const tiles = game.tiles;
  for (let i = 0; i < tiles.length; i += 1) {
    for (let j = i + 1; j < tiles.length; j += 1) {
      if (fuseWord(DICTIONARY, tiles[i].text, tiles[j].text)) return true;
    }
  }
  return false;
}

/** When no two tiles left can fuse, deal fresh words into the empty slots. */
function redealIfStuck(game) {
  if (game.tiles.length === 0 || anyPairLeft(game)) return;
  const usedParts = new Set(game.tiles.map((t) => t.text));
  const fresh = pickTargets(game, Math.ceil(game.tiles.length / 2), usedParts);
  if (fresh.length === 0) return;
  const parts = [];
  for (const word of fresh) {
    parts.push({ text: word.a, word });
    parts.push({ text: word.b, word });
  }
  const newTiles = shuffled(parts, game.rand).map((tile) => ({ id: nextTileId++, ...tile }));
  game.tiles = newTiles.slice(0, game.tiles.length);
  game.targets = game.targets.concat(fresh);
  game.message = 'No fusions left — fresh tiles dealt!';
  game.messageKind = 'info';
}

export function selectTile(game, tileId) {
  if (game.screen !== SCREEN_PLAY) return;
  const index = game.selected.indexOf(tileId);
  if (index !== -1) {
    game.selected.splice(index, 1);
    return;
  }
  game.selected.push(tileId);
  if (game.selected.length === 2) tryFuse(game);
}

export function clearSelection(game) {
  game.selected = [];
}

function pointsFor(word, combo) {
  const letters = word.a.length + word.b.length;
  const multiplier = Math.min(combo, MAX_COMBO_MULTIPLIER);
  return letters * 10 * multiplier;
}

export function tryFuse(game) {
  const [firstId, secondId] = game.selected;
  const first = game.tiles.find((t) => t.id === firstId);
  const second = game.tiles.find((t) => t.id === secondId);
  game.selected = [];
  if (!first || !second) return;
  const word = fuseWord(DICTIONARY, first.text, second.text);
  if (!word) {
    game.combo = 0;
    game.timer = Math.max(0, game.timer - FIZZLE_PENALTY_SECONDS);
    game.message = `Fizzle! ${first.text} + ${second.text} is not a word. −${FIZZLE_PENALTY_SECONDS}s`;
    game.messageKind = 'bad';
    game.shake = 1;
    game.events.push('fizzle');
    if (game.timer <= 0) endGame(game);
    return;
  }
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  let points = pointsFor(word, game.combo);
  const clued = game.clue !== null && game.clue.word === word;
  if (clued) {
    points += CLUE_BONUS;
    game.clue = null;
  }
  game.score += points;
  game.tiles = game.tiles.filter((t) => t.id !== firstId && t.id !== secondId);
  game.forged.unshift({ word: word.a + word.b, points, combo: game.combo });
  game.forgedThisLevel += 1;
  game.wordsForgedTotal += 1;
  game.timer = Math.min(LEVEL_SECONDS, game.timer + TIME_BONUS_PER_FUSE);
  const mult = Math.min(game.combo, MAX_COMBO_MULTIPLIER);
  game.message = `✦ ${word.a + word.b} forged! +${points}${mult > 1 ? ` (×${mult} combo)` : ''}${clued ? ` — clue bonus +${CLUE_BONUS}!` : ''}`;
  game.messageKind = 'good';
  game.events.push('fuse');
  if (game.forgedThisLevel >= game.targetCount) {
    levelComplete(game);
    return;
  }
  redealIfStuck(game);
}

function levelComplete(game) {
  game.levelBonus = Math.ceil(game.timer) * 10;
  game.score += game.levelBonus;
  game.hintsLeft = Math.min(HINTS_PER_GAME, game.hintsLeft + 1);
  game.screen = SCREEN_LEVEL;
  game.events.push('level');
}

export function nextLevel(game) {
  game.level += 1;
  startLevel(game);
  game.screen = SCREEN_PLAY;
}

export function useHint(game) {
  if (game.screen !== SCREEN_PLAY || game.hintsLeft <= 0) return false;
  const remaining = game.targets.filter((w) => !game.forged.some((f) => f.word === w.a + w.b));
  if (remaining.length === 0) return false;
  const word = sample(remaining, game.rand, 1)[0];
  game.hintsLeft -= 1;
  game.clue = { word, text: word.clue };
  game.message = `Clue revealed — forge the word it describes for +${CLUE_BONUS} bonus!`;
  game.messageKind = 'info';
  return true;
}

export function shuffleTiles(game) {
  if (game.screen !== SCREEN_PLAY) return;
  game.tiles = shuffled(game.tiles, game.rand);
  game.selected = [];
  game.message = 'Tiles shuffled.';
  game.messageKind = 'info';
}

export function endGame(game) {
  game.timer = 0;
  game.screen = SCREEN_OVER;
  game.events.push('over');
}

/** Advance the clock by `dt` seconds; returns true while play continues. */
export function tick(game, dt) {
  if (game.screen !== SCREEN_PLAY) return;
  game.timer -= dt;
  if (game.timer <= 0) endGame(game);
  else if (game.timer <= 10 && Math.ceil(game.timer) !== Math.ceil(game.timer + dt)) game.events.push('tick');
}

export function takeEvents(game) {
  const events = game.events;
  game.events = [];
  return events;
}

/** The first two tiles that fuse into a real word, or null. */
export function firstFuseablePair(game) {
  const tiles = game.tiles;
  for (let i = 0; i < tiles.length; i += 1) {
    for (let j = i + 1; j < tiles.length; j += 1) {
      if (fuseWord(DICTIONARY, tiles[i].text, tiles[j].text)) return [tiles[i], tiles[j]];
    }
  }
  return null;
}

/** The level progress as a fraction, for the progress bar. */
export function levelProgress(game) {
  return game.targetCount === 0 ? 0 : game.forgedThisLevel / game.targetCount;
}
