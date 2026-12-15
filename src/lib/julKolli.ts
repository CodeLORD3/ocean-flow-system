/** Kollietiketter för svenska varor (Jul). Lever bara i sidans minne, inget sparas. */
export type KolliTyp = "Kyl" | "Torr";
export type KolliKalla = "Köp extra" | "Hemköp";
export interface KolliRad { typ: KolliTyp; kalla: KolliKalla; namn: string; antal: string; vikt: string }

export const JUL_KOLLI_MOTTAGARE = "Fiskskaldjur Zollikon";
export const JUL_KOLLI_ORDERRAD = "Order vecka 51 · leverans 16.12.2026";

/** Samma textlogotyp som KONFIG.logo i public/etiketter/etiketter-makrill.html (test håller dem lika). */
export const JUL_KOLLI_LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAdgAAABQAQAAAACSNlk1AAABCmlDQ1BJQ0MgUHJvZmlsZQAAeJxjYGBckZOcW8wkwMCQm1dSFOTupBARGaXAfoeBkUGSgZlBk8EyMbm4wDEgwIcBJ/h2DagaCC7rgszCrQ4r4ExJLU4G0h+AOD65oKiEgYERZBdPeUkBiB0BZIsUAR0FZOeA2OkQdgOInQRhTwGrCQlyBrJ5gGyHdCR2EhIbahcIsCYbJWciOyS5tKgMypQC4tOMJ5mTWSdxZHN/E7AXDZQ2UfyoOcFIwnqSG2tgeezb7IIq1s6Ns2rWZO6vvXz4pcH//yWpFSUgzc7OBgygMEQPG4RY/iIGBouvDAzMExBiSTMZGLa3MjBI3EKIqSxgYOBvYWDYdh4A8P1N247YzPkAAAOuSURBVHja1Zc9juQ2EIU/qoWdDhpuhY48OsKEDhZeHmWP4AMYXi4cOFzHjvokBsezB5gjyAsHE7KNCTQLSeWApEhJ89OtNWAsg4ZE8bGKrHqvqmmAS4nj1/FJhjQr7RsREbmRySgOwN3R4MdPjGNw6bltAPgDqdIkBQDjsiH71DIf7xjyycIANNa/Sfal46VRcN7o1mO7hd0tq0YBUJ28vJxiRaRhFdift17vM5U+dfn0avIsG1SWhxfp2fn8ZJaTrB9fJ1YppY+AUj52R+iV8unykV6pGANRQEWv4Qh3UhYAjTMcofd8NHyE+0DYe/gzYD8B0tI14Ay//9MXnr6W29EVyxhtwY3ElNrzuwUaMC6ctwELeC4jowh4OfFbfY5EcoBFmnRXJpkdktm4M3A3uyk75VFmxu+psrXN4zGqc7UxieCD39ZlnqdhVIGIBLXaeD8NwC4cbpf5v5+Cf47nHZRIF2y1FyIOoC3YiLjWzys3gW5MMU+wTiUNcmVSpI7vpmZ3y5xss5lmm6Si5e10YbXE3maqoqskjk6Z6cI6YWNQ9XasCP1Ei+ZWdJoRHZhQwQOBCVlcmvJJDhZcA0hFzdYf8UGTu/ntPL65J2XMNeirFHDS9BN2FfR1WF/CMSXIXyVP6HDOhb/DnRXAb7GK9gFj9NNYHbgvBkXg/mfChi/o1VXk0QFsCJkYOCxIusTuAYtyOHgNAhcWi5hTdLKDBva0sHFg4DVNUItpR7DEbjxNbAfsrb9yR8u+W8jAMtP2xgFXA8APWMC2ONxJ2v4WYCcAPvGvOprNaXWhyiZ0ZO7ujJqifDBqgHLAVqdhFy1LIc+2BBO7LYCxuaQafU4d1Ln/j6XTSKpHamgzISlPJ8cEu51zzZxbu11GV5u7P9/z9LpvFr1xsWiYq+zQOus/M9GRJdY9J0+j2W0X9TjHNlUWZR3Mm+jjbVLyboldegVmLKH36Vu7wD6YegzUp1EbDzHefSVBivXtFNsrNabzUak6nk/fhUSrOca113pWOrN0dHk8H1RG0Iiol/E1y5ypFyRTo5GCaerP+/MKXgHxN1gwi769yNChnrGLFlP51XFZ8T7Z8fJSbqsg9VDVBVyVUc1UqAKv0LwHbkRE3LvBd/C/iAyXLWxEhr1I+0askg/+vyRspNuIdFy2IjciSs5qe/uL7j/8X/YV9Pzlemz7P/nsvsTudj32MCl75+WVumxW2r1W6+/K8mxn+9LQX4A167Fq9Xk136zGfs+P+eu/2HWdSnvqV8QAAAAASUVORK5CYII=";

export const JUL_KOLLI_RADER: KolliRad[] = [
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Smetana Arla 200 g", "antal": "20 st", "vikt": "4,0 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Filmjölk 1 l", "antal": "20 st", "vikt": "≈ 20,0 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Bregott extrasaltat 250 g", "antal": "1 låda ≈ 24 st", "vikt": "≈ 6,0 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Bregott normalsaltat 250 g", "antal": "1 låda ≈ 24 st", "vikt": "≈ 6,0 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Bregott Havssalt", "antal": "1 box", "vikt": "–"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Prästost 720 g", "antal": "5 st", "vikt": "3,6 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Hushållsost", "antal": "", "vikt": ""},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Messmör", "antal": "5 st", "vikt": "≈ 1,2 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Julskinka", "antal": "5 st", "vikt": "≈ 13,5 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Köttbullar", "antal": "20 st", "vikt": "≈ 10,0 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Prinskorv", "antal": "20 pkt", "vikt": "≈ 6,0 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Falukorv Härryda 500 g", "antal": "10 st", "vikt": "5,0 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Leverpastej, bredbar", "antal": "1 låda ≈ 24 st", "vikt": "≈ 4,8 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Leverpastej, ugnsbakad", "antal": "1 låda ≈ 16 st", "vikt": "≈ 4,8 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Kalles kaviar 300 g", "antal": "2 lådor ≈ 48 st", "vikt": "≈ 14,4 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Klädesholmen kaviar 300 g", "antal": "2 lådor ≈ 36 st", "vikt": "≈ 10,8 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Abba Finkornig (kaviar)", "antal": "1 kartong ≈ 12 st", "vikt": "≈ 1,2 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Abba Storkornig (kaviar)", "antal": "1 kartong ≈ 12 st", "vikt": "≈ 1,2 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Ansjovis", "antal": "1 box + 2 ≈ 22 st", "vikt": "≈ 2,8 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Rödbetssallad", "antal": "21 st", "vikt": "≈ 7,9 kg"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Bearnaise", "antal": "1 box", "vikt": "–"},
  {"typ": "Kyl", "kalla": "Köp extra", "namn": "Lohmanders Original", "antal": "1 låda ≈ 8 st", "vikt": "≈ 4,0 kg"},
  {"typ": "Kyl", "kalla": "Hemköp", "namn": "Västerbottensost 450 g", "antal": "10 st", "vikt": "4,5 kg"},
  {"typ": "Kyl", "kalla": "Hemköp", "namn": "Prästost 720 g", "antal": "10 st", "vikt": "7,2 kg"},
  {"typ": "Kyl", "kalla": "Hemköp", "namn": "Herrgårdsost 720 g", "antal": "10 st", "vikt": "7,2 kg"},
  {"typ": "Kyl", "kalla": "Hemköp", "namn": "Pepparkaksdeg", "antal": "20 st", "vikt": "≈ 10,0 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Hönökaka rund", "antal": "20 st", "vikt": "≈ 6,0 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Polarkaka vete", "antal": "15 st", "vikt": "≈ 6,0 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Leksands trekant blå 200 g", "antal": "2 lådor ≈ 48 st", "vikt": "≈ 9,6 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Leksands trekant frö & havssalt", "antal": "2 lådor ≈ 48 st", "vikt": "≈ 9,6 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Vika surdeg halvmåne", "antal": "1 box", "vikt": "–"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Annas pepparkakor, papp", "antal": "5 st", "vikt": "≈ 1,5 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Delicatobollar", "antal": "20 pkt", "vikt": "≈ 4,8 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Kexchoklad", "antal": "1 låda ≈ 48 st", "vikt": "≈ 2,9 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Julskum", "antal": "1 box ≈ 24 st", "vikt": "≈ 1,9 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Sourcream & onion chips", "antal": "1 box ≈ 18 st", "vikt": "≈ 5,0 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Rödbetor, glasburk", "antal": "1 låda ≈ 12 st", "vikt": "≈ 8,4 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Krustader", "antal": "5 st", "vikt": "≈ 0,5 kg"},
  {"typ": "Torr", "kalla": "Köp extra", "namn": "Glögg (flaska)", "antal": "20 st", "vikt": "≈ 24,0 kg"},
  {"typ": "Torr", "kalla": "Hemköp", "namn": "Annas pepparkakor, papp", "antal": "20 st", "vikt": "≈ 6,0 kg"},
  {"typ": "Torr", "kalla": "Hemköp", "namn": "Annas pepparkakor, plåtburk", "antal": "20 st", "vikt": "≈ 9,0 kg"},
  {"typ": "Torr", "kalla": "Hemköp", "namn": "Kung Oscar pepparkakor, papp", "antal": "30 st", "vikt": "≈ 9,0 kg"},
  {"typ": "Torr", "kalla": "Hemköp", "namn": "Krustader", "antal": "1 låda ≈ 18 st", "vikt": "≈ 1,8 kg"},
] as KolliRad[];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Tomt värde eller ett ensamt streck ger en tom skrivlinje. */
export const kolliVardeTomt = (v: string) => /^[\s–—-]*$/.test(v ?? "");

const varde = (v: string) => kolliVardeTomt(v) ? '<span class="skriv"></span>' : `<span class="v">${esc(v.trim())}</span>`;

export const JUL_KOLLI_CSS = `
@page { size: 62mm 100mm; margin: 0 }
* { box-sizing: border-box }
html, body { margin: 0; padding: 0; background: #fff; color: #000; font-family: Arial, Helvetica, sans-serif }
.sida { width: 62mm; height: 100mm; padding: 3mm 3mm 2.5mm; display: flex; flex-direction: column; overflow: hidden; page-break-after: always; break-after: page }
.sida:last-child { page-break-after: auto; break-after: auto }
.logo { display: block; width: 34mm; height: auto; margin: 0 0 2.5mm; image-rendering: pixelated }
.till { font-size: 11pt; font-weight: 700; line-height: 1.15 }
.order { font-size: 8pt; line-height: 1.2; margin-top: .6mm }
.marke { align-self: flex-start; margin: 3mm 0 2.5mm; padding: 1mm 2.5mm; font-size: 13pt; font-weight: 700; line-height: 1.1; border: .5mm solid #000; letter-spacing: .3pt }
.marke.kyl { background: #000; color: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact }
.marke.torr { background: #fff; color: #000 }
.namn { font-size: 15pt; font-weight: 700; line-height: 1.12; margin-bottom: 2.5mm; overflow-wrap: break-word; word-wrap: break-word }
.sida.liten .namn { font-size: 12pt }
.falt { border-top: .2mm solid #000; padding: 1.4mm 0; display: flex; align-items: flex-end; justify-content: space-between; font-size: 8pt }
.falt .v { font-size: 12pt; font-weight: 700; text-align: right; margin-left: 2mm }
.falt .skriv { display: inline-block; width: 30mm; height: 5mm; border-bottom: .2mm solid #000 }
.fot { margin-top: auto; border-top: .2mm solid #000; padding-top: 1mm; font-size: 7pt; line-height: 1.25 }
`;

export function julKolliSidor(rader: KolliRad[], mottagare: string, orderrad: string): string {
  const n = rader.length;
  return rader.map((r, i) => `<section class="sida">
<img class="logo" src="${JUL_KOLLI_LOGO}" alt="Fiskskaldjur">
<div class="till">Till ${esc(mottagare.trim())}</div>
<div class="order">${esc(orderrad.trim())}</div>
<div class="marke ${r.typ === "Kyl" ? "kyl" : "torr"}">${r.typ === "Kyl" ? "KYLVARA" : "TORRVARA"}</div>
<div class="namn">${esc(r.namn.trim())}</div>
<div class="falt"><span>Antal</span>${varde(r.antal)}</div>
<div class="falt"><span>Vikt</span>${varde(r.vikt)}</div>
<div class="fot"><div>${esc(r.kalla)} · Svensk vara i originalförpackning</div><div>Fisk och Skaldjursspecialisten No.1 AB</div><div>Rad ${i + 1} av ${n}</div></div>
</section>`).join("\n");
}

export function julKolliHtml(rader: KolliRad[], mottagare: string, orderrad: string): string {
  return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><title>Kollietiketter svenska varor</title><style>${JUL_KOLLI_CSS}</style></head><body>${julKolliSidor(rader, mottagare, orderrad)}</body></html>`;
}

/** Skriver ut i en dold ram (ingen popup). Krymper namnet till 12 pt på sidor där texten annars inte får plats. */
export function printJulKolli(rader: KolliRad[], mottagare: string, orderrad: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const old = document.getElementById("jul-kolli-utskrift");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    const frame = document.createElement("iframe");
    frame.id = "jul-kolli-utskrift";
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("tabindex", "-1");
    frame.style.cssText = "position:fixed;left:-10000px;top:0;width:62mm;height:100mm;border:0;visibility:hidden";
    document.body.appendChild(frame);
    const win = frame.contentWindow;
    const doc = win && win.document;
    if (!win || !doc) { reject(new Error("Utskriften kunde inte förberedas.")); return; }
    doc.open();
    doc.write(julKolliHtml(rader, mottagare, orderrad));
    doc.close();
    const start = () => {
      try {
        const sidor = doc.querySelectorAll(".sida");
        for (let i = 0; i < sidor.length; i++) {
          const el = sidor[i] as HTMLElement;
          if (el.scrollHeight > el.clientHeight + 1) el.classList.add("liten");
        }
        win.focus();
        win.print();
        resolve();
      } catch (e) { reject(e); }
    };
    const bilder = Array.prototype.slice.call(doc.images) as HTMLImageElement[];
    let kvar = bilder.filter(b => !b.complete).length;
    if (kvar === 0) { setTimeout(start, 50); return; }
    const klar = () => { kvar -= 1; if (kvar === 0) setTimeout(start, 50); };
    bilder.forEach(b => { if (!b.complete) { b.onload = klar; b.onerror = klar; } });
  });
}
