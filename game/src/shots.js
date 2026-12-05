// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh game with the URL's seed, so the frame is what a
// real game looks like and the same seed always gives the same frame:
//   start — the title screen with the how-to-play panel;
//   play  — mid-level, three words forged, a clue showing, the clock running;
//   end   — the game-over screen after a finished level.
import {
  SCREEN_LEVEL,
  SCREEN_OVER,
  SCREEN_PLAY,
  SCREEN_TITLE,
  endGame,
  firstFuseablePair,
  nextLevel,
  selectTile,
  startGame,
  useHint,
} from './game.js';

/** The staged best score the screenshots show. */
export const SHOT_BEST = 1240;

function fusePair(game, pair) {
  selectTile(game, pair[0].id);
  selectTile(game, pair[1].id);
}

function forgeSome(game, count) {
  for (let n = 0; n < count; n += 1) {
    const pair = firstFuseablePair(game);
    if (pair === null) break;
    fusePair(game, pair);
    if (game.screen !== SCREEN_PLAY) break;
  }
}

/**
 * Stage `name` on `game` and return the screen to show and the best score.
 * Any name other than play/end is the title screen.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    startGame(game);
    forgeSome(game, 3);
    useHint(game);
    game.timer = 62;
    return { screen: SCREEN_PLAY, best: SHOT_BEST };
  }
  if (name === 'end') {
    startGame(game);
    // Play level 1 out, then run the clock down: a finished game.
    for (let guard = 0; guard < 40 && game.screen === SCREEN_PLAY; guard += 1) {
      const pair = firstFuseablePair(game);
      if (pair === null) break;
      fusePair(game, pair);
    }
    if (game.screen === SCREEN_LEVEL) {
      // A cleared level, then a second level that runs out of time.
      nextLevel(game);
      game.timer = 0;
    }
    endGame(game);
    return { screen: SCREEN_OVER, best: SHOT_BEST };
  }
  game.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE, best: SHOT_BEST };
}
