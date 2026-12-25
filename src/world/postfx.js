/* =========================================================================
   NIKAN RUN — Lightweight Custom WebGL Post-Processing (Zero External Deps)
   Half/Quarter-res High-Threshold Bloom + Vignette + Sunset Color Grading +
   ACESFilmic Tone Mapping + sRGB Output (with clean bypass on Low preset).
   ========================================================================= */

import * as THREE from 'three';

const FULLSCREEN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export class PostFXPipeline {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.preset = 'high'; // high | medium | low
    this.enabled = true;

    const isWebGL2 = renderer.capabilities.isWebGL2;
    const texType = isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.rtParams = {
      type: texType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
    };
    this.bloomParams = {
      type: texType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    };

    this.sceneRT = null;
    this.bloomRTa = null;
    this.bloomRTb = null;

    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.brightMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uThreshold: { value: 1.02 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uThreshold;
        varying vec2 vUv;
        void main() {
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float knee = smoothstep(uThreshold - 0.14, uThreshold + 0.22, lum);
          gl_FragColor = vec4(col * knee, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uDir: { value: new THREE.Vector2(1, 0) },
        uTexel: { value: new THREE.Vector2(1 / 640, 1 / 360) },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uDir;
        uniform vec2 uTexel;
        varying vec2 vUv;
        void main() {
          vec2 off = uDir * uTexel * 1.6;
          vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
          sum += texture2D(tDiffuse, vUv + off * 1.3846).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv - off * 1.3846).rgb * 0.316216;
          sum += texture2D(tDiffuse, vUv + off * 3.2308).rgb * 0.070270;
          sum += texture2D(tDiffuse, vUv - off * 3.2308).rgb * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        uBloomStrength: { value: 0.34 },
        uExposure: { value: 0.9 },
        uVignette: { value: 0.28 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform sampler2D tBloom;
        uniform float uBloomStrength;
        uniform float uExposure;
        uniform float uVignette;
        varying vec2 vUv;

        // Narkowicz ACESFilmic approximation (fast, crisp, cinema-grade on mobile!)
        vec3 acesFilm(vec3 x) {
          const float a = 2.51;
          const float b = 0.03;
          const float c = 2.43;
          const float d = 0.59;
          const float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        void main() {
          vec3 base = texture2D(tScene, vUv).rgb;
          vec3 bloom = texture2D(tBloom, vUv).rgb;
          vec3 col = base + bloom * uBloomStrength;

          // Subtle SHUTO split-tone grade (cool indigo shadows, warm golden highlights)
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(col * vec3(0.95, 0.98, 1.06), col * vec3(1.06, 1.00, 0.94), smoothstep(0.18, 0.78, luma));

          // Gentle radial vignette framing the center runner corridor
          vec2 p = vUv * 2.0 - 1.0;
          float vig = 1.0 - dot(p, p) * uVignette * 0.65;
          col *= clamp(vig, 0.58, 1.0);

          // Single ACESFilmic tone-map + accurate sRGB output encode
          col = acesFilm(col * uExposure);
          col = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });

    this.quadScene = new THREE.Scene();
    this.quadMesh = new THREE.Mesh(this.quadGeo, this.brightMat);
    this.quadScene.add(this.quadMesh);

    this.setSize(window.innerWidth, window.innerHeight);
  }

  setPreset(preset) {
    this.preset = preset;
    this.enabled = preset !== 'low';
    if (preset === 'high') {
      this.compMat.uniforms.uBloomStrength.value = 0.34;
      this.compMat.uniforms.uVignette.value = 0.28;
      this.compMat.uniforms.uExposure.value = 0.9;
    } else if (preset === 'medium') {
      this.compMat.uniforms.uBloomStrength.value = 0.24;
      this.compMat.uniforms.uVignette.value = 0.24;
      this.compMat.uniforms.uExposure.value = 0.9;
    }
    this.setSize(window.innerWidth, window.innerHeight);
  }

  setSize(cssW, cssH) {
    const dpr = Math.min(this.renderer.getPixelRatio(), 1.5);
    const w = Math.max(2, Math.floor(cssW * dpr));
    const h = Math.max(2, Math.floor(cssH * dpr));
    const div = this.preset === 'medium' ? 4 : 2; // Half-res on High, Quarter-res on Medium!
    const bw = Math.max(2, Math.floor(w / div));
    const bh = Math.max(2, Math.floor(h / div));

    if (this.sceneRT) this.sceneRT.dispose();
    if (this.bloomRTa) this.bloomRTa.dispose();
    if (this.bloomRTb) this.bloomRTb.dispose();

    this.sceneRT = new THREE.WebGLRenderTarget(w, h, this.rtParams);
    this.bloomRTa = new THREE.WebGLRenderTarget(bw, bh, this.bloomParams);
    this.bloomRTb = new THREE.WebGLRenderTarget(bw, bh, this.bloomParams);
    this.blurMat.uniforms.uTexel.value.set(1 / bw, 1 / bh);
  }

  render() {
    if (!this.enabled) {
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // 1) Render 3D scene in linear HDR space (NoToneMapping so ACES runs ONCE in composite)
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.render(this.scene, this.camera);

    // 2) High-threshold bright extract into half/quarter-res target
    this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
    this.quadMesh.material = this.brightMat;
    this.renderer.setRenderTarget(this.bloomRTa);
    this.renderer.render(this.quadScene, this.postCam);

    // 3) Separable 5-tap horizontal + vertical Gaussian blur
    this.blurMat.uniforms.tDiffuse.value = this.bloomRTa.texture;
    this.blurMat.uniforms.uDir.value.set(1, 0);
    this.quadMesh.material = this.blurMat;
    this.renderer.setRenderTarget(this.bloomRTb);
    this.renderer.render(this.quadScene, this.postCam);

    this.blurMat.uniforms.tDiffuse.value = this.bloomRTb.texture;
    this.blurMat.uniforms.uDir.value.set(0, 1);
    this.renderer.setRenderTarget(this.bloomRTa);
    this.renderer.render(this.quadScene, this.postCam);

    // 4) Final composite: Scene + Bloom + Vignette + Sunset Grade + ACES + sRGB
    this.compMat.uniforms.tScene.value = this.sceneRT.texture;
    this.compMat.uniforms.tBloom.value = this.bloomRTa.texture;
    this.quadMesh.material = this.compMat;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.postCam);
  }
}
