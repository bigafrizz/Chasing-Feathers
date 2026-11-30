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

  const engine = new GameEngine(canvas, state, audio, {
    onLockChange: (locked) => {
      hud?.onPointerLockChange(locked);
      if (!locked) {
        state.saveToStorage(engine.exportAllCellCounts());
      }
    },
    onPromptChange: (prompt) => {
      hud?.setInteractPrompt(prompt);
    },
    onPAAlert: (msg) => {
      hud?.showPA(msg);
    },
    onOshaUpdate: (snap) => {
      hud?.updateOshaAuditBanner(snap);
    },
  });

  hud = new HudController(state, engine, audio, hasLoadedSave);

  window.setInterval(() => {
    state.saveToStorage(engine.exportAllCellCounts());
  }, 15000);

  window.addEventListener('beforeunload', () => {
    state.saveToStorage(engine.exportAllCellCounts());
  });

  let lastTime = performance.now();
  let hudRateTimer = 0;

  const tick = (now: number) => {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    engine.update(dt);

    hudRateTimer += dt;
    if (hudRateTimer >= 0.4) {
      hudRateTimer = 0;
      hud.refreshHud();
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

bootstrap();
