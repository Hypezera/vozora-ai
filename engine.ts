import { segmentSpeed, interval, finishVoice } from "./ritmo";
import * as ort from "onnxruntime-web/wasm";
import mjs from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import wasm from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";
import create, { roa } from "ephone";
import { Mp3Encoder } from "@breezystack/lamejs";
import tokenizer from "./tokenizer.json";
ort.env.logLevel = "error";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = {
  mjs: new URL(mjs, self.location.href).href,
  wasm: new URL(wasm, self.location.href).href,
};
let session: ort.InferenceSession,
  current = "",
  phone: Awaited<ReturnType<typeof create>>;
import { convert } from "./timbre";
let converter: ort.InferenceSession;
const rate = 22050;
function progress(label: string, p: number) {
  self.postMessage({ label, p });
}
async function file(url: string, hash: string, base: number, span: number) {
  const cache = await caches.open("vozora-1").catch(() => null);
  const hit = await cache?.match(url).catch(() => null);
  const res =
    hit ||
    (await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }));
  if (!res.ok || !res.body)
    throw Error(
      "Download indisponível (" + res.status + "). Verifique a conexão.",
    );
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0,
    total = Number(res.headers.get("content-length")) || 92361116;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 180000000) throw Error("Modelo acima de 180 MB");
    chunks.push(value);
    progress(
      (hit ? "Lendo cache" : "Baixando") +
        " · " +
        (size / 1e6).toFixed(1) +
        " MB",
      base + span * Math.min(1, size / total),
    );
  }
  const bytes = new Uint8Array(size);
  let i = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, i);
    i += chunk.length;
  }
  const check = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  if (check !== hash.toLowerCase()) {
    await cache?.delete(url);
    throw Error("Arquivo de voz inválido. Confira o SHA-256.");
  }
  if (!hit)
    await cache
      ?.put(
        url,
        new Response(bytes, { headers: { "content-length": String(size) } }),
      )
      .catch(() => {});
  return bytes;
}
function header(count: number) {
  const b = new ArrayBuffer(44),
    d = new DataView(b);
  for (const [pos, s] of [
    [0, "RIFF"],
    [8, "WAVEfmt "],
    [36, "data"],
  ] as const)
    for (let i = 0; i < s.length; i++) d.setUint8(pos + i, s.charCodeAt(i));
  for (const [k, v] of [
    [4, 36 + count * 2],
    [16, 16],
    [24, rate],
    [28, rate * 2],
    [40, count * 2],
  ])
    d.setUint32(k, v, true);
  for (const [k, v] of [
    [20, 1],
    [22, 1],
    [32, 2],
    [34, 16],
  ])
    d.setUint16(k, v, true);
  return b;
}
self.onmessage = async ({
  data: { voice, parts, speed, volume, pause, profile, natural = true },
}) => {
  try {
    if (!phone) {
      phone = await create(roa);
      phone.setVoice("pt-BR");
    }
    if (current !== voice.hash) {
      if (session) {
        await session.release();
        current = "";
        session = undefined!;
      }
      const weights = await file(voice.model, voice.hash, 1, 32);
      progress("Preparando rede neural", 34);
      session = await ort.InferenceSession.create(weights, {
        executionProviders: ["wasm"],
        enableCpuMemArena: false,
        enableMemPattern: false,
      });
      current = voice.hash;
    }
    if (!converter) {
      const weights = await file(
        "https://huggingface.co/moonbox-dev/OpenVoiceV2-ONNX/resolve/1be2e319a10a88ff2d268eb1ec2977740df729f2/fp16/converter.onnx",
        "22a79ab872d1fd3b9da5853f7725b97fddac1a6eee18f8478ea5d010973fa4c3",
        35,
        19,
      );
      progress("Preparando timbre de Alex", 55);
      converter = await ort.InferenceSession.create(weights, {
        executionProviders: ["wasm"],
        enableCpuMemArena: false,
        enableMemPattern: false,
      });
    }
    const styles = new Float32Array(
      (await file(voice.url, voice.sha, 56, 2)).buffer,
    );
    if (styles.length < 510 * 256) throw Error("Perfil incompatível");
    const pcm: BlobPart[] = [],
      mp3: BlobPart[] = [],
      encoder = new Mp3Encoder(1, rate, 96);
    let count = 0,
      peaks: number[] = [],
      energy = 0;
    for (let i = 0; i < parts.length; i++) {
      progress(
        "Narrando trecho " + (i + 1) + " de " + parts.length,
        59 + (39 * i) / parts.length,
      );
      const ipa = phone
        .textToIpa(parts[i])
        .normalize("NFD")
        .replaceAll("ʲ", "j")
        .replaceAll("g", "ɡ");
      const ids = Array.from(
        ipa,
        (c) => (tokenizer.model.vocab as Record<string, number>)[c],
      ).filter((x) => x != null);
      if (!ids.length || ids.length > 510)
        throw Error(
          "Trecho incompatível. Revise os símbolos ou divida a frase.",
        );
      const offset = (ids.length - 1) * 256;
      const result = await session.run({
        input_ids: new ort.Tensor(
          "int64",
          BigInt64Array.from([0, ...ids, 0], BigInt),
          [1, ids.length + 2],
        ),
        style: new ort.Tensor(
          "float32",
          styles.slice(offset, offset + 256),
          [1, 256],
        ),
        speed: new ort.Tensor(
          "float32",
          new Float32Array([segmentSpeed(parts[i], speed, natural)]),
          [1],
        ),
      });
      progress(
        "Aplicando timbre · " + (i + 1) + " de " + parts.length,
        59 + (39 * (i + 0.6)) / parts.length,
      );
      const wave = finishVoice(
        await convert(
          converter,
          profile,
          result[session.outputNames[0]].data as Float32Array,
        ),
        parts[i],
        natural,
      );
      const samples = new Int16Array(
        wave.length +
          (i + 1 === parts.length
            ? 0
            : Math.round((rate * interval(parts[i], pause, natural)) / 1000)),
      );
      for (let j = 0; j < wave.length; j++) {
        const x =
          Math.max(-1, Math.min(1, wave[j] * volume)) *
          Math.min(1, j / 100, (wave.length - j) / 100);
        samples[j] = x * 32767;
        energy += x * x;
      }
      count += samples.length;
      if (count > rate * 900)
        throw Error("Limite de 15 minutos. Divida o texto.");
      for (let j = 0; j < samples.length; j += 480) {
        let peak = 0;
        for (let k = j; k < Math.min(j + 480, samples.length); k++)
          peak = Math.max(peak, Math.abs(samples[k]));
        peaks.push(peak);
      }
      pcm.push(samples.buffer);
      for (let j = 0; j < samples.length; j += 1152) {
        const encoded = encoder.encodeBuffer(samples.subarray(j, j + 1152));
        if (encoded.length) mp3.push(new Uint8Array(encoded));
      }
    }
    if (!(energy > 0.001)) throw Error("Áudio sem sinal válido.");
    mp3.push(new Uint8Array(encoder.flush()));
    self.postMessage({
      wav: new Blob([header(count), ...pcm], { type: "audio/wav" }),
      mp3: new Blob(mp3, { type: "audio/mpeg" }),
      peaks,
      seconds: count / rate,
    });
  } catch (e) {
    console.error(e);
    self.postMessage({ error: String(e) });
  }
};
