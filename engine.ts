import { interval, finishVoice } from "./ritmo";
import * as ort from "onnxruntime-web/wasm";
import mjs from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url";
import wasm from "./node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url";

import { Mp3Encoder } from "@breezystack/lamejs";
import { speak, prepare } from "./hd";
ort.env.logLevel = "error";
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = {
  mjs: new URL(mjs, self.location.href).href,
  wasm: new URL(wasm, self.location.href).href,
};
const rate = 24000;
function progress(label: string, p: number) {
  self.postMessage({ label, p });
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
const recent = new Map<string, Float32Array>();
self.onmessage = async ({
  data: { voice, parts, speed, volume, pause, profile, natural = true },
}) => {
  try {
    await prepare(progress);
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
      const phrase = parts[i].replace(/([aáàãâeéêiíoóôõuú])\1{2,}/giu, "$1");
      const key = JSON.stringify([
        phrase,
        profile.style,
        profile.variation,
        natural,
        phrase !== parts[i],
        profile.voices[profile.style][2],
      ]);
      const raw =
        recent.get(key) ??
        (await speak(
          phrase,
          profile.voices[profile.style ?? 0],
          natural && (phrase.includes("?") || phrase !== parts[i]) ? 0.55 : 0.5,
          profile.variation ?? 0,
          (n) =>
            progress(
              n < 0
                ? "Finalizando voz HD…"
                : "Sintetizando · " + (n / 25).toFixed(1) + " s",
              60 +
                (39 *
                  (i +
                    (n < 0
                      ? 0.87
                      : Math.min(0.82, n / (phrase.length * 2.15))))) /
                  parts.length,
            ),
        ));
      if (!recent.has(key)) {
        if (recent.size >= 8) recent.delete(recent.keys().next().value!);
        recent.set(key, raw);
      }
      const wave = finishVoice(
        raw,
        parts[i],
        natural,
        profile.curves,
        speed,
        pause,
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
