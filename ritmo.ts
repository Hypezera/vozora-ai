// 22,05 kHz. Apara apenas as bordas silenciosas antes de juntar frases.
export function finishVoice(x: Float32Array, text: string, natural: boolean) {
  const n = x.length;
  let a = 0,
    b = n;
  while (a < b && Math.abs(x[a]) < 0.005) a++;
  while (b > a && Math.abs(x[b - 1]) < 0.005) b--;
  const y = x.slice(Math.max(0, a - 1100), Math.min(n, b + 1800));
  if (!natural || y.length < 6800) return y;
  const question = /[?][”"']?$/.test(text);
  const end = /[.][”"']?$/.test(text);
  if (!question && !end) return y;
  // Curva leve no final, sem inserir um novo fonema entre o F e o É.
  const count = Math.min(
    y.length - 1,
    Math.round(22050 * (question ? 0.23 : 0.18)),
  );
  const begin = y.length - count;
  const out = new Float32Array(y.length + 1000);
  out.set(y.subarray(0, begin));
  let j = begin;
  for (let pos = begin; pos < y.length - 1;) {
    const k = Math.floor(pos);
    out[j++] = y[k] + (y[k + 1] - y[k]) * (pos - k);
    const u = (pos - begin) / count;
    pos += Math.pow(
      2,
      ((question ? 1.15 : -0.5) * Math.sin(Math.PI * u) ** 2) / 12,
    );
  }
  return out.slice(0, j);
}
export function segmentSpeed(s: string, speed: number, natural: boolean) {
  if (!natural) return speed;
  return (
    speed *
    (s.endsWith("!")
      ? 1.025
      : s.endsWith("…")
        ? 0.95
        : s.endsWith("?") && s.length < 9
          ? 0.983
          : 1)
  );
}
export function interval(s: string, pause: number, natural: boolean) {
  if (!natural) return pause;
  return Math.round(
    pause *
      (s.endsWith("…")
        ? 1.7
        : /[,:;]$/.test(s)
          ? 0.66
          : s.endsWith("!")
            ? 0.85
            : /[.?]$/.test(s)
              ? 1
              : 0.4),
  );
}

