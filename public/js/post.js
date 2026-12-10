// Post effects for the Black Roulette table (high graphics on computers only).
// The scene is drawn into an HDR buffer, then: soft bloom on everything bright (flames, the muzzle
// flash, glowing eyes and runes); heat shimmer above the torches; a focus blur that keeps only the
// gun and its target sharp while you aim and during the replay; a split-colour fringe that kicks
// on every gunshot; then tone mapping, a dark vignette and a little film grain.
import * as THREE from 'three';
import { UnrealBloomPass } from '/vendor/three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from '/vendor/three/examples/jsm/postprocessing/Pass.js';

const HEAT_MAX = 6;

const FRAG = /* glsl */ `
  #include <packing>
  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uAberr;
  uniform float uBlur;
  uniform float uFocus;
  uniform float uRange;
  uniform vec4 uHeat[${HEAT_MAX}];
  varying vec2 vUv;

  float viewDepth(vec2 uv) {
    return -perspectiveDepthToViewZ(texture2D(tDepth, uv).x, cameraNear, cameraFar);
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uRes.x / uRes.y;
    // heat shimmer: a column of wavering air above each torch flame
    for (int i = 0; i < ${HEAT_MAX}; i++) {
      vec4 h = uHeat[i];
      if (h.w <= 0.0) continue;
      vec2 d = (uv - h.xy) * vec2(aspect, 1.0);
      float above = smoothstep(-0.15 * h.z, 0.5 * h.z, d.y) * (1.0 - smoothstep(1.6 * h.z, 3.2 * h.z, d.y));
      float side = 1.0 - smoothstep(0.3 * h.z, 0.75 * h.z, abs(d.x));
      float w = above * side * h.w;
      uv.x += sin(uv.y / max(h.z, 0.01) * 9.0 - uTime * 8.0 + float(i) * 1.7) * 0.07 * h.z * w;
      uv.y += cos(uv.x / max(h.z, 0.01) * 7.0 + uTime * 6.0) * 0.035 * h.z * w;
    }
    // focus blur: how far this pixel is from the distance in focus
    float blur = 0.0;
    if (uBlur > 0.001) {
      float z = viewDepth(uv);
      blur = clamp((abs(z - uFocus) - uRange) / (uRange + 1.2), 0.0, 1.0) * uBlur;
    }
    vec3 col;
    if (blur > 0.02) {
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 16; i++) {
        float a = float(i) * 2.39996; // golden-angle spiral over a disc
        float rr = sqrt((float(i) + 0.5) / 16.0);
        acc += texture2D(tDiffuse, uv + vec2(cos(a) / aspect, sin(a)) * rr * blur * 0.011).rgb;
      }
      col = acc / 16.0;
    } else col = texture2D(tDiffuse, uv).rgb;
    if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
    // the split-colour fringe of a gunshot, strongest at the edges
    if (uAberr > 0.0005) {
      vec2 off = (uv - 0.5) * uAberr;
      col.r = mix(col.r, texture2D(tDiffuse, uv + off).r, 1.0 - blur);
      col.b = mix(col.b, texture2D(tDiffuse, uv - off).b, 1.0 - blur);
    }
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // vignette and film grain (on the final picture)
    vec2 q = (vUv - 0.5) * vec2(aspect * 0.78, 1.0);
    float vig = smoothstep(0.95, 0.28, length(q));
    gl_FragColor.rgb *= mix(1.0 - uVignette, 1.0, vig);
    float n = fract(sin(dot(vUv * uRes + fract(uTime * 7.31) * 97.0, vec2(12.9898, 78.233))) * 43758.5453);
    float l = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
    gl_FragColor.rgb += (n - 0.5) * uGrain * (0.45 + l);
  }
`;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const _size = new THREE.Vector2();
const _p = new THREE.Vector3();

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.w = 0;
    this.h = 0;
    const gl2float = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.rt = new THREE.WebGLRenderTarget(16, 16, {
      type: gl2float ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples: 4,
      depthTexture: new THREE.DepthTexture(16, 16),
    });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(16, 16), 0.62, 0.55, 0.92);
    // One bad pixel (a NaN or an infinity from some shader, on some GPU) would be smeared over the
    // whole picture by the glow's blur: the glow only takes sane, bounded light.
    const hp = this.bloom.materialHighPassFilter;
    hp.fragmentShader = hp.fragmentShader.replace(
      'gl_FragColor = mix( outputColor, texel, alpha );',
      'gl_FragColor = mix( outputColor, texel, alpha ); if ( any( isnan( gl_FragColor ) ) || any( isinf( gl_FragColor ) ) ) gl_FragColor = vec4( 0.0 ); gl_FragColor = min( gl_FragColor, vec4( 32.0 ) );',
    );
    hp.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        cameraNear: { value: 0.05 },
        cameraFar: { value: 400 },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uVignette: { value: 0.42 },
        uGrain: { value: 0.045 },
        uAberr: { value: 0 },
        uBlur: { value: 0 },
        uFocus: { value: 3 },
        uRange: { value: 0.4 },
        uHeat: { value: Array.from({ length: HEAT_MAX }, () => new THREE.Vector4()) },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.mat);
    this.aberr = 0; // kicked by gunshots, fades by itself
    this.blur = 0;
    this.focusWant = null; // { dist, range }: set every frame while something should be in focus
    this.heat = []; // world points above flames that shimmer
  }

  // A gunshot: the picture splits into colour at the edges for a blink.
  kick(amount = 1) {
    this.aberr = Math.max(this.aberr, 0.012 * amount);
  }

  // Keep the picture sharp only around `dist` metres from the camera (null: all sharp).
  focus(dist, range = 0.45) {
    this.focusWant = dist ? { dist, range } : null;
  }

  setSize(w, h) {
    this.w = w;
    this.h = h;
    this.rt.setSize(w, h);
    this.rt.depthTexture.image.width = w;
    this.rt.depthTexture.image.height = h;
    this.bloom.setSize(w, h);
    this.mat.uniforms.uRes.value.set(w, h);
  }

  render(scene, camera, dt, t) {
    const r = this.renderer;
    r.getDrawingBufferSize(_size);
    if (_size.x !== this.w || _size.y !== this.h) this.setSize(_size.x, _size.y);
    r.setRenderTarget(this.rt);
    r.render(scene, camera);
    this.bloom.render(r, null, this.rt, dt, false);
    r.setRenderTarget(null);
    const u = this.mat.uniforms;
    u.tDiffuse.value = this.rt.texture;
    u.tDepth.value = this.rt.depthTexture;
    u.cameraNear.value = camera.near;
    u.cameraFar.value = camera.far;
    u.uTime.value = t;
    this.aberr *= Math.exp(-dt * 7);
    u.uAberr.value = this.aberr;
    const f = this.focusWant;
    this.blur += ((f ? 1 : 0) - this.blur) * (1 - Math.exp(-dt * 5));
    u.uBlur.value = this.blur < 0.01 ? 0 : this.blur;
    if (f) {
      u.uFocus.value = f.dist;
      u.uRange.value = f.range;
    }
    this.focusWant = null;
    // heat over the flames that are on screen (nearest first)
    const tanH = Math.tan((camera.fov * Math.PI) / 360);
    const list = [];
    for (const h of this.heat) {
      _p.copy(h).applyMatrix4(camera.matrixWorldInverse);
      const z = -_p.z;
      if (z < 0.3) continue;
      _p.copy(h).project(camera);
      if (Math.abs(_p.x) > 1.2 || Math.abs(_p.y) > 1.2) continue;
      list.push({ x: _p.x * 0.5 + 0.5, y: _p.y * 0.5 + 0.5, s: 0.12 / (z * tanH), z });
    }
    list.sort((a, b) => a.z - b.z);
    for (let i = 0; i < HEAT_MAX; i++) {
      const h = list[i];
      if (h) u.uHeat.value[i].set(h.x, h.y, h.s, Math.min(1, 6 / (h.z + 1)));
      else u.uHeat.value[i].set(0, 0, 0, 0);
    }
    this.quad.render(r);
  }

  dispose() {
    this.rt.depthTexture.dispose();
    this.rt.dispose();
    this.bloom.dispose();
    this.mat.dispose();
    this.quad.dispose();
  }
}
