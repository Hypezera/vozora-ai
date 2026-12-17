import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { normalize, splitText } from "./text.ts";
assert.equal(
  normalize("Dr. João pagou R$ 21,50 em 01/05/2026.", {}),
  "doutor João pagou vinte e um reais e cinquenta centavos em primeiro de maio de dois mil e vinte e seis.",
);
assert.equal(
  normalize("IA + C++", { "C++": "cê mais mais" }),
  "IA + cê mais mais",
);
assert(splitText("palavra ".repeat(1000)).every((s) => s.length <= 155));
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 900 },
  });
  page.on("pageerror", (e) => console.log(e.message.slice(0, 250)));
  page.on("console", (m) => console.log(m.text().slice(0, 200)));
  page.on("requestfailed", (r) =>
    console.log(r.url().slice(0, 95), r.failure()),
  );
  if (!process.env.SITE)
    await page.route("https://vozora.test/**", (r) =>
      r.fulfill({
        path:
          "dist/" +
          (new URL(r.request().url()).pathname.slice(1) || "index.html"),
      }),
    );
  await page.goto(process.env.SITE || "https://vozora.test/");
  const btn = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => btn(name).click();
  const field = page.locator("textarea");
  const sample =
    "Olá! Seja bem-vindo à Vozora. Hoje, vamos transformar as suas ideias em voz.";
  await field.fill(sample);
  if (process.env.SAVE)
    await page.screenshot({ path: "../../work/studio.png", fullPage: true });
  await click("Gerar narração");
  await click("Cancelar");
  async function synth(name, button = "Gerar narração") {
    const start = Date.now();
    const prev = await page
      .locator("audio")
      .first()
      .getAttribute("src", { timeout: 150 })
      .catch(() => null);
    await click(button);
    await page.waitForFunction(
      (src) =>
        document.querySelector("[role=alert]") ||
        (document.querySelector("audio")?.src &&
          document.querySelector("audio").src !== src),
      prev,
      { timeout: 180000 },
    );
    if (await page.locator("[role=alert]").count())
      throw Error(await page.locator("[role=alert]").innerText());
    const data = await page.evaluate(async () => {
      const out = [];
      for (const a of document.querySelectorAll(".formats a")) {
        const ctx = new AudioContext({ sampleRate: 24000 }),
          buffer = await (await fetch(a.href)).arrayBuffer(),
          decoded = await ctx.decodeAudioData(buffer),
          arr = decoded.getChannelData(0);
        out.push({
          duration: decoded.duration,
          rms: Math.sqrt(arr.reduce((s, x) => s + x * x, 0) / arr.length),
        });
        await ctx.close();
      }
      return out;
    });
    console.log(name, (Date.now() - start) / 1000, data);
    assert(
      data.length === 2 &&
        data.every((x) => x.duration > 1 && x.rms > 0.001) &&
        Math.abs(data[0].duration - data[1].duration) < 0.15,
    );
    if (process.env.SAVE && ["Dora", "Alex"].includes(name))
      for (const f of ["WAV", "MP3"]) {
        const promise = page.waitForEvent("download");
        await page.getByText(f, { exact: true }).click();
        await (await promise).saveAs("../" + name + "." + f.toLowerCase());
      }
    return data[0];
  }
  const first = await synth("Dora");
  await click("Reproduzir");
  await page.waitForFunction(
    () => document.querySelector("audio").currentTime > 0,
  );
  await click("Pausar");
  if (process.env.SAVE)
    await page.screenshot({ path: "../../work/player.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByText("Alex", { exact: true }).click();
  await click("Alternar tema");
  await synth("Alex");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  if (process.env.SAVE)
    await page.screenshot({ path: "../../work/mobile.png", fullPage: true });
  await page.getByText("Dora", { exact: true }).click();
  if (process.env.SITE)
    await page.route("https://huggingface.co/**", (r) => r.abort());
  else await page.context().setOffline(true);
  await page.getByLabel("Velocidade").press("End");
  await page.getByLabel("Volume").press("Home");
  await page.getByLabel("Pausa entre trechos").press("Home");
  await click("Gerar narração");
  await click("Cancelar");
  const fast = await synth("offline");
  assert(fast.duration < first.duration && fast.rms < first.rms);
  await page.context().setOffline(false);
  await click("Laboratório de Vozes");
  await click("Salvar versão");
  await page.getByPlaceholder("Palavra ou expressão").fill("teste");
  await page.getByPlaceholder("Como se pronuncia").fill("tésti");
  await click("Salvar correção");
  await page.getByText("teste → tésti").waitFor();
  await field.fill("Teste de voz.");
  await click("Gerar A");
  await page.locator("audio").waitFor({ state: "attached", timeout: 60000 });
  await click("Gerar B");
  await page
    .locator("audio")
    .nth(1)
    .waitFor({ state: "attached", timeout: 60000 });
  for (const el of await page.locator("input[type=number]").all())
    await el.fill("7");
  await click("Registrar avaliação");
  await page.getByText(/média 7.0/).waitFor();
  await click("Restaurar A");
  assert.equal(await page.getByText("teste → tésti").count(), 0);
  console.log("OK");
} finally {
  await browser.close();
}
