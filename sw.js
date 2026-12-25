const CACHE_VERSION = 'nikan-run-v41';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/styles.css',
  './src/config.js',
  './src/game.js',
  './src/core/constants.js',
  './src/core/state.js',
  './src/core/animations.js',
  './src/core/physics.js',
  './src/core/loop.js',
  './src/data/save.js',
  './src/systems/audio.js',
  './src/systems/chaser.js',
  './src/systems/obstacles.js',
  './src/systems/collectibles.js',
  './src/world/scene.js',
  './src/ui/overlays.js',
  './assets/nikan_run.glb',
  './assets/nikan_walk.glb',
  './assets/nikan_jump.glb',
  './assets/nikan_slide.glb',
  './assets/nikan_dance.glb',
  './assets/reyhaneh_run.glb',
  './assets/reyhaneh_walk.glb',
  './assets/reyhaneh_jump.glb',
  './assets/reyhaneh_slide.glb',
  './assets/reyhaneh_dance.glb',
  './assets/fereshteh_run.glb',
  './assets/fereshteh_walk.glb',
  './assets/fereshteh_jump.glb',
  './assets/fereshteh_dance.glb',
  './assets/yaser_run.glb',
  './assets/yaser_walk.glb',
  './assets/yaser_jump.glb',
  './assets/yaser_slide.glb',
  './assets/yaser_dance.glb',
  './assets/amin_run.glb',
  './assets/amin_walk.glb',
  './assets/amin_jump.glb',
  './assets/amin_slide.glb',
  './assets/amin_dance.glb',
  './assets/chaser_model.glb',
  './assets/chaser_run.glb',
  './assets/prop_tram.glb',
  './assets/prop_barrier.glb',
  './assets/prop_teddy_coin.glb',
  './assets/prop_jeep.glb',
  './assets/prop_tree.glb',
  './vendor/three/three.module.js',
  './vendor/three/addons/loaders/GLTFLoader.js',
  './vendor/three/addons/loaders/DRACOLoader.js',
  './vendor/three/addons/controls/OrbitControls.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js',
  './vendor/three/addons/environments/RoomEnvironment.js',
  './vendor/draco/draco_decoder.js',
  './vendor/draco/draco_decoder.wasm',
  './vendor/draco/draco_wasm_wrapper.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) =>
          fetch(url, { cache: 'reload' }).then((res) => {
            if (res.ok) return cache.put(url, res);
          })
        )
      );
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_VERSION)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, clone));
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('Offline', { status: 503 });
      });
    })
  );
});
