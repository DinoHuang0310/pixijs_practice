import { Container, FillGradient, Graphics, Text, TextStyle } from 'pixi.js';
import { getApp } from '../game';

const loadingScene = () => {
  const app = getApp();
  const { width, height } = app.screen;
  const centerX = width / 2;
  const centerY = height / 2;

  const container = new Container();
  container.label = 'loadingScene';

  const bg = new Graphics()
    .rect(0, 0, width, height)
    .fill({ color: 0x04050a, alpha: 0.75 });

  const titleStyle = new TextStyle({
    fontFamily: 'Arial',
    fontSize: Math.max(20, Math.round(width * 0.026)),
    fontStyle: 'italic',
    fontWeight: 'bold',
    fill: 0xffffff,
    letterSpacing: 4,
  });
  const titleText = new Text({
    text: 'LOADING...',
    style: titleStyle,
  });
  titleText.anchor.set(0.5);
  titleText.x = centerX;
  titleText.y = centerY - 38;

  // 橫條進度條外框
  const barWidth = Math.min(Math.round(width * 0.45), 420);
  const barHeight = Math.max(14, Math.round(height * 0.024));
  const barRadius = barHeight / 2;
  const barX = centerX - barWidth / 2;
  const barY = centerY;
  const padding = 3;
  const innerWidth = barWidth - padding * 2;
  const innerHeight = barHeight - padding * 2;
  const innerRadius = innerHeight / 2;

  const barTrack = new Graphics()
    .roundRect(barX, barY, barWidth, barHeight, barRadius)
    .fill({ color: 0x141926, alpha: 0.9 })
    .stroke({ width: 2, color: 0x3b4d70, alpha: 0.9 });

  // 進度填充條（使用圓角遮罩 + scale.x，避免每幀重繪幾何）
  const fillGradient = new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 1, y: 0 },
    colorStops: [
      { offset: 0, color: 0x38bdf8 },
      { offset: 1, color: 0x818cf8 },
    ],
  });
  const barFill = new Graphics()
    .rect(0, 0, innerWidth, innerHeight)
    .fill(fillGradient);
  barFill.position.set(barX + padding, barY + padding);
  barFill.scale.x = 0;

  const barMask = new Graphics()
    .roundRect(barX + padding, barY + padding, innerWidth, innerHeight, innerRadius)
    .fill(0xffffff);
  barFill.mask = barMask;

  const percentStyle = new TextStyle({
    fontFamily: 'Arial',
    fontSize: Math.max(14, Math.round(width * 0.015)),
    fill: 0xcbd5e1,
  });
  const percentText = new Text({
    text: '0%',
    style: percentStyle,
  });
  percentText.anchor.set(0.5, 0);
  percentText.x = centerX;
  percentText.y = barY + barHeight + 14;

  container.addChild(bg, titleText, barTrack, barMask, barFill, percentText);
  app.stage.addChild(container);

  let targetProgress = 0;
  let displayedProgress = 0;
  let lastPercent = 0;
  let finishResolver = null;
  let holdElapsed = 0;
  let isDestroyed = false;

  const destroy = () => {
    if (isDestroyed) return;
    isDestroyed = true;
    app.ticker.remove(update);
    barFill.mask = null;
    fillGradient.destroy();
    container.destroy({ children: true, context: true });
  };

  const update = ({ deltaTime }) => {
    const step = Math.min(1, 0.22 * deltaTime);
    displayedProgress += (targetProgress - displayedProgress) * step;
    if (targetProgress - displayedProgress < 0.005) {
      displayedProgress = targetProgress;
    }

    barFill.scale.x = displayedProgress;

    const percent = Math.round(displayedProgress * 100);
    if (percent !== lastPercent) {
      lastPercent = percent;
      percentText.text = `${percent}%`;
    }

    if (finishResolver && displayedProgress >= 1) {
      holdElapsed += deltaTime / 60;
      if (holdElapsed >= 0.12) {
        const resolve = finishResolver;
        finishResolver = null;
        destroy();
        resolve();
      }
    }
  };

  app.ticker.add(update);

  return {
    setProgress: (value) => {
      targetProgress = Math.max(targetProgress, Math.min(1, value));
    },
    finish: () => {
      targetProgress = 1;
      return new Promise((resolve) => {
        finishResolver = resolve;
      });
    },
    destroy,
  };
};

export default loadingScene;
