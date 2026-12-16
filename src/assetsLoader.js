import { Assets, Texture } from 'pixi.js';
let isLoaded = false;

// 儲存需要載入的文件
const loader = {
  alienTextures: undefined,
  planeFrames: [],
  explosionTextures: [],
    preload: async (onProgress) => {
      if (isLoaded) {
        onProgress?.(1);
        return;
      }
      console.log('doing preload')

      const eggHeadUrl = new URL('./assets/eggHead.png', import.meta.url).href;
      const skullyUrl = new URL('./assets/skully.png', import.meta.url).href;
      const helmlokUrl = new URL('./assets/helmlok.png', import.meta.url).href;
      const depthBlurMobyUrl = new URL('./assets/depth_blur_moby.png', import.meta.url).href;

      const assetUrls = [
        // 玩家
        './texture/fighter.json',
        // 敵人
        eggHeadUrl,
        skullyUrl,
        helmlokUrl,
        depthBlurMobyUrl,
        // 緩速敵人
        new URL('./assets/flowerTop.png', import.meta.url).href,
        // 獎勵敵人
        new URL('./assets/bunny.png', import.meta.url).href,
        new URL('./assets/ammo.png', import.meta.url).href,
        new URL('./assets/speed.png', import.meta.url).href,
        new URL('./assets/rapid_fire.png', import.meta.url).href,
        // 爆炸
        './texture/mc.json',
        // icon
        new URL('./assets/skills/aoe01.jpg', import.meta.url).href,
        new URL('./assets/skills/aoe02.jpg', import.meta.url).href,
      ];

      let loadedCount = 0;
      const total = assetUrls.length;
      const results = await Promise.all(
        assetUrls.map(async (url) => {
          const res = await Assets.load(url);
          loadedCount += 1;
          onProgress?.(loadedCount / total);
          return res;
        })
      );

      // Create an array of textures from the sprite sheet
      for (let i = 0; i < 30; i++) {
        const val = i < 10 ? `0${i}` : i;
        loader.planeFrames.push(Texture.from(`rollSequence00${val}.png`));
      }

      loader.alienTextures = [
        results[1],
        results[2],
        results[3],
        results[4],
      ];

      for (let i = 0; i < 26; i++) {
        const texture = Texture.from(`Explosion_Sequence_A ${i + 1}.png`);
        loader.explosionTextures.push(texture);
      }

      isLoaded = true;
    }
  }

export default loader;