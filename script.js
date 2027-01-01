(() => {
  'use strict';

  /* =====================================================================
     Shared constants, themes, math & layout
     ===================================================================== */
  const SONG_CONFIG = {
    src: './music.mp3',
    title: 'أغنية خاصة',
    startAt: 27,
    emptyText: 'قريبًا',
  };

  const LINES = [
    'حاولت أوصفلك',
    'إنتي في عيني إيه،',
    'بس الكلام ما كفّاش',
    'فخلّيت الورد يحكيلك',
    'كل سنة وانتي معايا ي ايمان',
  ];

  const THEMES = [
    { dark: '#2b0010', mid: '#db083f', edge: '#ff8ca6', halo: '#3a0616' },
    { dark: '#441424', mid: '#e8798f', edge: '#ffe1df', halo: '#32141c' },
    { dark: '#08072b', mid: '#2641c4', edge: '#9fbfff', halo: '#07101d' },
  ];

  const TAU = Math.PI * 2;
  const TIME_SHIFT = 1.48;
  const BURN_START = 4.87 + TIME_SHIFT;
  const BURN_TIME = 1.71;
  const PAPER_ASPECT = 1.0;

  const random = (min, max) => min + Math.random() * (max - min);
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x) => Math.max(0, Math.min(1, x));

  function ease(value) {
    const x = clamp(value);
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function rgbToHex(rgb) {
    const toByte = (v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0');
    return '#' + toByte(rgb[0]) + toByte(rgb[1]) + toByte(rgb[2]);
  }

  function lerpRgb(out, a, b, t) {
    out[0] = a[0] + (b[0] - a[0]) * t;
    out[1] = a[1] + (b[1] - a[1]) * t;
    out[2] = a[2] + (b[2] - a[2]) * t;
    return out;
  }

  function dimensions(w, h) {
    const narrow = w <= 600;
    const short = h <= 500;
    const size = Math.min(w * (narrow ? 0.82 : 0.76), h * (short ? 0.45 : 0.37));
    const cy = short ? h * 0.56 : h * 0.602;
    const paperCenter = short ? h * 0.49 : h * 0.51;
    return {
      w,
      h,
      size,
      paperH: size * PAPER_ASPECT,
      cx: w / 2,
      cy,
      paperTop: paperCenter - (size * PAPER_ASPECT) / 2,
      ratio: Math.min(window.devicePixelRatio || 1, 2),
      scale: Math.min(h / 792, w / 530),
    };
  }

  /* =====================================================================
     Minimal 3D math & geometry helpers (matching Three.js conventions)
     ===================================================================== */
  function mat4Identity() {
    const m = new Float32Array(16);
    m[0] = m[5] = m[10] = m[15] = 1;
    return m;
  }

  function mat4Multiply(out, a, b) {
    const a00 = a[0], a01 = a[4], a02 = a[8], a03 = a[12];
    const a10 = a[1], a11 = a[5], a12 = a[9], a13 = a[13];
    const a20 = a[2], a21 = a[6], a22 = a[10], a23 = a[14];
    const a30 = a[3], a31 = a[7], a32 = a[11], a33 = a[15];

    const b00 = b[0], b01 = b[4], b02 = b[8], b03 = b[12];
    const b10 = b[1], b11 = b[5], b12 = b[9], b13 = b[13];
    const b20 = b[2], b21 = b[6], b22 = b[10], b23 = b[14];
    const b30 = b[3], b31 = b[7], b32 = b[11], b33 = b[15];

    out[0] = a00 * b00 + a01 * b10 + a02 * b20 + a03 * b30;
    out[4] = a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31;
    out[8] = a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32;
    out[12] = a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33;

    out[1] = a10 * b00 + a11 * b10 + a12 * b20 + a13 * b30;
    out[5] = a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31;
    out[9] = a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32;
    out[13] = a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33;

    out[2] = a20 * b00 + a21 * b10 + a22 * b20 + a23 * b30;
    out[6] = a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31;
    out[10] = a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32;
    out[14] = a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33;

    out[3] = a30 * b00 + a31 * b10 + a32 * b20 + a33 * b30;
    out[7] = a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31;
    out[11] = a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32;
    out[15] = a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33;
    return out;
  }

  function mat4Compose(out, px, py, pz, rx, ry, rz, order, s) {
    const a = Math.cos(rx), b = Math.sin(rx);
    const c = Math.cos(ry), d = Math.sin(ry);
    const e = Math.cos(rz), f = Math.sin(rz);

    if (order === 'YXZ') {
      const ce = c * e, cf = c * f, de = d * e, df = d * f;
      out[0] = (ce + df * b) * s;
      out[4] = (de * b - cf) * s;
      out[8] = a * d * s;
      out[1] = a * f * s;
      out[5] = a * e * s;
      out[9] = -b * s;
      out[2] = (cf * b - de) * s;
      out[6] = (df + ce * b) * s;
      out[10] = a * c * s;
    } else {
      const ae = a * e, af = a * f, be = b * e, bf = b * f;
      out[0] = c * e * s;
      out[4] = -c * f * s;
      out[8] = d * s;
      out[1] = (af + be * d) * s;
      out[5] = (ae - bf * d) * s;
      out[9] = -b * c * s;
      out[2] = (bf - ae * d) * s;
      out[6] = (be + af * d) * s;
      out[10] = a * c * s;
    }

    out[3] = 0;
    out[7] = 0;
    out[11] = 0;
    out[12] = px;
    out[13] = py;
    out[14] = pz;
    out[15] = 1;
    return out;
  }

  function mat4PerspectiveOffset(out, fovDeg, near, far, fullW, fullH, offX, offY, viewW, viewH) {
    const aspect = fullW / fullH;
    let top = near * Math.tan((fovDeg * Math.PI) / 360);
    let height = 2 * top;
    let width = aspect * height;
    let left = -0.5 * width;

    left += (offX * width) / fullW;
    top -= (offY * height) / fullH;
    width *= viewW / fullW;
    height *= viewH / fullH;

    const right = left + width;
    const bottom = top - height;
    const x = (2 * near) / (right - left);
    const y = (2 * near) / (top - bottom);
    const a = (right + left) / (right - left);
    const b = (top + bottom) / (top - bottom);
    const c = -(far + near) / (far - near);
    const d = (-2 * far * near) / (far - near);

    out[0] = x; out[4] = 0; out[8] = a; out[12] = 0;
    out[1] = 0; out[5] = y; out[9] = b; out[13] = 0;
    out[2] = 0; out[6] = 0; out[10] = c; out[14] = d;
    out[3] = 0; out[7] = 0; out[11] = -1; out[15] = 0;
    return out;
  }

  function mat4LookAtView(out, eye, target) {
    let zx = eye[0] - target[0];
    let zy = eye[1] - target[1];
    let zz = eye[2] - target[2];
    const zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    // up = (0, 1, 0) -> cross(up, z) = (zz, 0, -zx)
    let xx = zz;
    let xy = 0;
    let xz = -zx;
    const xLen = Math.hypot(xx, xy, xz) || 1;
    xx /= xLen; xy /= xLen; xz /= xLen;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    out[0] = xx; out[4] = xy; out[8] = xz;
    out[1] = yx; out[5] = yy; out[9] = yz;
    out[2] = zx; out[6] = zy; out[10] = zz;
    out[3] = 0; out[7] = 0; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  }

  function applyMat4(m, x, y, z, out) {
    const w = 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]);
    out[0] = (m[0] * x + m[4] * y + m[8] * z + m[12]) * w;
    out[1] = (m[1] * x + m[5] * y + m[9] * z + m[13]) * w;
    out[2] = (m[2] * x + m[6] * y + m[10] * z + m[14]) * w;
  }

  function computeVertexNormals(pos, norm, idx) {
    norm.fill(0);
    for (let i = 0; i < idx.length; i += 3) {
      const ia = idx[i] * 3;
      const ib = idx[i + 1] * 3;
      const ic = idx[i + 2] * 3;

      const ax = pos[ia], ay = pos[ia + 1], az = pos[ia + 2];
      const bx = pos[ib], by = pos[ib + 1], bz = pos[ib + 2];
      const cx = pos[ic], cy = pos[ic + 1], cz = pos[ic + 2];

      const cbx = cx - bx, cby = cy - by, cbz = cz - bz;
      const abx = ax - bx, aby = ay - by, abz = az - bz;

      const nx = cby * abz - cbz * aby;
      const ny = cbz * abx - cbx * abz;
      const nz = cbx * aby - cby * abx;

      norm[ia] += nx; norm[ia + 1] += ny; norm[ia + 2] += nz;
      norm[ib] += nx; norm[ib + 1] += ny; norm[ib + 2] += nz;
      norm[ic] += nx; norm[ic + 1] += ny; norm[ic + 2] += nz;
    }

    for (let i = 0; i < norm.length; i += 3) {
      const l = Math.hypot(norm[i], norm[i + 1], norm[i + 2]);
      if (l > 0) {
        norm[i] /= l;
        norm[i + 1] /= l;
        norm[i + 2] /= l;
      }
    }
  }

  function createPlaneSheet(cols, rows) {
    const count = (cols + 1) * (rows + 1);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const index = new Uint16Array(cols * rows * 6);

    let vi = 0;
    let ui = 0;
    for (let iy = 0; iy <= rows; iy++) {
      const y = iy / rows - 0.5;
      for (let ix = 0; ix <= cols; ix++) {
        const x = ix / cols - 0.5;
        position[vi] = x;
        position[vi + 1] = -y;
        position[vi + 2] = 0;
        normal[vi + 2] = 1;
        vi += 3;
        // Flipped V coordinate matching sheet() in flower.ts
        uv[ui++] = ix / cols;
        uv[ui++] = iy / rows;
      }
    }

    let ii = 0;
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        const a = ix + (cols + 1) * iy;
        const b = ix + (cols + 1) * (iy + 1);
        const c = ix + 1 + (cols + 1) * (iy + 1);
        const d = ix + 1 + (cols + 1) * iy;
        index[ii++] = a; index[ii++] = b; index[ii++] = d;
        index[ii++] = b; index[ii++] = c; index[ii++] = d;
      }
    }

    return { position, normal, uv, index, dynamic: false };
  }

  function createCubicPoly() {
    let c0 = 0, c1 = 0, c2 = 0, c3 = 0;
    return {
      initNonuniform(x0, x1, x2, x3, dt0, dt1, dt2) {
        let t1 = (x1 - x0) / dt0 - (x2 - x0) / (dt0 + dt1) + (x2 - x1) / dt1;
        let t2 = (x2 - x1) / dt1 - (x3 - x1) / (dt1 + dt2) + (x3 - x2) / dt2;
        t1 *= dt1;
        t2 *= dt1;
        c0 = x1;
        c1 = t1;
        c2 = -3 * x1 + 3 * x2 - 2 * t1 - t2;
        c3 = 2 * x1 - 2 * x2 + t1 + t2;
      },
      calc(t) {
        const t2 = t * t;
        return c0 + c1 * t + c2 * t2 + c3 * t2 * t;
      },
    };
  }

  function createCentripetalCatmullRom(points) {
    const px = createCubicPoly();
    const py = createCubicPoly();
    const pz = createCubicPoly();
    const maxSeg = points.length - 1;

    function getPoint(t) {
      const p = maxSeg * t;
      let intPoint = Math.floor(p);
      let weight = p - intPoint;
      if (weight === 0 && intPoint === maxSeg) {
        intPoint = maxSeg - 1;
        weight = 1;
      }

      const p1 = points[intPoint];
      const p2 = points[intPoint + 1];
      const p0 = intPoint > 0
        ? points[intPoint - 1]
        : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1], 2 * p1[2] - p2[2]];
      const p3 = intPoint + 2 <= maxSeg
        ? points[intPoint + 2]
        : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1], 2 * p2[2] - p1[2]];

      const distPow = (a, b) => {
        const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
        return (dx * dx + dy * dy + dz * dz) ** 0.25;
      };
      let dt0 = distPow(p0, p1);
      let dt1 = distPow(p1, p2);
      let dt2 = distPow(p2, p3);
      if (dt1 < 1e-4) dt1 = 1.0;
      if (dt0 < 1e-4) dt0 = dt1;
      if (dt2 < 1e-4) dt2 = dt1;

      px.initNonuniform(p0[0], p1[0], p2[0], p3[0], dt0, dt1, dt2);
      py.initNonuniform(p0[1], p1[1], p2[1], p3[1], dt0, dt1, dt2);
      pz.initNonuniform(p0[2], p1[2], p2[2], p3[2], dt0, dt1, dt2);
      return [px.calc(weight), py.calc(weight), pz.calc(weight)];
    }

    const divisions = 200;
    const lengths = [0];
    let last = getPoint(0);
    let sum = 0;
    for (let i = 1; i <= divisions; i++) {
      const cur = getPoint(i / divisions);
      sum += Math.hypot(cur[0] - last[0], cur[1] - last[1], cur[2] - last[2]);
      lengths.push(sum);
      last = cur;
    }

    function getUtoTmapping(u) {
      const target = u * sum;
      let low = 0;
      let high = lengths.length - 1;
      while (low <= high) {
        const i = Math.floor(low + (high - low) / 2);
        const diff = lengths[i] - target;
        if (diff < 0) low = i + 1;
        else if (diff > 0) high = i - 1;
        else { high = i; break; }
      }
      const idx = Math.max(0, high);
      if (lengths[idx] === target) return idx / divisions;
      const before = lengths[idx];
      const after = lengths[idx + 1];
      const frac = (target - before) / (after - before);
      return (idx + frac) / divisions;
    }

    const getPointAt = (u) => getPoint(getUtoTmapping(u));

    function getTangentAt(u) {
      const delta = 0.0001;
      const t = getUtoTmapping(u);
      const t1 = Math.max(0, t - delta);
      const t2 = Math.min(1, t + delta);
      const pt1 = getPoint(t1);
      const pt2 = getPoint(t2);
      const tx = pt2[0] - pt1[0], ty = pt2[1] - pt1[1], tz = pt2[2] - pt1[2];
      const l = Math.hypot(tx, ty, tz) || 1;
      return [tx / l, ty / l, tz / l];
    }

    return { getPointAt, getTangentAt };
  }

  function rotateVecAxisAngle(v, axis, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const d = axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2];
    const cx = axis[1] * v[2] - axis[2] * v[1];
    const cy = axis[2] * v[0] - axis[0] * v[2];
    const cz = axis[0] * v[1] - axis[1] * v[0];
    return [
      v[0] * c + cx * s + axis[0] * d * (1 - c),
      v[1] * c + cy * s + axis[1] * d * (1 - c),
      v[2] * c + cz * s + axis[2] * d * (1 - c),
    ];
  }

  function createTubeGeometry(curve, tubularSegments, radius, radialSegments) {
    const tangents = [];
    const normals = [];
    const binormals = [];

    for (let i = 0; i <= tubularSegments; i++) {
      tangents.push(curve.getTangentAt(i / tubularSegments));
    }

    const t0 = tangents[0];
    let min = Infinity;
    let axis = [1, 0, 0];
    const abs = [Math.abs(t0[0]), Math.abs(t0[1]), Math.abs(t0[2])];
    if (abs[0] <= min) { min = abs[0]; axis = [1, 0, 0]; }
    if (abs[1] <= min) { min = abs[1]; axis = [0, 1, 0]; }
    if (abs[2] <= min) { axis = [0, 0, 1]; }

    const cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const normVec = (v) => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    };

    const vec = normVec(cross(t0, axis));
    normals.push(cross(t0, vec));
    binormals.push(cross(t0, normals[0]));

    for (let i = 1; i <= tubularSegments; i++) {
      let n = normals[i - 1].slice();
      const rotAxis = cross(tangents[i - 1], tangents[i]);
      const axisLen = Math.hypot(rotAxis[0], rotAxis[1], rotAxis[2]);
      if (axisLen > Number.EPSILON) {
        rotAxis[0] /= axisLen;
        rotAxis[1] /= axisLen;
        rotAxis[2] /= axisLen;
        const d = Math.max(-1, Math.min(1,
          tangents[i - 1][0] * tangents[i][0] +
          tangents[i - 1][1] * tangents[i][1] +
          tangents[i - 1][2] * tangents[i][2],
        ));
        n = rotateVecAxisAngle(n, rotAxis, Math.acos(d));
      }
      normals.push(n);
      binormals.push(cross(tangents[i], n));
    }

    const vertexCount = (tubularSegments + 1) * (radialSegments + 1);
    const position = new Float32Array(vertexCount * 3);
    const normal = new Float32Array(vertexCount * 3);
    const uv = new Float32Array(vertexCount * 2);
    const index = new Uint16Array(tubularSegments * radialSegments * 6);

    let vi = 0;
    let ui = 0;
    for (let i = 0; i <= tubularSegments; i++) {
      const p = curve.getPointAt(i / tubularSegments);
      const N = normals[i];
      const B = binormals[i];
      for (let j = 0; j <= radialSegments; j++) {
        const theta = (j / radialSegments) * TAU;
        const sin = Math.sin(theta);
        const cos = -Math.cos(theta);
        const nx = cos * N[0] + sin * B[0];
        const ny = cos * N[1] + sin * B[1];
        const nz = cos * N[2] + sin * B[2];
        const nl = Math.hypot(nx, ny, nz) || 1;
        normal[vi] = nx / nl;
        normal[vi + 1] = ny / nl;
        normal[vi + 2] = nz / nl;
        position[vi] = p[0] + radius * normal[vi];
        position[vi + 1] = p[1] + radius * normal[vi + 1];
        position[vi + 2] = p[2] + radius * normal[vi + 2];
        vi += 3;
        uv[ui++] = i / tubularSegments;
        uv[ui++] = j / radialSegments;
      }
    }

    let ii = 0;
    for (let j = 1; j <= tubularSegments; j++) {
      for (let i = 1; i <= radialSegments; i++) {
        const a = (radialSegments + 1) * (j - 1) + (i - 1);
        const b = (radialSegments + 1) * j + (i - 1);
        const c = (radialSegments + 1) * j + i;
        const d = (radialSegments + 1) * (j - 1) + i;
        index[ii++] = a; index[ii++] = b; index[ii++] = d;
        index[ii++] = b; index[ii++] = c; index[ii++] = d;
      }
    }

    return { position, normal, uv, index, dynamic: false };
  }

  /* =====================================================================
     WebGL2 velvet rose renderer
     ===================================================================== */
  const VERTEX_SHADER = `
    precision highp float;
    attribute vec3 position;
    attribute vec3 normal;
    attribute vec2 uv;
    uniform mat4 modelMatrix;
    uniform mat4 viewMatrix;
    uniform mat4 projectionMatrix;
    varying vec3 world, surface;
    varying vec2 coord;
    void main() {
      coord = uv;
      vec4 p = modelMatrix * vec4(position, 1.0);
      world = p.xyz;
      surface = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * p;
    }`;

  const FRAGMENT_SHADER = `
    precision highp float;
    uniform vec3 cameraPosition;
    uniform vec3 dark, mid, edge;
    uniform float depth, reveal;
    varying vec3 world, surface;
    varying vec2 coord;
    void main() {
      vec2 cell = floor(coord * 90.);
      float grain = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
      if (grain > reveal) discard;
      vec3 n = normalize(surface) * (gl_FrontFacing ? 1. : -1.);
      vec3 view = normalize(cameraPosition - world);
      vec3 light = normalize(vec3(-.45, .85, .55));
      float u = coord.y, v = coord.x * 2. - 1.;
      float diffuse = pow(max(0., dot(n, light) * .5 + .5), 2.2);
      vec3 c = mix(dark, mid, smoothstep(.05, .95, u));
      c *= (.27 + 1.05 * diffuse) * mix(.3, 1., smoothstep(0., .65, u)) * depth;
      c *= .94 + .06 * sin(v * 34. * (.4 + u) + sin(u * 11.) * 1.3);
      float rim = pow(1. - min(1., abs(dot(n, view))), 2.);
      c += edge * rim * .42 * smoothstep(.2, 1., u);
      c += edge * .25 * smoothstep(.86, 1., max(u, abs(v))) * diffuse;
      c += mid * .35 * pow(max(dot(-view, normalize(vec3(.3, .4, -.9))), 0.), 3.);
      c += edge * .1 * pow(max(dot(reflect(-light, n), view), 0.), 14.);
      if (reveal < .999 && grain > reveal - .065) c += edge;
      gl_FragColor = vec4(c, 1.);
    }`;

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Shader compile failed: ' + info);
    }
    return shader;
  }

  function createWebGLRenderer(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!gl) return null;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error('Program link failed: ' + gl.getProgramInfoLog(program));
    }

    const attrs = {
      position: gl.getAttribLocation(program, 'position'),
      normal: gl.getAttribLocation(program, 'normal'),
      uv: gl.getAttribLocation(program, 'uv'),
    };
    const uniforms = {
      modelMatrix: gl.getUniformLocation(program, 'modelMatrix'),
      viewMatrix: gl.getUniformLocation(program, 'viewMatrix'),
      projectionMatrix: gl.getUniformLocation(program, 'projectionMatrix'),
      cameraPosition: gl.getUniformLocation(program, 'cameraPosition'),
      dark: gl.getUniformLocation(program, 'dark'),
      mid: gl.getUniformLocation(program, 'mid'),
      edge: gl.getUniformLocation(program, 'edge'),
      depth: gl.getUniformLocation(program, 'depth'),
      reveal: gl.getUniformLocation(program, 'reveal'),
    };

    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);

    const meshBuffers = new Map();
    const modelMatrix = mat4Identity();

    function uploadMesh(mesh) {
      const geo = mesh.geometry;
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);

      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.position, geo.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.enableVertexAttribArray(attrs.position);
      gl.vertexAttribPointer(attrs.position, 3, gl.FLOAT, false, 0, 0);

      const normBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.normal, geo.dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      gl.enableVertexAttribArray(attrs.normal);
      gl.vertexAttribPointer(attrs.normal, 3, gl.FLOAT, false, 0, 0);

      const uvBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, geo.uv, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(attrs.uv);
      gl.vertexAttribPointer(attrs.uv, 2, gl.FLOAT, false, 0, 0);

      const idxBuf = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.index, gl.STATIC_DRAW);

      gl.bindVertexArray(null);
      const entry = { vao, posBuf, normBuf, uvBuf, idxBuf, count: geo.index.length };
      meshBuffers.set(mesh, entry);
      return entry;
    }

    return {
      setSize(w, h, ratio) {
        canvas.width = Math.max(1, Math.floor(w * ratio));
        canvas.height = Math.max(1, Math.floor(h * ratio));
        gl.viewport(0, 0, canvas.width, canvas.height);
      },
      clear() {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      },
      render(flower, camera) {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniformMatrix4fv(uniforms.viewMatrix, false, camera.viewMatrix);
        gl.uniformMatrix4fv(uniforms.projectionMatrix, false, camera.projectionMatrix);
        gl.uniform3fv(uniforms.cameraPosition, camera.position);
        gl.uniform1f(uniforms.reveal, flower.reveal.value);

        for (const mesh of flower.meshes) {
          let buf = meshBuffers.get(mesh);
          if (!buf) buf = uploadMesh(mesh);

          if (mesh.dirty) {
            gl.bindBuffer(gl.ARRAY_BUFFER, buf.posBuf);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.geometry.position);
            gl.bindBuffer(gl.ARRAY_BUFFER, buf.normBuf);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.geometry.normal);
            mesh.dirty = false;
          }

          mat4Multiply(modelMatrix, flower.matrixWorld, mesh.matrix);
          gl.uniformMatrix4fv(uniforms.modelMatrix, false, modelMatrix);
          gl.uniform3fv(uniforms.dark, mesh.material.dark);
          gl.uniform3fv(uniforms.mid, mesh.material.mid);
          gl.uniform3fv(uniforms.edge, mesh.material.edge);
          gl.uniform1f(uniforms.depth, mesh.material.depth);

          gl.bindVertexArray(buf.vao);
          gl.drawElements(gl.TRIANGLES, buf.count, gl.UNSIGNED_SHORT, 0);
        }
        gl.bindVertexArray(null);
      },
      dispose() {
        for (const buf of meshBuffers.values()) {
          gl.deleteVertexArray(buf.vao);
          gl.deleteBuffer(buf.posBuf);
          gl.deleteBuffer(buf.normBuf);
          gl.deleteBuffer(buf.uvBuf);
          gl.deleteBuffer(buf.idxBuf);
        }
        meshBuffers.clear();
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      },
    };
  }

  /* =====================================================================
     Procedural rose geometry & animation
     ===================================================================== */
  const ROWS = 32;
  const COLS = 22;
  const PETAL_COUNT = 46;
  const FOLIAGE = { dark: '#06140c', mid: '#2f5c3b', edge: '#8fb68a' };

  function makeMaterial(colors, depth) {
    return {
      dark: hexToRgb(colors.dark),
      mid: hexToRgb(colors.mid),
      edge: hexToRgb(colors.edge),
      depth,
    };
  }

  function createBlade(length, width, droop, serration) {
    const geo = createPlaneSheet(COLS, ROWS);
    const pos = geo.position;
    let index = 0;
    for (let i = 0; i <= ROWS; i++) {
      const u = i / ROWS;
      const span = width * Math.sin(Math.PI * u ** 0.75) * (1 + serration * ((i % 2) - 0.5));
      for (let j = 0; j <= COLS; j++) {
        const v = (2 * j) / COLS - 1;
        pos[index++] = v * span;
        pos[index++] = Math.abs(v) * span * 0.35 - droop * u * u;
        pos[index++] = u * length;
      }
    }
    computeVertexNormals(pos, geo.normal, geo.index);
    return geo;
  }

  function shapePetal(geo, rank, seed, progress) {
    const open = ease((progress - (1 - rank) * 0.4) / 0.6);
    const length = 0.62 + 0.66 * rank;
    const width = 0.25 + 0.43 * rank;
    const tilt = mix(mix(-0.3, 0.08, rank), mix(0.32, 1.22, rank ** 1.7), open);
    const cup = mix(1.15, 0.8, rank * open);
    const lip = open * (0.15 + 1.25 * rank * rank);
    const curve = mix(0.12 + 0.22 * rank, 0.13 + 0.75 * rank, open);
    const pos = geo.position;
    let radius = 0.02 + 0.1 * rank;
    let y = -0.1 * rank;
    let index = 0;
    for (let i = 0; i <= ROWS; i++) {
      const u = i / ROWS;
      const theta = tilt + (0.55 - 1.15 * u) * cup + lip * u ** 4;
      if (i) {
        radius += (Math.sin(theta) * length) / ROWS;
        y += (Math.cos(theta) * length) / ROWS;
      }
      const span = width * Math.sin((Math.min(1, u * 1.3) * Math.PI) / 2) ** 0.8 * Math.sqrt(1 - 0.93 * u ** 7);
      for (let j = 0; j <= COLS; j++) {
        const v = (j / COLS) * 2 - 1;
        const arc = (v * span) / curve;
        const scallop = 0.022 * Math.sin(v * 8 + seed) * (0.3 + open);
        const r = radius - (1 - Math.cos(arc)) * curve * 0.85 + u ** 3 * (v * v * lip * 0.09 + scallop);
        const notch = u > 0.9 ? 0.035 * Math.exp(-v * v * 38) * rank : 0;
        const height = y - u * u * v * v * length * 0.13 + u ** 3 * 0.018 * Math.sin(v * 5 + seed * 2) - notch;
        pos[index++] = r;
        pos[index++] = height;
        pos[index++] = Math.sin(arc) * curve;
      }
    }
    computeVertexNormals(pos, geo.normal, geo.index);
  }

  function createFlower() {
    const meshes = [];
    const petals = [];
    const reveal = { value: 0 };
    const matrixWorld = mat4Identity();

    for (let i = 0; i < PETAL_COUNT; i++) {
      const rank = i / (PETAL_COUNT - 1);
      const seed = random(0, TAU);
      const geometry = createPlaneSheet(COLS, ROWS);
      geometry.dynamic = true;
      const material = makeMaterial(THEMES[0], 0.72 + 0.33 * rank + random(-0.05, 0.05));
      const matrix = mat4Identity();
      mat4Compose(matrix, 0, 0, 0, 0, -i * 2.39996, 0, 'XYZ', 1);
      const mesh = { geometry, material, matrix, dirty: true };
      meshes.push(mesh);
      petals.push({ rank, seed, mesh });
    }

    const leafMaterial = makeMaterial(FOLIAGE, 1.1);
    const stemCurve = createCentripetalCatmullRom([
      [0, -0.08, 0],
      [0.06, -1, 0.02],
      [-0.07, -2.2, 0],
      [0.05, -3.8, 0],
    ]);
    meshes.push({
      geometry: createTubeGeometry(stemCurve, 80, 0.045, 12),
      material: leafMaterial,
      matrix: mat4Identity(),
      dirty: false,
    });

    for (let i = 0; i < 5; i++) {
      const matrix = mat4Identity();
      mat4Compose(matrix, 0, -0.14, 0, 0, (i * TAU) / 5 + 0.3, 0, 'XYZ', 1);
      meshes.push({
        geometry: createBlade(0.8, 0.1, 0.55, 0),
        material: leafMaterial,
        matrix,
        dirty: false,
      });
    }

    for (const [y, angle] of [[-1.55, -1.25], [-2.25, 1.75]]) {
      const matrix = mat4Identity();
      mat4Compose(matrix, 0, y, 0, -0.25, angle, 0, 'YXZ', 1);
      meshes.push({
        geometry: createBlade(1.15, 0.36, 0.3, 0.06),
        material: leafMaterial,
        matrix,
        dirty: false,
      });
    }

    let last = -1;
    let palette = THEMES[0];
    let visible = false;

    function update(t, spin, tilt, theme) {
      const progress = clamp((t - (9.98 + TIME_SHIFT)) / 4.92);
      if (last !== progress || theme !== palette) {
        const darkRgb = hexToRgb(theme.dark);
        const midRgb = hexToRgb(theme.mid);
        const edgeRgb = hexToRgb(theme.edge);
        for (const { mesh, rank, seed } of petals) {
          if (last !== progress) {
            shapePetal(mesh.geometry, rank, seed, progress);
            mesh.dirty = true;
          }
          if (theme !== palette) {
            mesh.material.dark = darkRgb;
            mesh.material.mid = midRgb;
            mesh.material.edge = edgeRgb;
          }
        }
        last = progress;
        palette = theme;
      }
      reveal.value = clamp((t - (9.14 + TIME_SHIFT)) / 1.2) * 1.01 - 0.01;
      visible = reveal.value > 0;
      const scale = mix(0.86, 1, ease((t - (8.55 + TIME_SHIFT)) / 7.6));
      mat4Compose(matrixWorld, 0, 0, 0, tilt, spin + 0.2 * t + 0.29, Math.sin(t * 0.85) * 0.015, 'XYZ', scale);
    }

    update(0, 0, 0, palette);
    return {
      meshes,
      reveal,
      matrixWorld,
      update,
      get visible() { return visible; },
    };
  }

  /* =====================================================================
     Burning-heart embers converging into the rose
     ===================================================================== */
  function createHeartSampler() {
    let distance = 0;
    const curve = Array.from({ length: 501 }, (_, i) => {
      const a = (i / 500) * TAU;
      const x = 16 * Math.sin(a) ** 3;
      const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
      return { x, y, distance };
    });
    for (let i = 1; i < curve.length; i++) {
      distance += Math.hypot(curve[i].x - curve[i - 1].x, curve[i].y - curve[i - 1].y);
      curve[i].distance = distance;
    }
    const path = new Path2D();
    for (const p of curve) path.lineTo(p.x, p.y);
    const probe = document.createElement('canvas').getContext('2d');

    return (outline) => {
      if (outline) {
        const d = random(0, distance);
        const p = curve.find((v) => v.distance >= d) || curve[curve.length - 1];
        const s = random(0.96, 1.025);
        return [p.x * s + random(-0.32, 0.32), p.y * s + random(-0.32, 0.32)];
      }
      let x, y;
      do {
        x = random(-16, 16);
        y = random(-17, 12);
      } while (!probe.isPointInPath(path, x, y));
      return [x, y];
    };
  }

  function createEmbers(flower) {
    const sample = createHeartSampler();
    const targets = [];
    const tmp = [0, 0, 0];

    // Store target points in the bud's local coordinates, including leaves and stem.
    for (const mesh of flower.meshes) {
      const pos = mesh.geometry.position;
      for (let i = 0; i < pos.length; i += 3) {
        applyMat4(mesh.matrix, pos[i], pos[i + 1], pos[i + 2], tmp);
        targets.push([tmp[0], tmp[1], tmp[2]]);
      }
    }

    const grains = Array.from({ length: 14000 }, (_, i) => {
      const [x, y] = sample(i % 3 !== 0);
      const v = Math.random();
      return {
        u: Math.random() - 0.5,
        v,
        x,
        y,
        shift: random(0, TAU),
        release: BURN_START + (1 - v) * (BURN_TIME - 0.14) + random(0, 0.1),
        gather: 8.55 + TIME_SHIFT + Math.random() * 0.62,
        target: targets[Math.floor(Math.random() * targets.length)],
      };
    });

    const vp = mat4Identity();
    const projection = mat4Identity();
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 16;
    const brush = sprite.getContext('2d');
    const orange = hexToRgb('#ff914a');
    const pink = [0, 0, 0];
    const tint = [0, 0, 0];

    return (pen, camera, layout, t, theme) => {
      if (t < BURN_START || t > 10.5 + TIME_SHIFT) return;
      const { h, cx, scale, size, paperH, paperTop } = layout;
      mat4Multiply(vp, camera.projectionMatrix, camera.viewMatrix);
      mat4Multiply(projection, vp, flower.matrixWorld);

      const pulseStart = 7.1 + TIME_SHIFT;
      const pulse = t > pulseStart && t < 8.65 + TIME_SHIFT ? Math.max(0, Math.sin((t - pulseStart) * 10)) ** 6 : 0;
      const radius = (10.55 + pulse) * scale;
      lerpRgb(pink, hexToRgb(theme.edge), hexToRgb(theme.mid), 0.49);
      lerpRgb(tint, orange, pink, clamp((t - (5.52 + TIME_SHIFT)) / 1.97));
      const hex = rgbToHex(tint);

      const gradient = brush.createRadialGradient(8, 8, 0, 8, 8, 8);
      gradient.addColorStop(0, hex);
      gradient.addColorStop(0.27, hex + 'aa');
      gradient.addColorStop(1, hex + '00');
      brush.clearRect(0, 0, 16, 16);
      brush.fillStyle = gradient;
      brush.fillRect(0, 0, 16, 16);

      pen.save();
      pen.globalCompositeOperation = 'lighter';
      pen.globalAlpha = (0.145 + 0.1 * clamp((t - (6.85 + TIME_SHIFT)) / 1.1)) * clamp((10.5 + TIME_SHIFT - t) / 1.4);
      const dot = 3.85 * scale;
      for (const p of grains) {
        if (t < p.release) continue;
        const travel = ease((t - p.release) / 1.53);
        const drift = Math.sin(travel * Math.PI) * scale;
        let x = mix(cx + p.u * size * 0.94, cx + p.x * radius, travel) + Math.sin(t * 10 + p.shift) * 63 * drift;
        let y = mix(paperTop + p.v * paperH, h * 0.463 - p.y * radius, travel) + (Math.cos(t * 10 + p.shift * 2) * 73 - 48) * drift;
        x += Math.sin(t * 4 + p.shift) * 1.6 * scale;
        y += Math.cos(t * 5 + p.shift * 4) * 1.7 * scale;
        const settle = ease((t - p.gather) / 0.69);
        if (settle > 0) {
          applyMat4(projection, p.target[0], p.target[1], p.target[2], tmp);
          const angle = Math.sin(settle * Math.PI) * 2.2;
          const dx = mix(x - cx, tmp[0] * cx, settle);
          const dy = mix(y - h / 2, (-tmp[1] * h) / 2, settle);
          x = cx + dx * Math.cos(angle) - dy * Math.sin(angle);
          y = h / 2 + dx * Math.sin(angle) + dy * Math.cos(angle);
        }
        pen.drawImage(sprite, x - dot / 2, y - dot / 2, dot, dot);
      }
      pen.restore();
    };
  }

  /* =====================================================================
     Woven envelope, wax heart seal, letter paper & burning edge
     ===================================================================== */
  const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789.,:;!♥iloveyou';
  const ORBIT = 'loveyou♥{}<>';
  const SERIF = '"Amiri", Georgia, serif';
  const SCRIPT = '"Aref Ruqaa", "Amiri", Georgia, serif';

  function makeWeave() {
    const texture = document.createElement('canvas');
    texture.width = 912;
    texture.height = 960;
    const pen = texture.getContext('2d');
    pen.scale(3, 3);
    pen.font = 'bold 6.8px monospace';
    for (let y = 5; y < 325; y += 5.65) {
      for (let x = 0; x < 303; x += 304 / 70) {
        pen.fillStyle = `rgba(255,239,229,${random(0.18, 0.94)})`;
        pen.fillText(ALPHABET[Math.floor(Math.random() * ALPHABET.length)], x, y);
      }
    }
    return texture;
  }

  function drawFold(pen, fabric, light, shade, corners) {
    const alpha = pen.globalAlpha;
    pen.save();
    pen.beginPath();
    for (const [x, y] of corners) pen.lineTo(x, y);
    pen.closePath();
    pen.fillStyle = '#080405';
    pen.shadowColor = '#000b';
    pen.shadowBlur = 16;
    pen.shadowOffsetY = 5;
    pen.fill();
    pen.shadowColor = 'transparent';
    pen.clip();
    pen.globalAlpha = alpha * shade;
    pen.drawImage(fabric, -152, -120, 304, 320);
    pen.beginPath();
    pen.moveTo(light, -120);
    pen.lineTo(light + 41, -120);
    pen.lineTo(light - 46, 200);
    pen.lineTo(light - 90, 200);
    pen.clip();
    pen.globalCompositeOperation = 'lighter';
    pen.globalAlpha *= 0.7;
    pen.drawImage(fabric, -152, -120, 304, 320);
    pen.restore();

    pen.save();
    pen.font = 'bold 7px monospace';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#fff3e6';
    corners.forEach(([x, y], i) => {
      const [endX, endY] = corners[(i + 1) % corners.length];
      const steps = Math.ceil(Math.hypot(x - endX, y - endY) / 4.3);
      for (let k = 0; k < steps; k++) {
        pen.globalAlpha = alpha * clamp(shade * (0.75 + 0.5 * Math.abs(Math.sin(k * 12.9 + i))));
        pen.fillText(ALPHABET[(k * 7 + i * 11) % ALPHABET.length], mix(x, endX, k / steps), mix(y, endY, k / steps));
      }
    });
    pen.restore();
  }

  function drawSeal(pen, clock, split) {
    const radius = 36 * (1 + 0.09 * Math.max(0, Math.sin(clock * 5.5)) ** 8);
    for (const side of [-1, 1]) {
      pen.save();
      pen.translate(side * split * radius * 1.3, 114 + split * split * radius * 2);
      pen.rotate(side * split * 0.7);
      pen.scale(radius, radius);
      pen.globalAlpha = 1 - split;
      if (split) {
        pen.beginPath();
        pen.rect(side < 0 ? -2 : 0, -2, 2, 4);
        pen.clip();
      }
      pen.beginPath();
      pen.moveTo(0, 0.9);
      pen.bezierCurveTo(-1.5, -0.06, -0.95, -1.25, 0, -0.46);
      pen.bezierCurveTo(0.95, -1.25, 1.5, -0.06, 0, 0.9);
      pen.shadowColor = '#ff154f';
      pen.shadowBlur = (30 * pen.getTransform().a) / radius;
      const glaze = pen.createRadialGradient(-0.38, -0.45, 0.035, 0, 0, 1.25);
      glaze.addColorStop(0, '#f2768c');
      glaze.addColorStop(0.35, '#bd1638');
      glaze.addColorStop(0.72, '#980023');
      glaze.addColorStop(1, '#fa2c58');
      pen.fillStyle = glaze;
      pen.fill();
      pen.shadowBlur = 0;
      pen.clip();
      for (let i = 0; i < 90; i++) {
        pen.fillStyle = `rgba(255,200,210,${0.12 + 0.24 * Math.abs(Math.sin(i + clock * 2))})`;
        pen.fillRect(Math.sin(i * 91.7), Math.cos(i * 42.3), 0.017, 0.017);
      }
      pen.beginPath();
      pen.ellipse(-0.46, -0.45, 0.27, 0.14, -0.7, 0, TAU);
      pen.fillStyle = '#ffe5e65c';
      pen.fill();
      pen.restore();
    }
  }

  function roundedRectPath(pen, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    pen.beginPath();
    pen.moveTo(x + rad, y);
    pen.lineTo(x + w - rad, y);
    pen.quadraticCurveTo(x + w, y, x + w, y + rad);
    pen.lineTo(x + w, y + h - rad);
    pen.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    pen.lineTo(x + rad, y + h);
    pen.quadraticCurveTo(x, y + h, x, y + h - rad);
    pen.lineTo(x, y + rad);
    pen.quadraticCurveTo(x, y, x + rad, y);
    pen.closePath();
  }

  function drawFlapLining(pen, corners, theme, glowAmount) {
    pen.save();
    pen.beginPath();
    for (const [x, y] of corners) pen.lineTo(x, y);
    pen.closePath();
    const grad = pen.createLinearGradient(0, -120, 0, 20);
    grad.addColorStop(0, theme.dark);
    grad.addColorStop(0.65, '#19050b');
    grad.addColorStop(1, '#090305');
    pen.fillStyle = grad;
    pen.fill();
    // Delicate illuminated petal seam inside the flap
    pen.strokeStyle = theme.edge;
    pen.globalAlpha *= 0.22 * glowAmount;
    pen.lineWidth = 1.4;
    pen.stroke();
    pen.restore();
  }

  function drawPaper(pen, t, layout, theme, envBottom, pocketClip) {
    const { cx, size, paperH, paperTop, h } = layout;
    const rise = ease((t - 0.78) / 1.05);
    const unfold = ease((t - 1.1) / 0.75);
    const burn = clamp((t - BURN_START) / BURN_TIME);

    // Start tucked cleanly inside the envelope width/height and float up gracefully
    const cardScale = mix(0.9, 1, rise);
    const width = size * mix(0.84, 0.94, rise) * cardScale;
    const height = paperH * mix(0.62, 1, unfold) * cardScale;
    const startTop = envBottom - height - size * 0.04;
    const y = mix(startTop, paperTop, rise);
    const left = cx - width / 2;
    const radius = Math.max(6, width * 0.032);

    // Clip to envelope pocket while sliding out so the paper never pokes below the envelope
    pen.save();
    const clipBottom = mix(envBottom, h + 80, pocketClip);
    pen.beginPath();
    pen.rect(0, -80, layout.w, clipBottom + 80);
    pen.clip();

    // Build wavy burning lower edge (covers full height when burn === 0)
    const edge = new Path2D();
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const wave = Math.sin(u * 23 + burn * 9) * 8 + Math.sin(u * 58 + burn * 17) * 3.5;
      const edgeY = burn > 0
        ? y + height + (16 - (height + 42) * burn + (wave * size) / 304)
        : y + height + 10;
      edge.lineTo(left + u * width, edgeY);
    }

    const burnMask = new Path2D(edge);
    burnMask.lineTo(left + width + 4, y - 40);
    burnMask.lineTo(left - 4, y - 40);
    burnMask.closePath();
    pen.clip(burnMask);

    // Outer ambient shadow & soft rounded parchment card
    pen.save();
    roundedRectPath(pen, left, y, width, height, radius);
    pen.shadowColor = 'rgba(0, 0, 0, 0.65)';
    pen.shadowBlur = 24;
    pen.shadowOffsetY = 8;
    const gradient = pen.createLinearGradient(left, y, left + width * 0.2, y + height);
    gradient.addColorStop(0, '#fbf3e4');
    gradient.addColorStop(0.55, '#f2e4ce');
    gradient.addColorStop(1, '#e1cdb0');
    pen.fillStyle = gradient;
    pen.fill();
    pen.restore();

    // Clip all interior details cleanly inside rounded paper corners
    pen.save();
    roundedRectPath(pen, left, y, width, height, radius);
    pen.clip();

    // Subtle soft horizontal fold crease that gently flattens as the letter unfolds
    const creaseAlpha = (1 - unfold) * 0.28 + 0.035;
    const creaseY = y + height * 0.5;
    const crease = pen.createLinearGradient(0, creaseY - height * 0.09, 0, creaseY + height * 0.09);
    crease.addColorStop(0, 'rgba(92, 54, 40, 0)');
    crease.addColorStop(0.49, `rgba(92, 54, 40, ${creaseAlpha})`);
    crease.addColorStop(0.52, `rgba(255, 250, 240, ${creaseAlpha * 0.9})`);
    crease.addColorStop(1, 'rgba(255, 250, 240, 0)');
    pen.fillStyle = crease;
    pen.fillRect(left, creaseY - height * 0.09, width, height * 0.18);

    // Warm inner vignette around paper edges
    const vignette = pen.createRadialGradient(cx, y + height * 0.45, width * 0.22, cx, y + height * 0.5, Math.max(width, height) * 0.72);
    vignette.addColorStop(0, 'rgba(255, 252, 245, 0)');
    vignette.addColorStop(1, 'rgba(130, 82, 60, 0.16)');
    pen.fillStyle = vignette;
    pen.fillRect(left, y, width, height);

    // Delicate double rose-sepia stationery border frame
    const pad = Math.max(7, width * 0.044);
    pen.save();
    pen.strokeStyle = 'rgba(140, 44, 62, 0.26)';
    pen.lineWidth = Math.max(0.8, width * 0.003);
    roundedRectPath(pen, left + pad, y + pad, width - pad * 2, height - pad * 2, Math.max(4, radius - 3));
    pen.stroke();
    pen.strokeStyle = 'rgba(140, 44, 62, 0.12)';
    roundedRectPath(pen, left + pad + 3.5, y + pad + 3.5, width - (pad + 3.5) * 2, height - (pad + 3.5) * 2, Math.max(3, radius - 5));
    pen.stroke();
    pen.restore();

    // Gentle Arabic writing reveal from right to left
    pen.textAlign = 'center';
    pen.direction = 'rtl';
    const maxTextWidth = width * 0.84;
    const baseSize = width * 0.086;
    const lineSlots = [0.20, 0.34, 0.48, 0.62, 0.78];
    const lineStarts = [1.98, 2.58, 3.18, 3.78, 4.46];
    const lineDurations = [0.56, 0.56, 0.56, 0.56, 0.78];

    LINES.forEach((line, i) => {
      const ink = clamp((t - lineStarts[i]) / lineDurations[i]);
      if (!ink) return;
      const isWish = i === LINES.length - 1;
      let fontSize = isWish ? baseSize * 1.1 : baseSize;
      const weight = isWish ? 700 : 400;
      pen.font = `${weight} ${fontSize}px ${SCRIPT}`;
      let length = pen.measureText(line).width;
      if (length > maxTextWidth) {
        fontSize *= maxTextWidth / length;
        pen.font = `${weight} ${fontSize}px ${SCRIPT}`;
        length = pen.measureText(line).width;
      }
      pen.fillStyle = isWish ? '#7c1428' : '#43201c';
      const baseline = y + height * lineSlots[i];
      const revealWidth = (length + 14) * ink;
      const rightEdge = cx + length / 2 + 7;
      pen.save();
      pen.beginPath();
      pen.rect(rightEdge - revealWidth, baseline - fontSize * 1.35, revealWidth, fontSize * 2.15);
      pen.clip();
      pen.fillText(line, cx, baseline);
      pen.restore();
    });

    // Delicate painted crimson heart flourish under the birthday wish
    const flourish = ease((t - 5.1) / 0.48);
    if (flourish > 0) {
      const fy = y + height * 0.885;
      const wing = width * 0.14 * flourish;
      const hr = Math.max(4, width * 0.02) * (0.75 + 0.25 * flourish);
      pen.save();
      pen.globalAlpha = flourish * 0.88;
      pen.strokeStyle = theme.mid;
      pen.lineWidth = Math.max(0.7, width * 0.0028);
      pen.beginPath();
      pen.moveTo(cx - hr * 2.3, fy);
      pen.lineTo(cx - hr * 2.3 - wing, fy);
      pen.moveTo(cx + hr * 2.3, fy);
      pen.lineTo(cx + hr * 2.3 + wing, fy);
      pen.stroke();

      pen.translate(cx, fy + hr * 0.05);
      pen.scale(hr, hr);
      pen.fillStyle = '#9e1932';
      pen.beginPath();
      pen.moveTo(0, 0.82);
      pen.bezierCurveTo(-1.35, -0.05, -0.88, -1.12, 0, -0.38);
      pen.bezierCurveTo(0.88, -1.12, 1.35, -0.05, 0, 0.82);
      pen.fill();
      pen.restore();
    }

    pen.restore(); // inner rounded rect clip

    // Burning glowing edge clipped to the paper width
    if (burn > 0) {
      pen.save();
      pen.beginPath();
      pen.rect(left - 6, y - 30, width + 12, height + 60);
      pen.clip();
      pen.globalAlpha = clamp((1 - burn) * 12);
      pen.shadowColor = '#ff5a11';
      pen.shadowBlur = 20;
      pen.strokeStyle = '#ff922f';
      pen.lineWidth = (3.8 * size) / 304;
      pen.stroke(edge);
      pen.shadowBlur = 6;
      pen.strokeStyle = '#ffed99';
      pen.lineWidth = 1;
      pen.stroke(edge);
      pen.restore();
    }
    pen.restore(); // pocket & burn mask clip
  }

  function createLetter(pen) {
    const fabric = makeWeave();
    const letters = Array.from({ length: 120 }, () => ({
      angle: random(0, TAU),
      distance: random(0.58, 1.06),
      speed: random(0.06, 0.25),
      glyph: ORBIT[Math.floor(Math.random() * ORBIT.length)],
    }));
    const sealSparks = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * TAU + random(-0.2, 0.2);
      return {
        vx: Math.cos(a) * random(28, 92),
        vy: Math.sin(a) * random(24, 82) - 18,
        r: random(1.8, 4.2),
      };
    });

    return (layout, t, clock, theme) => {
      const { cx, cy, size, h } = layout;
      const envFade = ease((t - 1.38) / 0.78);
      const envBottom = (cy - size * 0.33 + envFade * h * 0.28 + Math.sin(clock * 1.8 + 2.6) * size * 0.016) + (size * 200) / 304;
      if (envFade >= 1) {
        if (t < BURN_START + BURN_TIME) drawPaper(pen, t, layout, theme, envBottom, 1);
        return;
      }

      // True 3D hinge rotation angle (0 closed -> PI fully open)
      const openProgress = ease((t - 0.36) / 0.74);
      const flapAngle = openProgress * Math.PI;
      const flapY = Math.cos(flapAngle) * 120;
      const flapWidthScale = 1 + Math.sin(flapAngle) * 0.08;
      const top = cy - size * 0.33 + envFade * h * 0.28 + Math.sin(clock * 1.8 + 2.6) * size * 0.016;
      const glint = (((clock * 0.5) % 2.2) - 1.04) * 304;
      const flapCorners = [
        [-152 * flapWidthScale, 0],
        [152 * flapWidthScale, 0],
        [0, flapY],
      ];

      const drawFlap = () => {
        if (flapAngle < Math.PI / 2) {
          const shade = mix(0.95, 0.42, Math.sin(flapAngle));
          drawFold(pen, fabric, glint, shade, [[-152, 0], [152, 0], [0, flapY]]);
        } else {
          // Smooth velvet inner lining when flipped open past 90 degrees
          drawFlapLining(pen, flapCorners, theme, Math.sin(flapAngle) * -1 + 1);
        }
      };

      // Back wall of the envelope + delicate rose inner lining visible when open
      pen.save();
      pen.translate(cx, top);
      pen.scale(size / 304, size / 304);
      pen.globalAlpha = 1 - envFade;
      drawFold(pen, fabric, glint, 0.2, [[-152, 0], [152, 0], [152, 200], [-152, 200]]);
      if (openProgress > 0.15) {
        pen.save();
        pen.globalAlpha = (1 - envFade) * clamp((openProgress - 0.15) * 1.6) * 0.45;
        const inner = pen.createLinearGradient(0, 0, 0, 140);
        inner.addColorStop(0, theme.mid);
        inner.addColorStop(1, '#090305');
        pen.fillStyle = inner;
        pen.fillRect(-149, 1, 298, 196);
        pen.restore();
      }
      if (flapAngle >= Math.PI / 2) drawFlap();
      pen.restore();

      // Letter paper slides cleanly out from behind the front pocket flaps
      if (t > 0.72) {
        const pocketClip = ease((t - 1.44) / 0.42);
        drawPaper(pen, t, layout, theme, top + (size * 200) / 304, pocketClip);
      }

      // Front pocket flaps (side + bottom triangles)
      pen.save();
      pen.translate(cx, top);
      pen.scale(size / 304, size / 304);
      pen.globalAlpha = 1 - envFade;
      for (const x of [-152, 152]) drawFold(pen, fabric, glint, 0.52, [[x, 0], [0, 116], [x, 200]]);
      drawFold(pen, fabric, glint, 0.7, [[-152, 200], [0, 90], [152, 200]]);

      // Soft warm glow from inside the opened seam
      if (t > 0.4 && t < 1.9) {
        const seamGlow = Math.sin(clamp((t - 0.4) / 1.5) * Math.PI);
        const rim = pen.createLinearGradient(-150, 0, 150, 0);
        rim.addColorStop(0, 'rgba(255, 220, 210, 0)');
        rim.addColorStop(0.5, `rgba(255, 220, 200, ${0.42 * seamGlow})`);
        rim.addColorStop(1, 'rgba(255, 220, 210, 0)');
        pen.fillStyle = rim;
        pen.fillRect(-150, -1, 300, 3);
      }

      if (flapAngle < Math.PI / 2) drawFlap();
      if (t < 0.44) drawSeal(pen, clock, clamp(t / 0.44));

      // Tiny crimson shimmer burst as the heart seal breaks open
      if (t >= 0 && t < 0.78) {
        const bt = clamp(t / 0.78);
        pen.save();
        pen.globalCompositeOperation = 'lighter';
        for (const sp of sealSparks) {
          pen.globalAlpha = (1 - bt) * (1 - envFade) * 0.85;
          pen.fillStyle = theme.edge;
          pen.beginPath();
          pen.arc(sp.vx * ease(bt), 114 + sp.vy * ease(bt) + bt * bt * 26, sp.r * (1 - bt * 0.55), 0, TAU);
          pen.fill();
        }
        pen.restore();
      }
      pen.restore();

      const scatter = ease(t / 0.97);
      pen.save();
      pen.textAlign = 'center';
      pen.fillStyle = '#e8bccd';
      pen.font = `${Math.max(10, size * 0.042)}px monospace`;
      for (const { angle, distance, speed, glyph } of letters) {
        const a = angle + clock * speed * 1.45;
        const r = distance * size * (1 + scatter * 1.7);
        pen.globalAlpha = (1 - scatter) * (0.29 + 0.25 * Math.sin(clock * 2 + angle * 13 + speed * 21));
        pen.fillText(glyph, cx + r * Math.cos(a), top + size * 0.33 + r * Math.sin(a) * 0.73);
      }
      if (t < 0) {
        pen.direction = 'rtl';
        pen.font = `italic 400 ${Math.max(16, Math.min(28, size * 0.078))}px ${SERIF}`;
        pen.fillStyle = '#ffd9d8';
        pen.globalAlpha = 0.64 + 0.26 * Math.sin(clock * 3);
        pen.fillText('المسي القلب', cx, top + size * 0.83);
      }
      pen.restore();
    };
  }

  /* =====================================================================
     Ambient motes, burning sparks & drifting petals
     ===================================================================== */
  function createFlurry() {
    const particles = [];
    const motes = Array.from({ length: 225 }, () => [Math.random(), Math.random(), random(0.02, 0.12)]);
    const light = document.createElement('canvas');
    light.width = light.height = 32;
    const brush = light.getContext('2d');
    const glow = brush.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(0.23, '#ff8fa4');
    glow.addColorStop(1, '#ff316000');
    brush.fillStyle = glow;
    brush.fillRect(0, 0, 32, 32);

    function add(petal, x, y, vx, vy, life) {
      if (particles.length >= 155) particles.shift();
      particles.push({
        x, y, vx, vy, life, petal,
        radius: petal ? random(5, 9) : random(1.4, 3.8),
        angle: random(0, TAU),
        spin: random(-2.5, 2.5),
      });
    }

    function burst(x, y) {
      for (let i = 0; i < 8; i++) {
        add(true, x, y, random(-260, 260), random(-210, 150), random(3, 7));
        add(false, x, y, random(-190, 190), random(-210, 210), random(2, 4));
      }
    }

    function render(pen, layout, time, t, dt, pointer, theme) {
      const { w, h, scale, size, paperH, cx, paperTop } = layout;
      pen.save();
      pen.fillStyle = '#ef90a3';
      for (const [x, y, a] of motes) {
        pen.globalAlpha = a * (0.65 + 0.35 * Math.cos(time * 1.5 + x * 100));
        pen.fillRect(x * w, ((y + time * 0.017) % 1) * h, 1.6, 1.6);
      }

      const burn = (t - BURN_START) / BURN_TIME;
      if (burn > 0 && burn < 1 && Math.random() < dt * 21) {
        add(false, cx + random(-0.47, 0.47) * size, paperTop + (1 - burn) * paperH, random(-60, 60), random(32, 107), 1.1);
      }
      if (t > 12.1 + TIME_SHIFT) {
        if (Math.random() < dt * 3.6) add(true, Math.random() * w, -16, random(-28, 28), random(40, 85), 14);
        if (Math.random() < dt * 6.7) add(false, Math.random() * w, Math.random() * h * 0.76, random(-15, 15), random(-8, 26), random(3, 6));
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0 || p.y > h + 20) {
          particles.splice(i, 1);
          continue;
        }
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < 130) {
          const strength = dt * (1 - distance / 130);
          p.vx += ((dx / distance) * 1400 + pointer.dx * 9) * strength;
          p.vy += ((dy / distance) * 1400 + pointer.dy * 9) * strength;
        }
        p.vx += (Math.sin(time * 1.8 + p.angle) * (p.petal ? 34 : 16) - p.vx) * dt;
        p.vy += ((p.petal ? 78 : 18) - p.vy) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;
        const r = p.radius * Math.min(1.4, Math.max(0.74, scale));
        pen.globalAlpha = clamp(p.life / (p.petal ? 1.2 : 0.7));
        if (p.petal) {
          pen.save();
          pen.translate(p.x, p.y);
          pen.rotate(p.angle);
          pen.scale(Math.abs(Math.cos(p.angle * 1.7)) * 0.87 + 0.13, 1);
          pen.fillStyle = theme.mid;
          pen.beginPath();
          pen.moveTo(0, r);
          pen.bezierCurveTo(-1.45 * r, 0.38 * r, -1.24 * r, -r, -0.16 * r, -r);
          pen.bezierCurveTo(1.45 * r, -1.23 * r, 1.3 * r, 0.62 * r, 0, r);
          pen.fill();
          pen.strokeStyle = theme.edge;
          pen.lineWidth = 0.85;
          pen.stroke();
          pen.restore();
        } else {
          pen.globalCompositeOperation = 'lighter';
          pen.drawImage(light, p.x - 2 * r, p.y - 2 * r, 4 * r, 4 * r);
          pen.globalCompositeOperation = 'source-over';
        }
      }
      pen.restore();
      pointer.dx *= 0.84;
      pointer.dy *= 0.84;
    }

    return {
      burst,
      render,
      clear() { particles.length = 0; },
    };
  }

  /* =====================================================================
     Procedural Web Audio soundtrack
     ===================================================================== */
  function createSoundtrack() {
    let context;
    let output;
    let muted = false;

    function stop() {
      if (context) {
        context.close().catch(() => {});
        context = undefined;
        output = undefined;
      }
    }

    function play(offsetSec = 0) {
      stop();
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const audio = new AudioCtx();
      const master = audio.createGain();
      context = audio;
      output = master;
      master.gain.value = muted ? 0 : 0.6;
      master.connect(audio.destination);
      if (audio.state === 'suspended') audio.resume().catch(() => {});

      const origin = audio.currentTime - offsetSec;
      function note(time, hz, length, level, end = hz) {
        const at = origin + time;
        const endAt = at + length;
        if (endAt <= audio.currentTime + 0.01) return;
        const tone = audio.createOscillator();
        const volume = audio.createGain();
        const startAt = Math.max(audio.currentTime, at);
        const remaining = endAt - startAt;
        tone.frequency.setValueAtTime(hz, startAt);
        tone.frequency.exponentialRampToValueAtTime(end, startAt + remaining);
        volume.gain.setValueAtTime(0.0001, startAt);
        volume.gain.exponentialRampToValueAtTime(level, startAt + Math.min(0.022, remaining * 0.25));
        volume.gain.exponentialRampToValueAtTime(0.0001, endAt);
        tone.connect(volume).connect(master);
        tone.start(startAt);
        tone.stop(endAt);
      }

      for (const t of [0, 7.13 + TIME_SHIFT, 7.77 + TIME_SHIFT, 8.4 + TIME_SHIFT]) {
        note(t, 90, 0.27, 0.46, 48);
        note(t + 0.15, 75, 0.22, 0.25, 35);
      }

      const crackleStart = origin + 4.86 + TIME_SHIFT;
      const crackleLen = 2;
      if (crackleStart + crackleLen > audio.currentTime + 0.02) {
        const buffer = audio.createBuffer(1, audio.sampleRate * crackleLen, audio.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.005 ? 0.6 : 0.018) * Math.sin((i / data.length) * Math.PI);
        }
        const crackle = audio.createBufferSource();
        crackle.buffer = buffer;
        const filter = audio.createBiquadFilter();
        filter.frequency.value = 2500;
        crackle.connect(filter).connect(master);
        const skip = Math.max(0, audio.currentTime - crackleStart);
        crackle.start(Math.max(audio.currentTime, crackleStart), skip);
      }

      [261.6, 329.6, 392, 493.9, 523.3, 659.3, 784, 987.8].forEach((hz, i) => {
        note(9.94 + TIME_SHIFT + i * 0.38, hz, 2.65, 0.11);
      });
      for (const hz of [130.8, 196, 329.6]) {
        note(13.22 + TIME_SHIFT, hz, 6, 0.07);
      }
    }

    return {
      play,
      pause() {
        if (context && context.state === 'running') {
          context.suspend().catch(() => {});
        }
      },
      resume() {
        if (context && context.state === 'suspended') {
          context.resume().catch(() => {});
        }
      },
      toggle() {
        muted = !muted;
        if (output && context) {
          output.gain.setTargetAtTime(muted ? 0 : 0.6, context.currentTime, 0.02);
        }
        return muted;
      },
      isMuted() {
        return muted;
      },
      stop,
    };
  }

  /* =====================================================================
     Main experience controller
     ===================================================================== */
  function createExperience(stage, roseCanvas, overlayCanvas, callbacks) {
    const { onPhase, onTheme, onMuteState, onToggleSong } = callbacks;
    const pen = overlayCanvas.getContext('2d');
    if (!pen) return null;

    const renderer = createWebGLRenderer(roseCanvas);
    const camera = {
      position: [0, 0, 1],
      viewMatrix: mat4Identity(),
      projectionMatrix: mat4Identity(),
    };
    const flower = createFlower();
    const embers = createEmbers(flower);
    const envelope = createLetter(pen);
    const flurry = createFlurry();
    const audio = createSoundtrack();
    const pointer = { x: -999, y: -999, dx: 0, dy: 0 };

    let drag = null;
    let spin = 0;
    let velocity = 0;
    let theme = THEMES[0];
    let phase = 'sealed';
    let started = false;
    let elapsed = -1;
    let layout = dimensions(stage.clientWidth, stage.clientHeight);

    function applyTheme(index) {
      const picked = THEMES[index];
      if (!picked) return;
      theme = picked;
      stage.style.setProperty('--halo', theme.halo);
      stage.style.setProperty('--rose-dark', theme.dark);
      stage.style.setProperty('--rose-mid', theme.mid);
      stage.style.setProperty('--rose-edge', theme.edge);
      onTheme(index);
    }
    applyTheme(0);

    if (document.fonts && document.fonts.load) {
      document.fonts.load('400 30px "Aref Ruqaa"').catch(() => {});
      document.fonts.load('700 32px "Aref Ruqaa"').catch(() => {});
      document.fonts.load('italic 400 26px "Amiri"').catch(() => {});
    }

    function resize() {
      layout = dimensions(stage.clientWidth, stage.clientHeight);
      const { w, h, ratio, scale, size, cy } = layout;
      if (!w || !h) return;
      stage.style.setProperty('--envelope', size + 'px');
      stage.style.setProperty('--envelope-cy', cy + 'px');
      overlayCanvas.width = Math.floor(w * ratio);
      overlayCanvas.height = Math.floor(h * ratio);
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (renderer) renderer.setSize(w, h, ratio);

      const distance = (8 * h) / (792 * scale);
      camera.position[0] = 0;
      camera.position[1] = -0.55 + 0.42 * distance;
      camera.position[2] = 0.91 * distance;
      mat4LookAtView(camera.viewMatrix, camera.position, [0, -0.55, 0]);
      mat4PerspectiveOffset(camera.projectionMatrix, 35, 0.1, 64, w, h, 0, -0.047 * h, w, h);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(stage);
    resize();

    function open() {
      if (started) return;
      started = true;
      elapsed = 0;
      audio.play(0);
    }

    function replay() {
      started = true;
      drag = null;
      spin = 0;
      velocity = 0;
      elapsed = 0;
      if (renderer) renderer.clear();
      flurry.clear();
      audio.play(0);
    }

    function reset() {
      started = false;
      drag = null;
      spin = 0;
      velocity = 0;
      elapsed = -1;
      if (renderer) renderer.clear();
      flurry.clear();
      audio.stop();
    }

    function isMuted() {
      return audio.isMuted();
    }

    function toggleMute() {
      const muted = audio.toggle();
      onMuteState(muted);
    }

    const listeners = new AbortController();
    const options = { signal: listeners.signal };

    stage.addEventListener('pointerdown', (event) => {
      if (!started || event.button !== 0 || !event.isPrimary) return;
      stage.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, distance: 0 };
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      velocity = 0;
    }, options);

    stage.addEventListener('pointermove', (event) => {
      if (!event.isPrimary) return;
      pointer.dx = pointer.x < 0 ? 0 : event.clientX - pointer.x;
      pointer.dy = pointer.y < 0 ? 0 : event.clientY - pointer.y;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!drag || drag.id !== event.pointerId) return;
      drag.distance += Math.hypot(pointer.dx, pointer.dy);
      velocity = pointer.dx * 0.006;
      spin += velocity;
    }, options);

    stage.addEventListener('pointerup', (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.distance < 6 && started && elapsed > 11.1 + TIME_SHIFT) {
        flurry.burst(event.clientX, event.clientY);
      }
      if (event.pointerType !== 'mouse') pointer.x = pointer.y = -999;
      drag = null;
    }, options);

    stage.addEventListener('lostpointercapture', () => { drag = null; }, options);
    stage.addEventListener('pointerleave', () => { pointer.x = pointer.y = -999; }, options);

    window.addEventListener('keydown', (event) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === 'r') reset();
      if (key === 'm') toggleMute();
      if (key === ' ' && phase === 'bloom' && document.activeElement === document.body) {
        event.preventDefault();
        onToggleSong();
      }
      const idx = Number(key) - 1;
      if (THEMES[idx]) applyTheme(idx);
    }, options);

    let frame = 0;
    let last = performance.now();

    function draw(now) {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (started) {
        elapsed += dt;
      }
      const t = started ? elapsed : -1;
      const next = t < 0 ? 'sealed' : t < 1.6 ? 'opening' : t < BURN_START ? 'reading' : t < 14.16 + TIME_SHIFT ? 'transforming' : 'bloom';
      if (next !== phase) {
        phase = next;
        onPhase(phase);
      }

      pen.clearRect(0, 0, layout.w, layout.h);
      if (!drag) {
        spin += velocity * dt * 60;
        velocity *= Math.pow(0.94, dt * 60);
      }
      if (t >= BURN_START) {
        const tilt = pointer.y < 0 ? 0 : (pointer.y / layout.h - 0.5) * 0.16;
        flower.update(t, spin, tilt, theme);
        if (flower.visible && renderer) renderer.render(flower, camera);
        embers(pen, camera, layout, t, theme);
      }
      if (t < BURN_START + BURN_TIME) envelope(layout, t, now / 1000, theme);
      flurry.render(pen, layout, now / 1000, t, dt, pointer, theme);
      frame = requestAnimationFrame(draw);
    }

    frame = requestAnimationFrame(draw);

    return {
      open,
      replay,
      reset,
      toggleMute,
      isMuted,
      setTheme: applyTheme,
      dispose() {
        cancelAnimationFrame(frame);
        listeners.abort();
        observer.disconnect();
        audio.stop();
        if (renderer) renderer.dispose();
      },
    };
  }

  /* =====================================================================
     Boot & Rose Song Player
     ===================================================================== */
  const stage = document.getElementById('stage');
  const roseCanvas = document.getElementById('rose');
  const effectsCanvas = document.getElementById('effects');
  const intro = document.getElementById('intro');
  const ending = document.getElementById('ending');
  const sealButton = document.getElementById('seal-button');
  const liveStatus = document.getElementById('live-status');
  const songAudio = document.getElementById('song-audio');
  const player = document.getElementById('rose-player');
  const playToggle = document.getElementById('play-toggle');
  const replayBtn = document.getElementById('replay-btn');
  const muteBtn = document.getElementById('mute-btn');
  const slider = document.getElementById('timeline-slider');
  const songTitle = document.getElementById('song-title');
  const timeDisplay = document.getElementById('time-display');
  const themeDots = Array.from(document.querySelectorAll('.theme-dot'));

  const hasSong = Boolean(SONG_CONFIG.src);
  const requestedStart = Math.max(0, Number(SONG_CONFIG.startAt) || 0);
  let isScrubbing = false;
  let songUnlocked = false;
  let statusResetTimer;
  let fadeFrame = 0;

  function songStart() {
    if (Number.isFinite(songAudio.duration) && songAudio.duration > 1) {
      return Math.min(requestedStart, songAudio.duration - 1);
    }
    return requestedStart;
  }

  function songLength() {
    if (Number.isFinite(songAudio.duration) && songAudio.duration > 0) {
      return Math.max(0, songAudio.duration - songStart());
    }
    return 0;
  }

  function seekAudioSafe(targetSec) {
    try {
      songAudio.currentTime = targetSec;
    } catch (_) {
      // Metadata not ready yet; loadedmetadata will apply startAt.
    }
  }

  function cancelFade() {
    if (fadeFrame) {
      cancelAnimationFrame(fadeFrame);
      fadeFrame = 0;
    }
  }

  function fadeSongIn(durationMs = 1200) {
    cancelFade();
    songAudio.volume = 0;
    const t0 = performance.now();
    function step(now) {
      const p = clamp((now - t0) / durationMs);
      songAudio.volume = p;
      if (p < 1 && !songAudio.paused) {
        fadeFrame = requestAnimationFrame(step);
      } else {
        fadeFrame = 0;
      }
    }
    fadeFrame = requestAnimationFrame(step);
  }

  songTitle.textContent = SONG_CONFIG.title;
  if (hasSong) {
    songAudio.src = SONG_CONFIG.src;
    slider.disabled = false;
    timeDisplay.textContent = '0:00 / --:--';
  } else {
    slider.disabled = true;
    timeDisplay.textContent = SONG_CONFIG.emptyText;
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function syncSliderVisual(value) {
    slider.style.setProperty('--attr-min', slider.min || 0);
    slider.style.setProperty('--attr-max', slider.max || 100);
    slider.style.setProperty('--control-value', value);
  }
  syncSliderVisual(0);

  function syncSongButtons(playing) {
    player.classList.toggle('is-paused', !playing);
    playToggle.setAttribute('aria-pressed', String(playing));
    playToggle.setAttribute('aria-label', playing ? 'إيقاف الأغنية مؤقتًا' : 'تشغيل الأغنية');
  }

  function unlockSong(mutedState) {
    if (!hasSong || songUnlocked) return;
    songUnlocked = true;
    const prevMuted = songAudio.muted;
    songAudio.muted = true;
    seekAudioSafe(songStart());
    const p = songAudio.play();
    const restore = () => {
      songAudio.pause();
      seekAudioSafe(songStart());
      songAudio.muted = mutedState ?? prevMuted;
      songAudio.volume = 1;
    };
    if (p && typeof p.then === 'function') {
      p.then(restore).catch(() => {
        songUnlocked = false;
        songAudio.muted = mutedState ?? prevMuted;
      });
    } else {
      restore();
    }
  }

  function showSongPlaceholderNotice() {
    clearTimeout(statusResetTimer);
    timeDisplay.textContent = 'الأغنية لسه متضافتش';
    statusResetTimer = setTimeout(() => {
      if (!hasSong) timeDisplay.textContent = SONG_CONFIG.emptyText;
    }, 2200);
  }

  function startSongFromCurrent(withFade = false) {
    if (!hasSong) return;
    const start = songStart();
    if (songAudio.currentTime < start || songAudio.ended) {
      seekAudioSafe(start);
    }
    if (withFade) {
      fadeSongIn(1200);
    } else {
      cancelFade();
      songAudio.volume = 1;
    }
    songAudio.play().catch(() => {
      cancelFade();
      songAudio.volume = 1;
    });
  }

  function toggleSong() {
    if (!hasSong) {
      showSongPlaceholderNotice();
      return;
    }
    if (songAudio.paused) {
      startSongFromCurrent(false);
    } else {
      cancelFade();
      songAudio.pause();
    }
  }

  function stopSong() {
    if (!hasSong) return;
    cancelFade();
    songAudio.pause();
    songAudio.volume = 1;
    seekAudioSafe(songStart());
    slider.value = '0';
    syncSliderVisual(0);
    const len = songLength();
    timeDisplay.textContent = len > 0 ? `0:00 / ${formatTime(len)}` : '0:00 / --:--';
  }

  function syncPhase(phase) {
    const isSealed = phase === 'sealed';
    const isBloom = phase === 'bloom';
    intro.setAttribute('aria-hidden', String(phase !== 'sealed' && phase !== 'opening'));
    ending.setAttribute('aria-hidden', String(!isBloom));
    sealButton.hidden = !isSealed;

    // Player appears strictly with the bloomed rose.
    player.classList.toggle('is-visible', isBloom);
    player.setAttribute('aria-hidden', String(!isBloom));
    player.inert = !isBloom;

    if (isBloom && hasSong && songAudio.paused) {
      startSongFromCurrent(true);
    } else if (!isBloom && hasSong && !songAudio.paused) {
      stopSong();
    }

    if (phase === 'reading') {
      liveStatus.textContent = LINES.join(' ');
    } else if (isBloom) {
      liveStatus.textContent = 'تتحول الرسالة إلى قلب ثم تتفتح وردة. اسحب للتدوير أو استخدم مشغّل الأغنية بالأسفل.';
    } else {
      liveStatus.textContent = '';
    }
  }

  function syncMuteState(muted) {
    songAudio.muted = muted;
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.setAttribute('aria-label', muted ? 'تفعيل الصوت' : 'كتم الصوت');
  }

  function syncTheme(activeIndex) {
    themeDots.forEach((dot) => {
      const active = Number(dot.dataset.theme) === activeIndex;
      dot.setAttribute('aria-pressed', String(active));
    });
  }

  if (hasSong) {
    songAudio.addEventListener('loadedmetadata', () => {
      const start = songStart();
      const len = songLength();
      if (len > 0) {
        slider.max = len.toFixed(2);
        if (songAudio.currentTime < start) seekAudioSafe(start);
        const rel = Math.max(0, Math.min(len, songAudio.currentTime - start));
        slider.value = rel.toFixed(2);
        syncSliderVisual(rel);
        timeDisplay.textContent = `${formatTime(rel)} / ${formatTime(len)}`;
      }
    });
    songAudio.addEventListener('play', () => syncSongButtons(true));
    songAudio.addEventListener('pause', () => syncSongButtons(false));
    songAudio.addEventListener('ended', () => {
      cancelFade();
      songAudio.volume = 1;
      seekAudioSafe(songStart());
      slider.value = '0';
      syncSliderVisual(0);
      timeDisplay.textContent = `0:00 / ${formatTime(songLength())}`;
      syncSongButtons(false);
    });
    songAudio.addEventListener('timeupdate', () => {
      if (isScrubbing) return;
      const len = songLength();
      if (len <= 0) return;
      const rel = Math.max(0, Math.min(len, songAudio.currentTime - songStart()));
      slider.value = rel.toFixed(2);
      syncSliderVisual(rel);
      const nowText = formatTime(rel);
      const totalText = formatTime(len);
      timeDisplay.textContent = `${nowText} / ${totalText}`;
      slider.setAttribute('aria-valuetext', `${nowText} من ${totalText}`);
    });
  }

  const experience = createExperience(stage, roseCanvas, effectsCanvas, {
    onPhase: syncPhase,
    onTheme: syncTheme,
    onMuteState: syncMuteState,
    onToggleSong: toggleSong,
  });

  if (experience) {
    sealButton.addEventListener('click', () => {
      unlockSong(experience.isMuted());
      experience.open();
    });

    // Keep player gestures isolated from rose dragging & petal bursts.
    for (const evt of ['pointerdown', 'pointermove', 'pointerup', 'click']) {
      player.addEventListener(evt, (e) => e.stopPropagation());
    }

    playToggle.addEventListener('click', toggleSong);
    replayBtn.addEventListener('click', () => {
      stopSong();
      experience.replay();
    });
    muteBtn.addEventListener('click', () => experience.toggleMute());

    themeDots.forEach((dot) => {
      dot.addEventListener('click', () => experience.setTheme(Number(dot.dataset.theme)));
    });

    slider.addEventListener('pointerdown', () => { isScrubbing = true; });
    slider.addEventListener('pointerup', () => { isScrubbing = false; });
    slider.addEventListener('pointercancel', () => { isScrubbing = false; });
    slider.addEventListener('input', () => {
      if (!hasSong) return;
      const val = Number(slider.value);
      syncSliderVisual(val);
      timeDisplay.textContent = `${formatTime(val)} / ${formatTime(songLength())}`;
    });
    slider.addEventListener('change', () => {
      isScrubbing = false;
      if (!hasSong) return;
      seekAudioSafe(songStart() + Number(slider.value));
    });

    window.addEventListener('pagehide', () => {
      clearTimeout(statusResetTimer);
      stopSong();
      experience.dispose();
    }, { once: true });
  }
})();
