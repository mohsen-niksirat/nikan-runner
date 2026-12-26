/* =========================================================================
   NIKAN RUN — Rigged Animations, Mixer Blending, Retargeting & Char Loader
   ========================================================================= */

import * as THREE from 'three';
import { CHARACTER_ROSTER, DANCES } from '../config.js';
import { save, getActiveChar, resolveCharSkin } from '../data/save.js';
import { rt } from './state.js';
import { sharedLoader, characterAnchor, ghostGroup, ghostBody, ghostHead } from '../world/scene.js';

export const SHARED_EXTRA_CLIPS = [
  // Compensate baked Hips yaw (hurdle -15.7..+3.4°, hit -58.5..-72.9°) and clamp baked sky/underground Y drift!
  {
    key: 'hurdle',
    url: './assets/shared_hurdle.glb',
    once: true,
    yawOffset: (8 * Math.PI) / 180,
    hipsYClamp: [0.6, 1.25],
  },
  { key: 'dive', url: './assets/shared_dive.glb', once: true, yawOffset: 0, hipsYClamp: [0.68, 0.88] },
  { key: 'hit', url: './assets/shared_hit.glb', once: true, yawOffset: (63 * Math.PI) / 180, hipsYClamp: [0.6, 1.05] },
  { key: 'knockdown', url: './assets/shared_knockdown.glb', once: true, yawOffset: 0, hipsYClamp: [0.11, 1.02] },
  { key: 'slide_roll', url: './assets/shared_slide_roll.glb', once: true, yawOffset: 0, hipsYClamp: [0.18, 0.98] },
  { key: 'slide', url: './assets/shared_slide.glb', once: true, yawOffset: 0, hipsYClamp: [0.22, 0.9] },
  {
    key: 'jump',
    url: './assets/shared_jump.glb',
    once: true,
    yawOffset: (9 * Math.PI) / 180,
    hipsYClamp: [0.45, 1.25],
  },
  { key: 'idle', url: './assets/shared_idle.glb', once: false, yawOffset: 0, hipsYClamp: [0.7, 1.0] },
];

export const animCtx = {
  characterModel: null,
  characterBaseY: 0,
  mixer: null,
  animActions: {},
  activeAction: null,
  isRigged: false,
  charLoadToken: 0,
  characterCache: new Map(),
  sharedDanceCache: new Map(),
  sharedExtraCache: new Map(),

  rivalModel: null,
  rivalMixer: null,
  rivalCharId: '',
  rivalLoading: false,
};

let uiHooks = {
  onRigStatus: () => {},
  onLoadingBar: () => {},
  onLoadingStatus: () => {},
  onLoadingDone: () => {},
  onToast: () => {},
};

export function setAnimationUIHooks(hooks) {
  uiHooks = { ...uiHooks, ...hooks };
}

function getCacheKey(ch) {
  return `${ch.id}:${ch.skinId || 'default'}`;
}

function getRestHipsPos(root) {
  let pos = null;
  if (!root) return null;
  root.traverse((obj) => {
    if (!pos && /^hips$/i.test(obj.name || '')) {
      pos = obj.position.clone();
    }
  });
  return pos;
}

export function filterClipForModel(clip, model) {
  const validNames = new Set();
  model.traverse((obj) => {
    if (obj.name) validNames.add(obj.name);
  });
  const kept = clip.tracks.filter((tr) => {
    const nodeName = tr.name.split('.')[0];
    return validNames.has(nodeName);
  });
  return new THREE.AnimationClip(clip.name, clip.duration, kept);
}

/**
 * Retargets an external clip cleanly to any character rig:
 *  - Drops non-Hips `.position` and all `.scale` tracks so child/adult rigs
 *    KEEP their own natural spine/neck/limb proportions (zero giraffe-neck stretching!).
 *  - Scales `Hips.position.y` from `sourceHipsY` -> target rest `Hips.y` so feet stay grounded.
 */
export function retargetClipForModel(clip, model, sourceHipsY = 0) {
  const clean = filterClipForModel(clip, model);
  const rest = model?.userData?.restHips || getRestHipsPos(model);
  const srcY = sourceHipsY > 0.05 ? sourceHipsY : 0;
  const yRatio = rest && rest.y > 0.05 && srcY > 0.05 ? Math.max(0.38, Math.min(1.75, rest.y / srcY)) : 1;

  const isNative = rest && srcY > 0.05 && Math.abs(rest.y - srcY) < 0.004;
  const kept = [];

  for (const track of clean.tracks) {
    const isHipsPos = track.name.endsWith('.position') && /^(hips|pelvis|root)\./i.test(track.name);
    if (!isNative && !isHipsPos && (track.name.endsWith('.position') || track.name.endsWith('.scale'))) {
      // Preserve the target character's own bone lengths and proportions!
      continue;
    }
    if (isHipsPos && rest && rest.y > 0.05) {
      const vals = track.values;
      for (let i = 0; i < vals.length; i += 3) {
        vals[i] = rest.x;
        vals[i + 1] = vals[i + 1] * yRatio;
        vals[i + 2] = rest.z;
      }
    }
    kept.push(track);
  }
  return new THREE.AnimationClip(clean.name, clean.duration, kept);
}

export function stripRootDrift(clip, yawOffsetRad = 0, hipsYClamp = null) {
  const qOffset =
    yawOffsetRad !== 0 ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawOffsetRad) : null;
  const qTmp = new THREE.Quaternion();

  clip.tracks.forEach((track) => {
    if (track.name.endsWith('.position') && /hips|pelvis|root/i.test(track.name)) {
      const vals = track.values;
      if (vals.length >= 3) {
        const baseX = vals[0];
        const baseZ = vals[2];
        for (let i = 0; i < vals.length; i += 3) {
          vals[i] = baseX;
          if (hipsYClamp) {
            vals[i + 1] = Math.max(hipsYClamp[0], Math.min(hipsYClamp[1], vals[i + 1]));
          }
          vals[i + 2] = baseZ;
        }
      }
    } else if (qOffset && track.name.endsWith('.quaternion') && /^hips\./i.test(track.name)) {
      const vals = track.values;
      for (let i = 0; i < vals.length; i += 4) {
        qTmp.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        qTmp.premultiply(qOffset).normalize();
        vals[i] = qTmp.x;
        vals[i + 1] = qTmp.y;
        vals[i + 2] = qTmp.z;
        vals[i + 3] = qTmp.w;
      }
    }
  });
  return clip;
}

function createAction(mixer, clip, once) {
  const action = mixer.clipAction(clip);
  action.enabled = false;
  if (once) {
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
  }
  return action;
}

export function playAnim(name, speed = 1, fade = 0.2) {
  if (!animCtx.isRigged || !animCtx.animActions[name]) return;
  const next = animCtx.animActions[name];
  if (animCtx.activeAction === next) {
    next.timeScale = speed;
    return;
  }
  if (animCtx.activeAction) animCtx.activeAction.fadeOut(fade);
  next.enabled = true;
  next.paused = false;
  next.timeScale = speed;
  next.reset().fadeIn(fade).play();
  animCtx.activeAction = next;
}

export function applySelectedDance(onReady) {
  const ch = getActiveChar();
  if (!animCtx.mixer || !animCtx.characterModel) return;
  if (ch.noDance) {
    if (animCtx.animActions.dance) {
      if (animCtx.activeAction === animCtx.animActions.dance) animCtx.activeAction = null;
      animCtx.animActions.dance.stop();
      delete animCtx.animActions.dance;
    }
    if (onReady) onReady();
    return;
  }
  const danceMeta = DANCES.find((d) => d.id === save.equippedDance) || DANCES[0];
  if (!danceMeta.url) {
    const cached = animCtx.characterCache.get(getCacheKey(ch));
    if (cached && cached.clips.dance) {
      animCtx.animActions.dance = createAction(animCtx.mixer, cached.clips.dance, false);
    }
    if (onReady) onReady();
    return;
  }
  const mountClip = (entry) => {
    if (!animCtx.mixer || !animCtx.characterModel || getActiveChar().noDance) return;
    const clean = retargetClipForModel(entry.clip.clone(), animCtx.characterModel, entry.sourceHipsY);
    if (animCtx.animActions.dance) {
      if (animCtx.activeAction === animCtx.animActions.dance) animCtx.activeAction = null;
      animCtx.animActions.dance.stop();
    }
    animCtx.animActions.dance = createAction(animCtx.mixer, clean, false);
    if (onReady) onReady();
  };
  if (animCtx.sharedDanceCache.has(danceMeta.id)) {
    mountClip(animCtx.sharedDanceCache.get(danceMeta.id));
  } else {
    sharedLoader.load(danceMeta.url, (g) => {
      if (g.animations && g.animations.length > 0) {
        const entry = {
          clip: stripRootDrift(g.animations[0].clone(), 0),
          sourceHipsY: getRestHipsPos(g.scene)?.y || 0,
        };
        animCtx.sharedDanceCache.set(danceMeta.id, entry);
        mountClip(entry);
      }
    });
  }
}

function normalizeCharacterModel(model, targetHeight) {
  model.userData.restHips = getRestHipsPos(model);
  model.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.001 ? targetHeight / size.y : 1;
  model.scale.setScalar(scale);
  model.updateMatrixWorld(true);
  const grounded = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  grounded.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= grounded.min.y;
}

export function ensureMissingClips(activeChar, entry, token) {
  const extraClips = [
    { key: 'run', url: activeChar.modelRun, once: false, yawOffset: 0, hipsYClamp: [0.4, 1.25] },
    { key: 'walk', url: activeChar.modelWalk, once: false, yawOffset: 0, hipsYClamp: null },
    {
      key: 'jump',
      url: activeChar.modelJump,
      once: true,
      yawOffset: ((activeChar.jumpYawOffsetDeg || 0) * Math.PI) / 180,
      hipsYClamp: [0.2, 1.25],
    },
    { key: 'slide', url: activeChar.modelSlide, once: true, yawOffset: 0, hipsYClamp: [0.22, 0.9] },
    ...(activeChar.noDance ? [] : [{ key: 'dance', url: activeChar.modelDance, once: false, yawOffset: 0 }]),
  ].filter((c) => !!c.url && !entry.clips[c.key]);

  if (extraClips.length === 0) return;

  extraClips.forEach((meta) => {
    sharedLoader.load(
      meta.url,
      (clipGltf) => {
        if (clipGltf.animations && clipGltf.animations.length > 0) {
          const srcHipsY = getRestHipsPos(clipGltf.scene)?.y || 0;
          const stripped = stripRootDrift(clipGltf.animations[0].clone(), meta.yawOffset || 0, meta.hipsYClamp || null);
          const retargeted = retargetClipForModel(stripped, entry.model, srcHipsY);
          entry.clips[meta.key] = retargeted;
          if (token === animCtx.charLoadToken && animCtx.mixer && !animCtx.animActions[meta.key]) {
            animCtx.animActions[meta.key] = createAction(animCtx.mixer, retargeted, meta.once);
            if (meta.key === 'walk' && rt.state === 'menu') {
              playAnim('walk', 1.08, 0.16);
            } else if (meta.key === 'run' && rt.state === 'playing') {
              playAnim('run', 1.0, 0.14);
            }
            uiHooks.onRigStatus(`${activeChar.name}: ${Object.keys(animCtx.animActions).length} انیمیشن (آماده ✓)`);
          }
        }
      },
      undefined,
      () => {}
    );
  });
}

export function mountSharedExtraClips(token, activeChar) {
  const bindClip = (meta, entry) => {
    if (token !== animCtx.charLoadToken || !animCtx.mixer || !animCtx.characterModel) return;
    if (animCtx.animActions[meta.key]) return;
    const clean = retargetClipForModel(entry.clip.clone(), animCtx.characterModel, entry.sourceHipsY);
    animCtx.animActions[meta.key] = createAction(animCtx.mixer, clean, meta.once);
    uiHooks.onRigStatus(`${activeChar.name}: ${Object.keys(animCtx.animActions).length} انیمیشن (آماده ✓)`);
  };

  for (const meta of SHARED_EXTRA_CLIPS) {
    if (animCtx.sharedExtraCache.has(meta.key)) {
      bindClip(meta, animCtx.sharedExtraCache.get(meta.key));
    } else {
      sharedLoader.load(
        meta.url,
        (g) => {
          if (g.animations && g.animations.length > 0) {
            const entry = {
              clip: stripRootDrift(g.animations[0].clone(), meta.yawOffset || 0, meta.hipsYClamp || null),
              sourceHipsY: getRestHipsPos(g.scene)?.y || 0,
            };
            animCtx.sharedExtraCache.set(meta.key, entry);
            bindClip(meta, entry);
          }
        },
        undefined,
        () => {}
      );
    }
  }
}

function mountCachedCharacter(activeChar, entry, isSwap, token) {
  if (animCtx.mixer) {
    animCtx.mixer.stopAllAction();
    animCtx.mixer = null;
  }
  Object.keys(animCtx.animActions).forEach((k) => {
    delete animCtx.animActions[k];
  });
  animCtx.activeAction = null;
  characterAnchor.clear();

  animCtx.characterModel = entry.model;
  animCtx.characterBaseY = entry.baseY;
  characterAnchor.rotation.y = rt.state === 'menu' ? (save.flip180 ? Math.PI : 0) : save.flip180 ? 0 : Math.PI;
  characterAnchor.add(entry.model);

  const hasBaseClip = Object.keys(entry.clips).length > 0;
  if (hasBaseClip) {
    animCtx.isRigged = true;
    animCtx.mixer = new THREE.AnimationMixer(entry.model);
    Object.entries(entry.clips).forEach(([key, clip]) => {
      const once =
        key === 'jump' ||
        key === 'slide' ||
        key === 'hurdle' ||
        key === 'dive' ||
        key === 'hit' ||
        key === 'knockdown' ||
        key === 'slide_roll';
      animCtx.animActions[key] = createAction(animCtx.mixer, clip, once);
    });
    const initialAnim =
      rt.state === 'menu' && animCtx.animActions.walk
        ? 'walk'
        : animCtx.animActions.run
          ? 'run'
          : animCtx.animActions.walk
            ? 'walk'
            : Object.keys(animCtx.animActions)[0];
    if (initialAnim) playAnim(initialAnim, initialAnim === 'walk' ? 1.08 : 1.0, 0.05);
    const label = activeChar.skinLabel ? `${activeChar.name} · ${activeChar.skinLabel}` : activeChar.name;
    uiHooks.onRigStatus(`${label}: ${Object.keys(animCtx.animActions).length} انیمیشن (آماده ✓)`);
    ensureMissingClips(activeChar, entry, token);
    if (activeChar.noDance) {
      delete animCtx.animActions.dance;
    } else if (save.equippedDance && save.equippedDance !== 'default') {
      applySelectedDance();
    }
    setTimeout(() => mountSharedExtraClips(token, activeChar), isSwap || activeChar.noDance ? 50 : 600);
  } else {
    animCtx.isRigged = false;
  }

  uiHooks.onLoadingBar('100%');
  if (!isSwap) setTimeout(() => uiHooks.onLoadingDone(), 180);
  else {
    const label = activeChar.skinLabel ? `${activeChar.name} (${activeChar.skinLabel})` : activeChar.name;
    uiHooks.onToast(`${label} ✓`);
    schedulePrefetch(activeChar.id);
  }
}

export function loadCharacter(isSwap = false) {
  const token = ++animCtx.charLoadToken;
  const activeChar = getActiveChar();
  const cacheKey = getCacheKey(activeChar);

  if (animCtx.characterCache.has(cacheKey)) {
    mountCachedCharacter(activeChar, animCtx.characterCache.get(cacheKey), isSwap, token);
    return;
  }

  if (isSwap) {
    if (animCtx.mixer) {
      animCtx.mixer.stopAllAction();
      animCtx.mixer = null;
    }
    Object.keys(animCtx.animActions).forEach((k) => {
      delete animCtx.animActions[k];
    });
    animCtx.activeAction = null;
    animCtx.isRigged = false;
    characterAnchor.clear();
    animCtx.characterModel = null;
    uiHooks.onRigStatus(`در حال بارگذاری ${activeChar.name}...`);
    uiHooks.onToast(`در حال بارگذاری ${activeChar.name}...`);
  } else {
    uiHooks.onLoadingStatus(`در حال بارگذاری ${activeChar.name}...`);
  }

  const loadSafetyTimer = !isSwap
    ? setTimeout(() => {
        if (token === animCtx.charLoadToken) {
          uiHooks.onLoadingStatus('زمان بارگذاری طولانی شد — ورود به صحنه...');
          uiHooks.onLoadingDone();
        }
      }, 12000)
    : null;

  const meshUrl = activeChar.modelMesh || activeChar.modelRun;
  const meshClipKey = activeChar.meshClip === 'walk' ? 'walk' : 'run';

  sharedLoader.load(
    meshUrl,
    (gltf) => {
      if (loadSafetyTimer) clearTimeout(loadSafetyTimer);
      if (token !== animCtx.charLoadToken) return;
      uiHooks.onLoadingBar('68%');

      const model = gltf.scene;
      normalizeCharacterModel(model, activeChar.targetHeight);
      const entry = { model, baseY: model.position.y, clips: {} };
      if (gltf.animations && gltf.animations.length > 0) {
        entry.clips[meshClipKey] = stripRootDrift(gltf.animations[0].clone(), 0);
      }
      animCtx.characterCache.set(cacheKey, entry);
      mountCachedCharacter(activeChar, entry, isSwap, token);

      if (!isSwap) {
        schedulePrefetch(activeChar.id);
      }
    },
    (xhr) => {
      if (token === animCtx.charLoadToken && xhr.total > 0) {
        uiHooks.onLoadingBar(`${Math.min(62, Math.round((xhr.loaded / xhr.total) * 58) + 4)}%`);
      }
    },
    () => {
      if (loadSafetyTimer) clearTimeout(loadSafetyTimer);
      if (token !== animCtx.charLoadToken) return;
      uiHooks.onLoadingStatus('خطا در بارگذاری مدل');
      setTimeout(() => uiHooks.onLoadingDone(), 400);
    }
  );
}

function schedulePrefetch(currentId) {
  // Prioritize active character first for fast ~3G boot; lazy-prefetch siblings after menu settles!
  const run = () => prefetchNextCharacter(currentId);
  setTimeout(() => {
    if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(run, { timeout: 2200 });
    } else {
      run();
    }
  }, 4500);
}

export function prefetchNextCharacter(excludeId) {
  const unlocked = CHARACTER_ROSTER.filter((c) => c.unlockedByDefault && (c.modelMesh || c.modelRun)).map((c) =>
    resolveCharSkin(c, save.selectedSkinByChar?.[c.id])
  );
  const curIdx = Math.max(
    0,
    unlocked.findIndex((c) => c.id === excludeId)
  );
  const ordered = [];
  for (let step = 1; step < unlocked.length; step++) {
    ordered.push(unlocked[(curIdx + step) % unlocked.length]);
    const prev = unlocked[(curIdx - step + unlocked.length) % unlocked.length];
    if (!ordered.includes(prev)) ordered.push(prev);
  }
  const ch = ordered.find((c) => c.id !== excludeId && !animCtx.characterCache.has(getCacheKey(c)));
  if (!ch) return;
  const meshUrl = ch.modelMesh || ch.modelRun;
  const meshClipKey = ch.meshClip === 'walk' ? 'walk' : 'run';
  sharedLoader.load(meshUrl, (gltf) => {
    const key = getCacheKey(ch);
    if (animCtx.characterCache.has(key)) return;
    const model = gltf.scene;
    normalizeCharacterModel(model, ch.targetHeight);
    const entry = { model, baseY: model.position.y, clips: {} };
    if (gltf.animations && gltf.animations.length > 0) {
      entry.clips[meshClipKey] = stripRootDrift(gltf.animations[0].clone(), 0);
    }
    animCtx.characterCache.set(key, entry);
    if (meshClipKey === 'walk' && ch.modelRun) {
      sharedLoader.load(ch.modelRun, (rg) => {
        if (rg.animations && rg.animations.length > 0) {
          const srcHipsY = getRestHipsPos(rg.scene)?.y || 0;
          entry.clips.run = retargetClipForModel(stripRootDrift(rg.animations[0].clone(), 0), model, srcHipsY);
        }
      });
    } else if (ch.modelWalk) {
      sharedLoader.load(ch.modelWalk, (wg) => {
        if (wg.animations && wg.animations.length > 0) {
          const srcHipsY = getRestHipsPos(wg.scene)?.y || 0;
          entry.clips.walk = retargetClipForModel(stripRootDrift(wg.animations[0].clone(), 0), model, srcHipsY);
        }
      });
    }
    setTimeout(() => prefetchNextCharacter(excludeId), 1000);
  });
}

export function ensureFamilyRival() {
  const activeId = getActiveChar().id;
  const candidates = CHARACTER_ROSTER.filter(
    (c) => c.unlockedByDefault && c.id !== activeId && (c.modelMesh || c.modelRun)
  );
  if (candidates.length === 0 || animCtx.rivalLoading) return;
  const rawPick = candidates[Math.floor(Math.random() * candidates.length)];
  const pick = resolveCharSkin(rawPick, save.selectedSkinByChar?.[rawPick.id]);
  if (getCacheKey(pick) === animCtx.rivalCharId && animCtx.rivalModel) return;

  animCtx.rivalLoading = true;
  const meshUrl = pick.modelMesh || pick.modelRun;
  sharedLoader.load(
    meshUrl,
    (gltf) => {
      animCtx.rivalLoading = false;
      if (animCtx.rivalMixer) {
        animCtx.rivalMixer.stopAllAction();
        animCtx.rivalMixer = null;
      }
      if (animCtx.rivalModel) {
        ghostGroup.remove(animCtx.rivalModel);
        animCtx.rivalModel = null;
      }
      const model = gltf.scene;
      normalizeCharacterModel(model, pick.targetHeight);
      model.rotation.y = Math.PI;
      ghostGroup.add(model);
      ghostBody.visible = false;
      ghostHead.visible = false;
      animCtx.rivalModel = model;
      animCtx.rivalCharId = getCacheKey(pick);
      if (pick.meshClip === 'walk' && pick.modelRun) {
        sharedLoader.load(pick.modelRun, (rg) => {
          if (animCtx.rivalModel !== model || !rg.animations?.length) return;
          const srcHipsY = getRestHipsPos(rg.scene)?.y || 0;
          const runClip = retargetClipForModel(stripRootDrift(rg.animations[0].clone(), 0), model, srcHipsY);
          animCtx.rivalMixer = new THREE.AnimationMixer(model);
          const act = animCtx.rivalMixer.clipAction(runClip);
          act.enabled = true;
          act.paused = false;
          act.timeScale = 1.25;
          act.play();
        });
      } else if (gltf.animations && gltf.animations.length > 0) {
        animCtx.rivalMixer = new THREE.AnimationMixer(model);
        const act = animCtx.rivalMixer.clipAction(gltf.animations[0]);
        act.enabled = true;
        act.paused = false;
        act.timeScale = 1.25;
        act.play();
      }
    },
    undefined,
    () => {
      animCtx.rivalLoading = false;
    }
  );
}
