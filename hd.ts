import * as ort from "onnxruntime-web/wasm";
import cfg from "./hd-tokenizer.json";
import seeds from "./seeds.json";
import manifest from "./hd-models.json";
const url =
  "https://huggingface.co/onnx-community/chatterbox-multilingual-ONNX/resolve/452d3f434aa592098f1eedac9099f33642ab2da5/onnx/";
const rank = new Map(cfg.model.merges.map((pair, i) => [pair, i]));
export function tokenize(s: string) {
  const tokens = [6563, 255, 710];
  for (const unit of s
    .normalize("NFC")
    .match(/[\p{L}\p{M}\d_]+|\s|[^\s\p{L}\p{M}\d_]+/gu) ?? []) {
    if (/^\s$/.test(unit)) {
      tokens.push(2);
      continue;
    }
    let pieces = Array.from(unit);
    while (pieces.length > 1) {
      let best = Infinity,
        k = -1;
      for (let j = 0; j < pieces.length - 1; j++) {
        const r = rank.get(pieces[j] + " " + pieces[j + 1]);
        if (r !== undefined && r < best) {
          best = r;
          k = j;
        }
      }
      if (k < 0) break;
      pieces.splice(k, 2, pieces[k] + pieces[k + 1]);
    }
    for (const p of pieces)
      tokens.push((cfg.model.vocab as Record<string, number>)[p] ?? 1);
  }
  return [...tokens, 0, 6561, 6561];
}
const F = (v: ArrayLike<number>, shape: number[]) =>
  new ort.Tensor("float32", Float32Array.from(v), shape);
const I = (v: number[]) =>
  new ort.Tensor("int64", BigInt64Array.from(v, BigInt), [1, v.length]);
type Session = ort.InferenceSession;
const sessions = new Map<string, Session>();
type Update = (s: string, n: number) => void;
async function load(name: string, base: number, span: number, update: Update) {
  const prev = sessions.get(name);
  if (prev) return prev;
  const cache = await caches.open("vozora-hd-1").catch(() => null);
  async function get(file: string, from: number, range: number) {
    const key = url + file,
      [size, hash] = manifest[file as keyof typeof manifest] as [
        number,
        string,
      ];
    const hit = await cache?.match(key).catch(() => null);
    const r =
      hit ||
      (await fetch(key, {
        referrerPolicy: "no-referrer",
        credentials: "omit",
      }));
    if (!r.ok || !r.body)
      throw Error(
        "Falha no download de " + file + " (" + r.status + "). Tente de novo.",
      );
    const out = new Uint8Array(size),
      reader = r.body.getReader();
    let n = 0,
      last = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      out.set(value, n);
      n += value.length;
      if (n - last > 1500000) {
        last = n;
        update(
          (hit ? "Lendo" : "Baixando") +
            " HD · " +
            (n / 1e6).toFixed(0) +
            " de " +
            Math.ceil(size / 1e6) +
            " MB",
          from + (range * n) / size,
        );
      }
    }
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", out)),
      (v) => v.toString(16).padStart(2, "0"),
    ).join("");
    if (n !== size || digest !== hash) {
      await cache?.delete(key);
      throw Error("Modelo incompleto. Tente de novo.");
    }
    if (!hit) await cache?.put(key, new Response(out)).catch(() => {});
    return out;
  }
  const path = name + ".onnx_data";
  const model = await get(name + ".onnx", base, span * 0.03);
  const data = await get(path, base + span * 0.03, span * 0.97);
  update("Preparando Alex HD…", base + span);
  const sess = await ort.InferenceSession.create(model, {
    executionProviders: ["wasm"],
    externalData: [{ path, data }],
    enableCpuMemArena: false,
    enableMemPattern: false,
  });
  sessions.set(name, sess);
  return sess;
}
export async function prepare(update: Update) {
  await load("embed_tokens", 1, 5, update);
  await load("language_model_q4", 6, 22, update);
  await load("conditional_decoder", 28, 32, update);
}
export async function speak(
  s: string,
  voice: number[][],
  emotion: number,
  variation: number,
  report: (i: number) => void,
) {
  const [cond, prefix, vec, feat] = voice;
  const emb = sessions.get("embed_tokens")!,
    lm = sessions.get("language_model_q4")!,
    dec = sessions.get("conditional_decoder")!;
  const tokens = tokenize(s);
  let ids = I(tokens),
    pos = I(tokens.map((v, i) => (v >= 6561 ? 0 : i - 1))),
    count = cond.length / 1024 + tokens.length;
  let past: Record<string, ort.Tensor> = {};
  const keys = lm.inputNames.filter((k) => k.startsWith("past_key_values."));
  for (const k of keys) past[k] = F([], [1, 16, 0, 64]);
  const seq = [6561];
  const max = Math.min(450, 90 + s.length * 4);
  for (let i = 0; i <= max; i++) {
    if (i === max)
      throw Error(
        "Trecho muito longo ou repetitivo. Tente outra interpretação ou divida a frase.",
      );
    if (i % 10 === 0) report(i);
    const e = await emb.run({
      input_ids: ids,
      position_ids: pos,
      exaggeration: F([emotion], [1]),
    });
    let h = e[emb.outputNames[0]];
    if (!i) {
      const v = new Float32Array(count * 1024);
      v.set(cond);
      v.set(h.data as Float32Array, cond.length);
      h = new ort.Tensor("float32", v, [1, count, 1024]);
    }
    const out = await lm.run({
      inputs_embeds: h,
      attention_mask: I(new Array(count + i).fill(1)),
      ...past,
    });
    const scores = (out[lm.outputNames[0]].data as Float32Array).slice(
      -Number(out[lm.outputNames[0]].dims.at(-1)),
    );
    for (const j of new Set(seq))
      scores[j] = scores[j] < 0 ? scores[j] * 1.2 : scores[j] / 1.2;
    const top = Array.from(scores.keys())
      .sort((a, b) => scores[b] - scores[a])
      .slice(0, 18)
      .reverse();
    const weights = top.map((j) =>
      Math.exp((scores[j] - scores[top[17]]) / 0.45),
    );
    let draw = seeds[variation][i] * weights.reduce((a, b) => a + b, 0);
    const token = top[weights.findIndex((w) => (draw -= w) <= 0)] ?? top[17];
    if (token === 6562) break;
    seq.push(token);
    ids = I([token]);
    pos = I([i + 1]);
    for (let j = 0; j < keys.length; j++)
      past[keys[j]] = out[lm.outputNames[j + 1]];
  }
  if (seq.length < 6)
    throw Error("Fala muito curta. Tente uma frase completa.");
  report(-1);
  const result = await dec.run({
    speech_tokens: I(prefix.concat(seq.slice(1))),
    speaker_embeddings: F(vec, [1, 192]),
    speaker_features: F(feat, [1, feat.length / 80, 80]),
  });
  const y = result[dec.outputNames[0]].data as Float32Array;
  if (!y.length || !y.every(Number.isFinite))
    throw Error("Sinal inválido. Tente outra interpretação.");
  return y;
}
