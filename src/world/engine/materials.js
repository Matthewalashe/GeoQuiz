import * as THREE from 'three'

/**
 * Shared shader uniforms. `uNight` (0 day → 1 night) drives lit windows and road glow,
 * `uTime` animates water.
 */
export const globalUniforms = {
  uTime: { value: 0 },
  uNight: { value: 0 },
}

const GLSL_HASH = /* glsl */`
  float wHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float wNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(wHash(i), wHash(i + vec2(1, 0)), u.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), u.x), u.y);
  }
  vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
`

/**
 * Buildings: stylised procedural façades. Geometry carries
 *   fac (vec2, decimetres): u = distance along the wall, v = height  (roofs: local x/z or slope coords)
 *   bd  (vec4, normalised): rgb = base colour, a = style | roofFlag<<3 | seed<<4
 * Styles: 0 house · 1 apartment block · 2 office ribbon glazing · 3 glass tower · 4 warehouse
 *         5 raised canopy · 6 shop awning
 */
export function createBuildingMaterial() {
  const mat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.88, metalness: 0.0 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = globalUniforms.uNight
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 fac;
        attribute vec4 bd;
        varying vec2 vFac;
        varying vec4 vBd;
        varying float vWorldY;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFac = fac * 0.1;
        vBd = bd;
        vWorldY = (modelMatrix * vec4(transformed, 1.0)).y;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight;
        varying vec2 vFac;
        varying vec4 vBd;
        varying float vWorldY;
        ${GLSL_HASH}
        float wGlass; float wLit;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          int info = int(vBd.a * 255.0 + 0.5);
          int style = info & 7;
          bool roof = ((info >> 3) & 1) == 1;
          float seed = float(info >> 4);
          vec3 base = toLinear(vBd.rgb);
          wGlass = 0.0; wLit = 0.0;
          if (roof) {
            // longspan / zinc sheets (ribbed) or concrete slabs with soft weathering
            float n = wNoise(vFac * 0.25 + seed) * 0.6 + wNoise(vFac * 1.7) * 0.2;
            float aaR = fwidth(vFac.x * 1.6);
            float ribs = (style == 0 || style == 4 || style == 1) ? 0.08 * (1.0 - smoothstep(0.3, 0.8, aaR)) * smoothstep(0.35, 0.65, abs(fract(vFac.x * 1.6) - 0.5) * 2.0) : 0.0;
            diffuseColor.rgb = base * (0.86 + 0.22 * n - ribs);
          } else if (style == 6) {
            // canvas shop awning: bold stripes with a pale stripe every other band
            float aa = fwidth(vFac.x / 0.55);
            float st = smoothstep(0.5 - aa, 0.5 + aa, abs(fract(vFac.x / 0.55) - 0.5) * 2.0);
            diffuseColor.rgb = mix(base, vec3(0.92, 0.9, 0.86), st * 0.85);
          } else {
            float u = vFac.x, v = vFac.y;
            float floorH = style == 4 ? 6.0 : 3.3;
            float bay = style >= 2 ? 1.7 : 3.1;
            float fu = fract(u / bay), fv = fract(v / floorH);
            vec2 cell = vec2(floor(u / bay), floor(v / floorH));
            float r = wHash(cell + seed * 7.13);
            float r2 = wHash(cell.yx * 1.7 + seed);
            // fade detail with distance to avoid shimmering
            float detail = 1.0 - smoothstep(0.22, 0.55, max(fwidth(u / bay), fwidth(v / floorH)));
            float aa = max(fwidth(fu), 0.015), aav = max(fwidth(fv), 0.015);
            // sky reflected in glass: pale at the top of each pane, deeper below
            vec3 skyGlass = mix(vec3(0.05, 0.12, 0.17), vec3(0.32, 0.5, 0.6), smoothstep(0.2, 0.95, fv));
            vec3 trim = mix(base, vec3(0.93, 0.91, 0.86), 0.75);
            vec3 c = base;
            float win = 0.0;
            if (style == 0 || style == 1) {
              // rounded window, light frame, a sill underneath
              vec2 q = vec2(fu - 0.5, fv - 0.55) / vec2(0.22, 0.24);
              float d = length(max(abs(q) - vec2(0.75), 0.0)) - 0.25;
              float frame = 1.0 - smoothstep(0.18 - aa * 5.0, 0.18 + aa * 5.0, d);
              win = 1.0 - smoothstep(-aa * 5.0, aa * 5.0, d);
              float sill = step(abs(fu - 0.5), 0.27) * step(abs(fv - 0.27), 0.025);
              c = mix(c, trim, max(frame - win, sill));
              vec3 pane = skyGlass;
              if (style == 0 || r < 0.5) pane *= 1.0 - 0.55 * step(0.82, fract(fu * 22.0)); // burglar-proof bars
              // louvred shutters on some windows (blind-colour from the seed)
              float shut = step(0.78, r2);
              vec3 shutter = mix(vec3(0.12, 0.42, 0.42), vec3(0.55, 0.32, 0.18), step(0.5, fract(seed * 0.37)));
              shutter *= 0.85 + 0.15 * step(0.5, fract(fv * 14.0));
              pane = mix(pane, toLinear(shutter), shut);
              c = mix(c, pane, win);
              wGlass = win * (1.0 - shut) * 0.6;
              // floor slab trim on blocks
              if (style == 1) c = mix(c, trim, step(fv, 0.06) * (1.0 - win));
              // ground floor shops: roller shutters or lit glass
              if (style == 1 && cell.y < 0.5) {
                float shop = step(0.08, fu) * step(fu, 0.92) * step(fv, 0.78);
                vec3 roller = vec3(0.55, 0.56, 0.58) * (0.82 + 0.18 * step(0.5, fract(v * 9.0)));
                vec3 front = mix(vec3(0.09, 0.08, 0.07), vec3(0.6, 0.45, 0.25), step(0.6, fract(fv * 1.3)) * 0.3);
                c = mix(c, r < 0.45 ? roller : front, shop);
                win = max(win, shop * step(0.45, r));
              }
            } else if (style == 2) {
              // ribbon glazing between pale spandrels
              win = smoothstep(0.26 - aav, 0.26, fv) * (1.0 - smoothstep(0.9, 0.9 + aav, fv));
              float mull = 1.0 - smoothstep(0.03, 0.03 + aa, abs(fu - 0.5) - 0.47);
              c = mix(trim, mix(skyGlass * 1.2, toLinear(vBd.rgb) * 0.7, 0.35), win);
              c = mix(c, trim * 0.8, mull * win * 0.6);
              wGlass = win;
            } else if (style == 3) {
              // curtain wall: sky gradient across the whole tower + thin mullions
              float grad = smoothstep(0.0, 90.0, v);
              vec3 tint = toLinear(vBd.rgb);
              vec3 g = mix(tint * 0.55, mix(tint, vec3(0.6, 0.76, 0.86), 0.5), grad);
              g *= 0.9 + 0.2 * r * step(0.6, r2);
              float mullion = max(1.0 - smoothstep(0.0, aa * 1.5, min(fu, 1.0 - fu) - 0.02), 1.0 - smoothstep(0.0, aav * 1.5, min(fv, 1.0 - fv) - 0.03));
              c = mix(g, vec3(0.75), mullion * 0.5);
              win = 1.0;
              wGlass = 1.0 - mullion;
            } else if (style == 4) {
              // ribbed industrial cladding + a clerestory strip
              float rib = smoothstep(0.3, 0.6, abs(fract(u * 2.0) - 0.5) * 2.0);
              c = base * (0.9 + 0.1 * rib);
              win = step(0.78, fv) * step(fv, 0.9) * step(0.3, fract(u / 4.0)) * step(fract(u / 4.0), 0.7);
              c = mix(c, skyGlass, win);
            } else {
              c = base * (0.9 + 0.1 * step(0.5, fract(v * 0.8))); // plain fascia bands
            }
            // far away: blend to the average façade colour instead of aliasing
            vec3 avg = style == 3 ? c : mix(base, skyGlass, style == 2 ? 0.45 : 0.16);
            c = mix(avg, c, detail);
            win *= detail;
            wLit = win * step(r, style >= 2 ? 0.45 : 0.32) * step(1.0, v);
            // soft ambient occlusion at the foot of the wall
            c *= mix(0.6, 1.0, smoothstep(0.0, 4.0, vWorldY));
            // gentle weathering on plaster
            if (style < 2) c *= 0.94 + 0.06 * wNoise(vec2(u * 0.6, v * 0.07) + seed);
            diffuseColor.rgb = c;
          }
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.18, wGlass);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.55, wGlass * 0.8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.66, 0.32) * wLit * uNight * 0.75;`)
  }
  mat.customProgramCacheKey = () => 'wanda-building-v1'
  return mat
}

/**
 * Roads, rails, piers and bridge decks. Geometry carries
 *   ruv   (vec2): x = across (-1..1), y = metres along the line
 *   rinfo (vec4, normalised): class id, flags (bridge|oneway<<1|construction<<2), part (0 top, 1 bridge side), length/8
 */
export function createRoadMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = globalUniforms.uNight
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 ruv;
        attribute vec4 rinfo;
        varying vec2 vRuv;
        varying vec4 vInfo;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRuv = ruv; vInfo = rinfo;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight;
        varying vec2 vRuv;
        varying vec4 vInfo;
        ${GLSL_HASH}
        const float RW[13] = float[](20., 16., 13., 10., 8., 6., 4., 3.5, 2.2, 4., 4., 4., 6.);
        float wPaint;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          int cls = int(vInfo.x * 255.0 + 0.5);
          int fl = int(vInfo.y * 255.0 + 0.5);
          bool side = vInfo.z > 0.002;
          float L = vInfo.w * 255.0 * 8.0;
          float halfW = RW[cls] * 0.5;
          float xm = vRuv.x * halfW;         // metres from centre line
          float s = vRuv.y;                  // metres along
          vec3 c;
          wPaint = 0.0;
          if (side) {
            c = vec3(0.4, 0.38, 0.35) * (0.9 + 0.1 * wNoise(vec2(s * 0.2, vRuv.x * 4.0)));
          } else if (cls <= 6) {
            c = cls <= 2 ? vec3(0.045, 0.05, 0.056) : cls <= 4 ? vec3(0.06, 0.062, 0.066) : vec3(0.11, 0.1, 0.09);
            if ((fl & 4) != 0) c = vec3(0.32, 0.2, 0.11);
            float patchy = wNoise(vec2(s * 0.08, xm * 0.3)) * 0.12 + wNoise(vec2(s * 0.9, xm * 1.7)) * 0.05;
            c *= 0.9 + patchy;
            // dusty edge on roads without a pavement (urban roads get a kerb from the pavement mesh)
            if (cls < 2 || cls > 5) c = mix(c, vec3(0.36, 0.33, 0.28), smoothstep(halfW - 0.6, halfW, abs(xm)) * 0.8);
            if (cls <= 4 && (fl & 4) == 0 && s > 6.0 && s < L - 6.0) {
              float aa = fwidth(xm) * 1.2;
              float dash = step(0.5, fract(s / 9.0));
              float centre = (1.0 - smoothstep(0.09, 0.09 + aa, abs(xm))) * dash;
              float edge = cls <= 3 ? (1.0 - smoothstep(0.08, 0.08 + aa, abs(abs(xm) - (halfW - 0.9)))) : 0.0;
              float lanes = 0.0;
              if (cls <= 1) lanes = (1.0 - smoothstep(0.08, 0.08 + aa, abs(abs(xm) - halfW * 0.4))) * dash;
              wPaint = max(max(centre, edge), lanes);
              // markings vanish into sub-pixel noise at distance
              wPaint *= 1.0 - smoothstep(0.15, 0.5, aa);
              vec3 paint = (fl & 2) != 0 || cls > 1 ? vec3(0.75) : vec3(0.85, 0.55, 0.08);
              c = mix(c, paint, wPaint);
            }
          } else if (cls == 7) {
            c = vec3(0.36, 0.18, 0.09) * (0.85 + 0.2 * wNoise(vec2(s * 0.3, xm)));
          } else if (cls == 8) {
            c = vec3(0.45, 0.42, 0.38);
          } else if (cls == 9 || cls == 10) {
            c = vec3(0.45, 0.42, 0.38) * (0.85 + 0.25 * wNoise(vec2(s * 1.5, xm * 3.0)));
            float sleepers = step(0.6, fract(s / 0.7)) * step(abs(xm), 1.3);
            c = mix(c, vec3(0.33, 0.27, 0.21), sleepers * 0.7);
            float rail = 1.0 - smoothstep(0.04, 0.09, abs(abs(xm) - 0.72));
            c = mix(c, vec3(0.55, 0.55, 0.58), rail);
          } else if (cls == 11) {
            c = vec3(0.52, 0.38, 0.26) * (0.85 + 0.15 * step(0.5, fract(s / 0.4)));
          } else {
            c = vec3(0.24, 0.42, 0.44);
          }
          diffuseColor.rgb = c;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.8, 0.5) * uNight * 0.06;`)
  }
  mat.customProgramCacheKey = () => 'wanda-road-v1'
  return mat
}

/**
 * Pavements beside urban roads: interlocking pavers and a painted kerb (Lagos black-and-yellow).
 * ruv = (signed metres from the road centre, half the asphalt width, metres along).
 */
export function createSidewalkMaterial() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -0.75, polygonOffsetUnits: -3 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 ruv;\nvarying vec2 vRuv;\nvarying float vAlong;\nvarying vec2 vGW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRuv = ruv.xy;\nvAlong = ruv.z;\nvGW = (modelMatrix * vec4(transformed, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vRuv;\nvarying float vAlong;\nvarying vec2 vGW;\n${GLSL_HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float d = abs(vRuv.x) - vRuv.y; // metres beyond the kerb line
          vec2 t = vGW / vec2(0.6, 0.3);
          vec2 f = fract(vec2(t.x + 0.5 * floor(t.y), t.y));
          float aa = fwidth(t.x) * 1.5;
          float seam = (1.0 - smoothstep(0.0, aa + 0.04, min(f.x, 1.0 - f.x))) + (1.0 - smoothstep(0.0, aa + 0.06, min(f.y, 1.0 - f.y)));
          seam *= 1.0 - smoothstep(0.3, 0.8, aa);
          vec3 c = vec3(0.62, 0.6, 0.56) * (0.92 + 0.12 * wNoise(vGW * 0.4)) * (1.0 - 0.12 * clamp(seam, 0.0, 1.0));
          // kerb stones: alternating black / yellow along the road
          float kerb = step(d, 0.35);
          float stripe = step(0.5, fract(vAlong / 1.2));
          c = mix(c, mix(vec3(0.07), vec3(0.85, 0.66, 0.1), stripe), kerb);
          // dust towards the plots
          c = mix(c, vec3(0.6, 0.5, 0.38), smoothstep(1.2, 2.6, d) * 0.35);
          diffuseColor.rgb = c;
        }`)
  }
  mat.customProgramCacheKey = () => 'wanda-sidewalk-v1'
  return mat
}

/** Trees and bushes: vertex-colour gradients plus a gentle wind sway that grows with height. */
export function createFoliageMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: THREE.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = globalUniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            vec2 seed = instanceMatrix[3].xz;
          #else
            vec2 seed = vec2(0.0);
          #endif
          float h = max(0.0, transformed.y - 2.0);
          float sway = sin(uTime * 1.3 + seed.x * 0.13 + seed.y * 0.07) * 0.6 + sin(uTime * 2.7 + seed.y * 0.21) * 0.25;
          transformed.x += sway * h * h * 0.0035;
          transformed.z += sway * h * h * 0.0022;
        }`)
  }
  mat.customProgramCacheKey = () => 'wanda-foliage-v1'
  return mat
}

/**
 * GPU-animated pedestrians (see pedestrianGeometry). Per instance:
 *   iWalk (vec2): phase offset, stride rate (0 = standing)
 *   iTop / iBottom (vec3): clothing colours
 */
export function createPedestrianMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = globalUniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        attribute float limb;
        attribute float paint;
        attribute vec2 iWalk;
        attribute vec3 iTop;
        attribute vec3 iBottom;
        varying vec3 vPaint;
        mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          float ph = uTime * iWalk.y * 6.0 + iWalk.x;
          float amp = min(1.0, iWalk.y) * 0.55;
          float sgn = (limb == 1.0 || limb == 4.0) ? 1.0 : -1.0;
          float a = limb > 0.5 ? sin(ph) * amp * sgn : 0.0;
          vec2 pivot = limb < 2.5 ? vec2(0.92, 0.0) : vec2(1.5, 0.0);
          if (limb > 0.5) {
            vec2 yz = transformed.yz - pivot;
            yz = rot2(limb > 2.5 ? a * 0.8 : a) * yz;
            transformed.yz = yz + pivot;
          }
          transformed.y += abs(cos(ph)) * 0.04 * amp;
          vPaint = paint == 1.0 ? iTop : paint == 2.0 ? iBottom : vec3(-1.0);
        }`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vPaint.x >= 0.0) diffuseColor.rgb = vPaint;`)
  }
  mat.customProgramCacheKey = () => 'wanda-ped-v1'
  return mat
}

/** Ground cover polygons (vertex colours are sRGB bytes). */
export function createGroundMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -2 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGW;\n${GLSL_HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = toLinear(diffuseColor.rgb);
        {
          float gn = wNoise(vGW * 0.013) * 0.6 + wNoise(vGW * 0.09) * 0.3 + wNoise(vGW * 0.6) * 0.1;
          vec3 c = diffuseColor.rgb * (0.86 + 0.24 * gn);
          // built-up land (beige/grey classes) gets the same patchy yards as the base land
          float urban = step(c.g, c.r * 1.02);
          float big = wNoise(vGW * 0.011), mid = wNoise(vGW * 0.045 + 3.1);
          c = mix(c, vec3(0.36, 0.5, 0.2), urban * smoothstep(0.52, 0.74, big * 0.6 + mid * 0.4) * 0.7);
          c = mix(c, vec3(0.62, 0.33, 0.2), urban * smoothstep(0.58, 0.82, wNoise(vGW * 0.02 + 7.0)) * 0.4);
          // greens: mown stripes / tufts
          c *= 1.0 + (1.0 - urban) * 0.08 * (wNoise(vGW * 0.25) - 0.5);
          diffuseColor.rgb = c;
        }`)
  }
  mat.customProgramCacheKey = () => 'wanda-ground-v2'
  return mat
}

/** Base land: laterite / dusty ground everywhere that is not otherwise classified. */
export function createLandMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xbc9f76, roughness: 1, metalness: 0 })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGW;\n${GLSL_HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          // compound yards: sun-baked earth, red laterite, scrubby grass and concrete slabs in soft patches
          float big = wNoise(vGW * 0.011), mid = wNoise(vGW * 0.045 + 3.1), fine = wNoise(vGW * 0.35);
          vec3 earth = diffuseColor.rgb;
          vec3 laterite = vec3(0.62, 0.33, 0.2);
          vec3 grass = vec3(0.36, 0.5, 0.2);
          vec3 slab = vec3(0.56, 0.5, 0.42);
          vec3 c = mix(earth, laterite, smoothstep(0.55, 0.8, wNoise(vGW * 0.02 + 7.0)) * 0.55);
          c = mix(c, grass, smoothstep(0.5, 0.72, big * 0.6 + mid * 0.4) * 0.85);
          c = mix(c, slab, smoothstep(0.62, 0.7, wNoise(vGW * 0.09 + 1.3)) * 0.6);
          c *= 0.9 + 0.16 * fine;
          diffuseColor.rgb = c;
        }`)
  }
  mat.customProgramCacheKey = () => 'wanda-land-v2'
  return mat
}

/** Lagoon / ocean / pools with animated normals and sky reflections (needs scene.environment). */
export function createWaterMaterial({ offset = true } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0x2f7280, roughness: 0.08, metalness: 0.05, polygonOffset: offset, polygonOffsetFactor: -0.25, polygonOffsetUnits: -1 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = globalUniforms.uTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 wcls;\nvarying vec3 vWW;\nvarying float vPool;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvPool = wcls.x;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying vec3 vWW;\nvarying float vPool;\n${GLSL_HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wv = wNoise(vWW.xz * 0.01 + uTime * 0.02);
        diffuseColor.rgb = mix(vec3(0.07, 0.24, 0.27), vec3(0.12, 0.33, 0.33), wv);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.55, 0.7), vPool);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 p = vWW.xz;
          float t = uTime;
          float dx = 0.0, dz = 0.0;
          dx += cos(p.x * 0.11 + t * 1.1) * 0.05 + cos(p.x * 0.37 + p.y * 0.21 + t * 1.7) * 0.03 + cos((p.x + p.y) * 0.9 + t * 2.3) * 0.012;
          dz += cos(p.y * 0.13 - t * 0.9) * 0.05 + cos(p.y * 0.41 - p.x * 0.17 + t * 1.3) * 0.03 + cos((p.y - p.x) * 1.1 + t * 2.7) * 0.012;
          // fade waves with distance: far water would otherwise shimmer
          float calm = mix(1.0, 0.25, vPool) * (1.0 - 0.85 * smoothstep(250.0, 2500.0, length(vWW - cameraPosition)));
          vec3 nW = normalize(vec3(-dx * calm, 1.0, -dz * calm));
          normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
        }`)
  }
  mat.customProgramCacheKey = () => 'wanda-water-v1'
  return mat
}
