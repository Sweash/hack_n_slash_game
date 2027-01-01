// Shaders of the picture: shapes, shadows, lights, bloom and the final grading.
// Colors with light are calculated linear, the interface works in sRGB.

export const SCREEN_VERTEX = `#version 300 es
out vec2 screenPoint;
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  screenPoint = corner;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`

// One instance per shape, see `web/batch.js` for the meaning of the numbers.
export const INSTANCE_INPUTS = `
layout(location = 0) in vec4 place;
layout(location = 1) in vec4 traits;
layout(location = 2) in vec4 tint;
layout(location = 3) in vec4 source;
layout(location = 4) in vec4 extras;
const vec2 VIEW = vec2(960.0, 540.0);
vec2 cornerPoint() { return vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0; }
vec4 onScreen(vec2 spot) { return vec4(spot.x / VIEW.x * 2.0 - 1.0, 1.0 - spot.y / VIEW.y * 2.0, 0.0, 1.0); }
`

export const SHAPE_VERTEX = `#version 300 es
precision highp float;
precision highp int;
${INSTANCE_INPUTS}
out vec2 local;
out vec2 spot;
flat out vec2 halfSize;
flat out ivec4 kinds;
flat out vec4 color;
flat out vec4 origin;
flat out vec4 details;
void main() {
  local = cornerPoint() * place.zw;
  float sine = sin(traits.x);
  float cosine = cos(traits.x);
  spot = place.xy + vec2(cosine * local.x - sine * local.y, sine * local.x + cosine * local.y);
  halfSize = place.zw;
  kinds = ivec4(int(traits.y), int(traits.z), int(traits.w), 0);
  color = tint;
  origin = source;
  details = extras;
  gl_Position = onScreen(spot);
}`

export const LIGHT_LIBRARY = `
uniform sampler2D lightColor;
uniform sampler2D lightAim;
uniform vec4 ambient;
vec3 toLinear(vec3 value) { return value * value * (value * 0.3 + 0.7); }
vec3 toScreen(vec3 value) { return pow(max(value, 0.0), vec3(0.4545)); }
// Many lamps in one place add up without burning out the picture.
vec3 lampLight(vec2 spot) {
  vec3 light = textureLod(lightColor, spot, 0.0).rgb;
  float peak = max(light.r, max(light.g, light.b));
  return light / (1.0 + 0.66 * peak + 0.045 * peak * peak);
}
// Direction to the light in screen coordinates (y down) with height.
vec3 aimOfLight(vec4 aim) {
  vec2 flat2 = aim.xy / max(aim.z, 0.0001);
  float together = min(dot(flat2, flat2), 0.93);
  return normalize(vec3(flat2, sqrt(1.0 - together)));
}
`

export const SHAPE_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
precision mediump sampler2DArray;
in vec2 local;
in vec2 spot;
flat in vec2 halfSize;
flat in ivec4 kinds;
flat in vec4 color;
flat in vec4 origin;
flat in vec4 details;
uniform sampler2DArray colorPages;
uniform sampler2DArray normalPages;
uniform sampler2D glyphs;
uniform sampler2D noiseMap;
uniform sampler2D shadowMap;
uniform float pixel;
uniform float seconds;
uniform int layer;
// Always 0, see web/ground.js
uniform int nothing;
uniform vec2 camera;
${LIGHT_LIBRARY}
out vec4 outColor;

const float TAU = 6.2831853;

float coverage(float distance) { return clamp(0.5 - distance / pixel, 0.0, 1.0); }
float boxDistance(vec2 point, vec2 size, float radius) {
  vec2 away = abs(point) - size + radius;
  return length(max(away, 0.0)) + min(max(away.x, away.y), 0.0) - radius;
}
float grey(vec3 value) { return dot(value, vec3(0.3, 0.59, 0.11)); }
vec4 cloth(vec2 point) { return textureLod(noiseMap, point, 0.0); }
// Colors arrive in sRGB. The world is calculated linear.
vec3 working(vec3 value) { return layer == 3 ? value : toLinear(value); }
vec4 solid(vec3 value, float alpha) { return vec4(working(value) * alpha, alpha); }
// Light on top of the picture. In the world it also covers a little of what lies below, so many
// effects in one place reach a limit instead of turning everything white.
vec4 shining(vec3 value, float alpha) {
  vec3 light = working(value) * alpha;
  return vec4(light, layer == 3 ? 0.0 : 0.42 * min(max(light.r, max(light.g, light.b)), 1.0));
}
vec4 over(vec4 upper, vec4 lower) { return upper + lower * (1.0 - upper.a); }

vec3 litFlat(vec3 value, vec2 screen) {
  vec3 light = ambient.rgb + lampLight(screen);
  float shadow = layer == 0 ? 1.0 - textureLod(shadowMap, screen, 0.0).r : 1.0;
  return value * clamp(light * shadow, 0.0, 2.2);
}

vec4 textured(vec2 screen, vec2 gradX, vec2 gradY) {
  vec2 raw = details.xy;
  vec2 share = local / raw * 0.5 + 0.5;
  vec2 uv = mix(origin.xy, origin.zw, share);
  vec2 stepX = gradX / raw * 0.5 * (origin.zw - origin.xy);
  vec2 stepY = gradY / raw * 0.5 * (origin.zw - origin.xy);
  float page = float(kinds.z);
  bool within = all(greaterThanEqual(share, vec2(0.0))) && all(lessThanEqual(share, vec2(1.0)));
  vec4 texel = within ? textureGrad(colorPages, vec3(uv, page), stepX, stepY) : vec4(0.0);
  int flags = kinds.y;
  bool mirrored = (flags & 64) != 0;
  float alpha = texel.a;
  vec4 outline = vec4(0.0);
  if ((flags & 8) != 0) {
    float around = 0.0;
    float thick = raw.y > 50.0 ? 1.9 : 1.0;
    for (int turn = 0; turn < 12 + nothing; turn++) {
      float angle = float(turn) * TAU / 12.0;
      for (int ring = 0; ring < 2 + nothing; ring++) {
        vec2 near = share + vec2(cos(angle), sin(angle)) * (ring == 0 ? 1.1 : 2.6) * thick / raw * 0.5;
        if (any(lessThan(near, vec2(0.0))) || any(greaterThan(near, vec2(1.0)))) continue;
        around = max(around, textureGrad(colorPages, vec3(mix(origin.xy, origin.zw, near), page), stepX, stepY).a * (ring == 0 ? 1.0 : 0.36));
      }
    }
    // Golden, or in the color of the figure when it has one
    vec3 gold = (color.r >= 0.0 ? toLinear(color.rgb) : vec3(1.0, 0.62, 0.16)) * (0.95 + 0.25 * sin(seconds * 4.0 + details.w * 9.0));
    outline = vec4(gold * around * 1.1, around * 0.85) * color.a;
  }
  if (alpha < 0.004) {
    if (outline.a <= 0.0) discard;
    return layer == 3 ? vec4(toScreen(outline.rgb), outline.a) : outline;
  }
  vec3 base = toLinear(texel.rgb / alpha);
  if (color.r >= 0.0 && (flags & 8) == 0) base *= toLinear(color.rgb);
  float visible = color.a;
  vec3 edgeGlow = vec3(0.0);
  if ((flags & 32) != 0) {
    // Burns away from the feet to the head
    float pattern = cloth(share * raw * 0.012 + details.w).g * 0.75 + (1.0 - share.y) * 0.25;
    float line = (1.0 - color.a) * 1.02;
    float rest = pattern - line;
    if (rest < 0.0) discard;
    edgeGlow = vec3(3.4, 0.95, 0.18) * (1.0 - smoothstep(0.0, 0.06, rest)) * step(0.001, 1.0 - color.a);
    base *= smoothstep(0.02, 0.16, rest) * 0.85 + 0.15;
    visible = 1.0;
  }
  vec3 result;
  if (kinds.x == 8) {
    result = base;
  } else {
    vec4 shape = textureGrad(normalPages, vec3(uv, page), stepX, stepY);
    vec2 slope = shape.xy * 2.0 - 1.0;
    if (mirrored) slope.x = -slope.x;
    vec3 normal = vec3(slope.x, -slope.y, sqrt(max(1.0 - dot(slope, slope), 0.04)));
    float glow = shape.z;
    if ((flags & 16) != 0) {
      // Portrait: fixed warm key light and a cold edge
      vec3 key = vec3(1.25, 1.12, 0.95) * max(dot(normal, normalize(vec3(-0.55, -0.65, 0.7))), 0.0) * 1.35;
      vec3 rim = vec3(0.35, 0.45, 0.75) * pow(max(dot(normal, normalize(vec3(0.85, -0.2, 0.15))), 0.0), 2.0);
      result = base * (key + rim + vec3(0.34, 0.31, 0.38));
    } else {
      vec2 there = kinds.x == 12 ? screen : vec2(screen.x, 1.0 - mix(spot.y, details.z, 0.75) / 540.0);
      vec3 light = lampLight(there);
      vec3 aim = aimOfLight(textureLod(lightAim, there, 0.0));
      float facing = dot(normal, aim);
      float diffuse = max(facing * 0.8 + 0.2, 0.0) * 1.45;
      float shine = pow(max(dot(normal, normalize(aim + vec3(0.0, 0.0, 1.0))), 0.0), 26.0);
      float sky = 0.62 + 0.62 * max(dot(normal, normalize(vec3(-0.4, -0.75, 0.5))), 0.0);
      float rim = pow(1.0 - normal.z, 2.5) * max(facing + 0.25, 0.0);
      result = base * (ambient.rgb * sky * 1.8 + light * diffuse * 1.15) + light * (0.12 * shine + 0.3 * rim);
      if (kinds.x == 12) result *= pow(1.0 - textureLod(shadowMap, screen, 0.0).r, 1.8);
    }
    result += base * glow * 1.9;
    if ((flags & 2) != 0) {
      float tongue = cloth(vec2(share.x * 0.35 + details.w, share.y * 0.4 + seconds * 0.55)).r;
      result = mix(result, vec3(1.7, 0.42, 0.05) * (0.1 + 0.8 * min(grey(result), 0.5) + 0.5 * tongue), 0.06 + 0.42 * smoothstep(0.4, 0.75, tongue) * (0.12 + 0.88 * share.y));
    }
    float brim = (1.0 - normal.z) * (1.0 - normal.z);
    // Slowed: cold but still in its own colors
    if ((flags & 4) != 0) result = mix(result, vec3(0.2, 0.5, 1.0) * (grey(result) * 1.1 + 0.04), 0.4) + vec3(0.05, 0.16, 0.3) * brim;
    // Strong lamps never wash the colors out of a figure.
    float top = max(result.r, max(result.g, result.b));
    result /= 1.0 + max(top - 0.5, 0.0) * 0.75;
    // Hit: brighter in its own colors with a warm edge, never plain white
    if ((flags & 1) != 0) result = min(result * 1.25 + base * 0.32, vec3(1.3)) + vec3(1.0, 0.72, 0.4) * brim * 0.9;
    // Bosses carry their color on the edge
    if ((flags & 8) != 0 && raw.y > 50.0 && color.r >= 0.0) result += toLinear(color.rgb) * brim * 0.3;
  }
  result += edgeGlow;
  vec4 body = vec4(result * alpha * visible, alpha * visible);
  // Never below the figure, a veiled one would take its color.
  body = over(body, outline * (1.0 - alpha));
  return layer == 3 ? vec4(toScreen(body.rgb / max(body.a, 0.001)) * body.a, body.a) : body;
}

vec4 particle() {
  float size = min(halfSize.x, halfSize.y);
  vec2 point = local / halfSize;
  float radius = length(point);
  int kind = kinds.y;
  float seed = details.w;
  if (kind == 0) {
    float beam = exp(-abs(point.y) * 7.0) * (1.0 - smoothstep(0.1, 1.0, abs(point.x)));
    return shining(mix(color.rgb, vec3(1.0, 0.97, 0.9), beam * 0.6), beam * color.a * 2.0);
  }
  if (kind == 1) {
    vec4 cloud = cloth(point * 0.1 + seed * vec2(1.0, 3.7));
    float body = (1.0 - smoothstep(0.15, 1.0, radius + (cloud.g - 0.5) * 0.9)) * color.a;
    float shade = 0.75 + 0.55 * (cloud.r - 0.5) - 0.25 * point.y;
    vec3 value = working(color.rgb * shade);
    if (layer == 1) value *= ambient.rgb + lampLight(vec2(spot.x / 960.0, 1.0 - spot.y / 540.0));
    return vec4(value * body, body);
  }
  if (kind == 2) {
    float edge = radius + (cloth(point * 0.05 + seed).r - 0.5) * 0.7;
    float body = 1.0 - smoothstep(0.62, 0.72, edge);
    float gloss = 1.0 - smoothstep(0.0, 0.3, length(point - vec2(-0.22, -0.28)));
    return solid(color.rgb + 0.35 * gloss, body * color.a);
  }
  if (kind == 3) {
    float turn = cos(seed * 25.0 + seconds * 5.0);
    float body = coverage(boxDistance(local / vec2(0.3 + 0.7 * abs(turn), 1.0), vec2(size * 0.55, size * 0.75), 0.0));
    float lines = step(0.55, fract(local.y / max(size * 0.28, 0.6))) * step(abs(local.x), size * 0.32);
    return solid(color.rgb * (0.72 + 0.28 * turn) * (1.0 - 0.3 * lines), body * color.a);
  }
  if (kind == 4) {
    float core = 1.0 - smoothstep(0.08, 0.3, radius);
    float halo = pow(max(1.0 - radius, 0.0), 2.5);
    float beat = 0.75 + 0.25 * sin(seconds * 17.0 + seed * 40.0);
    return shining(mix(color.rgb, vec3(1.0, 0.9, 0.65), core), (core * 1.5 + halo * 0.8) * beat * color.a);
  }
  if (kind == 5) {
    float turn = abs(cos(seconds * 7.0 + seed * 20.0)) * 0.85 + 0.15;
    vec2 face = vec2(local.x / turn, local.y);
    float distance = length(face) - size * 0.72;
    float rim = smoothstep(-size * 0.24, -size * 0.14, distance);
    float shine = smoothstep(0.35, 0.0, abs(face.x + face.y * 0.6) / size) * 0.55;
    return solid(color.rgb * (0.72 + 0.35 * rim) + shine, coverage(distance) * color.a);
  }
  vec2 arms = abs(point);
  float star = max(1.0 - pow(pow(arms.x + 0.001, 0.55) + pow(arms.y + 0.001, 0.55), 1.82), 0.0);
  float halo = pow(max(1.0 - radius, 0.0), 2.0) * 0.55;
  return shining(mix(color.rgb, vec3(1.0), star * 0.7), (star * 1.9 + halo) * color.a);
}

// Crafted surfaces for windows, cards and buttons.
vec4 panel() {
  int style = kinds.y;
  vec2 size = details.xy;
  vec2 point = local;
  float narrow = min(size.x, size.y);
  bool accent = color.r >= 0.0;
  vec3 gold = vec3(0.98, 0.78, 0.36);
  vec4 wide = cloth(point / 210.0 + size * 0.0031);
  vec4 fine = cloth(point / 47.0 + size.yx * 0.013);
  float upward = clamp(0.5 - point.y / size.y * 0.5, 0.0, 1.0);

  if (style == 1 || style == 2) {
    float ragged = (fine.g - 0.5) * 2.6 + (cloth(point / 16.0).r - 0.5) * 1.4;
    float distance = boxDistance(point, size - 1.0, 3.0) + ragged;
    float shade = 1.0 - smoothstep(-6.0, 12.0, boxDistance(point - vec2(0.0, 5.0), size - 3.0, 6.0));
    vec4 result = vec4(0.0, 0.0, 0.0, shade * 0.62);
    if (style == 2) {
      float halo = exp(-max(boxDistance(point, size, 4.0), 0.0) / 5.0);
      result = over(vec4(gold * halo * 0.85, halo * 0.35), result);
    }
    float fibre = cloth(vec2(point.x / 34.0, point.y / 260.0) + 0.3).b * 0.5 + cloth(vec2(point.x / 300.0, point.y / 28.0)).b * 0.5;
    // The noise repeats, so two turned samples of different size share the sheet. Their mix comes
    // from a third one that is larger than any page.
    vec2 turned = vec2(point.x * 0.81 + point.y * 0.59, point.y * 0.81 - point.x * 0.59);
    vec4 broad = cloth(turned / 611.0 + size * 0.0017);
    wide = mix(wide, cloth(turned.yx / 337.0 + size.yx * 0.0023), smoothstep(0.35, 0.65, broad.b));
    float cloud = wide.g * 0.45 + broad.g * 0.3;
    vec3 sheet = mix(vec3(0.8, 0.7, 0.515), vec3(0.955, 0.895, 0.745), smoothstep(0.2, 0.68, cloud + upward * 0.3 + 0.08));
    sheet *= 0.93 + 0.14 * fibre;
    float blot = smoothstep(0.6, 0.72, wide.r * 0.55 + broad.r * 0.45);
    sheet = mix(sheet, sheet * vec3(0.91, 0.84, 0.71), 0.5 * blot);
    float burnt = smoothstep(-15.0 - 9.0 * wide.b, -1.0, distance + (fine.r - 0.5) * 7.0);
    sheet = mix(sheet, vec3(0.5, 0.31, 0.15), burnt * burnt * 0.72);
    sheet = mix(sheet, vec3(0.16, 0.08, 0.045), smoothstep(-2.8, -0.4, distance));
    float frame = abs(boxDistance(point, size - 6.5, 2.0));
    vec3 ink = accent ? color.rgb : vec3(0.42, 0.25, 0.13);
    sheet = mix(sheet, ink, (1.0 - smoothstep(0.25, 0.9, frame)) * (accent ? 0.85 : 0.5) * (0.65 + 0.5 * fine.b));
    if (style == 2) {
      float rim = 1.0 - smoothstep(1.3, 2.0, abs(boxDistance(point, size - 2.0, 4.0)));
      sheet = mix(sheet * 1.035, gold * (0.68 + 0.5 * upward + 0.25 * sin((point.x + point.y) * 0.05 - seconds * 2.4)), rim);
      distance = min(distance, abs(boxDistance(point, size - 2.0, 4.0)) - 2.0);
    }
    float body = coverage(distance);
    result = over(vec4(sheet * body, body), result);
    return result * color.a;
  }

  if (style == 3) {
    // Window of forged metal with rivets
    float distance = boxDistance(point, size, 7.0);
    float shade = exp(-max(boxDistance(point - vec2(0.0, 6.0), size - 2.0, 8.0), 0.0) / 7.0);
    vec4 result = vec4(0.0, 0.0, 0.0, shade * 0.75);
    float depth = -distance;
    float bar = 9.0;
    vec3 inner = mix(vec3(0.075, 0.058, 0.095), vec3(0.135, 0.105, 0.155), upward) * (0.86 + 0.3 * wide.g);
    float hollow = 1.0 - smoothstep(0.0, 16.0, depth - bar);
    inner *= 1.0 - 0.6 * hollow;
    float brushed = cloth(abs(point.x) / size.x > abs(point.y) / size.y ? vec2(point.x / 9.0, point.y / 240.0) : vec2(point.x / 240.0, point.y / 9.0)).b;
    vec3 metal = accent ? mix(color.rgb, vec3(0.45), 0.35) : vec3(0.46, 0.4, 0.37);
    vec2 slope = vec2(boxDistance(point + vec2(0.7, 0.0), size, 7.0) - boxDistance(point - vec2(0.7, 0.0), size, 7.0), boxDistance(point + vec2(0.0, 0.7), size, 7.0) - boxDistance(point - vec2(0.0, 0.7), size, 7.0)) / 1.4;
    float bevel = depth < 2.4 ? 1.0 : depth > bar - 2.2 ? -1.0 : 0.0;
    float sunny = dot(slope, normalize(vec2(-0.45, -0.9))) * bevel;
    metal *= (0.56 + 0.32 * brushed + 0.22 * upward) * (1.0 + 0.62 * sunny);
    metal = mix(metal, vec3(0.32, 0.16, 0.085), 0.55 * smoothstep(0.54, 0.7, fine.g * 0.6 + wide.r * 0.4));
    vec2 corner = abs(point) - size + 14.0;
    float plate = max(-corner.x - 9.0, -corner.y - 9.0);
    vec2 gap = vec2((size.x - 14.0) / max(floor(size.x / 34.0), 1.0), (size.y - 14.0) / max(floor(size.y / 34.0), 1.0));
    vec2 near = abs(point.y) > size.y - bar ? vec2(mod(point.x + size.x - 14.0 + gap.x * 0.5 + gap.x * 40.0, gap.x) - gap.x * 0.5, abs(point.y) - size.y + bar * 0.5) : vec2(abs(point.x) - size.x + bar * 0.5, mod(point.y + size.y - 14.0 + gap.y * 0.5 + gap.y * 40.0, gap.y) - gap.y * 0.5);
    float rivet = length(near);
    metal *= 1.0 - 0.55 * (1.0 - smoothstep(1.9, 3.6, rivet));
    metal = mix(metal, vec3(0.86, 0.75, 0.6) * (0.55 + 0.55 * clamp(-dot(near, vec2(0.35, 0.8)) * 0.6 + 0.35, 0.0, 1.0)), 1.0 - smoothstep(1.6, 2.2, rivet));
    vec3 value = depth < bar ? metal : inner;
    value *= 0.35 + 0.65 * smoothstep(0.0, 1.3, depth);
    value *= 1.0 - 0.75 * (1.0 - smoothstep(0.0, 1.2, abs(depth - bar)));
    float body = coverage(distance);
    float solidity = depth < bar ? 1.0 : 0.965;
    result = over(vec4(value * body * solidity, body * solidity), result);
    return result * color.a;
  }

  if (style == 10) {
    // Banner pressed from red wax
    float wave = (cloth(vec2(point.x / 190.0, 0.13)).r - 0.5) * 6.0 * sign(point.y) + (cloth(vec2(point.y / 60.0, point.x / 400.0 + 0.6)).g - 0.5) * 7.0;
    float distance = boxDistance(point, size - vec2(2.0, 2.5), min(narrow * 0.55, 16.0)) + wave * 0.55;
    float shade = 1.0 - smoothstep(-4.0, 10.0, distance - 1.0 + mix(2.0, -4.0, smoothstep(-14.0, 14.0, point.y)));
    vec4 result = vec4(0.0, 0.0, 0.0, shade * 0.6);
    vec3 wax = accent ? color.rgb : vec3(0.63, 0.085, 0.1);
    float swell = smoothstep(0.0, 7.0, -distance);
    float dent = smoothstep(6.0, 7.5, -distance) * (1.0 - smoothstep(8.0, 9.5, -distance));
    float light = 0.62 + 0.36 * upward + 0.32 * (1.0 - swell) * clamp(-point.y / size.y * 2.0, -1.0, 1.0) - 0.2 * dent + 0.18 * (wide.g - 0.5);
    float gloss = smoothstep(0.56, 0.7, wide.b * 0.55 + upward * 0.38) * 0.2 + 0.35 * exp(-pow((-distance - 3.4) / 1.1, 2.0)) * smoothstep(0.55, 0.9, upward);
    vec3 value = wax * light + gloss * vec3(1.0, 0.72, 0.62);
    float body = coverage(distance);
    return over(vec4(value * body, body), result) * color.a;
  }

  // Glass, buttons, slots and tabs share one build up
  bool chosen = style == 5 || style == 8 || style == 12;
  bool tab = style == 11 || style == 12;
  bool slot = style == 7 || style == 8;
  bool button = style == 4 || style == 5 || style == 6;
  float radius = min(button || tab ? 6.0 : slot ? 5.0 : style == 9 ? 4.0 : 7.0, narrow);
  vec2 shifted = tab ? point - vec2(0.0, radius) : point;
  vec2 grown = tab ? size + vec2(0.0, radius) : size;
  float distance = boxDistance(shifted, grown, radius);
  if (tab) distance = max(distance, point.y - size.y);
  float depth = -distance;
  vec4 result = vec4(0.0);
  if (!slot && !tab) {
    float shade = exp(-max(boxDistance(point - vec2(0.0, 3.0), size - 1.0, radius + 1.0), 0.0) / 4.0);
    result = vec4(0.0, 0.0, 0.0, shade * 0.5);
  }
  if (chosen) {
    float halo = exp(-max(distance, 0.0) / 4.5) * (0.75 + 0.25 * sin(seconds * 4.0));
    result = over(vec4(gold * halo * 0.6, halo * 0.3), result);
  }
  vec3 value = vec3(0.0);
  float solidity = 1.0;
  vec3 edge = accent ? color.rgb : vec3(0.42, 0.34, 0.42);
  if (style == 0 || style == 9) {
    value = mix(vec3(0.05, 0.038, 0.07), vec3(0.15, 0.115, 0.18), upward * upward) + 0.03 * (wide.g - 0.5);
    float sheen = smoothstep(0.0, 1.0, upward) * (1.0 - smoothstep(-0.2, 0.25, (point.x + point.y * 1.6) / size.x + 0.35));
    value += 0.03 * sheen;
    solidity = style == 9 ? 0.96 : 0.82;
    if (style == 9) edge = accent ? color.rgb : vec3(0.72, 0.56, 0.3);
    float second = 1.0 - smoothstep(0.3, 0.9, abs(depth - 3.4));
    if (style == 9) value = mix(value, edge * 0.7, second * 0.6);
    value += 0.11 * (1.0 - smoothstep(0.0, 1.6, abs(depth - 1.9))) * upward;
  } else if (button) {
    vec3 dye = accent ? color.rgb : vec3(0.36, 0.215, 0.16);
    if (style == 5) dye = accent ? color.rgb * 1.15 : vec3(0.62, 0.36, 0.13);
    if (style == 6) dye = vec3(0.2, 0.185, 0.21);
    value = dye * (0.62 + 0.62 * smoothstep(0.0, 1.0, upward)) * (0.86 + 0.28 * fine.g);
    float bright = 1.0 - smoothstep(0.0, 1.5, abs(depth - 2.2));
    value += bright * (upward > 0.5 ? 0.24 : -0.1) * (style == 6 ? 0.35 : 1.0);
    edge = style == 6 ? vec3(0.27, 0.25, 0.28) : accent ? color.rgb * 0.45 : vec3(0.13, 0.07, 0.055);
    if (style == 5) edge = gold;
  } else if (slot) {
    value = vec3(0.062, 0.048, 0.078) * (0.8 + 0.5 * wide.g) + 0.055 * (1.0 - upward);
    value *= 1.0 - 0.62 * (1.0 - smoothstep(0.0, 9.0, depth)) * (0.4 + 0.6 * upward);
    edge = accent ? color.rgb : vec3(0.34, 0.28, 0.33);
    solidity = 0.94;
    if (style == 8) { edge = accent ? mix(color.rgb, gold, 0.35) : gold; value += gold * 0.09 * (1.0 - smoothstep(0.0, 14.0, depth)); }
  } else {
    value = style == 12 ? mix(vec3(0.17, 0.125, 0.175), vec3(0.34, 0.235, 0.2), upward) : mix(vec3(0.07, 0.055, 0.085), vec3(0.135, 0.105, 0.145), upward);
    value *= 0.9 + 0.22 * fine.g;
    if (style == 12) edge = gold;
  }
  float line = 1.0 - smoothstep(chosen ? 1.5 : 1.0, chosen ? 2.1 : 1.6, abs(depth - 0.6));
  if (tab && point.y > size.y - 2.0) line = style == 12 ? 0.0 : line;
  value = mix(value, edge * (0.65 + 0.55 * upward), line);
  float body = coverage(distance);
  solidity = mix(solidity, 1.0, line);
  return over(vec4(value, 1.0) * body * solidity, result) * color.a;
}

vec4 gauge() {
  vec2 size = details.xy;
  float radius = min(size.y, 5.0);
  float distance = boxDistance(local, size, radius);
  float upward = 0.5 - local.y / size.y * 0.5;
  float shade = exp(-max(distance, 0.0) / 1.6);
  vec4 result = vec4(0.0, 0.0, 0.0, shade * 0.6);
  float border = min(max(size.y * 0.16, 0.7), 1.8);
  vec3 value = mix(vec3(0.085, 0.065, 0.1), vec3(0.03, 0.022, 0.04), upward);
  float depth = -distance;
  float inside = boxDistance(local, size - border, max(radius - border, 0.0));
  float width = (size.x - border) * 2.0;
  float along = local.x + size.x - border;
  float share = clamp(details.z, 0.0, 1.0);
  float front = share * width - along;
  float filled = clamp(front / pixel + 0.5, 0.0, 1.0) * coverage(inside) * step(0.0005, share);
  float curve = 1.0 - pow(abs(local.y / (size.y - border)), 2.2) * 0.62;
  vec3 liquid = color.rgb * (0.42 + 0.72 * curve) * (0.9 + 0.2 * cloth(vec2(local.x / 90.0 - seconds * 0.12, local.y / 60.0)).g);
  liquid += 0.34 * smoothstep(0.62, 0.72, upward) * (1.0 - smoothstep(0.82, 0.9, upward));
  liquid += (color.rgb * 0.4 + 0.3) * exp(-max(front, 0.0) / max(size.y * 0.35, 1.0)) * step(share, 0.999);
  value = mix(value, liquid, filled);
  float frame = 1.0 - smoothstep(border - 0.35, border + 0.15, depth);
  value = mix(value, vec3(0.55, 0.47, 0.42) * (0.4 + 0.65 * upward), frame);
  float body = coverage(distance);
  result = over(vec4(value * body, body), result);
  if (layer != 3) result.rgb = toLinear(result.rgb / max(result.a, 0.001)) * result.a;
  return result * color.a;
}

// Warning of an attack: fills up until it happens. Forms: 0 circle, 1 line, 2 sector, 4 more for
// the outline alone. Always crimson on a darkened floor with a pale inner line. Own effects are
// gold, blue or green and never darken the floor, so nobody mistakes one for the other.
vec4 danger() {
  // In the interface layer only the bars need the outline again, see draw_dangers_on_top in view_hud.blood.
  if (layer == 3 && spot.y > 94.0 && (spot.y < 494.0 || spot.x > 140.0)) discard;
  bool bare = kinds.y >= 4;
  int form = kinds.y & 3;
  float share = details.z;
  float radius = length(local);
  float edge = radius - details.x;
  float along = radius / details.x;
  if (form == 1) {
    edge = boxDistance(local, vec2(details.x * 0.5, details.y), 3.0);
    along = local.x / details.x + 0.5;
  } else if (form == 2) {
    float side = abs(atan(local.y, local.x));
    edge = max(edge, min(radius, details.x) * sin(clamp(side - details.y, -1.57, 1.57)));
  }
  float inside = coverage(edge);
  float stripe = smoothstep(0.2, 0.75, sin((form == 1 ? local.x - abs(local.y) : radius * 1.2) * 0.24 - seconds * 9.0));
  float rim = exp(-abs(edge + 1.4) * 0.75);
  float front = exp(-abs(along - share) * details.x * 0.22) * inside;
  float blink = share > 0.72 ? 0.75 + 0.35 * sin(seconds * 34.0) : 1.0;
  vec3 hot = working(mix(vec3(1.0, 0.24, 0.26), vec3(1.0, 0.07, 0.16), smoothstep(0.1, 0.8, share)));
  float fill = bare ? 0.0 : inside * (0.1 + 0.13 * stripe + 0.27 * step(along, share) * (0.55 + 0.45 * along));
  float body = (fill + rim * 1.05 * blink + front * (bare ? 0.0 : 0.5)) * color.a;
  float pale = (1.0 - smoothstep(0.5, 1.3, abs(edge + 4.6))) * (bare ? 0.25 : 0.55) * color.a;
  float floorShade = bare ? 0.0 : inside * 0.42 * color.a;
  float power = layer == 3 ? 1.0 : 1.7;
  return vec4(hot * body * power + working(vec3(1.0, 0.8, 0.76)) * pale, min(body * 0.6 + floorShade + pale * 0.5, 1.0));
}

// Something flat on the ground. Styles: 0 fire, 1 web, 2 frost, 3 ring with progress, 4 spikes
vec4 patchOnGround() {
  int style = kinds.y;
  float radius = length(local) / details.x;
  float angle = atan(local.y, local.x);
  vec3 tone = toLinear(color.rgb);
  if (radius > 1.12) discard;
  if (style == 0) {
    vec4 slow = cloth(local / 260.0 + details.w);
    vec4 quick = cloth(local / 120.0 + vec2(details.w, seconds * 0.09));
    float edge = radius + (slow.g - 0.5) * 0.55;
    float body = 1.0 - smoothstep(0.72, 0.95, edge);
    float veins = smoothstep(0.32, 0.0, abs(quick.r - 0.5) * 2.2);
    float rim = smoothstep(0.5, 0.86, edge) * body;
    float beat = 0.8 + 0.2 * sin(seconds * 11.0 + details.w * 50.0);
    float heat = (0.2 + 0.75 * veins * quick.g + 0.7 * rim) * body * beat;
    return vec4(mix(tone, vec3(1.0, 0.75, 0.3), heat * 0.45) * (heat * 1.35 + body * 0.1), body * 0.36) * color.a;
  }
  if (style == 1) {
    float sector = 6.2831853 / 11.0;
    float turn = mod(angle + 6.2831853, sector) - sector * 0.5;
    float spoke = exp(-abs(sin(turn - sign(turn) * sector * 0.5)) * radius * details.x * 0.9);
    float bend = radius * (1.0 + 0.12 * cos(turn * 11.0 * 0.5));
    float rings = exp(-abs(fract(bend * 5.0) - 0.5) * details.x * 0.36) * step(radius, 0.98);
    float threads = max(spoke * step(radius, 1.0), rings);
    float rim = exp(-abs(radius - 0.99) * details.x * 0.5);
    float body = (threads * 0.75 + 0.16) * (1.0 - smoothstep(0.97, 1.01, radius));
    return vec4(tone * body + vec3(1.0, 0.1, 0.06) * rim * 0.9, min(body * 0.8 + rim * 0.4, 1.0)) * color.a;
  }
  if (style == 2) {
    vec4 slow = cloth(local / 90.0 + details.w);
    float arms = pow(abs(cos(angle * 3.0 + slow.r)), 14.0) + 0.6 * pow(abs(cos(angle * 6.0)), 30.0);
    float edge = radius * (1.25 - 0.35 * arms) + (slow.g - 0.5) * 0.3;
    float body = 1.0 - smoothstep(0.7, 1.0, edge);
    float glitter = smoothstep(0.62, 0.8, cloth(local / 24.0).r);
    return vec4(tone * body * (0.5 + 0.6 * arms + glitter), body * 0.45) * color.a;
  }
  if (style == 3) {
    float thick = 1.6 / details.x;
    float outer = exp(-abs(radius - 0.97) / thick);
    float inner = exp(-abs(radius - 0.9) / thick * 1.6) * 0.45;
    float around = fract(angle / 6.2831853 + 0.25);
    float ticks = step(0.82, fract(around * 36.0 + seconds * 0.12)) * smoothstep(0.02, 0.0, abs(radius - 0.935) - 0.02);
    float done = step(around, details.z);
    float band = done * smoothstep(0.045, 0.02, abs(radius - 0.935));
    float glow = pow(clamp(radius, 0.0, 1.0), 5.0) * step(radius, 0.97) * 0.16;
    float body = outer + inner + ticks * 0.45 + band * 1.25 + glow;
    return vec4(tone * body, body * 0.2) * color.a;
  }
  float count = 15.0;
  float around = fract((angle + details.w * 6.2831853) / 6.2831853 * count);
  float reach = details.z;
  float peak = 0.62 + 0.36 * reach;
  float narrow = (peak - radius) / 0.55;
  float side = abs(around - 0.5) * 2.0;
  float spike = smoothstep(0.0, 0.12, narrow - side) * smoothstep(0.38, 0.5, radius);
  float bright = smoothstep(0.35, 0.0, side) * 0.7 + 0.45 * step(0.5, around);
  float ring = exp(-abs(radius - peak) * details.x * 0.18) * 0.35;
  return vec4(tone * (spike * (0.35 + bright) + ring), spike * 0.8) * color.a;
}

// Standing flame, the point is its foot
vec4 flame() {
  float up = 0.5 - local.y / halfSize.y * 0.5;
  float seed = details.w;
  float tall = halfSize.y / halfSize.x;
  float sway = (cloth(vec2(seed, up * 0.16 - seconds * 0.34)).r - 0.5) * 1.5 * up;
  float lick = (cloth(vec2(local.x / 190.0 + seed, up * tall * 0.11 - seconds * 0.55)).b - 0.5) * 1.6 * up;
  float side = local.x / halfSize.x + sway + lick;
  float room = 0.86 * pow(max(1.0 - up, 0.0), 0.62) * smoothstep(-0.16, 0.2, up);
  float body = 1.0 - abs(side) / max(room, 0.001);
  float tongues = cloth(vec2(side * 0.16 + seed * 3.0, up * tall * 0.13 - seconds * 0.8)).b;
  float heat = clamp(body * 0.95 + tongues * 2.1 - 1.12 - up * 0.32, 0.0, 1.0) * smoothstep(0.0, 0.3, body);
  vec3 tone = toLinear(color.rgb);
  vec3 value = mix(tone * 0.9, tone + vec3(0.55, 0.42, 0.12), smoothstep(0.25, 0.75, heat));
  float power = smoothstep(0.02, 0.45, heat);
  return vec4(value * power * 1.1, power * 0.62) * color.a;
}

float boltPath(float along, float seed) {
  float slow = cloth(vec2(along * 0.32 + seed, seed * 1.7)).r - 0.5;
  float quick = cloth(vec2(along * 1.4 + seed * 2.3, seed)).b - 0.5;
  return (slow * 1.1 + quick * 0.34) * sqrt(max(sin(clamp(along, 0.0, 1.0) * 3.14159), 0.0));
}

// Lightning with two branches
vec4 bolt() {
  float size = details.x;
  float along = local.x / size + 0.5;
  float seed = fract(details.w + floor(seconds * 22.0) * 0.379);
  float wide = halfSize.y * 0.9;
  float away = abs(local.y - boltPath(along, seed) * wide);
  float core = exp(-pow(away / details.y, 2.0)) * 2.4 + exp(-away / (details.y * 3.6)) * 0.55;
  for (int number = 0; number < 2; number++) {
    float start = number == 0 ? 0.28 + 0.2 * seed : 0.55 + 0.15 * seed;
    if (along < start) continue;
    float part = (along - start) / 0.36;
    float lean = (number == 0 ? 1.0 : -1.0) * (fract(seed * 7.0) > 0.5 ? 1.0 : -1.0);
    float path = boltPath(start, seed) * wide + lean * part * wide * 0.55 + (cloth(vec2(along * 1.3 + seed * 5.0, seed * 3.0)).b - 0.5) * wide * 0.4 * part;
    float gap = abs(local.y - path);
    core += (exp(-pow(gap / (details.y * 0.6), 2.0)) * 1.3 + exp(-gap / (details.y * 2.2)) * 0.2) * max(1.0 - part, 0.0);
  }
  core *= smoothstep(0.0, 0.03, along) * smoothstep(1.0, 0.97, along);
  return vec4(mix(toLinear(color.rgb), vec3(1.0), clamp(core * 0.4, 0.0, 0.9)) * core, min(core * 0.2, 0.4)) * color.a;
}

// Paper tape with red print that rolls out from the hero
vec4 ribbon() {
  float along = local.x + details.x * 0.5;
  float reach = details.x * details.z;
  float wave = sin(along * 0.05 - seconds * 26.0) * details.y * 0.35 * smoothstep(0.0, 60.0, along);
  float across = (local.y - wave) / details.y;
  float fold = 0.5 + 0.5 * cos(along * 0.05 - seconds * 26.0 + 0.7);
  float body = coverage((abs(across) - 1.0) * details.y) * step(along, reach) * smoothstep(0.0, 14.0, along);
  float slant = fract((along + local.y * 0.9) / 26.0 - seconds * 1.5);
  float print = smoothstep(0.5, 0.54, slant) * smoothstep(0.98, 0.94, slant) * step(abs(across), 0.52);
  float border = step(0.78, abs(across));
  vec3 tone = toLinear(color.rgb) * (0.5 + 0.75 * fold);
  tone = mix(tone, vec3(0.5, 0.012, 0.03) * (0.5 + 0.5 * fold), max(print, border * 0.8) * 0.92);
  float tip = exp(-abs(along - reach) * 0.12) * exp(-across * across * 0.9);
  return vec4(tone * body * 0.95 + vec3(1.0, 0.8, 0.5) * tip, body * 0.95) * color.a;
}

void main() {
  int kind = kinds.x;
  vec2 screen = vec2(spot.x / 960.0, 1.0 - spot.y / 540.0);
  vec2 gradX = dFdx(local);
  vec2 gradY = dFdy(local);
  float alpha = color.a;
  if (kind == 7 || kind == 8 || kind == 12) {
    outColor = textured(screen, gradX, gradY);
  } else if (kind == 2) {
    vec2 uv = mix(origin.xy, origin.zw, local / halfSize * 0.5 + 0.5);
    vec3 ink = textureLod(glyphs, uv, 0.0).rgb;
    float dark = max(ink.g * details.x, ink.b * details.y);
    vec4 text = vec4(working(color.rgb) * ink.r, ink.r);
    outColor = over(text, vec4(working(vec3(0.045, 0.025, 0.06)) * dark, dark)) * alpha;
  } else if (kind == 13) {
    outColor = particle();
  } else if (kind == 0) {
    outColor = solid(color.rgb, alpha * coverage(boxDistance(local, details.xy, 0.0)));
    if (layer < 2) outColor.rgb = litFlat(outColor.rgb, screen);
  } else if (kind == 1) {
    outColor = solid(color.rgb, alpha * coverage(length(local) - details.x));
    if (layer < 2) outColor.rgb = litFlat(outColor.rgb, screen);
  } else if (kind == 3) {
    outColor = solid(color.rgb, alpha * coverage(abs(length(local) - details.x) - details.y * 0.5));
    if (layer < 2) outColor.rgb = mix(outColor.rgb, litFlat(outColor.rgb, screen), 0.5);
  } else if (kind == 5) {
    float fall = max(1.0 - length(local) / details.x, 0.0);
    outColor = shining(color.rgb, alpha * fall * fall * 1.15);
  } else if (kind == 11) {
    outColor = panel();
    if (layer != 3) outColor.rgb = toLinear(outColor.rgb / max(outColor.a, 0.001)) * outColor.a;
  } else if (kind == 16) {
    // Beam with a white hot core and running plasma
    float along = local.x + details.x * 0.5;
    float ends = smoothstep(0.0, details.y * 0.6, along) * smoothstep(0.0, details.y * 0.8, details.x - along);
    float wobble = (cloth(vec2(along / 130.0 - seconds * 1.9, details.w)).g - 0.5) * details.y * 0.55;
    float across = abs(local.y + wobble) / details.y;
    float core = exp(-pow(across * 5.2, 2.0));
    float halo = exp(-across * 3.6) * (0.65 + 0.7 * cloth(vec2(along / 80.0 - seconds * 2.6, local.y / 50.0)).r);
    outColor = shining(mix(color.rgb, vec3(1.0), core * 0.85), (core * 1.7 + halo * 0.85) * ends * alpha);
  } else if (kind == 17) {
    // Slash: bright front edge, fading streaks towards the inside
    float radius = length(local) / details.x;
    float side = atan(local.y, local.x) / max(details.y * 0.5, 0.01);
    float tip = 1.0 - smoothstep(0.55, 1.0, abs(side));
    float edge = 0.97 - 0.1 * side * side;
    float front = exp(-pow((radius - edge) * 24.0, 2.0));
    float inner = smoothstep(edge - 0.52, edge, radius) * step(radius, edge);
    float streak = 0.35 + 0.95 * cloth(vec2(radius * 0.55, side * 0.05 + details.w)).b;
    float body = inner * inner * streak * 0.75 + front * 1.5;
    outColor = shining(mix(color.rgb, vec3(1.0), front * 0.65), body * tip * alpha);
  } else if (kind == 18) {
    float radius = length(local);
    float ring = exp(-pow((radius - details.x) / max(details.y * 0.35, 1.0), 2.0));
    float trail = smoothstep(details.x - details.y * 2.2, details.x, radius) * step(radius, details.x);
    outColor = shining(color.rgb, (ring * 0.5 + trail * 0.14) * alpha * min(details.z, 1.5));
  } else if (kind == 19) {
    outColor = gauge();
  } else if (kind == 20) {
    outColor = danger();
  } else if (kind == 21) {
    outColor = patchOnGround();
  } else if (kind == 22) {
    outColor = flame();
  } else if (kind == 23) {
    outColor = bolt();
  } else if (kind == 24) {
    outColor = ribbon();
  } else {
    discard;
  }
}`

// Shadows lie on the ground: a soft spot below the feet and the outline of the figure,
// turned away from the light. Both read the position from the same instances.
export const SHADOW_VERTEX = `#version 300 es
precision highp float;
precision highp int;
${INSTANCE_INPUTS}
uniform int mode;
uniform sampler2D lightAim;
out vec2 local;
out vec2 uv;
flat out float page;
flat out float strength;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  local = cornerPoint();
  uv = mix(source.xy, source.zw, local * 0.5 + 0.5);
  page = traits.w;
  strength = 0.0;
  int flags = int(traits.z);
  if (int(traits.y) != 7 || (flags & 16) != 0) return;
  float share = (flags & 32) != 0 ? tint.a * tint.a : tint.a;
  vec2 foot = vec2(place.x, extras.z);
  if (mode == 0) {
    float width = min(extras.x * 1.0, 90.0);
    strength = 0.88 * share;
    gl_Position = onScreen(foot + local * vec2(width, width * 0.42));
    return;
  }
  vec4 aim = textureLod(lightAim, vec2(foot.x / VIEW.x, 1.0 - foot.y / VIEW.y), 0.0);
  float power = length(aim.xy);
  if (power < 0.015) return;
  vec2 away = -aim.xy / power;
  float top = foot.y - place.y;
  float height = top - local.y * extras.y;
  float stretch = 0.72;
  vec2 across = vec2(-away.y, away.x);
  if (across.x < 0.0) across = -across;
  across = normalize(mix(across, vec2(1.0, 0.0), 0.35));
  vec2 spot = foot + across * local.x * extras.x * 0.92 + away * max(height, -2.0) * stretch * vec2(1.0, 0.72);
  strength = min(power * 6.0, 0.8) * share;
  local.y = height / max(extras.y * 2.0, 1.0);
  gl_Position = onScreen(spot);
}`

export const SHADOW_FRAGMENT = `#version 300 es
precision mediump float;
precision highp int;
precision mediump sampler2DArray;
uniform int mode;
uniform sampler2DArray colorPages;
in vec2 local;
in vec2 uv;
flat in float page;
flat in float strength;
out vec4 outColor;
void main() {
  float value;
  if (mode == 0) {
    value = (1.0 - smoothstep(0.15, 1.0, length(local))) * strength;
  } else {
    value = texture(colorPages, vec3(uv, page), 1.0).a * strength * (1.0 - 0.6 * clamp(local.y, 0.0, 1.0));
  }
  outColor = vec4(value);
}`

export const LIGHT_VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec4 place;
layout(location = 1) in vec4 tint;
out vec2 local;
flat out vec3 color;
flat out float strength;
void main() {
  local = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 2.0 - 1.0;
  color = tint.rgb;
  strength = place.w;
  vec2 spot = place.xy + local * place.z;
  gl_Position = vec4(spot.x / 480.0 - 1.0, 1.0 - spot.y / 270.0, 0.0, 1.0);
}`

export const LIGHT_FRAGMENT = `#version 300 es
precision highp float;
in vec2 local;
flat in vec3 color;
flat in float strength;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outAim;
void main() {
  float distance = dot(local, local);
  if (distance > 1.0) discard;
  float window = (1.0 - distance) * (1.0 - distance);
  float power = strength * window / (1.0 + 2.2 * distance);
  outColor = vec4(color * power, 1.0);
  float weight = power * dot(color, vec3(0.3, 0.59, 0.11));
  // The lamp hangs a little above the ground.
  vec2 aim = -local / sqrt(distance + 0.05);
  outAim = vec4(aim * weight, weight, 1.0);
}`

export const GROUND_FRAGMENT = `#version 300 es
precision highp float;
in vec2 screenPoint;
uniform sampler2D colorMap;
uniform sampler2D slopeMap;
uniform sampler2D shadowMap;
uniform sampler2D noiseMap;
uniform vec2 wrapped;
uniform vec2 wide;
uniform vec2 mapSize;
uniform float seconds;
uniform float embers;
${LIGHT_LIBRARY}
out vec4 outColor;
void main() {
  vec2 spot = vec2(screenPoint.x, 1.0 - screenPoint.y) * vec2(960.0, 540.0);
  vec2 uv = (wrapped + spot) / mapSize;
  vec4 base = texture(colorMap, uv);
  vec4 slope = texture(slopeMap, uv);
  vec3 normal = vec3(slope.xy * 2.0 - 1.0, 0.0);
  normal.z = sqrt(max(1.0 - dot(normal.xy, normal.xy), 0.05));
  float macro = texture(noiseMap, (wide + spot) / 1900.0).g * 0.65 + texture(noiseMap, (wide + spot).yx / 4096.0 + 0.4).r * 0.6;
  vec3 albedo = toLinear(base.rgb) * (0.42 + 1.0 * macro);
  vec3 light = lampLight(screenPoint);
  vec3 aim = aimOfLight(texture(lightAim, screenPoint));
  vec2 blurred = vec2(1.1 / 480.0, 1.1 / 270.0);
  float shadow = 0.4 * texture(shadowMap, screenPoint).r;
  shadow += 0.15 * (texture(shadowMap, screenPoint + blurred).r + texture(shadowMap, screenPoint - blurred).r);
  shadow += 0.15 * (texture(shadowMap, screenPoint + vec2(blurred.x, -blurred.y)).r + texture(shadowMap, screenPoint + vec2(-blurred.x, blurred.y)).r);
  // Relative to a level floor, so that only the relief gets lighter or darker
  // Eyes see light in steps of powers, a linear shadow would look too weak.
  shadow = 1.0 - (1.0 - shadow) * (1.0 - shadow * 0.9);
  float diffuse = 0.88 * clamp(dot(normal, aim) / max(aim.z, 0.34), 0.0, 1.9);
  float sky = 0.5 + 0.62 * max(dot(normal, normalize(vec3(-0.45, -0.6, 0.75))), 0.0);
  vec3 viewed = normalize(vec3(0.0, 0.55, 1.0));
  float shine = pow(max(dot(normal, normalize(aim + viewed)), 0.0), 34.0) * slope.b * slope.b;
  vec3 result = albedo * (ambient.rgb * sky * 0.74 * (1.0 - 0.85 * shadow) + light * diffuse * (1.0 - shadow));
  result += light * shine * 0.42 * (1.0 - shadow);
  float beat = 0.72 + 0.5 * texture(noiseMap, (wide + spot) / 700.0 + vec2(seconds * 0.02, seconds * 0.035)).r;
  result += toLinear(base.rgb) * base.a * embers * beat * (1.0 - 0.6 * shadow);
  outColor = vec4(result, 1.0);
}`

export const BLOOM_DOWN = `#version 300 es
precision mediump float;
in vec2 screenPoint;
uniform sampler2D picture;
uniform vec2 texel;
uniform float threshold;
out vec4 outColor;
vec3 bright(vec2 spot) {
  vec3 value = min(texture(picture, spot).rgb, 8.0);
  if (threshold <= 0.0) return value;
  float peak = max(value.r, max(value.g, value.b));
  float soft = clamp(peak - threshold * 0.6, 0.0, threshold * 0.8);
  soft = soft * soft / (threshold * 1.6);
  return value * max(soft, peak - threshold) / max(peak, 0.001);
}
void main() {
  vec3 total = bright(screenPoint) * 4.0;
  total += bright(screenPoint + texel) + bright(screenPoint - texel);
  total += bright(screenPoint + vec2(texel.x, -texel.y)) + bright(screenPoint + vec2(-texel.x, texel.y));
  outColor = vec4(total / 8.0, 1.0);
}`

export const BLOOM_UP = `#version 300 es
precision mediump float;
in vec2 screenPoint;
uniform sampler2D picture;
uniform vec2 texel;
uniform float weight;
out vec4 outColor;
void main() {
  vec3 total = vec3(0.0);
  total += texture(picture, screenPoint + vec2(-2.0, 0.0) * texel).rgb + texture(picture, screenPoint + vec2(2.0, 0.0) * texel).rgb;
  total += texture(picture, screenPoint + vec2(0.0, -2.0) * texel).rgb + texture(picture, screenPoint + vec2(0.0, 2.0) * texel).rgb;
  total += 2.0 * (texture(picture, screenPoint + texel).rgb + texture(picture, screenPoint - texel).rgb);
  total += 2.0 * (texture(picture, screenPoint + vec2(texel.x, -texel.y)).rgb + texture(picture, screenPoint + vec2(-texel.x, texel.y)).rgb);
  outColor = vec4(total / 12.0 * weight, 1.0);
}`

export const FINAL_FRAGMENT = `#version 300 es
precision highp float;
in vec2 screenPoint;
uniform sampler2D picture;
uniform sampler2D bloom;
uniform sampler2D noiseMap;
uniform sampler2D lightColor;
uniform vec4 ambient;
uniform vec4 waves[8];
uniform float waveStrength[8];
uniform int waveCount;
uniform vec2 wide;
uniform vec4 fog;
uniform vec3 lift;
uniform vec3 gain;
uniform vec2 mood;
uniform float bloomPower;
uniform float seconds;
out vec4 outColor;
float random(vec2 spot) { return fract(sin(dot(spot, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 spot = vec2(screenPoint.x, 1.0 - screenPoint.y) * vec2(960.0, 540.0);
  vec2 shift = vec2(0.0);
  float boost = 0.0;
  for (int index = 0; index < waveCount; index++) {
    vec2 away = spot - waves[index].xy;
    float distance = length(away);
    float ring = exp(-pow((distance - waves[index].z) / max(waves[index].w, 2.0), 2.0));
    shift -= away / max(distance, 1.0) * ring * waveStrength[index] * 9.0;
    boost += ring * waveStrength[index] * 0.22;
  }
  vec2 from = clamp(screenPoint + vec2(shift.x / 960.0, -shift.y / 540.0), 0.001, 0.999);
  vec3 value = texture(picture, from).rgb;
  if (waveCount > 0 && dot(shift, shift) > 0.02) {
    vec2 split = vec2(shift.x / 960.0, -shift.y / 540.0) * 0.16;
    value.r = texture(picture, from + split).r;
    value.b = texture(picture, from - split).b;
  }
  value *= 1.0 + boost;
  // Slow fog in two layers that takes the color of the light
  vec2 drift = wide + spot;
  float thick = texture(noiseMap, drift / 1400.0 + vec2(seconds * 0.006, seconds * 0.0025)).g * texture(noiseMap, drift / 820.0 - vec2(seconds * 0.009, -seconds * 0.003)).r;
  thick = smoothstep(0.17, 0.55, thick) * fog.a;
  vec3 light = min(texture(lightColor, screenPoint).rgb, 1.6);
  value = mix(value, fog.rgb * (min(ambient.rgb, 0.4) + light * 0.5), clamp(thick, 0.0, 1.0));
  value += texture(bloom, from).rgb * bloomPower;
  // Grading: dark parts get a color, bright parts another one
  vec2 centered = (screenPoint - 0.5) * vec2(1.05, 0.95);
  float vignette = 1.0 - smoothstep(0.16, 0.62, dot(centered, centered) * 1.35) * 0.72;
  value *= vignette;
  value *= mood.x;
  // Very bright spots keep some color and never cover the figures in white
  float peak = max(value.r, max(value.g, value.b));
  value *= 1.0 / (1.0 + max(peak - 1.1, 0.0) * 0.4);
  value = value * (1.0 + value * 0.07) / (1.0 + value * 0.62);
  value = pow(max(value, 0.0), vec3(0.4545));
  float middle = dot(value, vec3(0.3, 0.59, 0.11));
  value = mix(vec3(middle), value, mood.y);
  value = value * gain + lift * (1.0 - value) * (1.0 - value);
  value = clamp(value, 0.0, 1.0);
  value = mix(value, value * value * (3.0 - 2.0 * value), 0.35);
  value += (random(gl_FragCoord.xy + fract(seconds) * 61.0) - 0.5) * 0.022;
  outColor = vec4(value, 1.0);
}`
