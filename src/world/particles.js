/* =========================================================================
   NIKAN RUN — Unified Pool-Based GPU ParticleSystem (1 Draw Call Total!)
   Handles coin pops, hoverboard neon trails, jetpack exhaust, hit sparks,
   wet-road splashes & victory confetti with zero per-frame allocations.
   ========================================================================= */

import * as THREE from 'three';

const MAX_PARTICLES = 320;
const CONFETTI_COLORS = [0xffd15c, 0x48e5ff, 0xff6ea8, 0x5cff9d, 0xff8f52];

export class ParticleSystem {
  constructor(scene) {
    this.max = MAX_PARTICLES;
    this.cursor = 0;

    this.positions = new Float32Array(this.max * 3);
    this.colors = new Float32Array(this.max * 3);
    this.sizes = new Float32Array(this.max);
    this.alphas = new Float32Array(this.max);
    this.shapes = new Float32Array(this.max); // 0=glow spark, 1=confetti, 2=star pop

    this.vx = new Float32Array(this.max);
    this.vy = new Float32Array(this.max);
    this.vz = new Float32Array(this.max);
    this.life = new Float32Array(this.max);
    this.maxLife = new Float32Array(this.max);
    this.grav = new Float32Array(this.max);
    this.drag = new Float32Array(this.max);

    for (let i = 0; i < this.max; i++) {
      this.positions[i * 3 + 1] = -999;
      this.alphas[i] = 0;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    geo.setAttribute('aShape', new THREE.BufferAttribute(this.shapes, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uScale: { value: Math.min(window.devicePixelRatio || 1, 1.5) * 320 },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        attribute float aShape;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vShape;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vShape = aShape;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aAlpha > 0.005 ? clamp(aSize * (uScale / max(-mv.z, 1.0)), 1.5, 42.0) : 0.0;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vShape;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float a = 0.0;
          if (vShape < 0.5) {
            // Soft radial glow dot (exhaust / trail / sparks)
            float d = dot(p, p);
            if (d > 1.0) discard;
            a = pow(1.0 - d, 1.6);
          } else if (vShape < 1.5) {
            // Crisp tilted confetti rectangle
            if (abs(p.x) > 0.85 || abs(p.y) > 0.48) discard;
            a = 0.96;
          } else {
            // Starburst sparkle diamond (coin pops / powerups)
            float d = abs(p.x) + abs(p.y);
            if (d > 1.0) discard;
            a = pow(1.0 - d, 1.2);
          }
          gl_FragColor = vec4(vColor, a * vAlpha);
        }
      `,
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
    this.geo = geo;
    this.mat = mat;
    this._cTmp = new THREE.Color();
    this.qualityScale = 1.0;
    scene.add(this.points);
  }

  setQualityScale(scale) {
    this.qualityScale = scale;
  }

  setPixelRatio(dpr) {
    this.mat.uniforms.uScale.value = Math.max(0.75, dpr) * 320;
  }

  emitOne(x, y, z, vx, vy, vz, hexColor, size, lifeSec, gravity, drag, shape) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this._cTmp.setHex(hexColor);
    const i3 = i * 3;
    this.positions[i3] = x;
    this.positions[i3 + 1] = y;
    this.positions[i3 + 2] = z;
    this.colors[i3] = this._cTmp.r;
    this.colors[i3 + 1] = this._cTmp.g;
    this.colors[i3 + 2] = this._cTmp.b;
    this.sizes[i] = size;
    this.alphas[i] = 1.0;
    this.shapes[i] = shape;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = lifeSec;
    this.maxLife[i] = lifeSec;
    this.grav[i] = gravity;
    this.drag[i] = drag;
  }

  burst(pos, hexColor, count = 8, speed = 6.5, shape = 0) {
    const scaledCount = Math.max(1, Math.round(count * this.qualityScale));
    for (let k = 0; k < scaledCount; k++) {
      this.emitOne(
        pos.x,
        pos.y,
        pos.z,
        (Math.random() - 0.5) * speed,
        Math.random() * speed * 0.72 + 2.0,
        (Math.random() - 0.5) * speed,
        hexColor,
        shape === 2 ? 0.42 : 0.30,
        0.44,
        16.5,
        0.96,
        shape
      );
    }
  }

  emitCoinPop(pos) {
    this.burst(pos, 0xffd86b, 10, 5.8, 2);
  }

  emitBoardTrail(x, y, z, hexColor) {
    const count = this.qualityScale >= 0.9 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      this.emitOne(
        x + (Math.random() - 0.5) * 0.65,
        y + 0.08 + Math.random() * 0.08,
        z + 0.85 + Math.random() * 0.35,
        (Math.random() - 0.5) * 0.7,
        0.2 + Math.random() * 0.5,
        6.5 + Math.random() * 2.5,
        hexColor,
        0.46 + Math.random() * 0.16,
        0.34,
        0.0,
        0.95,
        0
      );
    }
  }

  emitJetpackExhaust(x, y, z) {
    const count = this.qualityScale >= 0.9 ? 3 : 2;
    for (let k = 0; k < count; k++) {
      const side = k % 2 === 0 ? -0.18 : 0.18;
      const isCore = Math.random() > 0.45;
      this.emitOne(
        x + side + (Math.random() - 0.5) * 0.06,
        y + 0.38,
        z + 0.28 + Math.random() * 0.12,
        (Math.random() - 0.5) * 0.8,
        -2.8 - Math.random() * 2.4,
        2.5 + Math.random() * 2.2,
        isCore ? 0xffe9a8 : 0xff7b29,
        isCore ? 0.42 : 0.56,
        0.28 + Math.random() * 0.14,
        -2.0,
        0.92,
        0
      );
    }
  }

  emitConfetti(centerX, centerY, centerZ) {
    const count = Math.max(4, Math.round(14 * this.qualityScale));
    for (let k = 0; k < count; k++) {
      const col = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
      this.emitOne(
        centerX + (Math.random() - 0.5) * 2.8,
        centerY + Math.random() * 0.8,
        centerZ + (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 5.2,
        2.2 + Math.random() * 4.5,
        (Math.random() - 0.5) * 3.8,
        col,
        0.38 + Math.random() * 0.16,
        1.15 + Math.random() * 0.55,
        5.5,
        0.96,
        1
      );
    }
  }

  update(dt) {
    let anyDirty = false;
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      anyDirty = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.life[i] = 0;
        this.alphas[i] = 0;
        this.positions[i * 3 + 1] = -999;
        continue;
      }
      const i3 = i * 3;
      this.vy[i] -= this.grav[i] * dt;
      const d = Math.pow(this.drag[i], dt * 60);
      this.vx[i] *= d;
      this.vz[i] *= d;
      this.positions[i3] += this.vx[i] * dt;
      this.positions[i3 + 1] += this.vy[i] * dt;
      this.positions[i3 + 2] += this.vz[i] * dt;
      this.alphas[i] = this.life[i] / this.maxLife[i];
    }
    if (anyDirty) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aColor.needsUpdate = true;
      this.geo.attributes.aSize.needsUpdate = true;
      this.geo.attributes.aAlpha.needsUpdate = true;
      this.geo.attributes.aShape.needsUpdate = true;
    }
  }
}
