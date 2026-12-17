const gaps: Record<string, number> = {
  ".": 455,
  "?": 440,
  "!": 350,
  ",": 305,
  ";": 355,
  ":": 340,
  "…": 620,
};
export function interval(s: string, p: number, natural: boolean) {
  return natural
    ? Math.max(0, ((gaps[s.slice(-1)] ?? 200) * p) / 250 - 150)
    : p;
}
// WSOLA: sobrepor janelas de fase semelhante sem mudar o tom.
function tempo(x: Float32Array, speed: number) {
  if (speed === 1 || x.length < 2400) return x;
  const hop = 480,
    y = new Float32Array(Math.round(x.length / speed));
  y.set(x.subarray(0, 960));
  for (let i = hop; i < y.length; i += hop) {
    let center = Math.round(i * speed),
      best = center,
      score = -2;
    for (
      let j = Math.max(0, center - 250);
      j <= Math.min(x.length - 960, center + 250);
      j += 2
    ) {
      let a = 0,
        b = 0,
        c = 0;
      for (let k = 0; k < hop; k += 4) {
        const l = y[i + k],
          r = x[j + k];
        a += l * r;
        b += l * l;
        c += r * r;
      }
      const q = a / Math.sqrt(1e-12 + b * c);
      if (q > score) {
        best = j;
        score = q;
      }
    }
    for (let k = 0; k < 960 && i + k < y.length; k++)
      y[i + k] += ((x[best + k] ?? 0) - y[i + k]) * Math.min(1, k / hop);
  }
  return y;
}
function join(...chunks: Float32Array[]) {
  const y = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let pos = 0;
  for (const c of chunks) {
    y.set(c, pos);
    pos += c.length;
  }
  return y;
}
function weight(s: string) {
  return (
    0.3 * (s.match(/\p{L}/gu)?.length ?? 0) +
    0.7 * (s.match(/[aeiouáéíóúâêôãõàü]+/giu)?.length ?? 0)
  );
}
export function finishVoice(
  raw: Float32Array,
  text: string,
  natural: boolean,
  curves: Record<string, number[]>,
  speed: number,
  pause: number,
) {
  let a = 0,
    b = raw.length;
  while (a < b && Math.abs(raw[a]) < 0.007) a++;
  while (b > a && Math.abs(raw[b - 1]) < 0.007) b--;
  if (b <= a) throw Error("Sinal vazio");
  let x: Float32Array = raw.slice(Math.max(0, a - 1320), b + 3120);
  const active: number[] = [],
    rests: { start: number; end: number; count: number }[] = [];
  for (let j = 0; j + 240 <= x.length; j += 240) {
    let e = 0;
    for (let k = j; k < j + 240; k++) e += x[k] ** 2;
    if (e / 240 < 0.006 ** 2) continue;
    const prev = active.at(-1);
    if (prev !== undefined && j - prev >= 1920)
      rests.push({ start: prev + 240, end: j, count: active.length });
    active.push(j);
  }
  const edits: { pos: number; run: () => void }[] = [];
  let last = 0;
  for (const m of text.matchAll(/[,;:?!….]/gu)) {
    const mark = m[0],
      before = text.slice(0, m.index),
      word =
        before
          .toLowerCase()
          .trim()
          .match(/\p{L}+$/u)?.[0] ?? "";
    let pos = (active.at(-1) ?? 0) + 240;
    if (text.slice(m.index + 1).trim()) {
      const target = weight(before) / Math.max(1, weight(text));
      const score = (r: (typeof rests)[number]) =>
        Math.abs(r.count / active.length - target) -
        Math.min(0.036, (r.end - r.start) / 240000);
      const rest = rests
        .filter((r) => r.start > last)
        .sort((l, r) => score(l) - score(r))[0];
      if (!rest || score(rest) > 0.115) continue;
      pos = last = rest.start;
      const gap = rest.end - rest.start,
        mid = pos + Math.floor(gap / 2);
      const ms = natural
        ? ((word === "então" && mark === "…" ? 335 : gaps[mark]) * pause) / 250
        : pause;
      const delta = Math.round(
        Math.min(5760, Math.max(-gap + 960, -3840, (ms * 24 - gap) * 0.64)),
      );
      if (Math.abs(delta) > 360)
        edits.push({
          pos: mid,
          run: () => {
            const l = mid + Math.floor(Math.min(0, delta) / 2),
              r = l - Math.min(0, delta);
            for (let i = 0; i < 96; i++) {
              x[l - 1 - i] *= i / 96;
              x[r + i] *= i / 96;
            }
            x = join(
              x.subarray(0, l),
              new Float32Array(Math.max(0, delta)),
              x.subarray(r),
            );
          },
        });
    }
    if (!natural) continue;
    const key =
      mark === "?"
        ? word === "café"
          ? "cafe?"
          : "pergunta"
        : mark === "!"
          ? /^oi+$/.test(word)
            ? "oi"
            : word === "hein"
              ? "hein"
              : "cafe!"
          : word === "então"
            ? "entao"
            : word === "café"
              ? "cafe"
              : "";
    if (!key || pos < 2000) continue;
    edits.push({
      pos,
      run: () => {
        const start = Math.max(0, pos - 6600),
          arr = curves[key],
          out = [];
        for (let i = start; i < pos;) {
          const t = (i - start) / (pos - start),
            u = t * 16,
            k = Math.floor(u);
          const shift =
            Math.min(
              1.6,
              Math.max(-1.5, 0.23 * (arr[k] + (arr[k + 1] - arr[k]) * (u - k))),
            ) * Math.min(1, 12 * t, 12 * (1 - t));
          const j = Math.floor(i);
          out.push(x[j] + ((x[j + 1] ?? x[j]) - x[j]) * (i - j));
          i += 2 ** (shift / 12);
        }
        x = join(x.subarray(0, start), Float32Array.from(out), x.subarray(pos));
      },
    });
  }
  if (natural)
    for (const m of text.matchAll(/([aáàãâeéêiíoóôõuú])\1{2,}/giu)) {
      const stripped = (s: string) =>
        s.replace(/([aáàãâeéêiíoóôõuú])\1{2,}/giu, "$1");
      const idx = Math.floor(
        (active.length * weight(stripped(text.slice(0, m.index)))) /
          Math.max(1, weight(stripped(text))),
      );
      let pos = 0,
        score = 0.72,
        period = 0;
      for (const frame of active.slice(Math.max(0, idx - 5), idx + 6)) {
        if (frame < 900 || frame + 520 >= x.length) continue;
        for (let p = 95; p <= 380; p++) {
          let l = 0,
            r = 0,
            c = 0;
          for (let j = frame - 520; j < frame + 520; j += 4) {
            l += x[j] ** 2;
            r += x[j - p] ** 2;
            c += x[j] * x[j - p];
          }
          const q = c / Math.sqrt(l * r + 1e-12);
          if (q > score) {
            score = q;
            pos = frame;
            period = p;
          }
        }
      }
      if (period)
        edits.push({
          pos,
          run: () => {
            const block = x.slice(pos - period, pos);
            for (let i = 0; i < period; i++)
              block[i] += (x[pos + i] - block[i]) * (1 - i / period);
            const extra = new Float32Array(
              period *
                Math.max(
                  1,
                  Math.round(
                    (24 *
                      Math.min(
                        /^oi{3,}/i.test(text) && m.index === 1 ? 55 : 145,
                        30 * m[0].length,
                      )) /
                      period,
                  ),
                ),
            );
            for (let i = 0; i < extra.length; i += period) extra.set(block, i);
            x = join(x.subarray(0, pos), extra, x.subarray(pos));
          },
        });
    }
  for (const e of edits.sort((a, b) => b.pos - a.pos)) e.run();
  x = tempo(x, speed);
  let peak = 0,
    sum = 0;
  for (const v of x) {
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  const gain = Math.min(
    0.92 / peak,
    2,
    Math.max(0.55, 0.088 / Math.sqrt(sum / x.length)),
  );
  return x.map((v) => v * gain);
}
