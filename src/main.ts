import './styles/main.css';
import { AudioEngine } from './engine/AudioEngine';
import { GameEngine } from './engine/GameEngine';
import { GameState } from './state/GameState';
import { HudController } from './ui/HudController';

function bootstrap(): void {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  if (!canvas) {
    throw new Error('Missing #game-canvas element');
  }

  const state = new GameState();
  const hasLoadedSave = state.loadFromStorage();

  const audio = new AudioEngine();
  audio.setMuted(state.muted);

  let hud!: HudController;

  const engine = new GameEngine(
    canvas,
    state,
    audio,
    (locked) => {
      hud?.onPointerLockChange(locked);
      if (!locked) {
        state.saveToStorage(engine.exportAllCellCounts());
      }
    },
    (prompt) => {
      hud?.setInteractPrompt(prompt);
    }
  );

  hud = new HudController(state, engine, audio, hasLoadedSave);

  // Autosave every 15 seconds
  window.setInterval(() => {
    state.saveToStorage(engine.exportAllCellCounts());
  }, 15000);

  // Save on tab close
  window.addEventListener('beforeunload', () => {
    state.saveToStorage(engine.exportAllCellCounts());
  });

  // Main animation loop
  let lastTime = performance.now();
  let hudRateTimer = 0;

  const tick = (now: number) => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    engine.update(dt);

    hudRateTimer += dt;
    if (hudRateTimer >= 0.5) {
      hudRateTimer = 0;
      hud.refreshHud();
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

bootstrap();
