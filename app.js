import { vineta, portada, icono, aLapiz, esc, DIBUJOS, COMPOSICIONES } from "./dibujos.js";

const CLAVE = "del-lapiz-al-color";
const ESTADOS = ["idea", "progreso", "acabada"];
const PALETAS = [
  ["#5b45d6", "#ffc71f", "#f4452f"], ["#bdf0d0", "#2fa86b", "#ffd84d"], ["#ff8fb8", "#7a2e8e", "#ffe14d"],
  ["#bfe9ff", "#ff6b4a", "#2456c9"], ["#ffb648", "#1f8a8c", "#f03d6b"], ["#e4d4ff", "#ff5fa2", "#35c6b4"],
  ["#2d7f6f", "#ffcf56", "#ff7a59"], ["#ffe45c", "#3aa0ff", "#ff4f5e"], ["#31538f", "#8fe0ff", "#ffb648"],
];
const $ = (s, r = document) => r.querySelector(s);
const quieto = matchMedia("(prefers-reduced-motion: reduce)");

let ideas = [];

/* ---------- Datos ---------- */

function enlaceSeguro(v) {
  try {
    const u = new URL(v);
    return /^https?:$/.test(u.protocol) ? u.href : "";
  } catch { return ""; }
}

function limpia(x) {
  const col = Array.isArray(x?.colores) ? x.colores : [];
  return {
    id: String(x?.id || crypto.randomUUID()),
    titulo: String(x?.titulo || "Sin título").slice(0, 40),
    nota: String(x?.nota || "").slice(0, 180),
    estado: ESTADOS.includes(x?.estado) ? x.estado : "idea",
    avance: Math.min(100, Math.max(0, Number(x?.avance) || 0)),
    enlace: enlaceSeguro(x?.enlace),
    composicion: Object.hasOwn(COMPOSICIONES, x?.composicion) ? x.composicion : "portada",
    dibujo: Object.hasOwn(DIBUJOS, x?.dibujo) ? x.dibujo : "bombilla",
    colores: PALETAS[0].map((d, i) => (/^#[0-9a-f]{6}$/i.test(col[i]) ? col[i] : d)),
  };
}

function lee() {
  try {
    const b = JSON.parse(localStorage.getItem(CLAVE));
    return Array.isArray(b) ? b.map(limpia) : [];
  } catch { return []; }
}
const AVISO = $("#aviso").textContent;
function guarda() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(ideas));
    $("#aviso").textContent = AVISO;
  } catch {
    $("#aviso").textContent = "El navegador no deja guardar datos. Descarga una copia antes de cerrar la página para no perder las ideas.";
    $(".copia").scrollIntoView();
  }
}

/* ---------- Página de cómic ---------- */

// Anchos de cada tira. El alto es siempre 300, así que las viñetas encajan solas.
function tiras(total, ancho) {
  if (ancho < 640) return Array.from({ length: total }, () => [440]);
  const modelos = ancho < 1000 ? [[560, 440], [440, 560]] : [[640, 460], [400, 540, 400], [460, 640], [520, 400, 440]];
  const out = [];
  let quedan = total, i = 0;
  while (quedan > 0) {
    let t = modelos[i++ % modelos.length];
    if (quedan === 1) t = [total === 1 ? 640 : 940];
    else if (t.length > quedan || (t.length === 3 && quedan === 4) ) t = modelos[0];
    else if (t.length === 2 && quedan === 3 && ancho >= 1000) t = modelos[1];
    out.push(t);
    quedan -= t.length;
  }
  return out;
}

const SIGUIENTE = { idea: ["progreso", "Empezar"], progreso: ["acabada", "Dar por acabada"] };

function htmlVineta(it, W, izq, der, capas) {
  const sig = SIGUIENTE[it.estado], t = esc(it.titulo);
  return `<article class="vineta" style="flex:${W} 1 0" data-id="${esc(it.id)}">
    <div class="vineta-arte">${vineta(it, W, { izq, der, capas })}</div>
    <div class="vineta-pie"><h3>${t}</h3>
      ${it.nota ? `<p>${esc(it.nota)}</p>` : ""}
      ${it.estado === "progreso" ? `<label class="nivel"><span>Lleva un ${it.avance} %</span><input type="range" min="5" max="95" step="5" value="${it.avance}" aria-label="Cuánto lleva hecho ${t}"></label>` : ""}
      <div class="mandos">
        ${sig ? `<button type="button" class="boton lleno" data-pasar="${sig[0]}" aria-label="${sig[1]}: ${t}">${sig[1]}</button>` : ""}
        <button type="button" class="boton" data-editar aria-label="Editar ${t}">Editar</button>
        ${it.enlace ? `<a href="${esc(it.enlace)}" target="_blank" rel="noopener" aria-label="Abrir ${t} en otra pestaña">Abrir la web</a>` : ""}
      </div></div>
  </article>`;
}

function htmlVacio(estado) {
  const t = {
    idea: "La hoja está en blanco. Apunta arriba la primera idea.",
    progreso: "Pulsa «Empezar» en una idea y pasará aquí.",
    acabada: "Aquí irán las que termines.",
  }[estado];
  // Hoja vacía: tres viñetas trazadas a lápiz (una sola si la pantalla es estrecha)
  const ancho = $(".pagina").clientWidth, H = ancho < 640 ? 150 : 190, u = ancho / 1100;
  const cajas = ancho < 640 ? [[0, ancho, 0, 0]] : [[0, 412 * u, 0, 13], [430 * u, 776 * u, 13, -13], [794 * u, ancho, -13, 0]];
  const dibujo = cajas.map(([a, b, izq, der]) =>
    aLapiz(`M${a + izq} 0H${b + der}L${b - der} ${H}H${a - izq}Z`) + `<g opacity=".45">${aLapiz(`M${a + izq} 0L${b - der} ${H}M${b + der} 0L${a - izq} ${H}`, 1.2)}</g>`).join("");
  return `<div class="vacio"><svg viewBox="0 0 ${ancho} ${H}" aria-hidden="true">${dibujo}</svg>
    <div><p>${t}</p></div></div>`;
}

// Si se indica una web que acaba de cambiar, se ve cómo entra la tinta y el color
function dibuja(cambio) {
  for (const pagina of document.querySelectorAll(".pagina")) {
    const estado = pagina.dataset.estado, lista = ideas.filter((i) => i.estado === estado);
    $(`[data-cuenta="${estado}"]`).textContent = lista.length;
    if (!lista.length) { pagina.innerHTML = htmlVacio(estado); continue; }
    let k = 0;
    pagina.innerHTML = tiras(lista.length, pagina.clientWidth).map((t, fila) => {
      const inc = fila % 2 ? -13 : 13;
      return `<div class="tira${t.length === 1 ? " sola" : ""}">${t.map((W, i) =>
        {
        const it = lista[k++];
        return htmlVineta(it, W, i ? inc : 0, i < t.length - 1 ? inc : 0, it.id === cambio?.id && ["lapiz", "tinta", "color"]);
      }).join("")}</div>`;
    }).join("");
  }
  if (!cambio) return;
  const v = $(`.vineta[data-id="${CSS.escape(cambio.id)}"]`);
  if (!v) return;
  animaCortes(v, cambio.antes);
  v.closest(".tira").scrollIntoView({ block: "center" });
}

const hecho = (it) => ({ idea: [1, 0, 0], progreso: [1, 1, it.avance / 100], acabada: [1, 1, 1] })[it.estado];
function animaCortes(caja, antes) {
  if (!antes) return;
  const cortes = [...caja.querySelectorAll(".corte")], largo = Number($(".dibujo", caja).dataset.largo);
  const destino = cortes.map((c) => c.style.transform), origen = hecho(antes);
  cortes.forEach((c, i) => { c.style.transition = "none"; c.style.transform = `translateX(${-(1 - origen[i]) * largo}px)`; });
  cortes.forEach((c) => getComputedStyle(c).transform);
  cortes.forEach((c, i) => { c.style.transition = ""; c.style.transform = destino[i]; });
}

/* ---------- Portada ---------- */

const lamina = $("#lamina");
const corte = { c: 42, t: 74 };
function colocaCortes(c, t) {
  lamina.style.setProperty("--c", `${c}%`);
  lamina.style.setProperty("--t", `${t}%`);
  $("#pincel").setAttribute("aria-valuenow", Math.round(c));
  $("#plumilla").setAttribute("aria-valuenow", Math.round(t));
}
function dibujaPortada() {
  const capas = portada(lamina.clientWidth, lamina.clientHeight);
  for (const m in capas) $(`[data-pliego="${m}"]`).innerHTML = capas[m];
}
function mueve(cual, valor) {
  cancelAnimationFrame(entrada);
  const v = Math.min(cual === "c" ? 94 : 97, Math.max(cual === "c" ? 3 : 6, valor));
  corte[cual] = v;
  if (cual === "c" && corte.t < v + 3) corte.t = v + 3;
  if (cual === "t" && corte.c > v - 3) corte.c = v - 3;
  colocaCortes(corte.c, corte.t);
}
for (const [id, cual] of [["pincel", "c"], ["plumilla", "t"]]) {
  const el = document.getElementById(id);
  let agarre = 0;
  const pct = (e) => ((e.clientX - lamina.getBoundingClientRect().left) / lamina.clientWidth) * 100;
  el.addEventListener("pointerdown", (e) => { el.setPointerCapture(e.pointerId); agarre = corte[cual] - pct(e); });
  el.addEventListener("pointermove", (e) => { if (el.hasPointerCapture(e.pointerId)) mueve(cual, pct(e) + agarre); });
  el.addEventListener("keydown", (e) => {
    const paso = { ArrowLeft: -3, ArrowDown: -3, ArrowRight: 3, ArrowUp: 3, Home: -100, End: 100 }[e.key];
    if (paso) { e.preventDefault(); mueve(cual, corte[cual] + paso); }
  });
}
let entrada = 0;
function animaEntrada() {
  colocaCortes(corte.c, corte.t);
  if (quieto.matches || document.hidden) return;
  const suave = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const t0 = performance.now();
  const paso = (ahora) => {
    const s = (ahora - t0) / 1000;
    colocaCortes(-8 + (corte.c + 8) * suave((s - 0.55) / 1.5), -8 + (corte.t + 8) * suave((s - 0.15) / 1.5));
    if (s < 2.1) entrada = requestAnimationFrame(paso);
  };
  entrada = requestAnimationFrame(paso);
}

/* ---------- Ficha para añadir y editar ---------- */

const ficha = $("#ficha"), form = $("#formulario");
let actual = null;

form.composicion.innerHTML = Object.entries(COMPOSICIONES).map(([k, v]) => `<option value="${k}">${v.nombre}</option>`).join("");
$("#iconos").innerHTML = Object.entries(DIBUJOS).map(([k, v]) =>
  `<label><input type="radio" name="dibujo" value="${k}" aria-label="${v.nombre}"><span title="${v.nombre}">${icono(k, ["", "#28b8e8", "#ff5fa2"])}</span></label>`).join("");

const leeFicha = () => ({
  id: actual.id,
  titulo: form.titulo.value.trim(), nota: form.nota.value.trim(), estado: form.estado.value,
  avance: { idea: 0, progreso: Number(form.avance.value), acabada: 100 }[form.estado.value],
  enlace: form.enlace.value.trim(), composicion: form.composicion.value, dibujo: form.dibujo.value,
  colores: [form.c0.value, form.c1.value, form.c2.value],
});

let visto = null;
function pintaMuestra() {
  const it = leeFicha(), caja = $("#muestra");
  caja.innerHTML = vineta({ ...it, titulo: it.titulo || "Tu web" }, 440, { capas: ["lapiz", "tinta", "color"] });
  if (visto && visto.estado !== it.estado) animaCortes(caja, visto);
  visto = it;
  $("#campo-avance").hidden = it.estado !== "progreso";
  form.ver.textContent = `${form.avance.value} %`;
}

function falla(campo, mensaje) {
  $(`#error-${campo}`).textContent = mensaje;
  form[campo].toggleAttribute("aria-invalid", false);
  if (mensaje) form[campo].setAttribute("aria-invalid", "true");
}

const azar = (l) => l[Math.floor(Math.random() * l.length)];

function abreFicha(it) {
  actual = it;
  visto = null;
  for (const k of ["titulo", "nota", "estado", "enlace", "composicion", "dibujo"]) form[k].value = it[k];
  form.avance.value = it.estado === "progreso" ? it.avance : 30;
  it.colores.forEach((c, i) => (form[`c${i}`].value = c));
  falla("titulo", ""); falla("enlace", "");
  const b = $("#borrar");
  b.textContent = "Borrar"; delete b.dataset.seguro;
  pintaMuestra();
  ficha.showModal();
  form.titulo.focus();
}

form.addEventListener("input", pintaMuestra);
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const it = leeFicha();
  if (it.enlace && !/^[a-z]+:/i.test(it.enlace)) it.enlace = `https://${it.enlace}`;
  falla("titulo", it.titulo ? "" : "Ponle un título para poder guardarla.");
  falla("enlace", !it.enlace || enlaceSeguro(it.enlace) ? "" : "Escribe una dirección web completa, como https://ejemplo.com.");
  const malo = form.querySelector('[aria-invalid="true"]');
  if (malo) return malo.focus();
  ficha.close();
  cambia(actual, it);
});
$("#borrar").addEventListener("click", (e) => {
  const b = e.currentTarget;
  if (!b.dataset.seguro) { b.dataset.seguro = "1"; b.textContent = "Sí, borrar"; return; }
  ideas = ideas.filter((i) => i.id !== actual.id);
  ficha.close();
  guarda();
  dibuja();
});
$("#cancelar").addEventListener("click", () => ficha.close());
$("#azar").addEventListener("click", () => {
  const ahora = form.c0.value, otras = PALETAS.filter((l) => l[0] !== ahora);
  azar(otras).forEach((c, i) => (form[`c${i}`].value = c));
  pintaMuestra();
});

/* ---------- Apuntar, mover y ajustar ---------- */

function cambia(it, datos) {
  const nueva = limpia({ ...it, ...datos });
  // La que cambia de estado se pone la primera en su nuevo sitio
  if (nueva.estado !== it.estado) ideas = [nueva, ...ideas.filter((i) => i.id !== it.id)];
  else ideas = ideas.map((i) => (i.id === it.id ? nueva : i));
  guarda();
  dibuja(nueva.estado !== it.estado ? { id: it.id, antes: it } : undefined);
  $(`.vineta[data-id="${CSS.escape(it.id)}"] [data-editar]`)?.focus({ preventScroll: true });
}

// Elige un dibujo que pegue con el título; si no hay pistas, una bombilla
const PISTAS = {
  mando: /juego|gam(e|ing)|steam|consola/, torii: /jap[oó]n|anime|manga/, taza: /caf[eé]|\bbar\b|restaurante|cocina|receta/,
  camara: /foto|c[aá]mara|galer[ií]a|v[ií]deo/, casa: /casa|piso|inmobiliaria|hotel/, flor: /flor|planta|jard[ií]n|natura/,
  libreta: /nota|tarea|agenda|blog|diario|estudi|clase/, trofeo: /logro|deporte|f[uú]tbol|torneo|liga/, planeta: /espacio|planeta|viaje|mundo/,
  lupa: /busca|empleo|oferta|compar/, pez: /mar\b|pez|playa|pesca/, espada: /rol\b|fantas[ií]a|medieval|h[eé]roe/,
  naipe: /carta|baraja/, virus: /virus|seguridad|hack|malware/, cohete: /portfolio|startup|landing|producto/,
};

$("#rapida").addEventListener("submit", (e) => {
  e.preventDefault();
  const campo = $("#rapida-titulo"), titulo = campo.value.trim();
  $("#error-rapida").textContent = titulo ? "" : "Escribe un nombre para la idea.";
  campo.toggleAttribute("aria-invalid", false);
  if (!titulo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); return; }
  const pista = Object.keys(PISTAS).find((k) => PISTAS[k].test(titulo.toLowerCase()));
  const it = limpia({ titulo, estado: "idea", composicion: azar(Object.keys(COMPOSICIONES)), dibujo: pista || "bombilla", colores: azar(PALETAS) });
  ideas.unshift(it);
  campo.value = "";
  guarda();
  dibuja({ id: it.id });
});

const buscada = (el) => ideas.find((i) => i.id === el.closest(".vineta")?.dataset.id);
$("main").addEventListener("click", (e) => {
  const b = e.target.closest("button"), it = b && buscada(b);
  if (!it) return;
  if (b.dataset.pasar) cambia(it, { estado: b.dataset.pasar, avance: b.dataset.pasar === "acabada" ? 100 : 10 });
  else if ("editar" in b.dataset) abreFicha(it);
});
$("main").addEventListener("input", (e) => {
  const nivel = e.target.closest(".nivel"), it = nivel && buscada(nivel);
  if (!it) return;
  it.avance = Number(e.target.value);
  $("span", nivel).textContent = `Lleva un ${it.avance} %`;
  const v = nivel.closest(".vineta");
  $('.corte[data-capa="color"]', v).style.transform = `translateX(${-(1 - it.avance / 100) * Number($(".dibujo", v).dataset.largo)}px)`;
  guarda();
});

/* ---------- Copia de seguridad ---------- */

$("#descargar").addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(ideas, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `ideas-web-${new Date().toLocaleDateString("sv")}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$("#cargar").addEventListener("click", () => $("#archivo").click());
$("#archivo").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const lista = JSON.parse(await f.text());
    if (!Array.isArray(lista)) throw new Error();
    const nuevas = lista.map(limpia), ids = new Set(nuevas.map((i) => i.id));
    ideas = [...nuevas, ...ideas.filter((i) => !ids.has(i.id))];
    guarda();
    dibuja();
    $("#aviso").textContent = `Copia cargada: ${nuevas.length} ${nuevas.length === 1 ? "idea" : "ideas"}.`;
  } catch {
    $("#aviso").textContent = "Ese archivo no es una copia de tus ideas. Elige el .json que descargaste desde aquí.";
  }
});

/* ---------- Arranque ---------- */

let anchoVisto = innerWidth, espera = 0;
addEventListener("resize", () => {
  if (innerWidth === anchoVisto) return; // en el móvil la barra del navegador cambia solo el alto
  anchoVisto = innerWidth;
  clearTimeout(espera);
  espera = setTimeout(() => { dibuja(); dibujaPortada(); }, 120);
});
// Si la página está abierta en dos pestañas, las dos muestran lo mismo
addEventListener("storage", (e) => { if (e.key === CLAVE) { ideas = lee(); dibuja(); } });

ideas = lee();
dibuja();
dibujaPortada();
animaEntrada();
