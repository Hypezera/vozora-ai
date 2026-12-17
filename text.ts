const small =
  "zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split(
    " ",
  );
const tens =
  "_ _ vinte trinta quarenta cinquenta sessenta setenta oitenta noventa".split(
    " ",
  );
const hundreds =
  "_ cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos".split(
    " ",
  );
const months =
  "_ janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split(
    " ",
  );
function num(n: number): string {
  if (n < 20) return small[n];
  if (n === 100) return "cem";
  if (n >= 1e9)
    return String(n)
      .split("")
      .map((v) => small[+v])
      .join(" ");
  const d = n >= 1e6 ? 1e6 : n >= 1000 ? 1000 : n >= 100 ? 100 : 10;
  const k = Math.floor(n / d),
    r = n % d;
  const prefix =
    d === 10
      ? tens[k]
      : d === 100
        ? hundreds[k]
        : d === 1000
          ? k === 1
            ? "mil"
            : num(k) + " mil"
          : k === 1
            ? "um milhão"
            : num(k) + " milhões";
  return prefix + (r ? (r < 100 || r % 100 === 0 ? " e " : " ") + num(r) : "");
}
export function normalize(text: string, dict: Record<string, string>) {
  let t = text
    .normalize("NFC")
    .replace(/(?<!\p{L})cafe(?!\p{L})/giu, "café")
    .replace(/(?<!\p{L})voce(?!\p{L})/giu, "você")
    .replace(/[!?]{2,}/g, (m) => (m.includes("?") ? "?" : "!"))
    .replace(/\.{3,}/g, "…")
    .replace(/([,;:?!…])(?=\p{L})/gu, "$1 ")
    .replace(/\bDr\./gi, "doutor")
    .replace(/\bDra\./gi, "doutora")
    .replace(/\bSr\./gi, "senhor")
    .replace(/\bSra\./gi, "senhora")
    .replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (s, d, m, y) =>
      +d > 0 && +d <= 31 && months[+m] && +m
        ? (+d === 1 ? "primeiro" : num(+d)) +
          " de " +
          months[+m] +
          " de " +
          num(+y)
        : s,
    )
    .replace(/R\$\s*(\d+(?:\.\d{3})*)(?:,(\d{1,2}))?/gi, (_, v, c = "") => {
      const a = Number(v.replaceAll(".", "")),
        b = Number(c.padEnd(2, "0"));
      return [
        a || !b ? num(a) + (a === 1 ? " real" : " reais") : "",
        b ? num(b) + (b === 1 ? " centavo" : " centavos") : "",
      ]
        .filter(Boolean)
        .join(" e ");
    })
    .replace(
      /\b(\d{1,2}):(\d{2})\b/g,
      (_, h, m) =>
        (+h === 1 ? "uma hora" : +h === 2 ? "duas horas" : num(+h) + " horas") +
        (+m ? " e " + num(+m) + (m === "01" ? " minuto" : " minutos") : ""),
    )
    .replace(/\d{1,3}(?:\.\d{3})+\b/g, (s) => s.replaceAll(".", ""))
    .replace(/\d+(?:,\d+)?/g, (s) =>
      s
        .split(",")
        .map((x) =>
          x.length > 9 || x.startsWith("0")
            ? x
                .split("")
                .map((c) => small[+c])
                .join(" ")
            : num(+x),
        )
        .join(" vírgula "),
    )
    .replaceAll("%", " por cento");
  for (const [k, v] of Object.entries(dict))
    t = t.replace(
      new RegExp(
        "(?<![\\p{L}\\d])" +
          k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
          "(?![\\p{L}\\d])",
        "giu",
      ),
      () => v,
    );
  return t.trim();
}
export function splitText(t: string, limit = 155) {
  const out: string[] = [];
  for (const p of t.split(/\n+|(?<=[.!?;…])\s+/)) {
    let s = p.trim();
    while (s.length > limit) {
      let n = s.lastIndexOf(", ", limit - 1) + 1;
      if (n < limit / 2) n = s.lastIndexOf(" ", limit);
      if (n < 1) n = limit;
      out.push(s.slice(0, n));
      s = s.slice(n).trim();
    }
    if (s) out.push(s);
  }
  for (let i = out.length - 2; i >= 0; i--)
    if (out[i].length < 10 && out[i].length + out[i + 1].length < limit)
      out.splice(i, 2, out[i] + " " + out[i + 1]);
  return out;
}
