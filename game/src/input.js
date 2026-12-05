// Input: mouse clicks on tiles and buttons, plus the keyboard.
// Arrows move the focus between tiles, Enter or Space selects the focused
// tile, Esc clears a selection, H asks for a clue, S shuffles, P pauses,
// M mutes. On the title and end screens, Enter or Space starts a new game.
import {
  SCREEN_LEVEL,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  clearSelection,
  nextLevel,
  selectTile,
  shuffleTiles,
  startGame,
  useHint,
} from './game.js';

export const ACTION_START = 1;
export const ACTION_NEXT_LEVEL = 2;
export const ACTION_PAUSE = 4;
export const ACTION_HINT = 8;
export const ACTION_SHUFFLE = 16;
export const ACTION_MUTE = 32;

export function createInput(game, sound, onAction) {
  let actions = 0;

  function queue(action) {
    actions |= action;
  }

  function focusTile(delta) {
    if (game.tiles.length === 0) return;
    game.focus = (game.focus + delta + game.tiles.length) % game.tiles.length;
    onAction('render');
  }

  function selectFocused() {
    const tile = game.tiles[game.focus];
    if (tile) {
      selectTile(game, tile.id);
      onAction('render');
    }
  }

  function handleKey(event) {
    const key = event.key;
    if (key === 'm' || key === 'M') {
      queue(ACTION_MUTE);
      onAction('action');
      return;
    }
    if (game.screen === SCREEN_TITLE || game.screen === SCREEN_OVER) {
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        queue(ACTION_START);
        onAction('action');
      }
      return;
    }
    if (game.screen === SCREEN_LEVEL) {
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        queue(ACTION_NEXT_LEVEL);
        onAction('action');
      }
      return;
    }
    if (key === 'p' || key === 'P') {
      if (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSED) {
        queue(ACTION_PAUSE);
        onAction('action');
      }
      return;
    }
    if (key === 'Escape') {
      // Esc first clears a half-made selection, then pauses.
      if (game.screen === SCREEN_PLAY && game.selected.length > 0) {
        clearSelection(game);
        onAction('render');
      } else if (game.screen === SCREEN_PLAY || game.screen === SCREEN_PAUSED) {
        queue(ACTION_PAUSE);
        onAction('action');
      }
      return;
    }
    if (game.screen !== SCREEN_PLAY) return;
    if (key === 'ArrowLeft') {
      event.preventDefault();
      focusTile(-1);
    } else if (key === 'ArrowRight') {
      event.preventDefault();
      focusTile(1);
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      focusTile(-4);
    } else if (key === 'ArrowDown') {
      event.preventDefault();
      focusTile(4);
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      selectFocused();
    } else if (key === 'h' || key === 'H') {
      queue(ACTION_HINT);
      onAction('action');
    } else if (key === 's' || key === 'S') {
      queue(ACTION_SHUFFLE);
      onAction('action');
    }
  }

  document.addEventListener('keydown', handleKey);

  document.getElementById('tiles').addEventListener('click', (event) => {
    const button = event.target.closest('[data-tile-id]');
    if (!button) return;
    sound.click();
    selectTile(game, Number(button.dataset.tileId));
    onAction('render');
  });

  document.getElementById('btn-start').addEventListener('click', () => {
    queue(ACTION_START);
    onAction('action');
  });
  document.getElementById('btn-again').addEventListener('click', () => {
    queue(ACTION_START);
    onAction('action');
  });
  document.getElementById('btn-next-level').addEventListener('click', () => {
    queue(ACTION_NEXT_LEVEL);
    onAction('action');
  });
  document.getElementById('btn-hint').addEventListener('click', () => {
    queue(ACTION_HINT);
    onAction('action');
  });
  document.getElementById('btn-shuffle').addEventListener('click', () => {
    queue(ACTION_SHUFFLE);
    onAction('action');
  });
  document.getElementById('btn-pause').addEventListener('click', () => {
    queue(ACTION_PAUSE);
    onAction('action');
  });
  document.getElementById('btn-resume').addEventListener('click', () => {
    queue(ACTION_PAUSE);
    onAction('action');
  });
  document.getElementById('btn-restart').addEventListener('click', () => {
    queue(ACTION_START);
    onAction('action');
  });
  document.getElementById('btn-mute').addEventListener('click', () => {
    queue(ACTION_MUTE);
    onAction('action');
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    // Exposed for the screenshot scenes: pick tiles straight from the state.
    selectTileByText(text) {
      const tile = game.tiles.find((t) => t.text === text);
      if (tile) selectTile(game, tile.id);
    },
  };
}

export { clearSelection, nextLevel, shuffleTiles, startGame, useHint };
