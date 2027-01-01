// The floor. Every place is a procedural material, baked in chunks into a texture that wraps
// around: only chunks that come into view are painted, so nothing repeats and scrolling is cheap.

const GROUND_CHUNK = 256
const GROUND_COLUMNS = 6
const GROUND_ROWS = 5
// Chunks this close to the picture are painted ahead, one per frame.
const GROUND_AHEAD = 110
// The title and the lobby come first.
const GROUND_FIRST = 6

export const NOISE_LIBRARY = `
uint scramble(uint value) {
  value = value * 747796405u + 2891336453u;
  uint word = ((value >> ((value >> 28u) + 4u)) ^ value) * 277803737u;
  return (word >> 22u) ^ word;
}
uvec2 scramble(uvec2 value) {
  value = value * 747796405u + 2891336453u;
  uvec2 word = ((value >> ((value >> 28u) + 4u)) ^ value) * 277803737u;
  return (word >> 22u) ^ word;
}
uvec4 scramble(uvec4 value) {
  value = value * 747796405u + 2891336453u;
  uvec4 word = ((value >> ((value >> 28u) + 4u)) ^ value) * 277803737u;
  return (word >> 22u) ^ word;
}
float random1(ivec2 cell, int salt) { return float(scramble(uint(cell.x) + scramble(uint(cell.y) + scramble(uint(salt)))) >> 8u) / 16777216.0; }
vec2 random2(ivec2 cell, int salt) { return vec2(scramble(uint(cell.x) + scramble(uint(cell.y) + scramble(uvec2(salt, salt + 57)))) >> 8u) / 16777216.0; }
// All four corners in one step, which keeps the program short.
float noise(vec2 point, int salt) {
  vec2 base = floor(point);
  vec2 part = point - base;
  part = part * part * part * (part * (part * 6.0 - 15.0) + 10.0);
  uvec2 cell = uvec2(ivec2(base));
  uvec2 rows = scramble(uvec2(cell.y, cell.y + 1u) + scramble(uint(salt)));
  vec4 corners = vec4(scramble(uvec4(cell.x, cell.x + 1u, cell.x, cell.x + 1u) + rows.xxyy) >> 8u) / 16777216.0;
  vec2 sides = mix(corners.xz, corners.yw, part.x);
  return mix(sides.x, sides.y, part.y);
}
float fractal(vec2 point, int octaves, int salt) {
  float total = 0.0;
  float weight = 0.5;
  for (int octave = 0; octave < octaves + nothing; octave++) {
    total += noise(point, salt + octave) * weight;
    point = mat2(1.6, 1.2, -1.2, 1.6) * point + 17.3;
    weight *= 0.5;
  }
  return total / (1.0 - weight * 2.0);
}
// Thin dark lines, 1 on the line.
float veins(vec2 point, float width, int salt) {
  float value = abs(fractal(point, 4, salt) - 0.5);
  return 1.0 - smoothstep(0.0, width, value);
}
vec2 turned(vec2 point, float angle) {
  float sine = sin(angle);
  float cosine = cos(angle);
  return vec2(cosine * point.x + sine * point.y, cosine * point.y - sine * point.x);
}
float boxDistance(vec2 point, vec2 halfSize) {
  vec2 away = abs(point) - halfSize;
  return length(max(away, 0.0)) + min(max(away.x, away.y), 0.0);
}
`

const GROUND_BAKE_START = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 origin;
uniform float texelSize;
// Always 0. Windows unrolls every loop with a known end, which made the first start take minutes.
uniform int nothing;
layout(location = 0) out vec4 outSurface;
layout(location = 1) out vec4 outShape;
${NOISE_LIBRARY}

struct Surface { vec3 color; float height; float gloss; float glow; };

// Stones between uneven joints: distance to the joint, identity and the inner point.
float joints(vec2 point, out ivec2 stone, out vec2 inside) {
  vec2 base = floor(point);
  float nearest = 9.0;
  vec2 closest = vec2(0.0);
  for (int row = -1; row <= 1 + nothing; row++) {
    for (int column = -1; column <= 1 + nothing; column++) {
      vec2 cell = base + vec2(column, row);
      vec2 away = cell + 0.5 + (random2(ivec2(cell), 3) - 0.5) * 0.72 - point;
      float distance = dot(away, away);
      if (distance < nearest) { nearest = distance; closest = away; stone = ivec2(cell); }
    }
  }
  inside = closest;
  float edge = 9.0;
  for (int row = -2; row <= 2 + nothing; row++) {
    for (int column = -2; column <= 2 + nothing; column++) {
      vec2 cell = base + vec2(column, row);
      vec2 away = cell + 0.5 + (random2(ivec2(cell), 3) - 0.5) * 0.72 - point;
      vec2 between = away - closest;
      if (dot(between, between) > 0.0001) edge = min(edge, dot(0.5 * (away + closest), normalize(between)));
    }
  }
  return edge;
}

// Branching cracks: joints of large bent stones, fading in and out. 1 on the crack.
float cracks(vec2 point, float spacing, float width, float share, int salt) {
  vec2 bent = point + 26.0 * (vec2(fractal(point * 0.024, 4, salt), fractal(point * 0.024, 4, salt + 9)) - 0.5) + 3.0 * (vec2(noise(point * 0.23, salt + 5), noise(point * 0.23, salt + 6)) - 0.5);
  ivec2 stone;
  vec2 inside;
  float edge = joints(bent / spacing + float(salt), stone, inside) * spacing;
  float there = smoothstep(1.0 - share, 1.12 - share, fractal(point * 1.7 / spacing + 7.0, 3, salt + 3));
  return (1.0 - smoothstep(width * 0.25, width, edge + (1.0 - there) * width * 1.2)) * there;
}

// Sheets of paper that lie around, painted over the surface below.
void papers(inout Surface surface, vec2 point, float spacing, float share, vec3 tone, int salt) {
  ivec2 cell = ivec2(floor(point / spacing));
  for (int row = -1; row <= 1 + nothing; row++) {
    for (int column = -1; column <= 1 + nothing; column++) {
      ivec2 place = cell + ivec2(column, row);
      if (random1(place, salt) > share) continue;
      vec2 middle = (vec2(place) + 0.5 + (random2(place, salt + 1) - 0.5) * 0.9) * spacing;
      vec2 size = vec2(9.0, 12.5) * (0.85 + 0.4 * random1(place, salt + 4));
      vec2 local = turned(point - middle, random1(place, salt + 3) * 6.283);
      local.x += 1.2 * sin(local.y * 0.22 + float(place.x));
      float edge = boxDistance(local, size) + (noise(local * 0.35, salt) - 0.5) * 1.6;
      surface.color *= 1.0 - 0.55 * (1.0 - smoothstep(0.0, 4.5, edge));
      float cover = 1.0 - smoothstep(-0.5, 0.4, edge);
      if (cover <= 0.0) continue;
      float line = smoothstep(0.62, 0.72, fract(local.y / 2.6)) * step(abs(local.x), size.x - 2.4) * step(abs(local.y), size.y - 2.6);
      line *= step(0.25, random1(ivec2(floor(local.x / 2.1), floor(local.y / 2.6)) + place * 31, salt + 7));
      vec3 sheet = tone * (0.72 + 0.28 * random1(place, salt + 6)) * (0.8 + 0.25 * fractal(local * 0.16 + float(place.y), 3, salt));
      sheet *= 1.0 - 0.45 * line;
      if (random1(place, salt + 8) > 0.72) {
        float stamp = abs(length(local - vec2(3.0, 5.0)) - 3.0);
        sheet = mix(sheet, vec3(0.5, 0.1, 0.1), 0.65 * (1.0 - smoothstep(0.4, 1.1, stamp)));
      }
      surface.color = mix(surface.color, sheet, cover);
      surface.height = mix(surface.height, 0.9 + 0.35 * sin(local.x * 0.3 + local.y * 0.13), cover);
      surface.gloss = mix(surface.gloss, 0.04, cover);
      surface.glow *= 1.0 - cover;
    }
  }
}
`

// One program per place: all of them in one took the compiler of Windows far too long.
const GROUND_PLACES = [
`Surface material(vec2 point) {
  Surface surface;
  float size = 64.0;
  vec2 grid = point / size;
  ivec2 tile = ivec2(floor(grid));
  vec2 local = (fract(grid) - 0.5) * size;
  bool wood = ((tile.x + tile.y) & 1) == 0;
  float grain = fractal(point * 0.09, 5, 11);
  float joint;
  if (wood) {
    bool flat_ = random1(tile, 5) > 0.5;
    vec2 along = flat_ ? local : local.yx;
    float board = floor((along.y + size * 0.5) / 16.0);
    float across = fract((along.y + size * 0.5) / 16.0) * 16.0;
    ivec2 plank = tile * 7 + ivec2(int(board), 3);
    float streak = fractal(vec2(along.x * 0.035 + random1(plank, 2) * 40.0, across * 0.55 + 9.0 * random1(plank, 6)), 5, 21);
    joint = min(min(across, 16.0 - across), size * 0.5 - abs(along.x));
    vec3 tone = mix(vec3(0.20, 0.115, 0.065), vec3(0.42, 0.265, 0.15), streak) * (0.75 + 0.45 * random1(plank, 4));
    surface.color = tone * (0.82 + 0.35 * smoothstep(0.42, 0.62, streak));
    surface.height = 1.1 + 0.5 * streak;
    surface.gloss = 0.45 * smoothstep(0.2, 0.85, grain);
    vec2 nail = vec2(abs(along.x) - size * 0.5 + 4.5, across - 8.0);
    float head = 1.0 - smoothstep(0.7, 1.4, length(nail));
    surface.color = mix(surface.color, vec3(0.09, 0.08, 0.08), head);
  } else {
    float corner = 3.0 + 9.0 * step(0.7, random1(tile, 9)) * noise(point * 0.08, 6);
    joint = -(boxDistance(local, vec2(size * 0.5 - corner)) - corner);
    float cloud = fractal(point * 0.045 + 5.0, 5, 31);
    vec3 tone = mix(vec3(0.25, 0.235, 0.21), vec3(0.45, 0.42, 0.36), cloud) * (0.8 + 0.35 * random1(tile, 4));
    float speck = step(0.8, noise(point * 0.9, 41));
    surface.color = tone * (1.0 - 0.16 * speck);
    surface.height = 1.4 + 0.45 * cloud;
    surface.gloss = 0.55 * smoothstep(0.2, 0.8, grain);
    float split = cracks(point, 44.0, 1.5, 0.52, 51) * step(0.35, random1(tile, 8));
    surface.color *= 1.0 - 0.6 * split;
    surface.height -= 0.8 * split;
  }
  float seam = 1.0 - smoothstep(0.5, 2.0, joint + (noise(point * 0.3, 7) - 0.5) * 1.2);
  surface.color = mix(surface.color, vec3(0.055, 0.045, 0.045), seam);
  surface.height -= 1.5 * (1.0 - smoothstep(0.0, 3.0, joint));
  surface.gloss *= 1.0 - seam;
  surface.glow = 0.0;
  // Threadbare rugs with torn edges
  vec2 room = vec2(430.0, 330.0);
  ivec2 cell = ivec2(floor(point / room));
  if (random1(cell, 60) < 0.62) {
    vec2 rug = point - (vec2(cell) + 0.5 + (random2(cell, 61) - 0.5) * 0.16) * room;
    if (random1(cell, 67) > 0.6) rug = rug.yx;
    rug = turned(rug, (random1(cell, 62) - 0.5) * 0.22);
    vec2 extent = vec2(112.0 + 34.0 * random1(cell, 63), 66.0 + 16.0 * random1(cell, 64));
    float inner = -boxDistance(rug, extent);
    float torn = fractal(point * 0.03, 5, 65);
    float hole = smoothstep(0.63, 0.645, torn);
    float cover = smoothstep(-0.5, 0.8, inner - 9.0 * max(torn - 0.48, 0.0) * 4.0) * (1.0 - hole);
    surface.color *= 1.0 - 0.5 * smoothstep(-7.0, 0.0, inner) * (1.0 - cover);
    if (cover > 0.0) {
      float weave = 0.5 + 0.5 * sin(rug.x * 2.1) * sin(rug.y * 2.1);
      vec2 motif = abs(fract(rug / 28.0) - 0.5) * 28.0;
      float diamond = abs(motif.x + motif.y - 10.0);
      float ornament = max(1.0 - smoothstep(0.7, 1.6, diamond), 1.0 - smoothstep(1.6, 2.6, length(motif)));
      float band = max(1.0 - smoothstep(0.8, 1.6, abs(inner - 7.0)), 1.0 - smoothstep(0.8, 1.6, abs(inner - 17.0)));
      float key = step(8.6, inner) * step(inner, 15.4) * step(0.5, fract((abs(rug.x) + abs(rug.y)) / 9.0));
      if (inner < 18.0) ornament = max(band, key * 0.75);
      float wear = smoothstep(0.66, 0.36, torn);
      float dye = random1(cell, 66);
      vec3 base = dye < 0.5 ? vec3(0.27, 0.075, 0.08) : dye < 0.8 ? vec3(0.085, 0.16, 0.165) : vec3(0.2, 0.14, 0.075);
      vec3 cloth = mix(base, vec3(0.47, 0.35, 0.18), ornament * 0.7 * (0.35 + 0.65 * wear));
      cloth *= (0.74 + 0.26 * weave) * (0.68 + 0.42 * wear);
      surface.color = mix(surface.color, cloth, cover);
      surface.height = mix(surface.height, 2.5 + 0.3 * weave + 0.35 * ornament, cover);
      surface.gloss *= 1.0 - cover;
    }
  }
  float dirt = fractal(point * 0.018, 5, 71);
  surface.color *= 0.62 + 0.6 * dirt;
  papers(surface, point, 150.0, 0.32, vec3(0.62, 0.56, 0.44), 81);
  return surface;
}`,
`Surface material(vec2 point) {
  Surface surface;
  vec2 bent = point + (vec2(fractal(point * 0.03, 3, 13), fractal(point * 0.03, 3, 14)) - 0.5) * 16.0;
  ivec2 stone;
  vec2 inside;
  float edge = joints(bent / vec2(72.0, 58.0), stone, inside) * 62.0;
  float cloud = fractal(point * 0.05, 5, 15);
  float tilt = dot(inside, random2(stone, 5) - 0.5);
  vec3 tone = mix(vec3(0.17, 0.21, 0.27), vec3(0.36, 0.42, 0.49), cloud) * (0.72 + 0.5 * random1(stone, 6));
  float chips = smoothstep(0.62, 0.7, fractal(point * 0.12, 3, 16));
  surface.color = tone * (1.0 - 0.25 * chips);
  surface.height = 2.4 * smoothstep(0.0, 5.0, edge) + 1.1 * cloud + 2.2 * tilt - 0.5 * chips;
  surface.gloss = 0.25;
  float split = cracks(point, 52.0, 1.5, 0.5, 17) * smoothstep(3.0, 8.0, edge);
  surface.color *= 1.0 - 0.55 * split;
  surface.height -= 1.0 * split;
  // Ice stands in the joints and in puddles
  float puddle = smoothstep(0.56, 0.6, fractal(point * 0.0085, 4, 18));
  float seam = 1.0 - smoothstep(1.0, 3.2, edge);
  float ice = max(puddle * 0.92, seam * 0.75);
  float crack = cracks(point, 80.0, 1.6, 0.62, 19) + 0.6 * cracks(point + 31.0, 38.0, 1.2, 0.5, 20);
  vec3 frozen = mix(vec3(0.13, 0.26, 0.36), vec3(0.3, 0.47, 0.57), fractal(point * 0.025, 4, 22)) + 0.3 * crack * puddle;
  surface.color = mix(surface.color, frozen, ice);
  surface.height = mix(surface.height, 1.7 + 0.12 * cloud + 0.25 * crack, ice * 0.9);
  surface.gloss = mix(surface.gloss, 1.0, ice);
  // Hoarfrost on the stones, thicker near the joints
  float needles = fractal(turned(point, 0.6) * 0.2 + 2.5 * fractal(point * 0.09, 3, 27), 5, 23);
  float mask = smoothstep(0.42, 0.75, fractal(point * 0.012 + 9.0, 4, 24) + 0.22 * (1.0 - smoothstep(0.0, 14.0, edge)) * noise(point * 0.06, 25));
  float frost = mask * smoothstep(0.34, 0.68, needles) * (1.0 - 0.6 * puddle);
  surface.color = mix(surface.color, vec3(0.62, 0.72, 0.8), 0.62 * frost);
  surface.height += 0.7 * frost;
  surface.gloss = max(surface.gloss, 0.55 * frost);
  surface.glow = 0.0;
  return surface;
}`,
`Surface material(vec2 point) {
  Surface surface;
  float size = 96.0;
  vec2 grid = point / size;
  ivec2 plate = ivec2(floor(grid));
  vec2 local = (fract(grid) - 0.5) * size;
  float kind = random1(plate, 2);
  float rust = fractal(point * 0.028, 5, 12);
  float fine = fractal(point * 0.16, 4, 13);
  float edge = size * 0.5 - max(abs(local.x), abs(local.y));
  vec3 steel = mix(vec3(0.17, 0.165, 0.17), vec3(0.29, 0.28, 0.27), fine) * (0.75 + 0.45 * random1(plate, 3));
  surface.height = 2.0;
  surface.gloss = 0.55;
  surface.glow = 0.0;
  if (kind < 0.42) {
    // Tread plate with raised diamonds
    vec2 cell = floor(turned(local, 0.7854) / 9.0);
    vec2 diamond = (fract(turned(local, 0.7854) / 9.0) - 0.5) * 9.0;
    if (mod(cell.x + cell.y, 2.0) > 0.5) diamond = diamond.yx;
    float bump = 1.0 - smoothstep(0.7, 1.7, length(diamond * vec2(0.36, 1.0)));
    surface.height += 1.1 * bump;
    steel *= 0.86 + 0.4 * bump;
  } else if (kind < 0.76) {
    // Grate, the heat below shines through
    bool upright = random1(plate, 4) > 0.5;
    vec2 along = upright ? local.yx : local;
    float bar = abs(fract(along.y / 12.0) - 0.5) * 12.0;
    float opening = (1.0 - smoothstep(2.4, 3.4, bar)) * smoothstep(9.0, 10.5, edge) * step(2.6, abs(along.x));
    float heat = smoothstep(0.3, 0.75, fractal(point * 0.017 + 3.0, 4, 14));
    steel = mix(steel, mix(vec3(0.03, 0.018, 0.014), vec3(0.85, 0.24, 0.04), heat * 0.7), opening);
    surface.height -= 2.6 * opening;
    surface.gloss *= 1.0 - opening;
    surface.glow = opening * heat * 0.4;
  } else {
    // Riveted patches
    vec2 patch_ = abs(local) - vec2(26.0, 18.0);
    float rim = max(patch_.x, patch_.y);
    float raised = 1.0 - smoothstep(-0.6, 0.6, rim);
    surface.height += 1.3 * raised;
    steel *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 4.0, abs(rim - 1.5)));
    float bolt = length(abs(local) - vec2(21.0, 13.0));
    surface.height += 1.2 * (1.0 - smoothstep(1.2, 2.6, bolt));
  }
  vec2 rivet = abs(local) - (size * 0.5 - 7.0);
  float bolt = length(rivet);
  surface.height += 1.6 * (1.0 - smoothstep(1.0, 3.0, bolt)) - 1.8 * (1.0 - smoothstep(0.6, 2.4, edge));
  steel *= 0.45 + 0.55 * smoothstep(0.3, 2.6, edge);
  steel *= 1.0 - 0.4 * (1.0 - smoothstep(0.0, 2.2, abs(bolt - 3.4)));
  float eaten = smoothstep(0.44, 0.66, rust + 0.16 * (fine - 0.5) + 0.1 * (1.0 - smoothstep(0.0, 16.0, edge)));
  vec3 oxide = mix(vec3(0.21, 0.085, 0.04), vec3(0.47, 0.215, 0.085), fractal(point * 0.09, 4, 15));
  surface.color = mix(steel, oxide, eaten * 0.85 * (1.0 - surface.glow));
  surface.height += 0.55 * eaten * fine;
  surface.gloss *= 1.0 - 0.85 * eaten;
  // Glowing cracks across the plates
  vec2 bent = point + 10.0 * (vec2(noise(point * 0.07, 31), noise(point * 0.07, 32)) - 0.5);
  float path = abs(fractal(bent * 0.0066, 3, 33) - 0.5);
  float torn = smoothstep(0.42, 0.62, fractal(point * 0.007 + 11.0, 3, 34));
  float crack = (1.0 - smoothstep(0.0, 0.011, path)) * torn;
  float around = (1.0 - smoothstep(0.0, 0.045, path)) * torn;
  surface.color = mix(surface.color * (1.0 - 0.65 * around), vec3(1.0, 0.34, 0.06), crack);
  surface.height -= 2.2 * crack;
  surface.glow = max(surface.glow, 0.5 * crack + 0.07 * around * around);
  surface.gloss *= 1.0 - around;
  surface.color *= 0.68 + 0.5 * fractal(point * 0.012, 4, 35);
  return surface;
}`,
`Surface material(vec2 point) {
  Surface surface;
  // Basket parquet: blocks of four staves in turning direction
  float size = 52.0;
  vec2 slant = turned(point, 0.7854);
  vec2 grid = slant / size;
  ivec2 block = ivec2(floor(grid));
  vec2 local = fract(grid) * size;
  vec2 along = ((block.x + block.y) & 1) == 0 ? local : local.yx;
  float stave = floor(along.y / 13.0);
  float across = fract(along.y / 13.0) * 13.0;
  ivec2 wood = block * 5 + ivec2(int(stave), 1);
  float streak = fractal(vec2(along.x * 0.04 + 60.0 * random1(wood, 2), across * 0.5 + 20.0 * random1(wood, 3)), 5, 11);
  float edge = min(min(across, 13.0 - across), min(along.x, size - along.x));
  vec3 tone = mix(vec3(0.165, 0.095, 0.055), vec3(0.4, 0.25, 0.13), streak) * (0.7 + 0.55 * random1(wood, 4));
  float polish = fractal(point * 0.014, 4, 12);
  surface.color = tone * (0.72 + 0.5 * polish);
  surface.height = 1.4 * smoothstep(0.0, 1.8, edge) + 0.5 * streak + 0.7 * (random1(wood, 6) - 0.5);
  surface.gloss = 0.75 * smoothstep(0.25, 0.75, polish);
  surface.color *= 0.4 + 0.6 * smoothstep(0.1, 1.5, edge);
  float missing = step(0.965, random1(wood, 8));
  surface.color = mix(surface.color, vec3(0.05, 0.04, 0.045) * (0.7 + 0.6 * polish), missing);
  surface.height -= 2.0 * missing * smoothstep(0.0, 1.5, edge);
  surface.gloss *= 1.0 - missing;
  surface.glow = 0.0;
  float heap = fractal(point * 0.0062, 4, 13);
  float many = smoothstep(0.4, 0.66, heap);
  papers(surface, point, 46.0, 0.08 + 0.42 * many, vec3(0.42, 0.36, 0.26), 101);
  papers(surface, point + 23.0, 40.0, 0.02 + 0.6 * many, vec3(0.48, 0.42, 0.31), 121);
  papers(surface, point + 11.0, 58.0, 0.03 + 0.45 * many, vec3(0.54, 0.49, 0.38), 141);
  float ink = smoothstep(0.7, 0.725, fractal(point * 0.021 + 5.0, 4, 14));
  surface.color = mix(surface.color, vec3(0.03, 0.03, 0.055), 0.85 * ink);
  surface.gloss = max(surface.gloss, 0.9 * ink);
  return surface;
}`,
`Surface material(vec2 point) {
  Surface surface;
  vec2 bent = point + 40.0 * (vec2(fractal(point * 0.01, 3, 11), fractal(point * 0.01, 3, 12)) - 0.5);
  float dune = fractal(bent * 0.008, 5, 13);
  float ripple = 0.5 + 0.5 * sin(bent.y * 0.34 + 7.0 * fractal(point * 0.013, 3, 14) + bent.x * 0.06);
  float grain = noise(point * 1.7, 15);
  float coarse = noise(point * 0.7, 16);
  float windy = smoothstep(0.4, 0.65, fractal(point * 0.006 + 8.0, 3, 17));
  surface.color = mix(vec3(0.36, 0.245, 0.14), vec3(0.6, 0.445, 0.265), dune) * (0.84 + 0.2 * grain + 0.09 * coarse);
  surface.color *= 1.0 + 0.1 * windy * (ripple - 0.5);
  surface.height = 3.5 * dune + 0.75 * ripple * windy + 0.35 * grain + 0.3 * coarse;
  surface.gloss = 0.08;
  surface.glow = 0.0;
  // Old slabs where the sand was blown away
  ivec2 stone;
  vec2 inside;
  float edge = joints(point / 66.0, stone, inside) * 66.0;
  float bare = smoothstep(0.525, 0.57, fractal(point * 0.0075 + 20.0, 4, 18) + 0.035 * (random1(stone, 3) - 0.5));
  float slab = bare * smoothstep(1.0, 4.0, edge + (coarse - 0.5) * 2.0);
  vec3 rock = mix(vec3(0.25, 0.21, 0.18), vec3(0.44, 0.38, 0.32), fractal(point * 0.05, 4, 19)) * (0.75 + 0.4 * random1(stone, 5));
  surface.color = mix(surface.color, rock * (1.0 - 0.45 * cracks(point, 40.0, 1.5, 0.5, 20)), slab);
  surface.height = mix(surface.height, 5.0 + dot(inside, random2(stone, 6) - 0.5) * 3.0 + 0.5 * coarse, slab);
  // Pebbles
  ivec2 cell = ivec2(floor(point / 17.0));
  vec2 middle = (vec2(cell) + 0.25 + 0.5 * random2(cell, 21)) * 17.0;
  float pebble = length((point - middle) * vec2(0.8, 1.0)) - 2.6 * random1(cell, 22);
  float there = step(0.7, random1(cell, 23)) * (1.0 - slab);
  surface.color *= 1.0 - 0.35 * there * (1.0 - smoothstep(0.0, 2.0, pebble));
  float solid = there * (1.0 - smoothstep(-0.6, 0.3, pebble));
  surface.color = mix(surface.color, vec3(0.4, 0.35, 0.3) * (0.6 + 0.6 * random1(cell, 24)), solid);
  surface.height += 1.8 * solid * (1.0 - smoothstep(-2.5, 0.0, pebble));
  // Stains of earlier rounds
  float stain = smoothstep(0.65, 0.72, fractal(point * 0.0135 + 40.0, 5, 25));
  surface.color = mix(surface.color, surface.color * vec3(0.5, 0.27, 0.23), 0.75 * stain);
  surface.gloss += 0.25 * stain;
  float scrape = veins(turned(point, 0.5) * vec2(0.004, 0.05), 0.02, 26) * (1.0 - slab);
  surface.color *= 1.0 - 0.2 * scrape;
  surface.height -= 0.7 * scrape;
  return surface;
}`,
`Surface material(vec2 point) {
  Surface surface;
  float size = 128.0;
  vec2 grid = point / size;
  ivec2 slab = ivec2(floor(grid));
  vec2 local = (fract(grid) - 0.5) * size;
  float cloud = fractal(point * 0.032, 5, 11);
  float edge = size * 0.5 - max(abs(local.x), abs(local.y)) - 1.4 * noise(point * 0.12, 12);
  vec3 tone = mix(vec3(0.105, 0.09, 0.125), vec3(0.235, 0.205, 0.26), cloud) * (0.8 + 0.4 * random1(slab, 3));
  surface.color = tone;
  surface.height = 2.5 * smoothstep(0.0, 5.0, edge) + 0.7 * cloud + 3.0 * dot(local / size, random2(slab, 4) - 0.5);
  surface.gloss = 0.3 + 0.5 * smoothstep(0.45, 0.65, fractal(point * 0.011, 4, 13));
  // Carved signs: circles, rays and rows of runes
  float turn = floor(random1(slab, 5) * 4.0) * 1.5708;
  vec2 sign_ = turned(local, turn);
  float radius = length(sign_);
  float angle = atan(sign_.y, sign_.x);
  float kind = random1(slab, 6);
  float carved = 9.0;
  if (kind < 0.34) {
    carved = min(abs(radius - 46.0), abs(radius - 34.0));
    float part = floor((angle + 3.1416) / 0.3927);
    vec2 rune = vec2((fract((angle + 3.1416) / 0.3927) - 0.5) * 15.7, radius - 40.0);
    ivec2 letter = slab * 13 + ivec2(int(part), 7);
    float stroke = min(max(abs(rune.x - 2.0 * random1(letter, 1)), abs(rune.y) - 3.6), max(abs(rune.y - 2.5 * (random1(letter, 2) - 0.5) - rune.x * (random1(letter, 3) - 0.5)), abs(rune.x) - 3.2));
    carved = min(carved, stroke);
    float star = abs(abs(turned(sign_, floor((angle + 0.6283) / 1.2566) * 1.2566).x) - 13.0);
    if (radius < 33.0) carved = min(carved, star);
  } else if (kind < 0.62) {
    carved = abs(max(abs(sign_.x), abs(sign_.y)) - 48.0);
    float quarter = abs(length(sign_ - vec2(48.0)) - 40.0);
    if (max(abs(sign_.x), abs(sign_.y)) < 48.0) carved = min(carved, min(quarter, abs(length(sign_ + vec2(48.0)) - 40.0)));
  }
  float worn = smoothstep(0.3, 0.55, fractal(point * 0.04, 4, 14));
  float groove = (1.0 - smoothstep(0.6, 1.7, carved)) * worn;
  surface.color *= 1.0 - 0.72 * groove;
  surface.height -= 1.6 * groove;
  float awake = smoothstep(0.5, 0.68, fractal(point * 0.0065 + 6.0, 3, 15));
  surface.glow = 0.24 * groove * awake;
  surface.color = mix(surface.color, vec3(0.36, 0.2, 0.62), groove * awake);
  float split = cracks(point, 88.0, 1.9, 0.52, 16);
  surface.color *= 1.0 - 0.65 * split;
  surface.height -= 1.5 * split;
  float seam = 1.0 - smoothstep(0.4, 2.6, edge);
  surface.color *= 1.0 - 0.78 * seam;
  surface.gloss *= 1.0 - seam;
  float blood = smoothstep(0.67, 0.695, fractal(point * 0.012 + 30.0, 5, 17));
  surface.color = mix(surface.color, vec3(0.16, 0.018, 0.025), 0.8 * blood);
  surface.gloss = mix(surface.gloss, 0.55, blood);
  surface.color *= 0.66 + 0.55 * fractal(point * 0.01, 4, 18);
  return surface;
}`,
  // Night plaza: small wet cobbles, rings of stones around the fountain, slabs on the paths
`Surface material(vec2 point) {
  Surface surface;
  vec2 middle = point - vec2(480.0, 300.0);
  vec2 oval = middle * vec2(1.0, 1.18);
  float radius = length(oval);
  float rough = (noise(point * 0.11, 12) - 0.5) * 2.0;
  float cloud = fractal(point * 0.05, 5, 13);
  float edge;
  ivec2 stone;
  vec2 inside = vec2(0.0);
  float warm = 0.0;
  bool path = radius >= 150.0 && (abs(middle.x) < 46.0 && middle.y < 0.0 || abs(point.y - 236.0) < 27.0);
  if (radius < 150.0) {
    float band = floor(radius / 15.0);
    float count = max(floor(band * 4.4), 5.0);
    float turn = (atan(oval.y, oval.x) / 6.2831853 + 0.5) * count + random1(ivec2(int(band), 4), 5);
    stone = ivec2(int(band) + 700, int(mod(floor(turn), count)));
    float across = fract(radius / 15.0) * 15.0;
    float along = fract(turn) * 6.2831853 * (band + 0.5) * 15.0 / count;
    float wide = 6.2831853 * (band + 0.5) * 15.0 / count;
    edge = min(min(across, 15.0 - across), min(along, wide - along)) + rough * 0.5;
    warm = mod(band, 4.0) == 1.0 ? 1.0 : 0.2;
  } else if (path) {
    vec2 slab = vec2(46.0, 27.0);
    vec2 grid = vec2(point.x / slab.x + 0.5 * mod(floor(point.y / slab.y), 2.0), point.y / slab.y);
    stone = ivec2(floor(grid)) + 300;
    inside = fract(grid) - 0.5;
    vec2 room = (0.5 - abs(inside)) * slab;
    edge = min(room.x, room.y) + rough * 0.7;
    float border = 27.0 - abs(point.y - 236.0);
    if (abs(middle.x) < 46.0 && middle.y < 0.0) border = max(border, 46.0 - abs(middle.x));
    edge = min(edge, border);
    warm = 0.55;
  } else {
    edge = joints(point / vec2(23.0, 18.0), stone, inside) * 20.0 + rough * 0.4;
  }
  float tone = 0.7 + 0.55 * random1(stone, 6);
  surface.color = mix(vec3(0.17, 0.175, 0.225), vec3(0.33, 0.325, 0.37), cloud) * tone;
  surface.color = mix(surface.color, surface.color * vec3(1.3, 1.08, 0.86), warm);
  float body = smoothstep(0.6, 3.4, edge);
  surface.height = 2.6 * smoothstep(0.0, 5.5, edge) + 0.5 * cloud + 1.6 * dot(inside, random2(stone, 7) - 0.5);
  surface.color *= 0.3 + 0.7 * body;
  float moss = (1.0 - smoothstep(0.8, 3.2, edge)) * smoothstep(0.5, 0.66, fractal(point * 0.012 + 4.0, 4, 17));
  surface.color = mix(surface.color, vec3(0.1, 0.15, 0.085), 0.75 * moss);
  // Puddles after the rain
  float puddle = smoothstep(0.6, 0.63, fractal(point * 0.0105 + 9.0, 4, 18) - 0.02 * body);
  surface.color *= 1.0 - 0.42 * puddle;
  surface.height = mix(surface.height, 2.0, puddle * 0.9);
  surface.gloss = mix(0.32 + 0.3 * cloud, 1.0, puddle) * (0.4 + 0.6 * body);
  float split = cracks(point, 105.0, 1.3, 0.35, 19);
  surface.color *= 1.0 - 0.5 * split;
  surface.height -= 1.0 * split;
  surface.color *= 0.74 + 0.45 * fractal(point * 0.008, 4, 20);
  surface.glow = 0.0;
  papers(surface, point, 190.0, 0.22, vec3(0.5, 0.46, 0.38), 91);
  return surface;
}`,
]

const GROUND_BAKE_END = `
void main() {
  vec2 point = origin + (gl_FragCoord.xy - 1.0) * texelSize;
  Surface surface = material(point);
  outSurface = vec4(clamp(surface.color, 0.0, 1.0), clamp(surface.glow, 0.0, 1.0));
  // 16 bits of height in two channels, 0 to 16 units
  float height = clamp((surface.height + 6.0) / 24.0, 0.0, 1.0) * 255.0;
  outShape = vec4(floor(height) / 255.0, fract(height), clamp(surface.gloss, 0.0, 1.0), 1.0);
}`

export const GROUND_BAKES = GROUND_PLACES.map((material) => GROUND_BAKE_START + material + GROUND_BAKE_END)

// Turns heights into slopes. The chunk has a border of one texel, so chunks meet without seams.
export const GROUND_FINISH = `#version 300 es
precision highp float;
uniform sampler2D surfaceMap;
uniform sampler2D shapeMap;
uniform float texelSize;
uniform vec2 corner;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outNormal;
float heightAt(ivec2 spot) {
  vec4 value = texelFetch(shapeMap, spot, 0);
  return (value.r * 255.0 + value.g) / 255.0 * 24.0;
}
void main() {
  ivec2 spot = ivec2(gl_FragCoord.xy - corner) + 1;
  float middle = heightAt(spot);
  float left = heightAt(spot - ivec2(1, 0));
  float right = heightAt(spot + ivec2(1, 0));
  float above = heightAt(spot - ivec2(0, 1));
  float below = heightAt(spot + ivec2(0, 1));
  vec2 slope = vec2(left - right, above - below) / (2.0 * texelSize);
  vec3 normal = normalize(vec3(slope * 0.9, 1.0));
  float hollow = clamp((left + right + above + below) * 0.25 - middle, 0.0, 1.5);
  vec4 surface = texelFetch(surfaceMap, spot, 0);
  outColor = vec4(surface.rgb * (1.0 - 0.3 * hollow), surface.a);
  outNormal = vec4(normal.xy * 0.5 + 0.5, texelFetch(shapeMap, spot, 0).b, 1.0);
}`

export function createGround(gl, tools) {
  // The first one and the finish start before the rest, only programs in use have to be ready.
  const finish = tools.start(tools.screenVertex, GROUND_FINISH)
  const first = tools.start(tools.screenVertex, GROUND_BAKES[GROUND_FIRST])
  const bakes = GROUND_BAKES.map((source, number) => (number === GROUND_FIRST ? first : tools.start(tools.screenVertex, source)))
  let density = 0
  let work = null
  let store = null
  let place = -1
  const baked = new Array(GROUND_COLUMNS * GROUND_ROWS).fill('')

  function resize(wanted) {
    if (wanted === density) return
    density = wanted
    if (work) tools.dropTarget(work)
    if (store) tools.dropTarget(store)
    const side = GROUND_CHUNK * density
    work = tools.target(side + 2, side + 2, [gl.RGBA8, gl.RGBA8], gl.NEAREST)
    store = tools.target(side * GROUND_COLUMNS, side * GROUND_ROWS, [gl.RGBA8, gl.RGBA8], gl.LINEAR, gl.REPEAT)
    baked.fill('')
  }

  function paintChunk(column, row, slotColumn, slotRow) {
    const side = GROUND_CHUNK * density
    const bake = tools.finish(bakes[place])
    tools.finish(finish)
    gl.bindFramebuffer(gl.FRAMEBUFFER, work.frame)
    gl.viewport(0, 0, side + 2, side + 2)
    gl.useProgram(bake.handle)
    gl.uniform1i(bake.spots.nothing, 0)
    gl.uniform2f(bake.spots.origin, column * GROUND_CHUNK, row * GROUND_CHUNK)
    gl.uniform1f(bake.spots.texelSize, 1 / density)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindFramebuffer(gl.FRAMEBUFFER, store.frame)
    gl.viewport(slotColumn * side, slotRow * side, side, side)
    gl.useProgram(finish.handle)
    tools.bindTexture(0, work.textures[0])
    tools.bindTexture(1, work.textures[1])
    gl.uniform1i(finish.spots.surfaceMap, 0)
    gl.uniform1i(finish.spots.shapeMap, 1)
    gl.uniform1f(finish.spots.texelSize, 1 / density)
    gl.uniform2f(finish.spots.corner, slotColumn * side, slotRow * side)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  // Paints the chunks that the camera sees and are not there yet.
  function prepare(nextPlace, cameraX, cameraY, view) {
    if (nextPlace !== place) baked.fill('')
    place = nextPlace
    paintArea(cameraX, cameraY, view, 2, Infinity)
    paintArea(cameraX, cameraY, view, GROUND_AHEAD, 1)
    return store.textures
  }

  function paintArea(cameraX, cameraY, view, border, most) {
    const firstColumn = Math.floor((cameraX - view.width / 2 - border) / GROUND_CHUNK)
    const lastColumn = Math.floor((cameraX + view.width / 2 + border) / GROUND_CHUNK)
    const firstRow = Math.floor((cameraY - view.height / 2 - border) / GROUND_CHUNK)
    const lastRow = Math.floor((cameraY + view.height / 2 + border) / GROUND_CHUNK)
    let painted = 0
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let column = firstColumn; column <= lastColumn; column += 1) {
        const slotColumn = ((column % GROUND_COLUMNS) + GROUND_COLUMNS) % GROUND_COLUMNS
        const slotRow = ((row % GROUND_ROWS) + GROUND_ROWS) % GROUND_ROWS
        const slot = slotRow * GROUND_COLUMNS + slotColumn
        const name = `${column},${row}`
        if (baked[slot] === name) continue
        baked[slot] = name
        paintChunk(column, row, slotColumn, slotRow)
        painted += 1
        if (painted >= most) return
      }
    }
  }

  return { resize, prepare, needed: [bakes[GROUND_FIRST], finish], width: GROUND_CHUNK * GROUND_COLUMNS, height: GROUND_CHUNK * GROUND_ROWS }
}
