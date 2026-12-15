import { Container, Graphics, Sprite, Text, TextStyle } from 'pixi.js';
import { getApp, getGameStatus } from '../game'
import { getScaleByPercentage } from '../composables/useMath'
import useKeyboard from '../composables/useKeyboard';
import { getPlayer } from '../modules/player/usePlayer'

const MAX_WEAPON_LEVEL = 5;
const MIN_FIRE_INTERVAL = 0.2;
const FIRE_INTERVAL_STEP = 0.1;

const selectBuffScene = () => {
  const app = getApp()
  const gameStatus = getGameStatus()
  const { isPause, togglePause } = gameStatus
  if (!isPause) togglePause();

  const { status } = getPlayer();
  const { width, height } = app.screen;
  const centerX = width / 2;
  const centerY = height / 2;

  let container = new Container();
  const bg = new Graphics()
    .rect(0, 0, width, height)
    .fill({ color: 'black', alpha: 0.7 });

  const buffConfigs = [];
  if (status.weaponLevel < MAX_WEAPON_LEVEL) {
    buffConfigs.push({
      textureUrl: new URL('../assets/ammo.png', import.meta.url).href,
      label: '發射子彈數+1',
      apply: () => status.setWeaponLevel(),
    });
  }
  buffConfigs.push({
    textureUrl: new URL('../assets/speed.png', import.meta.url).href,
    label: '移動速度+1',
    apply: () => {
      status.moveSpeed += 3;
    },
  });
  if (status.fireInterval > MIN_FIRE_INTERVAL) {
    buffConfigs.push({
      textureUrl: new URL('../assets/rapid_fire.png', import.meta.url).href,
      label: '射擊速度+1',
      apply: () => {
        status.fireInterval = Math.max(
          MIN_FIRE_INTERVAL,
          Math.round((status.fireInterval - FIRE_INTERVAL_STEP) * 10) / 10
        );
      },
    });
  }

  const labelStyle = new TextStyle({
    fontFamily: 'Arial',
    fontSize: Math.max(14, Math.round(width * 0.016)),
    fontWeight: 'bold',
    fill: 0xffffff,
    align: 'center',
  });

  const items = buffConfigs.map((config, index) => {
    const icon = Sprite.from(config.textureUrl);
    icon.scale.set(getScaleByPercentage(icon, 0.08));
    icon.x = centerX + (index - (buffConfigs.length - 1) / 2) * (icon.width * 2 + 20);
    icon.y = centerY;
    icon.anchor.set(0.5);

    const text = new Text({
      text: config.label,
      style: labelStyle,
    });
    text.anchor.set(0.5, 0);
    text.x = icon.x;
    text.y = icon.y + icon.height / 2 + 20;

    return { icon, text, apply: config.apply };
  });

  let active = 0;
  const selector = new Graphics();
  updateSelector();

  container.addChild(bg);
  items.forEach(({ icon, text }) => {
    container.addChild(icon);
    container.addChild(text);
  });
  container.addChild(selector);
  app.stage.addChild(container);

  const left = useKeyboard(65)
  left.press = function () {
    active = Math.max(0, active - 1);
    updateSelector();
  };
  const right = useKeyboard(68)
  right.press = function () {
    active = Math.min(items.length - 1, active + 1);
    updateSelector();
  };
  const confirm = useKeyboard(32)
  confirm.press = function () {
    container.destroy({ children: true })
    container = null

    left.unbind()
    right.unbind()
    confirm.unbind()

    items[active].apply();

    togglePause()
  };

  function updateSelector() {
    selector.clear();
    const targetIcon = items[active].icon;
    selector.rect(targetIcon.x, targetIcon.y, targetIcon.height, targetIcon.height);
    selector.stroke({ width: 3, color: 0xffffff });

    const selectorBounds = selector.getLocalBounds();
    selector.pivot.set(selectorBounds.width / 2, selectorBounds.height / 2);

    items.forEach((item, index) => {
      item.text.alpha = index === active ? 1 : 0.6;
    });
  }
}

export default selectBuffScene