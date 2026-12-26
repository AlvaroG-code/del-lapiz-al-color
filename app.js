import { vineta, portada, portadaWeb, adorno, icono, aLapiz, esc, DIBUJOS, COMPOSICIONES } from "./dibujos.js?v=2";

const CLAVE = "del-lapiz-al-color:2";
const CLAVE_ANTIGUA = "del-lapiz-al-color"; // primera versión: solo una lista de ideas
const ESTADOS = ["idea", "progreso", "acabada"];
const PALETAS = [
  ["#5b45d6", "#ffc71f", "#f4452f"], ["#bdf0d0", "#2fa86b", "#ffd84d"], ["#ff8fb8", "#7a2e8e", "#ffe14d"],
  ["#bfe9ff", "#ff6b4a", "#2456c9"], ["#ffb648", "#1f8a8c", "#f03d6b"], ["#e4d4ff", "#ff5fa2", "#35c6b4"],
  ["#2d7f6f", "#ffcf56", "#ff7a59"], ["#ffe45c", "#3aa0ff", "#ff4f5e"], ["#31538f", "#8fe0ff", "#ffb648"],
];
const $ = (s, r = document) => r.querySelector(s);
const quieto = matchMedia("(prefers-reduced-motion: reduce)");

let webs = [];
let ideas = [];      // cada idea lleva en "web" el id de su web, o "" si está suelta
let abierta = null;  // la web que se está viendo; null en la portada

const SUELTAS = { id: "sueltas", titulo: "Ideas sueltas", nota: "Las que todavía no están en ninguna web.", enlace: "", dibujo: "bombilla", colores: ["#28b8e8", "#ffd400", "#ff5fa2"] };

/* ---------- Datos ---------- */

function enlaceSeguro(v) {
  try {
    const u = new URL(v);
    return /^https?:$/.test(u.protocol) ? u.href : "";
  } catch { return ""; }
}

const colores = (l) => PALETAS[0].map((d, i) => (/^#[0-9a-f]{6}$/i.test(l?.[i]) ? l[i] : d));
const comun = (x, sinTitulo) => ({
  id: String(x?.id || crypto.randomUUID()),
  titulo: String(x?.titulo || sinTitulo).slice(0, 40),
  nota: String(x?.nota || "").slice(0, 180),
  enlace: enlaceSeguro(x?.enlace),
  dibujo: Object.hasOwn(DIBUJOS, x?.dibujo) ? x.dibujo : "bombilla",
  colores: colores(x?.colores),
});
const limpiaWeb = (x) => comun(x, "Sin nombre");
const limpia = (x) => ({
  ...comun(x, "Sin título"),
  web: String(x?.web || ""),
  estado: ESTADOS.includes(x?.estado) ? x.estado : "idea",
  avance: Math.min(100, Math.max(0, Number(x?.avance) || 0)),
  composicion: Object.hasOwn(COMPOSICIONES, x?.composicion) ? x.composicion : "portada",
});

// Admite lo guardado ahora ({ webs, ideas }) y lo de la primera versión (una lista de ideas)
function interpreta(datos) {
  const d = Array.isArray(datos) ? { webs: [], ideas: datos } : datos;
  if (!Array.isArray(d?.webs) || !Array.isArray(d?.ideas)) throw new Error("formato");
  return { webs: d.webs.map(limpiaWeb), ideas: d.ideas.map(limpia) };
}
function lee() {
  webs = []; ideas = [];
  try {
    const t = localStorage.getItem(CLAVE) ?? localStorage.getItem(CLAVE_ANTIGUA);
    if (t) ({ webs, ideas } = interpreta(JSON.parse(t)));
  } catch { /* sin datos legibles se empieza de cero */ }
  ataSueltas();
}
// Una idea cuya web ya no existe pasa a estar suelta, para que nunca quede escondida
function ataSueltas() {
  const ids = new Set(webs.map((w) => w.id));
  for (const i of ideas) if (!ids.has(i.web)) i.web = "";
}
const AVISO = $("#aviso").textContent;
function guarda() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ webs, ideas }));
    $("#aviso").textContent = AVISO;
  } catch {
    $("#aviso").textContent = "El navegador no deja guardar datos. Descarga una copia antes de cerrar la página para no perder nada.";
    $(".copia").scrollIntoView();
  }
}

const deWeb = (w) => ideas.filter((i) => i.web === (w === SUELTAS ? "" : w.id));
const avanceDe = (lista) => lista.length ? lista.reduce((s, i) => s + ({ idea: 0, progreso: i.avance, acabada: 100 })[i.estado], 0) / lista.length : 0;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/* ---------- Portada: las webs ---------- */

function dibujaEstante() {
  const lista = ideas.some((i) => !i.web) ? [...webs, SUELTAS] : webs;
  $("#resumen").textContent = webs.length ? "Pulsa una web para entrar y añadir sus ideas." : "";
  $("#estante").innerHTML = !lista.length ? hojaVacia("Escribe arriba la web que estás haciendo y guarda dentro sus ideas.") :
    `<ul class="estante">${lista.map((w) => {
      const suyas = deWeb(w), hechas = suyas.filter((i) => i.estado === "acabada").length;
      return `<li>${portadaWeb(w, avanceDe(suyas))}<h3>${esc(w.titulo)}</h3>
        <p>${suyas.length ? `${plural(suyas.length, "idea", "ideas")}, ${plural(hechas, "acabada", "acabadas")}` : "Sin ideas todavía"}</p>
        <a class="boton lleno" href="#web=${encodeURIComponent(w.id)}" aria-label="Añadir ideas a ${esc(w.titulo)}">Añadir ideas</a></li>`;
    }).join("")}</ul>`;
}

/* ---------- Cambiar entre la portada y una web ---------- */

let portadaLista = false, recienCreada = false;
function navega(mueve = true) {
  const id = location.hash.startsWith("#web=") ? decodeURIComponent(location.hash.slice(5)) : "";
  abierta = id === SUELTAS.id ? SUELTAS : webs.find((w) => w.id === id) || null;
  $("#vista-inicio").hidden = !!abierta;
  $("#vista-web").hidden = $("#secciones").hidden = !abierta;
  document.title = abierta ? `${abierta.titulo}: ideas` : "Del lápiz al color: mis webs y sus ideas";
  dibuja();
  if (!abierta && !portadaLista) { dibujaPortada(); animaEntrada(); portadaLista = true; }
  if (mueve) {
    scrollTo({ top: 0, behavior: "instant" });
    // Al crear una web el cursor queda listo para escribir su primera idea
    if (abierta) $(recienCreada ? "#idea-nueva" : "#nombre-web").focus({ preventScroll: true });
    recienCreada = false;
  }
}

function dibujaCabecera() {
  const w = abierta;
  $("#cabecera").style.setProperty("--fondo", w.colores[0]);
  $("#nombre-web").textContent = w.titulo;
  $("#pregunta").textContent = w === SUELTAS ? "¿Qué idea quieres apuntar?" : `¿Qué idea tienes para ${w.titulo}?`;
  $("#adorno").innerHTML = adorno(w);
  $("#datos-web").innerHTML = `${w.nota ? `<p>${esc(w.nota)}</p>` : ""}
    ${w === SUELTAS ? "" : `<button type="button" class="boton" id="editar-web">Editar web</button>`}
    ${w.enlace ? `<a class="boton" href="${esc(w.enlace)}" target="_blank" rel="noopener">Abrir la web</a>` : ""}`;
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
        ${it.web ? "" : `<button type="button" class="boton" data-convertir aria-label="Convertir en web: ${t}">Convertir en web</button>`}
        <button type="button" class="boton" data-editar aria-label="Editar ${t}">Editar</button>
        ${it.enlace ? `<a href="${esc(it.enlace)}" target="_blank" rel="noopener" aria-label="Abrir ${t} en otra pestaña">Abrir la web</a>` : ""}
      </div></div>
  </article>`;
}

const VACIOS = {
  idea: "La hoja está en blanco. Apunta arriba la primera idea.",
  progreso: "Pulsa «Empezar» en una idea y pasará aquí.",
  acabada: "Aquí irán las que termines.",
};

function hojaVacia(t) {
  // Hoja vacía: tres viñetas trazadas a lápiz (una sola si la pantalla es estrecha)
  const ancho = document.documentElement.clientWidth - 2 * parseFloat(getComputedStyle($(".tramo")).paddingLeft), H = ancho < 640 ? 150 : 190, u = ancho / 1100;
  const cajas = ancho < 640 ? [[0, ancho, 0, 0]] : [[0, 412 * u, 0, 13], [430 * u, 776 * u, 13, -13], [794 * u, ancho, -13, 0]];
  const dibujo = cajas.map(([a, b, izq, der]) =>
    aLapiz(`M${a + izq} 0H${b + der}L${b - der} ${H}H${a - izq}Z`) + `<g opacity=".45">${aLapiz(`M${a + izq} 0L${b - der} ${H}M${b + der} 0L${a - izq} ${H}`, 1.2)}</g>`).join("");
  return `<div class="vacio"><svg viewBox="0 0 ${ancho} ${H}" aria-hidden="true">${dibujo}</svg>
    <div><p>${t}</p></div></div>`;
}

// Si se indica una web que acaba de cambiar, se ve cómo entra la tinta y el color
function dibuja(cambio) {
  if (!abierta) return dibujaEstante();
  dibujaCabecera();
  const suyas = deWeb(abierta);
  for (const pagina of document.querySelectorAll(".pagina")) {
    const estado = pagina.dataset.estado, lista = suyas.filter((i) => i.estado === estado);
    $(`[data-cuenta="${estado}"]`).textContent = lista.length;
    if (!lista.length) { pagina.innerHTML = hojaVacia(VACIOS[estado]); continue; }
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

/* ---------- Fichas para editar una idea o una web ---------- */

const azar = (l) => l[Math.floor(Math.random() * l.length)];

function ficha(caja, { campos, pinta, guardar, borrar, textoBorrar }) {
  const form = $("form", caja), bBorrar = $("[data-borrar]", caja);
  let actual = null;
  $(".rejilla", caja).innerHTML = Object.entries(DIBUJOS).map(([k, v]) =>
    `<label><input type="radio" name="dibujo" value="${k}" aria-label="${v.nombre}"><span title="${v.nombre}">${icono(k, ["", "#28b8e8", "#ff5fa2"])}</span></label>`).join("");

  const valores = () => ({
    ...Object.fromEntries([...campos, "titulo", "nota", "enlace", "dibujo"].map((c) => [c, form[c].value.trim()])),
    colores: [form.c0.value, form.c1.value, form.c2.value],
  });
  const refresca = () => pinta($(".muestra", caja), { ...actual, ...valores() }, form);
  const falla = (campo, mensaje) => {
    $(`[data-error="${campo}"]`, caja).textContent = mensaje;
    if (mensaje) form[campo].setAttribute("aria-invalid", "true");
    else form[campo].removeAttribute("aria-invalid");
  };

  form.addEventListener("input", refresca);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = valores();
    if (v.enlace && !/^[a-z]+:/i.test(v.enlace)) v.enlace = `https://${v.enlace}`;
    falla("titulo", v.titulo ? "" : "Ponle un nombre para poder guardar.");
    falla("enlace", !v.enlace || enlaceSeguro(v.enlace) ? "" : "Escribe una dirección web completa, como https://ejemplo.com.");
    const malo = $('[aria-invalid="true"]', form);
    if (malo) return malo.focus();
    caja.close();
    guardar(actual, v);
  });
  $("[data-cancelar]", caja).addEventListener("click", () => caja.close());
  $("[data-azar]", caja).addEventListener("click", () => {
    azar(PALETAS.filter((l) => l[0] !== form.c0.value)).forEach((c, i) => (form[`c${i}`].value = c));
    refresca();
  });
  bBorrar.addEventListener("click", () => {
    if (!bBorrar.dataset.seguro) { bBorrar.dataset.seguro = "1"; bBorrar.textContent = textoBorrar(actual); return; }
    caja.close();
    borrar(actual);
  });
  return (it) => {
    actual = it;
    for (const c of [...campos, "titulo", "nota", "enlace", "dibujo"]) form[c].value = it[c];
    it.colores.forEach((c, i) => (form[`c${i}`].value = c));
    falla("titulo", ""); falla("enlace", "");
    bBorrar.textContent = "Borrar"; delete bBorrar.dataset.seguro;
    caja.dispatchEvent(new Event("abre"));
    refresca();
    caja.showModal();
    form.titulo.focus();
  };
}

const formIdea = $("#ficha form");
formIdea.composicion.innerHTML = Object.entries(COMPOSICIONES).map(([k, v]) => `<option value="${k}">${v.nombre}</option>`).join("");
let visto = null;
$("#ficha").addEventListener("abre", () => (visto = null));

const fichaIdea = ficha($("#ficha"), {
  campos: ["estado", "avance", "composicion", "web"],
  pinta(caja, it, form) {
    it.avance = avanceSegun(it);
    caja.innerHTML = vineta({ ...it, titulo: it.titulo || "Tu idea" }, 440, { capas: ["lapiz", "tinta", "color"] });
    if (visto && visto.estado !== it.estado) animaCortes(caja, visto);
    visto = it;
    $("#campo-avance").hidden = it.estado !== "progreso";
    form.ver.textContent = `${form.avance.value} %`;
  },
  guardar: (it, v) => cambia(it, { ...v, avance: avanceSegun(v) }),
  textoBorrar: () => "Sí, borrar",
  borrar(it) {
    ideas = ideas.filter((i) => i.id !== it.id);
    guarda();
    dibuja();
  },
});
const avanceSegun = (v) => ({ idea: 0, progreso: Number(v.avance), acabada: 100 })[v.estado];

function abreIdea(it) {
  formIdea.web.innerHTML = webs.map((w) => `<option value="${esc(w.id)}">${esc(w.titulo)}</option>`).join("") + `<option value="">Ideas sueltas</option>`;
  fichaIdea({ ...it, avance: it.estado === "progreso" ? it.avance : 30 });
}

const abreWeb = ficha($("#ficha-web"), {
  campos: [],
  pinta: (caja, w) => { caja.innerHTML = portadaWeb({ ...w, titulo: w.titulo || "Tu web" }, 100); },
  guardar(w, v) {
    const nueva = limpiaWeb({ ...w, ...v });
    webs = webs.map((x) => (x.id === w.id ? nueva : x));
    guarda();
    navega(false);
  },
  textoBorrar(w) {
    const n = deWeb(w).length;
    return n ? `Sí, borrar con ${n === 1 ? "su idea" : `sus ${n} ideas`}` : "Sí, borrar";
  },
  borrar(w) {
    ideas = ideas.filter((i) => i.web !== w.id);
    webs = webs.filter((x) => x.id !== w.id);
    guarda();
    location.hash = "inicio";
  },
});

/* ---------- Apuntar, mover y ajustar ---------- */

function cambia(it, datos) {
  const nueva = limpia({ ...it, ...datos, id: it.id });
  it = ideas.find((i) => i.id === it.id) || it;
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

const pista = (t) => Object.keys(PISTAS).find((k) => PISTAS[k].test(t.toLowerCase()));

// Formularios de una sola línea: crear una web y apuntar una idea
function rapido(form, vacio, alCrear) {
  const campo = $("input", form), error = $(".error", form);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const titulo = campo.value.trim();
    error.textContent = titulo ? "" : vacio;
    if (!titulo) { campo.setAttribute("aria-invalid", "true"); campo.focus(); return; }
    campo.removeAttribute("aria-invalid");
    campo.value = "";
    alCrear(titulo);
  });
}
rapido($("#crear-web"), "Escribe el nombre de la web.", (titulo) => {
  const usadas = new Set(webs.map((w) => w.colores[0])), libres = PALETAS.filter((p) => !usadas.has(p[0]));
  const w = limpiaWeb({ titulo, dibujo: pista(titulo) || azar(Object.keys(DIBUJOS)), colores: azar(libres.length ? libres : PALETAS) });
  webs.unshift(w);
  guarda();
  recienCreada = true;
  location.hash = `web=${encodeURIComponent(w.id)}`;
});
rapido($("#crear-idea"), "Escribe un nombre para la idea.", (titulo) => {
  // Las ideas heredan los colores y el dibujo de su web
  const it = limpia({ titulo, web: abierta === SUELTAS ? "" : abierta.id, composicion: azar(Object.keys(COMPOSICIONES)), dibujo: pista(titulo) || abierta.dibujo, colores: abierta.colores });
  ideas.unshift(it);
  guarda();
  dibuja({ id: it.id });
});

const buscada = (el) => ideas.find((i) => i.id === el.closest(".vineta")?.dataset.id);
$("main").addEventListener("click", (e) => {
  const b = e.target.closest("button"), it = b && buscada(b);
  if (b?.id === "editar-web") return abreWeb(abierta);
  if (!it) return;
  if (b.dataset.pasar) cambia(it, { estado: b.dataset.pasar, avance: b.dataset.pasar === "acabada" ? 100 : 10 });
  else if ("editar" in b.dataset) abreIdea(it);
  else if ("convertir" in b.dataset) {
    const w = limpiaWeb({ ...it, id: "" });
    webs.unshift(w);
    ideas = ideas.filter((i) => i.id !== it.id);
    guarda();
    location.hash = `web=${encodeURIComponent(w.id)}`;
  }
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
  const url = URL.createObjectURL(new Blob([JSON.stringify({ webs, ideas }, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: `mis-webs-${new Date().toLocaleDateString("sv")}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$("#cargar").addEventListener("click", () => $("#archivo").click());
$("#archivo").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  try {
    const copia = interpreta(JSON.parse(await f.text()));
    const junta = (nuevas, viejas) => { const ids = new Set(nuevas.map((x) => x.id)); return [...nuevas, ...viejas.filter((x) => !ids.has(x.id))]; };
    webs = junta(copia.webs, webs);
    ideas = junta(copia.ideas, ideas);
    ataSueltas();
    guarda();
    navega(false);
    $("#aviso").textContent = `Copia cargada: ${plural(copia.webs.length, "web", "webs")} y ${plural(copia.ideas.length, "idea", "ideas")}.`;
  } catch {
    $("#aviso").textContent = "Ese archivo no es una copia de esta página. Elige el .json que descargaste desde aquí.";
  }
});

/* ---------- Arranque ---------- */

// Los enlaces dentro de la página se desplazan sin tocar la dirección, que indica la web abierta
for (const a of document.querySelectorAll('#secciones a, .saltar')) {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    const destino = $(a.getAttribute("href"));
    destino.scrollIntoView();
    if (a.className) destino.focus({ preventScroll: true });
  });
}
addEventListener("hashchange", () => navega());

let anchoVisto = innerWidth, espera = 0;
addEventListener("resize", () => {
  if (innerWidth === anchoVisto) return; // en el móvil la barra del navegador cambia solo el alto
  anchoVisto = innerWidth;
  clearTimeout(espera);
  espera = setTimeout(() => {
    dibuja();
    if (abierta) portadaLista = false; else dibujaPortada();
  }, 120);
});
// Si la página está abierta en dos pestañas, las dos muestran lo mismo
addEventListener("storage", (e) => { if (e.key === CLAVE) { lee(); navega(false); } });

lee();
navega(false);
