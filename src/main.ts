import './engine/fonts';
import './styles/tokens.css';
import './styles/hub.css';
import './styles/game-shell.css';

import { initNativeShell } from './engine/native';
import type { GameMeta, GameModule } from './engine/types';
import { launchGameShell } from './ui/gameShell';
import { mountHub } from './ui/hub';

type GameLoader = () => Promise<GameModule>;

const GAME_LOADERS: Record<string, GameLoader> = {
  'jetpack-joyride': async () => (await import('./games/jetpackJoyride')).jetpackJoyrideGame,
  'flappy-bird': async () => (await import('./games/flappyBird')).flappyBirdGame,
  'fruit-ninja': async () => (await import('./games/fruitNinja')).fruitNinjaGame,
  'angry-birds': async () => (await import('./games/angryBirds')).angryBirdsGame,
  pacman: async () => (await import('./games/pacman')).pacmanGame,
  vector: async () => (await import('./games/vector')).vectorGame,
  'head-soccer': async () => (await import('./games/headSoccer')).headSoccerGame,
  'paper-toss': async () => (await import('./games/paperToss')).paperTossGame,
  'icy-tower': async () => (await import('./games/icyTower')).icyTowerGame,
  'chicken-invaders': async () => (await import('./games/chickenInvaders')).chickenInvadersGame,
  'digging-jim': async () => (await import('./games/diggingJim')).diggingJimGame,
  'temple-run': async () => (await import('./games/templeRun')).templeRunGame,
  'hamster-ball': async () => (await import('./games/hamsterBall')).hamsterBallGame,
  'snail-mail': async () => (await import('./games/snailMail')).snailMailGame,
  varmintz: async () => (await import('./games/varmintz')).varmintzGame,
  zuma: async () => (await import('./games/zuma')).zumaGame,
  'raft-wars': async () => (await import('./games/raftWars')).raftWarsGame,
  'cut-the-rope-3d': async () => (await import('./games3d/cutTheRope')).cutTheRope3DGame,
  'feeding-frenzy-3d': async () => (await import('./games3d/feedingFrenzy')).feedingFrenzy3DGame,
  'fancy-pants-3d': async () => (await import('./games3d/fancyPants')).fancyPants3DGame,
  'wheres-my-water-3d': async () => (await import('./games3d/wheresMyWater')).wheresMyWater3DGame,
  'shadow-fight-2-3d': async () => (await import('./games3d/shadowFight2')).shadowFight23DGame,
};

function bootstrap(): void {
  const root = document.getElementById('app');
  if (!root) return;

  void initNativeShell();

  let activeExit: (() => void) | null = null;
  let hubHandle: ReturnType<typeof mountHub> | null = null;
  let launching = false;

  const openHub = (): void => {
    if (activeExit) {
      activeExit();
      activeExit = null;
    }
    if (!hubHandle) {
      hubHandle = mountHub({
        root,
        onLaunchGame: (g) => {
          void openGame(g);
        },
      });
    } else {
      hubHandle.refresh();
    }
  };

  const openGame = async (game: GameMeta): Promise<void> => {
    if (launching) return;
    const loader = GAME_LOADERS[game.id];
    if (!loader) return;
    launching = true;
    try {
      const mod = await loader();
      if (hubHandle) {
        hubHandle.destroy();
        hubHandle = null;
      }
      activeExit = launchGameShell({
        root,
        game,
        module: mod,
        onExit: () => {
          activeExit = null;
          openHub();
        },
      });
    } finally {
      launching = false;
    }
  };

  openHub();
}

bootstrap();
