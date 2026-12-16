import { Howl } from 'howler';

const sounds = {};

const loadSound = (name, src, volume = 1.0, options = {}) => {
  return new Promise((resolve, reject) => {
    const sound = new Howl({
      src: [src],
      volume,
      ...options,
      onload: () => resolve(),
      onloaderror: (id, error) => reject(error),
    });
    sounds[name] = sound;
  });
};

  const preload = async (onProgress) => {
    const soundConfigs = [
      ['bgm', './sound/background.mp3', 0.4, { loop: true }],
      ['shoot', './sound/mixkit-short-laser-gun-shot-1670.wav', 0.5],
      ['thunder', './sound/mixkit-screechy-electified-item-3213.wav', 0.8],
      ['sonicBoom', './sound/mixkit-arcade-game-explosion-2759.wav', 0.8],
      ['getPoint', './sound/mixkit-player-jumping-in-a-video-game-2043.wav', 0.5],
      ['gameover', './sound/mixkit-arcade-game-over-3068.wav', 0.8],
      ['gamestart', './sound/mixkit-winning-a-coin-video-game-2069.wav', 0.8],
    ];

    let loadedCount = 0;
    const total = soundConfigs.length;

    await Promise.all(
      soundConfigs.map(([name, src, volume, options]) =>
        loadSound(name, src, volume, options).then(() => {
          loadedCount += 1;
          onProgress?.(loadedCount / total);
        })
      )
    );
  };

  const playSound = (name) => {
    if (sounds[name]) {
      if (sounds[name].loop() && sounds[name].playing()) return;
      sounds[name].play();
    } else {
      console.warn(`Sound "${name}" not loaded`);
    }
  };

  const stopSound = (name) => {
    if (sounds[name]) {
      sounds[name].stop();
    } else {
      console.warn(`Sound "${name}" not loaded`);
    }
  };

  const pauseSound = (name) => {
    if (sounds[name]) {
      sounds[name].pause();
    } else {
      console.warn(`Sound "${name}" not loaded`);
    }
  };

  export default {
    play: playSound,
    stop: stopSound,
    pause: pauseSound,
    preload,
  };