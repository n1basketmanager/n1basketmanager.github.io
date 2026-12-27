// Comportamiento mínimo de los componentes. Sin dependencias; se carga con type="module".
//  - Tema: data-theme en <html> ("light" | "dark" | sin atributo = sistema), recordado.
//  - Acento: data-accent en <html>, recordado.
//  - Pestañas: flechas, Inicio/Fin y paneles (patrón ARIA).
//  - Modales: data-open="<id del dialog>" abre; data-close cierra.
//  - toast(mensaje, { tipo }): aviso breve arriba a la derecha con icono y botón de cerrar; sale solo a los 3 s (CSS).
//  - Estantes (.cartas--fila): se arrastran con el ratón; un arrastre no abre la carta.

const guardar = (k, v) => {
  try {
    v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {}
};
const leer = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};

export function setTheme(tema) {
  const html = document.documentElement;
  if (tema === "light" || tema === "dark") html.dataset.theme = tema;
  else delete html.dataset.theme;
  guardar("bd-theme", tema === "light" || tema === "dark" ? tema : null);
}

export function setAccent(tono) {
  const html = document.documentElement;
  if (tono) html.dataset.accent = tono;
  else delete html.dataset.accent;
  guardar("bd-accent", tono || null);
}

export function initTabs(raiz = document) {
  for (const lista of raiz.querySelectorAll('[role="tablist"]')) {
    const tabs = [...lista.querySelectorAll('[role="tab"]')];
    const activar = (tab, foco = true) => {
      for (const t of tabs) {
        const sel = t === tab;
        t.setAttribute("aria-selected", String(sel));
        t.tabIndex = sel ? 0 : -1;
        const panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !sel;
      }
      if (foco) tab.focus();
    };
    lista.addEventListener("click", (e) => {
      const tab = e.target.closest('[role="tab"]');
      if (tab) activar(tab);
    });
    lista.addEventListener("keydown", (e) => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (destino === undefined) return;
      e.preventDefault();
      activar(tabs[(destino + tabs.length) % tabs.length]);
    });
    activar(tabs.find((t) => t.getAttribute("aria-selected") === "true") ?? tabs[0], false);
  }
}

const ICONO_TOAST = { info: "info", success: "circle-check", warning: "triangle-alert", danger: "circle-x" };
const SPRITE = new URL("../css/iconos.svg", import.meta.url).href;
/** @param {string} nombre @param {string} clase */
const svgIcono = (nombre, clase) => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", clase);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", `${SPRITE}#i-${nombre}`);
  svg.append(use);
  return svg;
};

/**
 * Aviso breve arriba a la derecha (arriba del todo en móvil): tarjeta con el icono de su tipo, el
 * mensaje y un botón de cerrar. La entrada y la salida (a los --toast-duracion: 3 s, los errores
 * 6 s; quieto con el ratón o el foco encima) las hace el CSS; aquí solo se crea y se quita al acabar.
 * @param {string} mensaje @param {{ tipo?: "" | "info" | "success" | "warning" | "danger", duracion?: number }} [o] duracion en ms
 */
export function toast(mensaje, { tipo = "", duracion } = {}) {
  let region = document.querySelector(".toast-region");
  if (!region) {
    region = Object.assign(document.createElement("div"), { className: "toast-region" });
    region.setAttribute("aria-live", "polite");
    document.body.append(region);
  }
  const el = Object.assign(document.createElement("div"), { className: tipo ? `toast toast--${tipo}` : "toast" });
  el.setAttribute("role", tipo === "danger" ? "alert" : "status");
  if (duracion) el.style.setProperty("--toast-duracion", `${duracion}ms`);
  if (ICONO_TOAST[tipo]) el.append(svgIcono(ICONO_TOAST[tipo], "icon toast__icono"));
  el.append(Object.assign(document.createElement("span"), { className: "toast__msg", textContent: mensaje }));
  const cerrar = Object.assign(document.createElement("button"), { type: "button", className: "btn btn--icon btn--ghost btn--lg toast__cerrar" });
  cerrar.setAttribute("aria-label", "Cerrar aviso");
  cerrar.append(svgIcono("x", "icon"));
  el.append(cerrar);
  region.append(el);
  quitarAlSalir(el);
  escucharCierre();
  return el;
}

/** @param {HTMLElement} el */
function quitarAlSalir(el) {
  el.addEventListener("animationend", (e) => { if (e.animationName === "toast-sale") el.remove(); });
}

let cierreListo = false;
/** Un solo manejador para todos los avisos: el botón de cerrar lo hace salir por donde entró. */
function escucharCierre() {
  if (cierreListo) return;
  cierreListo = true;
  document.addEventListener("click", (e) => {
    const boton = e.target instanceof Element ? e.target.closest(".toast__cerrar") : null;
    boton?.closest(".toast")?.classList.add("es-cerrando");
  });
}

/** Avisos que ya vienen en el HTML (los pinta el servidor): se cierran con su botón y se quitan del DOM al salir. */
export function initToasts(raiz = document) {
  for (const el of raiz.querySelectorAll(".toast-region .toast")) quitarAlSalir(/** @type {HTMLElement} */ (el));
  escucharCierre();
}

export function initModals(raiz = document) {
  raiz.addEventListener("click", (e) => {
    const abrir = e.target.closest("[data-open]");
    if (abrir) document.getElementById(abrir.dataset.open)?.showModal();
    const cerrar = e.target.closest("[data-close]");
    if (cerrar) cerrar.closest("dialog")?.close();
    // Clic en el velo (fuera de la caja) cierra.
    if (e.target instanceof HTMLDialogElement && e.target.open) {
      const r = e.target.getBoundingClientRect();
      const fuera = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (fuera) e.target.close();
    }
  });
}

/**
 * Color elegido por el usuario (categoría de una botonera, color de un equipo...): pone --user y
 * --user-on (blanco u oscuro, el que más contraste dé) en el elemento. Lo leen .tag, .crest,
 * .player__photo, .sidenav__dot y .swatch-picker.
 */
export function colorUsuario(el, hex) {
  if (!/^#?[0-9a-f]{6}$/i.test(hex ?? "")) {
    el.style.removeProperty("--user");
    el.style.removeProperty("--user-on");
    return;
  }
  const h = hex.replace("#", "");
  const lin = [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const conBlanco = 1.05 / (L + 0.05);
  const conOscuro = (L + 0.05) / 0.0625; // texto casi negro (luminancia ≈ 0.0125)
  el.style.setProperty("--user", `#${h}`);
  el.style.setProperty("--user-on", conBlanco >= conOscuro ? "#ffffff" : "#111113");
}

/** Aplica colorUsuario a todo [data-color="#rrggbb"] dentro de raiz. */
export function initColores(raiz = document) {
  for (const el of raiz.querySelectorAll("[data-color]")) colorUsuario(el, el.dataset.color);
}

/** Coloca cada .menu/.popover [popover] debajo (o encima, si no cabe) del botón que lo abre. */
export function initPopovers(raiz = document) {
  raiz.addEventListener(
    "toggle",
    (e) => {
      const pop = e.target;
      if (!(pop instanceof HTMLElement) || !pop.matches(".menu[popover], .popover[popover]") || e.newState !== "open") return;
      const boton = raiz.querySelector(`[popovertarget="${pop.id}"]`);
      if (!boton) return;
      const b = boton.getBoundingClientRect();
      const p = pop.getBoundingClientRect();
      const margen = 8;
      let top = b.bottom + 4;
      if (top + p.height > innerHeight - margen && b.top - p.height - 4 > margen) top = b.top - p.height - 4;
      let left = pop.classList.contains("menu--end") ? b.right - p.width : b.left;
      left = Math.min(Math.max(margen, left), innerWidth - p.width - margen);
      pop.style.top = `${Math.round(top)}px`;
      pop.style.left = `${Math.round(left)}px`;
    },
    true,
  );
}

/** Zonas de soltar: marca .is-over mientras se arrastra un fichero encima y lo pasa al input. */
export function initDropzones(raiz = document) {
  for (const zona of raiz.querySelectorAll(".dropzone")) {
    const input = zona.querySelector('input[type="file"]');
    zona.addEventListener("dragover", (e) => {
      e.preventDefault();
      zona.classList.add("is-over");
    });
    zona.addEventListener("dragleave", () => zona.classList.remove("is-over"));
    zona.addEventListener("drop", (e) => {
      e.preventDefault();
      zona.classList.remove("is-over");
      if (input && e.dataTransfer?.files?.length) {
        input.files = e.dataTransfer.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }
}

/** Deslizadores: copia el porcentaje a --_pct para pintar la parte recorrida (WebKit). */
/** Pinta lo recorrido de un .range. Llamarla también cuando el valor cambia por código (p. ej. la
    barra de progreso de un vídeo en cada timeupdate): el evento input solo llega si lo mueve el usuario. */
export function pintarRange(r) {
  const min = Number(r.min || 0);
  const max = Number(r.max || 100);
  const pct = max > min ? ((Number(r.value) - min) / (max - min)) * 100 : 0;
  r.style.setProperty("--_pct", `${Math.min(100, Math.max(0, pct))}%`);
}

export function initRanges(raiz = document) {
  for (const r of raiz.querySelectorAll(".range")) pintarRange(r);
  raiz.addEventListener("input", (e) => {
    if (e.target instanceof HTMLInputElement && e.target.classList.contains("range")) pintarRange(e.target);
  });
}

/** Chips y botones conmutables: alterna aria-pressed al pulsar ([data-toggle]). */
export function initToggles(raiz = document) {
  raiz.addEventListener("click", (e) => {
    const b = e.target.closest("[data-toggle][aria-pressed]");
    if (b) b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
  });
}

/** Segmentados de botones: uno solo pulsado por grupo; avisa con el evento "segmented-change". */
export function initSegmented(raiz = document) {
  raiz.addEventListener("click", (e) => {
    const b = e.target.closest(".segmented > button");
    if (!b || b.disabled) return;
    const grupo = b.parentElement;
    for (const x of grupo.querySelectorAll(":scope > button")) x.setAttribute("aria-pressed", String(x === b));
    grupo.dispatchEvent(new CustomEvent("segmented-change", { bubbles: true, detail: { boton: b } }));
  });
}

// Distancia (px de puntero) a partir de la cual pulsar es arrastrar y no hacer clic.
const UMBRAL_ARRASTRE = 6;

/**
 * Estantes de cartas: con ratón se arrastran (el táctil ya desliza solo). Mientras se arrastra no
 * hay imán; al soltar va, con suavidad, a la carta más cercana. Un arrastre no cuenta como clic.
 */
export function initEstantes(raiz = document) {
  for (const fila of raiz.querySelectorAll(".cartas--fila")) {
    if (fila.dataset.estante) continue;
    fila.dataset.estante = "1";
    fila.classList.add("es-arrastrable");
    let inicio = null;
    let movido = false;
    fila.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      inicio = { x: e.clientX, scroll: fila.scrollLeft, id: e.pointerId };
      movido = false;
    });
    fila.addEventListener("pointermove", (e) => {
      if (!inicio || e.pointerId !== inicio.id) return;
      const dx = e.clientX - inicio.x;
      if (!movido && Math.abs(dx) < UMBRAL_ARRASTRE) return;
      if (!movido) {
        movido = true;
        fila.classList.add("es-arrastrando");
        fila.setPointerCapture(e.pointerId);
      }
      fila.scrollLeft = inicio.scroll - dx;
    });
    const soltar = () => {
      if (!inicio) return;
      inicio = null;
      if (!movido) return;
      fila.classList.remove("es-arrastrando");
      const base = fila.firstElementChild?.offsetLeft ?? 0;
      let destino = fila.scrollLeft;
      let mejor = Infinity;
      for (const hijo of fila.children) {
        const x = hijo.offsetLeft - base;
        if (Math.abs(x - fila.scrollLeft) < mejor) {
          mejor = Math.abs(x - fila.scrollLeft);
          destino = x;
        }
      }
      fila.scrollTo({ left: destino, behavior: "smooth" });
    };
    // Una carta que es un enlace no se arrastra como enlace: se arrastra el estante
    fila.addEventListener("dragstart", (e) => e.preventDefault());
    fila.addEventListener("pointerup", soltar);
    fila.addEventListener("pointercancel", soltar);
    // El clic que sigue a un arrastre no pulsa lo que hubiera debajo.
    fila.addEventListener(
      "click",
      (e) => {
        if (movido) {
          e.preventDefault();
          e.stopPropagation();
          movido = false;
        }
      },
      true,
    );
  }
}

/** Todo lo anterior de una vez. */
export function initAll(raiz = document) {
  initSegmented(raiz);
  initTabs(raiz);
  initModals(raiz);
  initColores(raiz);
  initPopovers(raiz);
  initDropzones(raiz);
  initRanges(raiz);
  initToggles(raiz);
  initEstantes(raiz);
  initToasts(raiz);
}

// Arranque: tema y acento recordados (lo antes posible para evitar el parpadeo).
// Solo si el usuario eligió algo: sin preferencia guardada se respeta lo que traiga el HTML.
const tema = leer("bd-theme");
if (tema) setTheme(tema);
const acento = leer("bd-accent");
if (acento) setAccent(acento);
