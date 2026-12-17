import * as ort from "onnxruntime-web/wasm";

const N = 1024;
const windowFn = Float32Array.from(
  { length: N },
  (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N),
);
const cos = Float32Array.from({ length: N / 2 }, (_, i) =>
  Math.cos((2 * Math.PI * i) / N),
);
const sin = Float32Array.from(
  { length: N / 2 },
  (_, i) => -Math.sin((2 * Math.PI * i) / N),
);
const rev = Uint16Array.from({ length: N }, (_, i) =>
  parseInt(i.toString(2).padStart(10, "0").split("").reverse().join(""), 2),
);
function spectrum(x: Float32Array) {
  const length = Math.floor(x.length / 256);
  const out = new Float32Array(513 * length);
  const re = new Float32Array(N),
    im = new Float32Array(N);
  for (let t = 0; t < length; t++) {
    im.fill(0);
    for (let k = 0; k < N; k++) {
      const j = Math.abs(t * 256 + k - 384);
      re[rev[k]] =
        windowFn[k] * (x[j < x.length ? j : 2 * x.length - j - 2] || 0);
    }
    for (let w = 1; w < N; w *= 2) {
      for (let i = 0; i < N; i += 2 * w)
        for (let z = 0; z < w; z++) {
          const a = i + z,
            b = a + w,
            p = (z * N) / (2 * w);
          const u = cos[p] * re[b] - sin[p] * im[b],
            v = cos[p] * im[b] + sin[p] * re[b];
          re[b] = re[a] - u;
          im[b] = im[a] - v;
          re[a] += u;
          im[a] += v;
        }
    }
    for (let i = 0; i < 513; i++)
      out[i * length + t] = Math.sqrt(re[i] ** 2 + im[i] ** 2 + 1e-6);
  }
  return new ort.Tensor("float32", out, [1, 513, length]);
}
function resample(x: Float32Array) {
  const out = new Float32Array(Math.floor((x.length * 147) / 160));
  for (let i = 0; i < out.length; i++) {
    const t = (i * 160) / 147,
      j = Math.floor(t);
    out[i] = x[j] + (x[j + 1] - x[j]) * (t - j);
  }
  return out;
}
const vector = (v: number[]) =>
  new ort.Tensor("float32", Float32Array.from(v), [1, 256, 1]);
export async function convert(
  session: ort.InferenceSession,
  profile: { source: number[]; target: number[] },
  pcm: Float32Array,
) {
  const spec = spectrum(resample(pcm));
  const n = spec.dims[2];
  const eps = new Float32Array(n * 192);
  let seed = 17;
  function uniform() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed + 1) / 4294967297;
  }
  for (let j = 0; j < eps.length; j += 2) {
    const radius = Math.sqrt(-2 * Math.log(uniform())),
      angle = 2 * Math.PI * uniform();
    eps[j] = radius * Math.cos(angle);
    eps[j + 1] = radius * Math.sin(angle);
  }
  const result = await session.run({
    spec,
    noise: new ort.Tensor("float32", eps, [1, 192, n]),
    src_se: vector(profile.source),
    tgt_se: vector(profile.target),
  });
  const x = result[session.outputNames[0]].data as Float32Array;
  let sum = 0,
    peak = 0;
  for (const v of x) {
    sum += v * v;
    peak = Math.max(peak, Math.abs(v));
  }
  if (!Number.isFinite(sum) || sum < 0.001)
    throw Error("Falha ao sintetizar a voz. Divida a frase.");
  const gain = Math.min(
    0.94 / peak,
    Math.max(0.72, Math.min(1.65, 0.085 / Math.sqrt(sum / x.length))),
  );
  for (let i = 0; i < x.length; i++) x[i] *= gain;
  return x;
}
