/**
 * Le Moléson behind the homepage's hero: the real mountain (swisstopo heights,
 * `moleson.bin`) seen from near Moléson-sur-Gruyères, drawn as contour lines
 * every 20 m with the light coming from the left. Once, when it first shows, it
 * draws itself from the valley up to the summit behind an orange front. The
 * pointer lights the rock near it in orange and shifts the viewpoint a little.
 * The skyline of the summit is orange, and once the drawing gets there a small
 * "Moléson" points at it. Inspired by React Bits `Topography`, own
 * WebGL code.
 *
 * It stands above the cards: over the deck from 1024px, over the phone stack
 * below (Hero.astro leaves the room for it, `.stack`), and fades out behind the
 * headline on large screens.
 *
 * Settings (`effects.ts`):
 * - `scale`: size of the mountain, relative to the cards' width.
 * - `x`: the summit's place across the cards, 0–1.
 * - `top`: the summit's place down the hero, 0–1 (from 1024px).
 * - `above`: px between the summit and the phone stack (below 1024px).
 * - `stretch`: vertical exaggeration (1 = true to life).
 * - `rise`: seconds the arrival takes.
 * - `shift`: metres the viewpoint moves sideways with the pointer.
 * - `sway`: metres it drifts by itself (mouse and trackpad devices only).
 *
 * Contract: WebGL2, DPR capped at 2. Frames run only while something moves
 * (on touch devices, never again after the arrival), never off-screen or in a
 * hidden tab. Reduced motion: one still picture, no pointer light. Without
 * WebGL2 (3D graphics turned off, or lost and not given back), a ready-made
 * picture stands in the same place: `moleson-still.webp`, downloaded only then,
 * made by `brand/render_moleson.mjs` with the settings in `STILL`.
 */
import './hero-moleson.css';
import heightsUrl from './moleson.bin?url';
import stillUrl from './moleson-still.webp?url';
import { COLS, ROWS, SUMMIT, UNIT, VIEW, ahead, slant } from './moleson-grid';
import { prefersReducedMotion, tokenRgb, type FxMount } from './types';

const LOWEST = 1000; // m, where the arrival starts
const HIGHEST = 2065; // m, above the summit: everything is drawn

/** The picture for browsers without WebGL2: its size, the summit's place in it, its zoom. */
const STILL = { width: 2640, height: 840, x: 1370, y: 40, zoom: 1100 };

const VERTEX = `#version 300 es
precision highp float;
layout(location = 0) in vec3 point; // side, ahead, height
layout(location = 1) in vec3 slope;
uniform vec2 size, origin, outline;
uniform vec3 view; // sideways shift, height, px per unit
uniform vec3 summit;
uniform float stretch;
out vec3 p, normal;
vec2 look(vec3 q) { return vec2(q.x - view.x, (q.z - view.y) * stretch) / q.y; }
void main() {
  p = point;
  normal = slope;
  vec2 d = (look(point) - look(summit)) * view.z;
  vec2 px = vec2(origin.x + d.x, origin.y - d.y - outline.x);
  float depth = (point.y + outline.y - 300.) / 8000.;
  gl_Position = vec4(px.x / size.x * 2. - 1., 1. - px.y / size.y * 2., depth * 2. - 1., 1.);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 p, normal;
out vec4 color;
uniform vec2 size, outline, pointer;
uniform vec3 ink, accent;
uniform float ratio, wide, glow, drawn;
// A line at every multiple of 'step' metres, fading out where they would merge.
float contour(float step_, float width) {
  float f = p.z / step_, g = max(fwidth(f), 1e-5);
  float d = abs(fract(f - .5) - .5) / g;
  return (1. - smoothstep(width - .5, width + .5, d)) * (1. - smoothstep(.35, .8, g));
}
void main() {
  if (p.z > drawn) discard;
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  float fromSummit = length(p.xy - vec2(-90., 2740.));
  float mountain = exp(-pow(fromSummit / 1150., 2.));
  float peak = smoothstep(1640., 1960., p.z) * exp(-pow(fromSummit / 620., 2.));
  float far = 1. - smoothstep(3300., 6400., p.y), near = smoothstep(500., 1700., p.y);
  float sun = pow(smoothstep(.12, .95, dot(normalize(normal), normalize(vec3(-.8, -.34, .5)))), 1.5);
  float line = max(contour(20., .5 * ratio) * .55, contour(100., .8 * ratio) * .85);
  float spot = glow * exp(-pow(length(px - pointer) / (190. * ratio), 2.));
  float front = exp(-max(drawn - p.z, 0.) / 40.) * step(drawn, ${HIGHEST - 5}.);
  float a, warm;
  if (outline.x > 0.) {
    a = mix(.1 + .25 * mountain, 1., peak) * mix(.4, 1., far) * mix(.2, 1., near) + spot * .4 * mountain;
    warm = peak * 1.6 + spot + front;
  } else {
    a = line * mix(.1, 1.25, sun) * mix(.3, 1., mountain) * mix(.4, 1., far) * mix(.2, 1., near);
    a += sun * (.035 + .36 * mountain) * far * near; // the lit slopes, so the gullies read
    a = a * (1. + spot * .9) + front * .4 * line;
    warm = spot * 1.2 + front + peak * .38;
  }
  float calm = mix(1., mix(.16, 1., smoothstep(.3, .6, px.x / size.x)), wide); // behind the text
  a = clamp(a, 0., 1.) * calm * smoothstep(1., .8, px.y / size.y);
  color = vec4(mix(ink, accent, clamp(warm, 0., 1.)) * a, a);
}`;

async function loadHeights() {
  const res = await fetch(heightsUrl);
  if (!res.ok || !res.body) throw new Error(`moleson.bin: ${res.status}`);
  const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const total = COLS * ROWS;
  const heights = new Float32Array(total);
  // Undo scripts/build-moleson.mjs: differences from the left, low bytes then high bytes.
  for (let row = 0, start = 0; row < ROWS; row++) {
    let height = start;
    for (let col = 0; col < COLS; col++) {
      const i = row * COLS + col;
      height = (height + bytes[i] + (bytes[total + i] << 8)) & 0xffff;
      if (!col) start = height;
      heights[i] = height * UNIT;
    }
  }
  return heights;
}

/** Points, their slopes (for the light) and the triangles between them. */
function buildLand(heights: Float32Array) {
  const points = new Float32Array(COLS * ROWS * 3);
  const slopes = new Float32Array(COLS * ROWS * 3);
  const triangles = new Uint32Array((COLS - 1) * (ROWS - 1) * 6);
  let t = 0;
  for (let row = 0; row < ROWS; row++) {
    const r0 = Math.max(row - 1, 0);
    const r1 = Math.min(row + 1, ROWS - 1);
    for (let col = 0; col < COLS; col++) {
      const i = row * COLS + col;
      const c0 = Math.max(col - 1, 0);
      const c1 = Math.min(col + 1, COLS - 1);
      const y = ahead(row);
      points.set([slant(col) * y, y, heights[i]], i * 3);
      const dx =
        (heights[row * COLS + c1] - heights[row * COLS + c0]) / ((slant(c1) - slant(c0)) * y);
      // Columns fan out, so a step ahead is also a step sideways.
      const step = ahead(r1) - ahead(r0);
      const dy = (heights[r1 * COLS + col] - heights[r0 * COLS + col]) / step - dx * slant(col);
      const length = Math.hypot(dx, dy, 1);
      slopes.set([-dx / length, -dy / length, 1 / length], i * 3);
      if (row < ROWS - 1 && col < COLS - 1) {
        triangles.set([i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS], t);
        t += 6;
      }
    }
  }
  return { points, slopes, triangles };
}

type Land = ReturnType<typeof buildLand>;

/** Compiles the program and uploads the land; again after a lost context. */
function setUp(gl: WebGL2RenderingContext, land: Land) {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(gl.getProgramInfoLog(program) ?? 'shader');
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  [land.points, land.slopes].forEach((data, location) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 0, 0);
  });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, land.triangles, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const unit = (name: string) => tokenRgb(name).map((v) => v / 255);
  gl.uniform3fv(at('ink'), unit('ink'));
  gl.uniform3fv(at('accent'), unit('accent'));
  gl.uniform3f(at('summit'), SUMMIT.side, SUMMIT.ahead, SUMMIT.height);
  return {
    size: at('size'),
    origin: at('origin'),
    outline: at('outline'),
    view: at('view'),
    stretch: at('stretch'),
    pointer: at('pointer'),
    ratio: at('ratio'),
    wide: at('wide'),
    glow: at('glow'),
    drawn: at('drawn'),
  };
}

export const mount: FxMount = (host, params) => {
  const wall = host.querySelector<HTMLElement>('[data-wall]');
  const stack = host.querySelector<HTMLElement>('[data-examples-stack]');
  if (!wall || !stack) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'fx-moleson';
  canvas.setAttribute('aria-hidden', 'true');
  // The summit stays put on screen whatever the viewpoint does, so its name can too.
  const name = document.createElement('p');
  name.className = 'fx-moleson-name';
  name.setAttribute('aria-hidden', 'true');
  name.textContent = 'Moléson';
  const { scale = 2.4, x = 0.47, top = 0.155, above = 112 } = params;
  const { stretch = 1.2, rise = 2.4, shift = 170, sway = 45 } = params;
  const still = prefersReducedMotion();
  const mouse = !still && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /** Where the summit goes in the hero and how large the mountain is, in CSS px; moves its name there. */
  const place = () => {
    const wide = wall.offsetWidth > 0; // the deck, from 1024px; the phone stack below
    const hero = host.getBoundingClientRect();
    const cards = (wide ? wall : stack).getBoundingClientRect();
    const at = {
      wide,
      x: cards.left - hero.left + cards.width * x,
      y: wide ? hero.height * top : cards.top - hero.top - above,
      zoom: cards.width * scale,
    };
    name.style.translate = `calc(${at.x}px - 50%) calc(${at.y}px - 100%)`;
    return at;
  };

  // --- Without WebGL2: the picture ------------------------------------------
  let picture: HTMLElement | null = null;
  const showPicture = () => {
    if (picture) return;
    const box = (picture = document.createElement('div'));
    box.className = 'fx-moleson fx-moleson-still';
    box.setAttribute('aria-hidden', 'true');
    const img = new Image(STILL.width, STILL.height);
    img.alt = '';
    img.src = stillUrl;
    box.append(img);
    const fit = () => {
      const at = place();
      const k = at.zoom / STILL.zoom;
      box.classList.toggle('is-wide', at.wide);
      img.style.transform = `translate(${at.x - STILL.x * k}px, ${at.y - STILL.y * k}px) scale(${k})`;
    };
    fit();
    new ResizeObserver(fit).observe(host);
    host.prepend(box, name);
    name.classList.add('is-shown');
  };

  const context = canvas.getContext('webgl2', { antialias: true });
  if (!context) return showPicture();
  const gl = context;

  loadHeights()
    .then((heights) => {
      const land = buildLand(heights);
      let at = setUp(gl, land);
      host.prepend(canvas, name);

      let ratio = 1;
      let wide = false;
      let origin = [0, 0];
      let zoom = 1;
      const measure = () => {
        ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(host.clientWidth * ratio);
        canvas.height = Math.round(host.clientHeight * ratio);
        const at = place();
        wide = at.wide;
        origin = [at.x * ratio, at.y * ratio];
        zoom = at.zoom * ratio;
      };

      const s = {
        raf: 0,
        last: 0,
        time: still ? Infinity : 0,
        visible: false,
        inside: false,
        glow: 0,
        lean: 0,
        px: 0,
        py: 0,
      };

      const draw = () => {
        const progress = 1 - Math.pow(1 - Math.min(s.time / rise, 1), 3);
        const drift = mouse ? Math.sin(s.time * 0.16) * sway : 0;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform2f(at.size, canvas.width, canvas.height);
        gl.uniform2f(at.origin, origin[0], origin[1]);
        gl.uniform3f(at.view, s.lean * shift + drift, VIEW.height, zoom);
        gl.uniform2f(at.pointer, s.px * ratio, s.py * ratio);
        gl.uniform1f(at.stretch, stretch);
        gl.uniform1f(at.ratio, ratio);
        gl.uniform1f(at.wide, wide ? 1 : 0);
        gl.uniform1f(at.glow, s.glow);
        const drawn = LOWEST + (HIGHEST - LOWEST) * progress;
        gl.uniform1f(at.drawn, drawn);
        name.classList.toggle('is-shown', drawn > SUMMIT.height);
        // The land, then the same land a hair higher and further back: only its
        // ridges stick out, as an outline.
        for (const [up, back] of [
          [0, 0],
          [1.5 * ratio, 45],
        ]) {
          gl.uniform2f(at.outline, up, back);
          gl.drawElements(gl.TRIANGLES, land.triangles.length, gl.UNSIGNED_INT, 0);
        }
      };

      const frame = (now: number) => {
        s.raf = 0;
        const dt = s.last ? Math.min((now - s.last) / 1000, 0.06) : 0;
        s.last = now;
        s.time += dt;
        s.glow += ((s.inside ? 1 : 0) - s.glow) * (1 - Math.exp(-dt * 5));
        const lean = s.inside ? s.px / host.clientWidth - 0.5 : 0;
        s.lean += (lean - s.lean) * (1 - Math.exp(-dt * 2));
        draw();
        if (mouse || s.time < rise) wake();
      };
      const wake = () => {
        if (!s.raf && s.visible && !document.hidden && !still) s.raf = requestAnimationFrame(frame);
      };
      const rest = () => {
        cancelAnimationFrame(s.raf);
        s.raf = 0;
        s.last = 0;
      };

      measure();
      draw();
      new ResizeObserver(() => {
        measure();
        draw();
      }).observe(host);

      // The arrival waits until the summit itself is on screen: on phones it
      // stands `above` px over the stack.
      const watch = new IntersectionObserver(
        (entries) => {
          s.visible = entries.at(-1)!.isIntersecting;
          if (s.visible) wake();
          else rest();
        },
        { rootMargin: `0px 0px ${above}px 0px` },
      );
      const watchCards = () => {
        watch.disconnect();
        watch.observe(wide ? wall : stack);
      };
      watchCards();
      window.matchMedia('(width >= 64rem)').addEventListener('change', () => {
        measure();
        watchCards();
      });
      document.addEventListener('visibilitychange', () => (document.hidden ? rest() : wake()));

      if (mouse) {
        host.addEventListener('pointermove', (e) => {
          const hero = host.getBoundingClientRect();
          s.px = e.clientX - hero.left;
          s.py = e.clientY - hero.top;
          s.inside = true;
        });
        host.addEventListener('pointerleave', () => (s.inside = false));
      }

      let givenUp = 0;
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault(); // so the browser gives it back
        rest();
        givenUp = window.setTimeout(showPicture, 1500);
      });
      canvas.addEventListener('webglcontextrestored', () => {
        clearTimeout(givenUp);
        picture?.remove();
        picture = null;
        at = setUp(gl, land);
        draw();
        wake();
      });
    })
    .catch((err) => console.warn('[fx] heroMoleson failed', err));
};
