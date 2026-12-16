import { Container, FillGradient, Graphics, Particle, ParticleContainer, Rectangle } from 'pixi.js';
import { getApp, getGameStatus } from '../../game';

const STAR_COLORS = [0xd8e2ff, 0xe8ecff, 0xc4d4ff, 0xf0e8d8, 0xd0e8f8];

const STAR_LAYERS = [
  // 遠景細小星塵
  {
    count: 75,
    minScale: 0.16,
    maxScale: 0.3,
    minSpeed: 0.012,
    maxSpeed: 0.022,
    minAlpha: 0.1,
    maxAlpha: 0.24,
    twinkleAmp: 0.03,
  },
  // 中景星星
  {
    count: 35,
    minScale: 0.3,
    maxScale: 0.5,
    minSpeed: 0.028,
    maxSpeed: 0.045,
    minAlpha: 0.18,
    maxAlpha: 0.34,
    twinkleAmp: 0.05,
  },
  // 近景較大星點（保持低亮度避免干擾子彈與敵人）
  {
    count: 14,
    minScale: 0.5,
    maxScale: 0.78,
    minSpeed: 0.055,
    maxSpeed: 0.08,
    minAlpha: 0.25,
    maxAlpha: 0.42,
    twinkleAmp: 0.07,
  },
];

const randomRange = (min, max) => min + Math.random() * (max - min);

const createStarTexture = (app) => {
  const starGraphic = new Graphics()
    .circle(8, 8, 8)
    .fill({ color: 0xffffff, alpha: 0.12 })
    .circle(8, 8, 5)
    .fill({ color: 0xffffff, alpha: 0.35 })
    .circle(8, 8, 2.2)
    .fill({ color: 0xffffff, alpha: 0.9 });

  const texture = app.renderer.generateTexture({
    target: starGraphic,
    frame: new Rectangle(0, 0, 16, 16),
  });
  starGraphic.destroy();
  return texture;
};

export const createSpaceBackground = () => {
  const app = getApp();
  const gameStatus = getGameStatus();
  const { width, height } = app.screen;

  const container = new Container();
  container.label = 'spaceBackground';
  container.zIndex = -1000;

  // 深黑宇宙底色（帶極微弱的垂直深色層次）
  const spaceGradient = new FillGradient({
    type: 'linear',
    start: { x: 0, y: 0 },
    end: { x: 0, y: 1 },
    colorStops: [
      { offset: 0, color: 0x020308 },
      { offset: 0.5, color: 0x070912 },
      { offset: 1, color: 0x03040a },
    ],
  });
  const backdrop = new Graphics()
    .rect(0, 0, width, height)
    .fill(spaceGradient);
  container.addChild(backdrop);

  // 使用單一柔和星點貼圖與 ParticleContainer 批次繪製
  const starTexture = createStarTexture(app);
  const starContainer = new ParticleContainer({
    texture: starTexture,
    boundsArea: new Rectangle(0, 0, width, height),
    dynamicProperties: {
      position: true,
      color: true,
    },
  });

  const stars = [];
  const particles = [];

  for (const layer of STAR_LAYERS) {
    for (let i = 0; i < layer.count; i++) {
      const scale = randomRange(layer.minScale, layer.maxScale);
      const baseAlpha = randomRange(layer.minAlpha, layer.maxAlpha);
      const tint = STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)];

      const particle = new Particle({
        texture: starTexture,
        x: Math.random() * width,
        y: Math.random() * height,
        anchorX: 0.5,
        anchorY: 0.5,
        scaleX: scale,
        scaleY: scale,
        tint,
        alpha: baseAlpha,
      });

      particles.push(particle);
      stars.push({
        particle,
        speedY: height * randomRange(layer.minSpeed, layer.maxSpeed),
        driftX: height * randomRange(-0.004, 0.004),
        baseAlpha,
        twinkleAmp: layer.twinkleAmp,
        twinkleSpeed: randomRange(0.6, 1.8),
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  starContainer.addParticle(...particles);
  container.addChild(starContainer);
  app.stage.addChild(container);

  const margin = 10;
  const update = ({ deltaTime }) => {
    if (gameStatus.isPause) return;

    const deltaSec = deltaTime / 60;
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const { particle } = star;

      particle.y += star.speedY * deltaSec;
      particle.x += star.driftX * deltaSec;

      if (particle.y > height + margin) {
        particle.y = -margin;
        particle.x = Math.random() * width;
      }
      if (particle.x < -margin) {
        particle.x = width + margin;
      } else if (particle.x > width + margin) {
        particle.x = -margin;
      }

      star.phase += star.twinkleSpeed * deltaSec;
      particle.alpha = Math.max(
        0.05,
        star.baseAlpha + Math.sin(star.phase) * star.twinkleAmp
      );
    }
  };

  app.ticker.add(update);

  return {
    container,
    destroy: () => {
      app.ticker.remove(update);
      spaceGradient.destroy();
      container.destroy({ children: true, context: true });
      starTexture.destroy(true);
    },
  };
};
