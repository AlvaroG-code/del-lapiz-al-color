// Motor de dibujo. Cada web se describe como una lista de formas y se puede
// pintar de tres maneras: a lápiz, a tinta o a color.

const LAPIZ = "#4fb0db";
const FUENTE = "'Bagel Fat One', 'Arial Black', sans-serif";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ---------- Pulso: hace temblar un trazo sin romper sus esquinas ---------- */

// El desplazamiento depende solo de la posición, así las formas que se tocan siguen tocándose.
const ruido = (x, y, k) => Math.sin(x * 0.043 + y * 0.029 + k * 1.7) * 0.6 + Math.sin(x * 0.107 - y * 0.083 + k * 3.1) * 0.4;

const memoria = new Map();
function tiembla(d, fuerza, semilla, escala = 1) {
  const clave = `${d}|${fuerza}|${semilla}|${escala}`;
  if (memoria.has(clave)) return memoria.get(clave);
  if (memoria.size > 6000) memoria.clear();
  const piezas = d.match(/[a-z]|-?\d*\.?\d+/gi);
  const paso = 9 / escala, q = escala > 1.5 ? 100 : 10, r = (v) => Math.round(v * q) / q;
  let i = 0, cmd = "", x = 0, y = 0, x0 = 0, y0 = 0, cx = 0, cy = 0, out = "";
  const num = () => parseFloat(piezas[i++]);
  const punto = (px, py, letra = "L") => {
    const X = px * escala, Y = py * escala;
    out += `${letra}${r(px + (ruido(X, Y, semilla) * fuerza) / escala)} ${r(py + (ruido(Y + 61, X - 23, semilla + 5) * fuerza) / escala)}`;
  };
  const curva = (largo, f) => {
    const t = Math.max(1, Math.ceil(largo / paso));
    for (let j = 1; j <= t; j++) punto(...f(j / t));
  };
  const recta = (a, b) => {
    const [ox, oy] = [x, y];
    curva(Math.hypot(a - ox, b - oy), (t) => [ox + (a - ox) * t, oy + (b - oy) * t]);
    x = a; y = b;
  };
  const cubica = (a, b, e, f, g, h) => {
    const [ox, oy] = [x, y];
    curva(Math.hypot(a - ox, b - oy) + Math.hypot(e - a, f - b) + Math.hypot(g - e, h - f), (t) => {
      const u = 1 - t, m = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return [m[0] * ox + m[1] * a + m[2] * e + m[3] * g, m[0] * oy + m[1] * b + m[2] * f + m[3] * h];
    });
    cx = e; cy = f; x = g; y = h;
  };
  while (i < piezas.length) {
    if (/[a-z]/i.test(piezas[i])) cmd = piezas[i++];
    switch (cmd) {
      case "M": x = x0 = num(); y = y0 = num(); punto(x, y, "M"); cmd = "L"; break;
      case "L": recta(num(), num()); break;
      case "l": recta(x + num(), y + num()); break;
      case "H": recta(num(), y); break;
      case "h": recta(x + num(), y); break;
      case "V": recta(x, num()); break;
      case "C": cubica(num(), num(), num(), num(), num(), num()); break;
      case "S": cubica(2 * x - cx, 2 * y - cy, num(), num(), num(), num()); break;
      case "Q": { const a = num(), b = num(), g = num(), h = num();
        cubica(x + (a - x) * 2 / 3, y + (b - y) * 2 / 3, g + (a - g) * 2 / 3, h + (b - h) * 2 / 3, g, h); break; }
      case "A": { // solo medias circunferencias, que es lo que usa circ()
        i += 5; const g = num(), h = num(), mx = (x + g) / 2, my = (y + h) / 2, R = Math.hypot(g - x, h - y) / 2, a0 = Math.atan2(y - my, x - mx);
        curva(Math.max(R * Math.PI, paso * 7), (t) => [mx + Math.cos(a0 + Math.PI * t) * R, my + Math.sin(a0 + Math.PI * t) * R]);
        x = g; y = h; break; }
      default: recta(x0, y0); out += "Z"; cmd = "M";
    }
  }
  memoria.set(clave, out);
  return out;
}

/* ---------- Formas básicas ---------- */

const n = (v) => Math.round(v * 10) / 10;

const rect = (x, y, w, h, f, o = {}) => {
  const r = Math.min(o.r || 0, w / 2, h / 2);
  const d = r
    ? `M${n(x + r)} ${n(y)}H${n(x + w - r)}Q${n(x + w)} ${n(y)} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}Q${n(x + w)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)}H${n(x + r)}Q${n(x)} ${n(y + h)} ${n(x)} ${n(y + h - r)}V${n(y + r)}Q${n(x)} ${n(y)} ${n(x + r)} ${n(y)}Z`
    : `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`;
  return { d, f, ...o };
};
const circ = (x, y, r, f, o = {}) => ({
  d: `M${n(x - r)} ${n(y)}A${r} ${r} 0 1 1 ${n(x + r)} ${n(y)}A${r} ${r} 0 1 1 ${n(x - r)} ${n(y)}Z`,
  f, ...o,
});
const trazo = (d, o = {}) => ({ d, ...o });
const renglones = (x, y, w, cuantos, paso = 11) =>
  Array.from({ length: cuantos }, (_, i) =>
    trazo(`M${n(x)} ${n(y + i * paso)}h${n(i === cuantos - 1 ? w * 0.6 : w)}`, { sw: 2.4 }));

/* ---------- Dibujos (caja de 100 × 100) ---------- */
// f: 1 = color principal, 2 = acento, "w" = papel, "k" = negro, sin f = solo línea

const c = (x, y, r, f, o) => circ(x, y, r, f, o);
const p = (d, f, o = {}) => ({ d, f, ...o });

export const DIBUJOS = {
  bombilla: { nombre: "Bombilla", formas: [
    p("M50 8C30 8 18 22 18 38C18 52 30 58 34 70H66C70 58 82 52 82 38C82 22 70 8 50 8Z", 2, { puntos: 1 }),
    p("M42 70L38 44L50 52L62 44L58 70"), p("M35 70H65V81H35Z", "w"), p("M41 81H59V90H41Z", "k")] },
  torii: { nombre: "Torii", formas: [
    p("M26 34H36L34 94H22Z", 2), p("M64 34H74L78 94H66Z", 2, { puntos: 1 }), p("M15 47H85V56H15Z", 2),
    p("M5 16C30 25 70 25 95 16L90 32C66 38 34 38 10 32Z", 2), p("M43 35H57V51H43Z", "w")] },
  trofeo: { nombre: "Trofeo", formas: [
    p("M28 20H13C13 40 20 48 32 50"), p("M72 20H87C87 40 80 48 68 50"), p("M45 62H55V80H45Z", 2),
    p("M27 10H73V38C73 56 62 65 50 65S27 56 27 38Z", 2, { puntos: 1 }), p("M31 78H69V91H31Z", 1),
    p("M50 20L54 30L65 31L57 38L59 49L50 43L41 49L43 38L35 31L46 30Z", "w")] },
  mando: { nombre: "Mando", formas: [
    p("M26 28H74C88 28 96 52 95 72C94 85 81 87 74 77L67 66H33L26 77C19 87 6 85 5 72C4 52 12 28 26 28Z", 2, { puntos: 1 }),
    p("M23 37H31V44H38V52H31V59H23V52H16V44H23Z", "w"), c(70, 42, 5, 1), c(81, 50, 5, "w"), c(70, 57, 5, "k"), p("M45 40H55")] },
  pez: { nombre: "Pez", formas: [
    p("M40 32L53 12L60 34Z", 1), p("M44 68L52 86L60 65Z", 1),
    p("M6 50C24 24 58 24 78 45L95 28C91 43 91 57 95 72L78 55C58 76 24 76 6 50Z", 1, { puntos: 1 }),
    p("M34 35C40 45 40 55 34 65"), c(22, 46, 4, "w"), p("M46 44H58M48 54H62")] },
  lupa: { nombre: "Lupa", formas: [
    p("M59 67L67 59L93 85C96 92 92 96 85 93Z", 1), c(41, 41, 32, "w"), c(41, 41, 22, 2, { puntos: 1 }), p("M28 41C28 33 34 28 41 28")] },
  naipe: { nombre: "Carta", formas: [
    rect(17, 5, 66, 90, "w", { r: 7 }), p("M50 34V22M50 66V78M34 50H25M66 50H75M39 39L31 31M61 39L69 31M39 61L31 69M61 61L69 69"),
    c(50, 50, 17, 2, { puntos: 1 }), c(44, 47, 3, "k"), c(56, 47, 3, "k"), p("M43 57H57"), p("M24 13H33M67 87H76")] },
  espada: { nombre: "Espada", formas: [
    p("M50 2L60 17V63H40V17Z", "w"), p("M50 17V57"), p("M45 70H55V88H45Z", 1), p("M24 62H76V72H24Z", 2), c(50, 91, 7, 2)] },
  libreta: { nombre: "Libreta", formas: [
    rect(20, 8, 62, 84, 1, { r: 4, puntos: 1 }), p("M34 22H70V44H34Z", "w"), p("M40 30H64M40 37H56"),
    p("M12 22H27M12 40H27M12 58H27M12 76H27"), p("M36 66L47 77L69 55")] },
  planeta: { nombre: "Planeta", formas: [
    c(50, 50, 30, 2, { puntos: 1 }), c(40, 41, 6, 1), c(60, 60, 4, 1),
    p("M22 60C2 74 2 84 16 80C38 74 76 50 90 32C98 20 88 18 73 28")] },
  cohete: { nombre: "Cohete", formas: [
    p("M39 66H61L50 96Z", 2), p("M34 44L16 66V80L36 67Z", 1), p("M66 44L84 66V80L64 67Z", 1),
    p("M50 3C67 18 71 40 66 68H34C29 40 33 18 50 3Z", "w"), c(50, 36, 9, 2)] },
  flor: { nombre: "Flor", formas: [
    p("M50 52V95"), p("M50 84C62 66 76 68 82 72C76 84 62 88 50 84Z", 1),
    c(50, 19, 14, 2), c(69, 33, 14, 2), c(62, 55, 14, 2), c(38, 55, 14, 2), c(31, 33, 14, 2), c(50, 39, 11, "w")] },
  taza: { nombre: "Taza", formas: [
    p("M70 46H80C93 46 92 70 77 70H69"), p("M16 34H72V70C72 82 64 90 53 90H35C24 90 16 82 16 70Z", 2, { puntos: 1 }),
    p("M34 26C27 20 41 14 34 6M54 26C47 20 61 14 54 6"), p("M16 46H72")] },
  camara: { nombre: "Cámara", formas: [
    p("M8 30H31L37 18H63L69 30H92V84H8Z", 1, { puntos: 1 }), c(50, 56, 21, "w"), c(50, 56, 12, 2), p("M75 38H84V45H75Z", "w")] },
  casa: { nombre: "Casa", formas: [
    p("M20 44H80V91H20Z", "w"), p("M42 91V64H58V91Z", 1), p("M27 58H36V68H27ZM64 58H73V68H64Z"),
    p("M6 50L50 9L94 50L85 58L50 26L15 58Z", 2, { puntos: 1 })] },
  virus: { nombre: "Virus", formas: [
    p("M50 24V7M50 76V93M24 50H7M76 50H93M32 32L20 20M68 32L80 20M32 68L20 80M68 68L80 80"),
    c(50, 50, 28, 2, { puntos: 1 }), c(50, 7, 5, 1), c(50, 93, 5, 1), c(7, 50, 5, 1), c(93, 50, 5, 1), c(20, 20, 5, 1), c(80, 20, 5, 1), c(20, 80, 5, 1), c(80, 80, 5, 1),
    c(40, 45, 5, "k"), c(60, 45, 5, "k"), p("M38 62C44 56 56 56 62 62")] },
};

function dibujo(nombre, x, y, lado, cols, giro = 0) {
  const s = lado / 100;
  const t = `translate(${n(x - lado / 2)} ${n(y - lado / 2)}) scale(${s.toFixed(3)})` + (giro ? ` rotate(${giro} 50 50)` : "");
  return (DIBUJOS[nombre] || DIBUJOS.bombilla).formas.map((f) => ({
    ...f, t, s, sw: (f.sw || 3) / s,
    f: f.f === 1 ? cols[1] : f.f === 2 ? cols[2] : f.f,
  }));
}

/* ---------- Composiciones de página ---------- */

const ALTO = 300;
const rotulo = (texto, x, y, ancho, max = 54) => ({
  texto, x, y, size: n(Math.min(max, ancho / Math.max(3.2, texto.length * 0.56))), f: "w",
});
// Parte un título largo en dos líneas parecidas
function dosLineas(titulo) {
  const pal = titulo.split(" ");
  if (pal.length < 2 || titulo.length < 9) return [titulo];
  let mejor = 1, dif = Infinity;
  for (let i = 1; i < pal.length; i++) {
    const d = Math.abs(pal.slice(0, i).join(" ").length - pal.slice(i).join(" ").length);
    if (d < dif) { dif = d; mejor = i; }
  }
  return [pal.slice(0, mejor).join(" "), pal.slice(mejor).join(" ")];
}
function bloqueTitulo(titulo, x, y, ancho, max, f = "w") {
  const lineas = dosLineas(titulo || "Sin título");
  const size = Math.min(...lineas.map((l) => rotulo(l, 0, 0, ancho, max).size));
  return { formas: lineas.map((l, i) => ({ texto: l, x, y: y + size * 0.85 + i * size * 0.98, size, f })), fin: y + size * (0.95 + (lineas.length - 1)) };
}

export const COMPOSICIONES = {
  portada: { nombre: "Portada grande", hacer(W, it, k) {
    const r = Math.min(104, W * 0.24), cx = W - r - W * 0.07, anchoT = cx - r - 50;
    const t = bloqueTitulo(it.titulo, 30, 62, anchoT, 66);
    return [circ(cx, 164, r, k[1], { puntos: 1 }), ...dibujo(it.dibujo, cx, 164, r * 1.75, k),
      ...t.formas, ...renglones(32, t.fin + 18, Math.min(anchoT * 0.8, 210), 2),
      rect(30, t.fin + 46, 92, 28, k[2], { r: 14 })];
  } },
  galeria: { nombre: "Galería", hacer(W, it, k) {
    const cols = Math.max(2, Math.round(W / 135)), g = 14, a = (W - 48 - g * (cols - 1)) / cols, out = [];
    out.push(trazo(`M26 50h${n(W * 0.3)}`, { sw: 9 }), rect(W - 96, 40, 70, 20, k[2], { r: 10 }));
    for (let f = 0; f < 2; f++) for (let i = 0; i < cols; i++) {
      const x = 24 + i * (a + g), y = 76 + f * 112, col = (i + f) % 2 ? k[1] : k[2];
      out.push(rect(x, y, a, 100, "w"), rect(x, y, a, 68, col, { puntos: (i + f) % 2 }), ...renglones(x + 9, y + 80, a - 30, 2, 9));
      if ((i + f) % 2) out.push(...dibujo(it.dibujo, x + a / 2, y + 34, 58, k));
    }
    return out;
  } },
  lateral: { nombre: "Menú lateral", hacer(W, it, k) {
    const s = Math.max(74, W * 0.22), out = [rect(-24, 26, s + 24, 290, k[1], { puntos: 1 })];
    for (let i = 0; i < 4; i++) out.push(rect(14, 52 + i * 34, s - 30, 20, i ? "w" : k[2], { r: 10 }));
    for (let i = 0; i < 4; i++) {
      const y = 46 + i * 60;
      out.push(rect(s + 18, y, W - s - 42, 48, "w"), rect(s + 28, y + 9, 30, 30, k[2]), ...renglones(s + 70, y + 18, Math.min((W - s) * 0.42, 190), 2, 13));
    }
    return [...out, ...dibujo(it.dibujo, W - 84, 172, 150, k, 6)];
  } },
  cartas: { nombre: "Cartas en abanico", hacer(W, it, k) {
    const num = W > 520 ? 5 : 3, out = [], cx = W / 2, m = (num - 1) / 2;
    const orden = [...Array(num).keys()].sort((a, b) => Math.abs(b - m) - Math.abs(a - m));
    for (const i of orden) {
      const d = i - m, x = cx + d * Math.min(112, W / (num + 0.6)), y = 166 + d * d * 9, giro = d * 8;
      const gira = (f) => ({ ...f, t: `rotate(${giro} ${n(x)} ${n(y)}) ${f.t || ""}` });
      const par = Math.abs(d) % 2;
      out.push(...[rect(x - 58, y - 94, 116, 180, "w", { r: 9 }), rect(x - 47, y - 82, 94, 112, par ? k[2] : k[1], { puntos: !par }),
        ...dibujo(it.dibujo, x, y - 26, 88, k), ...renglones(x - 44, y + 48, 84, 2, 14)].map(gira));
    }
    return out;
  } },
  escena: { nombre: "Escena con ventana", hacer(W, it, k) {
    const out = [];
    for (let x = -20; x < W + 20; x += 34) out.push(rect(x, 176, 34, 34, "w"), trazo(`M${x} 193l17-17l17 17l-17 17z`, { f: k[1] }));
    out.push(rect(-24, 210, W + 48, 110, k[2], { puntos: 1 }), ...dibujo(it.dibujo, W * 0.73, 158, Math.min(230, W * 0.46), k, -7));
    const a = W * 0.4, t = bloqueTitulo(it.titulo, 44, 66, a - 36, 38, "k");
    return [...out, rect(26, 50, a, t.fin + 26, "w"), ...t.formas, rect(44, t.fin + 14, a - 60, 20, k[1]), rect(44, t.fin + 42, a - 60, 20, "w")];
  } },
  articulo: { nombre: "Artículo", hacer(W, it, k) {
    const cols = W > 520 ? 3 : 2, a = (W - 56 - 20 * (cols - 1)) / cols, t = { ...rotulo(it.titulo || "Sin título", 28, 0, W - 60, 40), f: "k" };
    t.y = 44 + t.size * 0.8;
    const y = t.y + 16, out = [t, rect(28, y, W - 56, 118, k[1], { puntos: 1 }), circ(W * 0.5, y + 59, 48, "w"), ...dibujo(it.dibujo, W * 0.5, y + 59, 82, k)];
    for (let i = 0; i < cols; i++) out.push(...renglones(28 + i * (a + 20), y + 136, a, 7));
    return out;
  } },
  movil: { nombre: "App de móvil", hacer(W, it, k) {
    const movil = (x, y, giro, lista) => [rect(x - 62, y - 118, 124, 262, "w", { r: 16 }), rect(x - 51, y - 100, 102, 60, lista ? k[2] : k[1], { puntos: 1 }),
      ...(lista ? [0, 1, 2].flatMap((i) => [rect(x - 51, y - 26 + i * 38, 24, 24, k[1]), ...renglones(x - 18, y - 19 + i * 38, 64, 2)])
        : [...dibujo(it.dibujo, x, y - 2, 96, k), rect(x - 40, y + 62, 80, 24, k[2], { r: 12 })])]
      .map((f) => ({ ...f, t: `rotate(${giro} ${n(x)} ${n(y)}) ${f.t || ""}` }));
    const sep = Math.min(78, W * 0.22);
    return [circ(W / 2, 176, 118, k[2]), ...movil(W / 2 + sep, 176, 9, true), ...movil(W / 2 - sep, 166, -6, false)];
  } },
};

/* ---------- Las tres capas ---------- */

function pinta(f, modo, sw, pulso) {
  const t = f.t ? ` transform="${f.t}"` : "";
  if (f.texto) {
    const base = `x="${n(f.x)}" y="${n(f.y)}" font-size="${n(f.size)}" font-family="${FUENTE}"${f.ancla ? ` text-anchor="${f.ancla}"` : ""}${t}`;
    if (modo === "lapiz") return `<text ${base} stroke-width="${n(Math.min(2.2, 1 + f.size / 100))}">${esc(f.texto)}</text>`;
    if (f.f === "k") return `<text ${base} fill="#000" stroke="none">${esc(f.texto)}</text>`;
    const relleno = modo === "tinta" || f.f === "w" ? "#fff" : f.f;
    const sombra = f.sombra ? `<text ${base} fill="#000" stroke-width="${n(f.sw || 6)}" dx="${f.sombra}" dy="${f.sombra}">${esc(f.texto)}</text>` : "";
    return `${sombra}<text ${base} fill="${relleno}" stroke-width="${n(f.sw || Math.max(3, f.size * 0.12))}" paint-order="stroke">${esc(f.texto)}</text>`;
  }
  const s = f.s || 1, d = tiembla(f.d, pulso.fuerza, pulso.semilla, s);
  if (modo === "lapiz") return `<path d="${d}"${t} stroke-width="${(pulso.mina / s).toFixed(2)}"/>`;
  const fill = !f.f ? "none" : f.f === "k" ? "#000" : f.f === "w" || modo === "tinta" ? "#fff" : f.f;
  const puntos = modo === "color" && f.puntos ? `<path d="${d}"${t} fill="url(#puntos)" stroke="none"/>` : "";
  return `<path d="${d}"${t} stroke-width="${n(f.sw || sw)}" fill="${fill}"/>${puntos}`;
}

export function capa(formas, modo, { sw = 3, guias = "" } = {}) {
  if (modo === "lapiz") {
    // Dos pasadas que no coinciden del todo, como al bocetar
    const pasada = (pulso) => formas.map((f) => pinta(f, modo, sw, pulso)).join("");
    return `<g fill="none" stroke="${LAPIZ}" stroke-linecap="round" stroke-linejoin="round">
      <g stroke-width="1" opacity=".5">${guias}</g>
      <g>${pasada({ fuerza: 2.4, semilla: 1, mina: 1.9 })}</g>
      <g opacity=".65" transform="translate(1.6 -1.2)">${pasada({ fuerza: 3.4, semilla: 4, mina: 1.1 })}</g></g>`;
  }
  return `<g stroke="#000" stroke-linejoin="round" stroke-linecap="round">${formas.map((f) => pinta(f, modo, sw, { fuerza: 1.3, semilla: 2 })).join("")}</g>`;
}

/** Trazos sueltos a lápiz, para los marcos y las hojas vacías. */
export const aLapiz = (d, grosor = 2) =>
  `<path d="${tiembla(d, 2.4, 1)}" fill="none" stroke="${LAPIZ}" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round"/>`;

let serie = 0;

// La página web que se ve dentro de una viñeta
function pantalla(it, W) {
  const k = it.colores;
  return [
    rect(-30, -6, W + 60, ALTO + 12, k[0]),
    ...(COMPOSICIONES[it.composicion] || COMPOSICIONES.portada).hacer(W, it, k),
    rect(-30, -8, W + 60, 34, "w"), circ(26, 13, 4.5, k[2]), circ(41, 13, 4.5, k[1]), circ(56, 13, 4.5, "w"), rect(76, 7, W * 0.4, 12, "w", { r: 6, sw: 2 }),
  ];
}

/** Portada de cómic de una web. Se colorea según lo avanzadas que estén sus ideas (0 a 100). */
export function portadaWeb(web, avance) {
  const W = 300, H = 410, k = web.colores, t = bloqueTitulo(web.titulo, 24, 24, W - 56, 72);
  const cy = Math.max(248, t.fin + 118);
  const formas = [
    rect(-30, -10, W + 60, H + 20, k[0]), circ(W / 2, cy, 112, k[1], { puntos: 1 }),
    ...dibujo(web.dibujo, W / 2, cy, 176, k), rect(-30, H - 34, W + 60, 50, k[2]), ...t.formas,
  ];
  const estado = avance <= 0 ? "idea" : avance >= 100 ? "acabada" : "progreso";
  return vineta({ ...web, estado, avance }, W, { H, formas });
}

/** Miniatura cuadrada de una idea, para verlas todas de un vistazo. */
export function sello(it, capas) {
  const k = it.colores;
  const formas = [rect(-10, -10, 120, 120, k[0]), circ(50, 50, 41, k[1], { puntos: 1 }), ...dibujo(it.dibujo, 50, 50, 72, k)];
  return vineta(it, 100, { H: 100, formas, capas });
}

/** Dibujo grande y suelto para la cabecera de una web. */
export const adorno = (web) =>
  `<svg viewBox="-14 -14 248 248" aria-hidden="true">${capa([circ(110, 110, 106, web.colores[1], { puntos: 1 }), ...dibujo(web.dibujo, 110, 110, 172, web.colores)], "color", { sw: 5 })}</svg>`;

/** Viñeta completa. izq y der inclinan sus bordes para que encajen entre sí. */
export function vineta(it, W, { izq = 0, der = 0, capas, H = ALTO, formas = pantalla(it, W) } = {}) {
  const id = `v${++serie}`;
  const marco = `M${izq} 0H${W + der}L${W - der} ${H}H${-izq}Z`;
  const ver = capas || { idea: ["lapiz"], progreso: ["tinta", "color"], acabada: ["color"] }[it.estado];
  const guias = `<path d="M0 0L${W} ${H}M${W} 0L0 ${H}M${W / 2} -10V${H + 10}M-10 ${H / 2}H${W + 10}M${W / 3} -6V${H + 6}M${(W * 2) / 3} -6V${H + 6}"/>`;
  const avance = { lapiz: 1, tinta: it.estado === "idea" ? 0 : 1, color: it.estado === "idea" ? 0 : it.estado === "acabada" ? 1 : it.avance / 100 };
  // Inclinación del borde del color: más suave en los dibujos pequeños
  const [arriba, abajo, margen] = W < 200 ? [12, 4, 16] : [50, 24, 90];
  const largo = W + margen;
  const pliegos = ver.map((m) => `<clipPath id="${id}${m}"><path class="corte" data-capa="${m}" style="transform:translateX(${n(-(1 - avance[m]) * largo)}px)" d="M-60 -12H${W + arriba}L${W + abajo} ${H + 12}H-60Z"/></clipPath>
    <g clip-path="url(#${id}${m})">${m === "tinta" ? `<path d="${marco}" fill="#fff"/>` : ""}${capa(formas, m, { guias })}</g>`).join("");
  const borde = it.estado === "idea"
    ? aLapiz(marco) + aLapiz(`M${izq - 14} 0H${W + der + 14}M${-izq - 14} ${H}H${W - der + 14}`, 1.2)
    : `<path d="${marco}" fill="none" stroke="#000" stroke-width="5" stroke-linejoin="round"/>`;
  return `<svg class="dibujo" viewBox="0 0 ${W} ${H}" aria-hidden="true" data-largo="${largo}"><clipPath id="${id}m"><path d="${marco}"/></clipPath>
    <path d="${marco}" fill="#fff"/><g clip-path="url(#${id}m)">${pliegos}</g>${borde}</svg>`;
}

/** Icono suelto para el selector de dibujos. */
export const icono = (nombre, cols) =>
  `<svg viewBox="-4 -4 108 108" aria-hidden="true">${capa(dibujo(nombre, 50, 50, 100, cols), "color")}</svg>`;

/** Portada: el rótulo grande con dibujos alrededor. */
export function portada(W, H) {
  const k = ["#ffd400", "#28b8e8", "#ff5fa2"];
  const estrecho = W < 760;
  const alto = estrecho ? Math.min(W * 0.235, H * 0.24) : Math.min(W * 0.198, H * 0.42);
  const y1 = estrecho ? H * 0.44 : H * 0.45, y2 = y1 + alto * 0.98, x = W / 2;
  const txt = (texto, y, col) => ({ texto, x, y, size: alto, f: col, ancla: "middle", sw: alto * 0.05, sombra: n(alto * 0.045) });
  const m = (nombre, px, py, lado, giro, cols = k) => dibujo(nombre, W * px, H * py, lado, cols, giro).map((f) => ({ ...f, sw: f.sw * 1.35 }));
  const u = estrecho ? W * 0.3 : Math.min(W * 0.17, H * 0.4);
  const formas = estrecho
    ? [...m("bombilla", 0.2, 0.15, u, -10), ...m("taza", 0.55, 0.14, u * 0.8, 5), ...m("cohete", 0.86, 0.16, u, 24),
      ...m("mando", 0.2, 0.75, u * 0.9, -10), ...m("planeta", 0.86, 0.73, u * 0.9, 8)]
    : [...m("bombilla", 0.09, 0.24, u * 1.05, -14), ...m("taza", 0.35, 0.11, u * 0.62, 6), ...m("lupa", 0.62, 0.1, u * 0.6, -8), ...m("cohete", 0.92, 0.25, u * 1.1, 26),
      ...m("mando", 0.1, 0.72, u, -12), ...m("planeta", 0.915, 0.72, u * 0.95, 8)];
  const rayos = [];
  for (let i = 0; i < 18; i++) {
    const a = (i * 20 * Math.PI) / 180, b = a + 0.17, R = W + H;
    rayos.push(`M${n(x)} ${n(H / 2)}L${n(x + Math.cos(a) * R)} ${n(H / 2 + Math.sin(a) * R)}L${n(x + Math.cos(b) * R)} ${n(H / 2 + Math.sin(b) * R)}Z`);
  }
  const letras = [txt("Del lápiz", y1, "#ff5fa2"), txt("al color", y2, "#28b8e8")];
  const xh = alto * 0.54;
  const guias = `<path stroke-width="1.4" d="${[y1, y1 - xh, y1 - alto * 0.76, y2, y2 - xh, y2 - alto * 0.76].map((y) => `M0 ${n(y)}H${W}`).join("")}M${x} 0V${H}M${W * 0.25} 0V${H}M${W * 0.75} 0V${H}M0 0L${W} ${H}M${W} 0L0 ${H}"/>`;
  const svg = (dentro) => `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${dentro}</svg>`;
  return {
    lapiz: svg(capa([...formas, ...letras], "lapiz", { guias })),
    tinta: svg(`<path d="M0 0H${W}V${H}H0Z" fill="#fff"/>` + capa([...formas, ...letras], "tinta")),
    color: svg(`<path d="M0 0H${W}V${H}H0Z" fill="#ffd400"/><path d="${rayos.join("")}" fill="#ffe566"/>` + capa([...formas, ...letras], "color")),
  };
}
