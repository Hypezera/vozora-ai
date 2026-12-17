import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines,
  FlaskConical,
  Sun,
  Moon,
  Play,
  Pause,
  Download,
  LockKeyhole,
  Clock3,
  Trash2,
  SlidersHorizontal,
  Check,
  Volume2,
  Gauge,
  BetweenVerticalStart,
  ArrowUpRight,
  Square,
  Feather,
  RotateCcw,
  Plus,
} from "lucide-react";
import { voices, type Voice } from "./voices";
import { normalize, splitText } from "./text";
import "./style.css";
const example = "Oiii! Tudo bem? Eu fiquei muuuito feliz com a sua mensagem.";
const criteria = [
  "Naturalidade",
  "Clareza",
  "Pronúncia",
  "Expressividade",
  "Fluidez",
  "Qualidade sonora",
];
const defaults = {
  voices,
  dict: { Vozora: "Vozóra" } as Record<string, string>,
  speed: 1,
  volume: 1,
  pause: 250,
  natural: true,
};
type Config = typeof defaults;
type Clip = {
  wav: string;
  mp3: string;
  peaks: number[];
  seconds: number;
  title: string;
};
type Version = { date: string; config: Config };
type Evaluation = {
  date: string;
  voice: string;
  scores: number[];
  note: string;
};
function stored<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem("vz." + key) ?? "null") ?? initial;
    } catch {
      return initial;
    }
  });
  return [
    v,
    (value: T) => {
      set(value);
      try {
        localStorage.setItem("vz." + key, JSON.stringify(value));
      } catch {
        alert("Sem espaço local. Mudanças válidas só nesta sessão.");
      }
    },
  ];
}
const time = (n: number) =>
  Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0");
function Player({ clip }: { clip: Clip }) {
  const audio = useRef<HTMLAudioElement>(null),
    [pos, seek] = useState(0),
    [playing, toggle] = useState(false);
  const bins = Array.from({ length: 135 }, (_, i) =>
    Math.max(
      0,
      ...clip.peaks.slice(
        Math.floor((i * clip.peaks.length) / 135),
        Math.ceil(((i + 1) * clip.peaks.length) / 135),
      ),
    ),
  );
  const max = Math.max(1, ...bins);
  return (
    <section className="player card">
      <audio
        ref={audio}
        src={clip.wav}
        onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
        onPlay={() => toggle(true)}
        onPause={() => toggle(false)}
      />
      <button
        className="round play"
        aria-label={playing ? "Pausar" : "Reproduzir"}
        onClick={() => {
          const a = audio.current!;
          if (a.paused) a.play();
          else a.pause();
        }}
      >
        {playing ? <Pause /> : <Play fill="currentColor" />}
      </button>
      <div className="signal">
        <div className="row">
          <b>{clip.title}</b>
          <small>
            {time(pos)} / {time(clip.seconds)}
          </small>
        </div>
        <div className="wave">
          {bins.map((n, i) => (
            <i
              key={i}
              style={{
                height: Math.max(3, 36 * Math.sqrt(n / max)),
                background:
                  i / 135 < pos / clip.seconds
                    ? "var(--accent)"
                    : "var(--soft)",
              }}
            />
          ))}
          <input
            aria-label="Posição"
            type="range"
            min={0}
            max={clip.seconds}
            step={0.01}
            value={pos}
            onChange={(e) => (audio.current!.currentTime = +e.target.value)}
          />
        </div>
      </div>
      <div className="formats">
        {["wav", "mp3"].map((f) => (
          <a
            key={f}
            download={"vozora." + f}
            href={f === "wav" ? clip.wav : clip.mp3}
          >
            <Download />
            {f.toUpperCase()}
          </a>
        ))}
      </div>
    </section>
  );
}
function App() {
  const [dark, theme] = stored("dark", false),
    [lab, open] = useState(false),
    [text, edit] = useState("");
  const [saved, save] = stored("config", defaults),
    [history, versions] = stored<Version[]>("versions", [
      { date: "Original", config: defaults },
    ]),
    [reviews, rate] = stored<Evaluation[]>("reviews", []);
  const [style, setStyle] = useState(0),
    [variation, setVariation] = useState(0);
  const [profile, register] = useState<{
    curves: Record<string, number[]>;
    voices: number[][][];
  } | null>(null);
  const [listening, setListening] = useState(false),
    [compare, setCompare] = useState(0),
    [busy, status] = useState<{ label: string; p: number } | null>(null),
    [error, fail] = useState(""),
    [clips, setClips] = useState<Record<string, Clip>>({});
  const worker = useRef<Worker | null>(null),
    panel = useRef<HTMLDivElement>(null);
  const cfg = { ...saved, voices };
  const demo = useRef<HTMLAudioElement>(null);
  const voice = voices[0],
    normalized = normalize(text, cfg.dict),
    parts = splitText(normalized);
  const seconds = Math.round(
    ((normalized ? normalized.split(/\s+/).length : 0) * 0.41) / cfg.speed +
      (Math.max(0, parts.length - 1) * cfg.pause) / 1000,
  );
  function cancel() {
    worker.current?.terminate();
    worker.current = null;
    status(null);
  }
  function generate(v: Voice, c: Config, slot = "studio") {
    if (busy) return;
    if (!profile)
      return fail(
        "Carregue o perfil autorizado de Alex no estúdio antes de gerar.",
      );
    fail("");
    demo.current?.pause();
    const small = (navigator as any).deviceMemory <= 4;
    const phrases = splitText(
      normalize(text || example, c.dict),
      small ? 70 : 106,
    );
    if (!phrases.length || !/[\p{L}]/u.test(phrases.join(" ")))
      return fail("Inclua palavras no texto.");
    if (phrases.join("").length > 11500)
      return fail("Divida o texto após a normalização.");
    status({ label: "Iniciando motor", p: 0 });
    try {
      const w = (worker.current ??= new Worker(
        new URL("./engine.ts", import.meta.url),
        { type: "module" },
      ));
      w.onerror = (e) => {
        fail(
          e.message ||
            "O navegador interrompeu o motor. Tente um trecho menor.",
        );
        cancel();
      };
      w.onmessage = ({ data }) => {
        if (data.error) {
          fail(data.error);
          cancel();
          return;
        }
        if (!data.wav) {
          status(data);
          return;
        }
        status(null);
        if (clips[slot]) {
          URL.revokeObjectURL(clips[slot].wav);
          URL.revokeObjectURL(clips[slot].mp3);
        }
        const clip = {
          ...data,
          title:
            (slot === "studio" ? "Narração · " : slot + " · ") +
            v.name +
            " · " +
            v.version,
          wav: URL.createObjectURL(data.wav),
          mp3: URL.createObjectURL(data.mp3),
        };
        setClips({ ...clips, [slot]: clip });
        setTimeout(() => {
          panel.current?.scrollIntoView({
            block: "nearest",
            behavior: "smooth",
          });
        }, 100);
      };
      w.postMessage({
        voice: v,
        profile: { ...profile, style, variation },
        parts: phrases,
        speed: c.speed,
        pause: c.pause,
        natural: c.natural ?? true,
        volume: c.volume,
      });
    } catch (e) {
      cancel();
      fail(String(e));
    }
  }
  function snapshot(config: Config) {
    versions([
      ...history,
      { date: new Date().toLocaleString("pt-BR"), config },
    ]);
    save(config);
  }
  const old = history[compare].config,
    prior = voices[0];
  const sliders = [
    [
      "speed",
      "Velocidade",
      0.65,
      1.55,
      0.05,
      Gauge,
      cfg.speed.toFixed(2).replace(".", ",") + "×",
    ],
    [
      "volume",
      "Volume",
      0.05,
      1.25,
      0.05,
      Volume2,
      Math.round(cfg.volume * 100) + "%",
    ],
    [
      "pause",
      "Pausa entre trechos",
      0,
      1500,
      50,
      BetweenVerticalStart,
      cfg.pause + " ms",
    ],
  ] as const;
  const controls = (
    <>
      <label className="cadence">
        <span>
          <b>Ritmo natural</b>
          <small>Segue a pontuação do texto</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={cfg.natural ?? true}
          onChange={(e) => save({ ...cfg, natural: e.target.checked })}
        />
      </label>
      {sliders.map(([key, label, min, max, step, Icon, value]) => (
        <label className="slider" key={key}>
          <span className="row">
            <span>
              <Icon />
              {label}
            </span>
            <b>{value}</b>
          </span>
          <input
            aria-label={label}
            type="range"
            {...{ min, max, step }}
            value={cfg[key]}
            style={
              {
                "--fill": ((cfg[key] - min) / (max - min)) * 100 + "%",
              } as React.CSSProperties
            }
            onChange={(e) => save({ ...cfg, [key]: +e.target.value })}
          />
        </label>
      ))}
    </>
  );
  const progress = (
    <>
      {busy && (
        <div className="progress">
          <div className="row">
            {busy.label} · {Math.round(busy.p)}%
            <button onClick={cancel}>
              <Square />
              Cancelar
            </button>
          </div>
          <progress max="100" value={busy.p} />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
  return (
    <div className={dark ? "app dark" : "app"}>
      <header>
        <div className="wrap row">
          <strong className="brand">
            <span>
              {[13, 24, 35, 19, 29, 14].map((h) => (
                <i key={h} style={{ height: h }} />
              ))}
            </span>
            vozora<sup>AI</sup>
          </strong>
          <nav>
            {[
              ["Estúdio", AudioLines],
              ["Laboratório de Vozes", FlaskConical],
            ].map(([s, I]: any, i) => (
              <button
                key={s}
                className={+lab === i ? "selected" : ""}
                disabled={!!busy}
                onClick={() => open(!!i)}
              >
                <I />
                {s}
              </button>
            ))}
          </nav>
          <button
            className="round"
            aria-label="Alternar tema"
            onClick={() => theme(!dark)}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
        </div>
      </header>
      <main className="wrap">
        <div className="row title">
          <h1>
            {lab ? "Laboratório de Vozes" : "Texto em voz"}
            <em>.</em>
          </h1>
          <small>
            <LockKeyhole />
            {lab ? "Configuração local" : "Seu texto fica neste dispositivo"}
          </small>
        </div>
        {!lab ? (
          <div className="grid">
            <section className="card editor">
              <div className="row">
                <h2>
                  <Feather />
                  Texto da narração
                </h2>
                {!text ? (
                  <button className="link" onClick={() => edit(example)}>
                    Usar exemplo
                    <ArrowUpRight />
                  </button>
                ) : (
                  <button title="Limpar texto" onClick={() => edit("")}>
                    <Trash2 />
                    Limpar
                  </button>
                )}
              </div>
              <textarea
                aria-label="Texto"
                maxLength={8000}
                value={text}
                onChange={(e) => edit(e.target.value)}
                placeholder="Escreva ou cole seu texto aqui…"
              />
              <div className="row counts">
                <small>
                  <Clock3 />≈ {time(seconds)}
                </small>
                <small>
                  {text.length.toLocaleString("pt-BR")} / 8.000 caracteres
                </small>
              </div>
              {progress}
              <button
                className="primary"
                disabled={!!busy || !text.trim()}
                onClick={() => generate(voice, cfg)}
              >
                <AudioLines />
                {busy ? "Processando…" : "Gerar narração"}
              </button>
            </section>
            <aside className="card">
              <h2>
                <SlidersHorizontal />
                Voz e ritmo
              </h2>
              <div className="profile">
                <audio
                  ref={demo}
                  preload="none"
                  src="./alex-demo.mp3?v=13"
                  onPause={() => setListening(false)}
                  onPlay={() => setListening(true)}
                />
                <span className="avatar">
                  <AudioLines />
                </span>
                <div>
                  <b>Alex HD</b>
                  <small>Português do Brasil</small>
                </div>
                <button
                  aria-label="Prévia de Alex"
                  disabled={!!busy}
                  onClick={() => {
                    const d = demo.current!;
                    if (!d.paused) d.pause();
                    else {
                      panel.current
                        ?.querySelectorAll("audio")
                        .forEach((a) => a.pause());
                      d.play().catch(() =>
                        fail("Prévia indisponível. Verifique sua conexão."),
                      );
                    }
                  }}
                >
                  {listening ? <Pause /> : <Play fill="currentColor" />}
                  {listening ? "Pausar" : "Ouvir"}
                </button>
              </div>
              <label className="importVoice">
                <b>{profile ? "Perfil carregado" : "Carregar perfil HD"}</b>
                <small>
                  Selecione Alex-HD-Web.json. Ele fica só nesta aba.
                </small>
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      if (f.size > 6500000) throw Error();
                      const data = JSON.parse(await f.text());
                      if (
                        data.format !== "AlexHD-1" ||
                        !Array.isArray(data.voices) ||
                        data.voices.length !== 3 ||
                        !data.voices.every(
                          (a: number[][]) =>
                            Array.isArray(a) &&
                            a.length === 4 &&
                            a[0].length === 33792 &&
                            a[1].length > 0 &&
                            a[1].length <= 300 &&
                            a[2].length === 192 &&
                            a[3].length % 80 === 0 &&
                            a[3].length <= 48000 &&
                            a.every(
                              (v) =>
                                Array.isArray(v) && v.every(Number.isFinite),
                            ),
                        )
                      )
                        throw Error();
                      if (
                        !data.curves ||
                        ![
                          "oi",
                          "muito",
                          "pergunta",
                          "hein",
                          "entao",
                          "cafe",
                          "cafe?",
                          "cafe!",
                        ].every(
                          (k) =>
                            Array.isArray(data.curves[k]) &&
                            data.curves[k].length === 17 &&
                            data.curves[k].every(Number.isFinite),
                        )
                      )
                        throw Error();
                      register({ voices: data.voices, curves: data.curves });
                      fail("");
                    } catch {
                      register(null);
                      fail(
                        "Perfil inválido. Selecione o novo arquivo Alex-HD-Web.json.",
                      );
                    }
                  }}
                />
              </label>

              <small>
                Primeiro uso • download de 980 MB. Mesmo frases curtas podem
                levar vários minutos. Prefira um computador com memória livre e
                Wi-Fi.
              </small>
              <label>
                Leitura
                <select
                  value={style}
                  onChange={(e) => setStyle(+e.target.value)}
                >
                  <option value="0">Conversa</option>
                  <option value="1">Expressiva</option>
                  <option value="2">Narração</option>
                </select>
              </label>
              <label>
                Interpretação
                <select
                  value={variation}
                  onChange={(e) => setVariation(+e.target.value)}
                >
                  {[0, 1, 2].map((v) => (
                    <option key={v} value={v}>
                      Variação {v + 1}
                    </option>
                  ))}
                </select>
              </label>
              {controls}
            </aside>
          </div>
        ) : (
          <>
            <p>
              As alterações valem neste navegador. Salvar uma versão registra
              parâmetros, vozes e pronúncias. Nenhum modelo é treinado aqui.
            </p>
            <div className="grid lab">
              <section className="card">
                <h2>Teste A/B</h2>
                <textarea
                  disabled={!!busy}
                  maxLength={8000}
                  placeholder={example}
                  value={text}
                  onChange={(e) => edit(e.target.value)}
                />
                <label>
                  A · Versão salva
                  <select
                    value={compare}
                    onChange={(e) => setCompare(+e.target.value)}
                  >
                    {history.map((h, i) => (
                      <option value={i} key={i}>
                        #{i + 1} · {h.date}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  {prior.name} {prior.version} · {old.speed}× ·{" "}
                  {Math.round(old.volume * 100)}% · {old.pause} ms
                </p>
                <p>B · Alex com os ajustes atuais</p>
                {controls}
                <div className="actions">
                  <button
                    disabled={!!busy}
                    className="primary"
                    onClick={() => generate(prior, old, "A")}
                  >
                    Gerar A
                  </button>
                  <button
                    disabled={!!busy}
                    className="primary"
                    onClick={() => generate(voice, cfg, "B")}
                  >
                    Gerar B
                  </button>
                </div>
                {progress}
                <div className="actions">
                  <button
                    onClick={() => {
                      snapshot(cfg);
                      setCompare(history.length);
                    }}
                  >
                    <Plus />
                    Salvar versão
                  </button>
                  <button
                    onClick={() => {
                      snapshot({ ...old, voices });
                    }}
                  >
                    <RotateCcw />
                    Restaurar A
                  </button>
                </div>
              </section>
              <aside className="card">
                <h2>Dicionário de pronúncias</h2>
                {Object.entries(cfg.dict).map(([k, v]) => (
                  <div className="row" key={k}>
                    {k} → {v}
                    <button
                      title="Excluir"
                      onClick={() => {
                        const dict = { ...cfg.dict };
                        delete dict[k];
                        snapshot({ ...cfg, dict });
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget),
                      k = String(f.get("word")).trim(),
                      v = String(f.get("as")).trim();
                    if (k && v) {
                      snapshot({ ...cfg, dict: { ...cfg.dict, [k]: v } });
                      e.currentTarget.reset();
                    }
                  }}
                >
                  <input
                    required
                    name="word"
                    maxLength={64}
                    placeholder="Palavra ou expressão"
                  />
                  <input
                    required
                    name="as"
                    maxLength={100}
                    placeholder="Como se pronuncia"
                  />
                  <button>
                    <Plus />
                    Salvar correção
                  </button>
                </form>
                <details>
                  <summary>Texto normalizado</summary>
                  {normalize(text || example, cfg.dict)}
                </details>
              </aside>
            </div>
          </>
        )}
        <div ref={panel}>
          {Object.entries(clips)
            .filter(([k]) => (lab ? k !== "studio" : k === "studio"))
            .map(([k, c]) => (
              <Player key={c.wav} clip={c} />
            ))}
        </div>
        {lab && (
          <section className="card lab">
            <h2>Avaliação de qualidade</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                rate([
                  {
                    date: new Date().toLocaleString("pt-BR"),
                    voice: String(f.get("voice")),
                    scores: criteria.map((c) => Number(f.get(c))),
                    note: String(f.get("note")),
                  },
                  ...reviews,
                ]);
                e.currentTarget.reset();
              }}
            >
              <select name="voice">
                {["A", "B", "studio"].map(
                  (k) => clips[k] && <option key={k}>{clips[k].title}</option>,
                )}
                <option>
                  {voice.name} · {voice.version} · avaliação manual
                </option>
              </select>
              <div className="scores">
                {criteria.map((c) => (
                  <label key={c}>
                    {c}
                    <input
                      type="number"
                      name={c}
                      required
                      min="0"
                      max="10"
                      placeholder="0 – 10"
                    />
                  </label>
                ))}
              </div>
              <input
                name="note"
                maxLength={1000}
                placeholder="Sugestão de melhoria"
              />
              <button>Registrar avaliação</button>
            </form>
            {reviews.map((r, i) => (
              <details key={i}>
                <summary>
                  {r.voice} · {r.date} · média{" "}
                  {(r.scores.reduce((a, b) => a + b) / 6).toFixed(1)}
                </summary>
                {criteria.map((c, j) => (
                  <p key={j}>
                    {c} · {r.scores[j]}
                  </p>
                ))}
                {r.note}
              </details>
            ))}
          </section>
        )}
        <footer className="row">
          <small>
            <i />
            Alex HD · Português do Brasil
          </small>
          <small>
            Primeira geração ≈ 980 MB ·{" "}
            <a href="https://github.com/Hypezera/vozora-ai">
              Código e licenças ↗
            </a>
          </small>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
