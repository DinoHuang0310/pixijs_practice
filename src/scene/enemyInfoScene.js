import { Container, Graphics } from 'pixi.js';
import { getApp, getGameStatus } from '../game'
import useKeyboard from '../composables/useKeyboard'
import { getScaleByPercentage } from '../composables/useMath'

const enemyInfoScene = (enemy) => {
  const app = getApp()
  const gameStatus = getGameStatus()
  const { isPause, togglePause } = gameStatus
  if (!isPause) togglePause();
  
  let container = new Container();
  const bg = new Graphics()
    .rect(0, 0, app.screen.width, app.screen.height)
    .fill({ color: 'black', alpha: 0.7 });
  
  enemy.scale.set(getScaleByPercentage(enemy, 0.05));
  enemy.x = app.screen.width / 2
  enemy.y = app.screen.height / 2
  enemy.anchor.set(0.5)

  container.addChild(bg)
  container.addChild(enemy)
  app.stage.addChild(container);

  const confirm = useKeyboard(32)
  confirm.press = function() {
    container.destroy({ children: true })
    container = null

    confirm.unbind()

    togglePause()
  };
}

export default enemyInfoScene