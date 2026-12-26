const CACHE_VERSION = 'nikan-run-325a4d86be';

// <AUTO-ASSETS-START>
const CORE_ASSETS = [
  './',
  './assets/amin_dance.glb',
  './assets/amin_jump.glb',
  './assets/amin_run.glb',
  './assets/amin_slide.glb',
  './assets/amin_walk.glb',
  './assets/chaser_model.glb',
  './assets/chaser_run.glb',
  './assets/fereshteh_dance.glb',
  './assets/fereshteh_jump.glb',
  './assets/fereshteh_run.glb',
  './assets/fereshteh_walk.glb',
  './assets/legend_run.glb',
  './assets/legend_walk.glb',
  './assets/mostafa_s1_walk.glb',
  './assets/mostafa_s2_walk.glb',
  './assets/nikan_dance.glb',
  './assets/nikan_jump.glb',
  './assets/nikan_run.glb',
  './assets/nikan_slide.glb',
  './assets/nikan_walk.glb',
  './assets/nikan3_walk.glb',
  './assets/portraits/amin.webp',
  './assets/portraits/fereshteh.webp',
  './assets/portraits/legend.webp',
  './assets/portraits/mostafa_1.webp',
  './assets/portraits/mostafa_2.webp',
  './assets/portraits/nikan_1.webp',
  './assets/portraits/nikan_2.webp',
  './assets/portraits/reyhaneh.webp',
  './assets/portraits/yaser.webp',
  './assets/prop_barrier.glb',
  './assets/prop_jeep.glb',
  './assets/prop_teddy_coin.glb',
  './assets/prop_tram.glb',
  './assets/prop_tree.glb',
  './assets/reyhaneh_dance.glb',
  './assets/reyhaneh_jump.glb',
  './assets/reyhaneh_run.glb',
  './assets/reyhaneh_slide.glb',
  './assets/reyhaneh_walk.glb',
  './assets/shared_dive.glb',
  './assets/shared_hit.glb',
  './assets/shared_hurdle.glb',
  './assets/shared_idle.glb',
  './assets/shared_jump.glb',
  './assets/shared_knockdown.glb',
  './assets/shared_run.glb',
  './assets/shared_slide_roll.glb',
  './assets/shared_slide.glb',
  './assets/yaser_dance.glb',
  './assets/yaser_jump.glb',
  './assets/yaser_run.glb',
  './assets/yaser_slide.glb',
  './assets/yaser_walk.glb',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './index.html',
  './manifest.webmanifest',
  './src/config.js',
  './src/core/anim-select.js',
  './src/core/animations.js',
  './src/core/constants.js',
  './src/core/loop.js',
  './src/core/physics.js',
  './src/core/poses.js',
  './src/core/scoring.js',
  './src/core/state.js',
  './src/data/save.js',
  './src/game.js',
  './src/styles.css',
  './src/systems/audio-math.js',
  './src/systems/audio.js',
  './src/systems/chaser.js',
  './src/systems/collectibles.js',
  './src/systems/music.js',
  './src/systems/obstacles.js',
  './src/systems/sfx-buffers.js',
  './src/systems/spawn.js',
  './src/ui/overlays.js',
  './src/world/particles.js',
  './src/world/postfx.js',
  './src/world/scene.js',
  './src/world/shaders.js',
  './vendor/draco/draco_decoder.js',
  './vendor/draco/draco_decoder.wasm',
  './vendor/draco/draco_wasm_wrapper.js',
  './vendor/three/addons/controls/OrbitControls.js',
  './vendor/three/addons/environments/RoomEnvironment.js',
  './vendor/three/addons/loaders/DRACOLoader.js',
  './vendor/three/addons/loaders/GLTFLoader.js',
  './vendor/three/addons/utils/BufferGeometryUtils.js',
  './vendor/three/three.module.js',
];
// <AUTO-ASSETS-END>

function isIndexOrNavigation(req, url) {
  return (
    req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/nikan-runner/')
  );
}

function isImmutableBinary(url) {
  return (
    url.pathname.includes('/assets/') && url.pathname.endsWith('.glb')
  ) || (
    url.pathname.includes('/vendor/') || url.pathname.includes('/icons/')
  );
}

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

  // 1) index.html & navigations -> network-first (always fetch latest shell, fallback offline)
  if (isIndexOrNavigation(req, url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  // 2) assets/*.glb, vendor/**, icons/** -> cache-first inside versioned cache
  if (isImmutableBinary(url)) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put(req, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // 3) src/*.js, src/*.css, manifest -> stale-while-revalidate (instant offline + fresh update)
  event.respondWith(
    caches.open(CACHE_VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached || new Response('Offline', { status: 503 }));
        return cached || network;
      })
    )
  );
});
