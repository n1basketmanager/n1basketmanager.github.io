// Mejoras sin las que todo funciona (todo es HTML del servidor y formularios):
// - la base de diseño (colores de usuario en data-color, modales…);
// - al crear o editar el equipo, el escudo cambia mientras eliges escudo y color
//   (las opciones de escudo se pintan con el color elegido);
// - las fichas, los ajustes, la guía y el cajón de filtros se abren como modales de verdad (sin JS salen abiertos en la página);
// - el aviso de una acción se quita de la URL (la pastilla sale y se va sola con el CSS de la base).
import { colorUsuario, initAll, setTheme } from '../base/js/base-diseno.js';

initAll();

// Tema claro u oscuro: lo recuerda la base (bd-theme) y lo pone antes de pintar el <script> de la cabecera de la página
// Sin cuenta es un botón; con ella, el interruptor del menú de la barra
const botonTema = document.querySelector('[data-tema]');
const enClaro = () => document.documentElement.dataset.theme === 'light';
const marcarTema = () => {
  if (botonTema instanceof HTMLInputElement) botonTema.checked = !enClaro();
  else botonTema?.setAttribute('aria-label', `Cambiar a tema ${enClaro() ? 'oscuro' : 'claro'}`);
};
marcarTema();
botonTema?.addEventListener('click', () => {
  setTheme(enClaro() ? 'dark' : 'light');
  marcarTema();
});
// Cambiado en otra pestaña, o al volver atrás a una página guardada con el tema de antes
const temaDeAhora = () => {
  let guardado = null;
  try {
    guardado = localStorage.getItem('bd-theme');
  } catch {}
  document.documentElement.dataset.theme = guardado === 'light' ? 'light' : 'dark';
  marcarTema();
};
addEventListener('storage', (e) => {
  if (e.key === 'bd-theme') temaDeAhora();
});
addEventListener('pageshow', (e) => {
  if (e.persisted) temaDeAhora();
});

// El aviso llega en la URL (?aviso=…&tipo=…) tras una acción: se quita de la dirección para que
// recargar o volver atrás no lo enseñe otra vez (la pastilla ya sale y se va sola, CSS de la base).
const direccion = new URL(location.href);
// Lo mismo con ?estreno=1 (las cartas entrando), que es solo la primera vez.
if (['aviso', 'estreno'].some((x) => direccion.searchParams.has(x))) {
  direccion.searchParams.delete('estreno');
  direccion.searchParams.delete('aviso');
  direccion.searchParams.delete('tipo');
  history.replaceState(history.state, '', direccion);
}

// Segundo color de los blasones (la partición): data-color2 → --user2 (el principal lo pone la base)
for (const el of document.querySelectorAll('[data-color2]')) {
  const hex = /** @type {HTMLElement} */ (el).dataset.color2 ?? '';
  if (/^#[0-9a-f]{6}$/i.test(hex)) /** @type {HTMLElement} */ (el).style.setProperty('--user2', hex);
}

for (const formEscudo of document.querySelectorAll('form[data-escudo]')) {
  const opciones = /** @type {HTMLElement | null} */ (formEscudo.querySelector('.app__blason-opciones'));
  const valor = (/** @type {string} */ campo) => /** @type {HTMLInputElement | null} */ (formEscudo.querySelector(`input[name="${campo}"]:checked`))?.value;
  let [principal, antes, segundo] = [valor('color'), valor('color'), valor('color2')];
  // El principal no se puede repetir en el segundo. Si era el segundo, se cambian el uno por el otro; al pasar a otro, vuelve el que se eligió
  const sinRepetir = (/** @type {Event} */ e) => {
    if (/** @type {HTMLInputElement} */ (e.target).name === 'color2') segundo = valor('color2');
    const nuevo = valor('color');
    if (nuevo !== principal) [antes, principal] = [principal, nuevo];
    const toca = segundo === nuevo ? antes : segundo;
    for (const x of /** @type {NodeListOf<HTMLInputElement>} */ (formEscudo.querySelectorAll('input[name="color2"]'))) {
      x.disabled = x.value === nuevo;
      if (x.value === toca) x.checked = true;
    }
  };
  const pintar = (/** @type {Event} */ e) => {
    sinRepetir(e);
    const vista = /** @type {HTMLElement | null} */ (formEscudo.querySelector('.app__identificar > :first-child'));
    const elegido = /** @type {HTMLInputElement | null} */ (formEscudo.querySelector('input[name="escudo"]:checked'));
    const dibujo = elegido?.parentElement?.querySelector('svg');
    if (vista && dibujo) vista.replaceChildren(dibujo.cloneNode(true));
    const color = /** @type {HTMLInputElement | null} */ (formEscudo.querySelector('input[name="color"]:checked'));
    if (color) {
      if (vista) colorUsuario(vista, color.value);
      if (opciones) colorUsuario(opciones, color.value);
    }
    const color2 = /** @type {HTMLInputElement | null} */ (formEscudo.querySelector('input[name="color2"]:checked'));
    if (color2) for (const el of [vista, opciones]) el?.style.setProperty('--user2', color2.value);
  };
  formEscudo.addEventListener('input', pintar);
  formEscudo.addEventListener('change', pintar);
}

// De hacer el primer equipo a crear una liga, con lo que ya se había escrito
for (const enlace of document.querySelectorAll('a[data-lleva-equipo]')) {
  enlace.addEventListener('click', () => {
    const formulario = document.querySelector('form[data-escudo]');
    if (!(formulario instanceof HTMLFormElement)) return;
    const datos = new FormData(formulario);
    const lleva = new URLSearchParams(['nombre', 'escudo', 'color', 'color2'].map((k) => [k, String(datos.get(k) ?? '')]));
    if (lleva.get('nombre')) /** @type {HTMLAnchorElement} */ (enlace).search = `?${lleva}`;
  });
}

// «Tu cuenta», sobre la página en la que se está: se pide su modal y, si el nombre no vale, se queda abierto con el motivo.
// Guardado, la página se recarga con el aviso. Si algo falla, se va a la página entera
/** @param {string} html */
const ponerCuenta = (html) => {
  const modales = new DOMParser().parseFromString(html, 'text/html').querySelector('#cuenta-modales');
  if (!modales) return false;
  document.querySelector('#cuenta-modales')?.remove();
  document.body.append(modales);
  const dialogo = /** @type {HTMLDialogElement} */ (modales.querySelector('#cuenta'));
  dialogo.removeAttribute('open');
  dialogo.showModal();
  dialogo.querySelector('form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formulario = /** @type {HTMLFormElement} */ (e.currentTarget);
    const boton = /** @type {HTMLButtonElement} */ (formulario.querySelector('[type=submit]'));
    if (boton.disabled) return;
    const cuerpo = new URLSearchParams(/** @type {any} */ (new FormData(formulario)));
    boton.disabled = true;
    try {
      const r = await fetch(formulario.action, { method: 'POST', body: cuerpo });
      if (!r.redirected) {
        if (!ponerCuenta(await r.text())) throw new Error('sin modal');
        return;
      }
      const a = new URL(r.url);
      if (!a.pathname.endsWith('/cuenta')) return location.assign(a);
      const aqui = new URL(location.href);
      for (const k of ['aviso', 'tipo']) aqui.searchParams.set(k, a.searchParams.get(k) ?? '');
      aqui.hash = '';
      location.replace(aqui);
    } catch {
      formulario.submit();
    }
  });
  return true;
};
const cerrarMenu = () => /** @type {any} */ (document.querySelector('#menu-cuenta'))?.hidePopover();
addEventListener('resize', cerrarMenu); // la base lo coloca al abrirlo: al girar el móvil se quedaría fuera
addEventListener('pagehide', cerrarMenu); // al volver atrás, el navegador enseña la página como se dejó: que no sea con el menú abierto
document.querySelector('a[data-cuenta]')?.addEventListener('click', async (e) => {
  if (/** @type {MouseEvent} */ (e).ctrlKey || /** @type {MouseEvent} */ (e).metaKey) return;
  e.preventDefault();
  const { href } = /** @type {HTMLAnchorElement} */ (e.currentTarget);
  cerrarMenu();
  try {
    if (!ponerCuenta(await (await fetch(`${href}?modal=1`)).text())) location.assign(href);
  } catch {
    location.assign(href);
  }
});

// Recién publicada una versión, la primera página aún la pinta la anterior: en cuanto llega la nueva y si no se ha tocado nada, se repite
// (Luismi, 31-12: el aviso de un nombre no salía hasta la página siguiente)
let tocada = false;
for (const que of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(que, () => (tocada = true), { once: true, passive: true });
const conLaNueva = async () => {
  const { version } = document.documentElement.dataset; // la que la ha pintado (src/publica/sw.js)
  if (!version) return;
  const r = await fetch(new URL('../version', import.meta.url), { cache: 'no-store' });
  if (r.ok && (await r.text()) !== version && !tocada && !document.querySelector('.app__estreno')) location.reload();
};
if (navigator.serviceWorker) {
  const mirar = () => void conLaNueva().catch(() => {}); // sin red, con la que hay
  navigator.serviceWorker.addEventListener('controllerchange', mirar);
  mirar(); // puede haber entrado antes de llegar aquí
}
navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}); // el navegador, solo, tarda en mirarlo

// Desde «Cambiar nombre», en el aviso de un nombre no admitido
if (new URL(location.href).searchParams.has('cuenta')) {
  const u = new URL(location.href);
  u.searchParams.delete('cuenta'); // al recargar, no se abre otra vez
  history.replaceState(history.state, '', u);
  /** @type {HTMLElement | null} */ (document.querySelector('a[data-cuenta]'))?.click();
}

// Un enlace que abre un modal no navega (sin JS, sí: el servidor manda el modal abierto)
document.addEventListener('click', (e) => {
  const enlace = /** @type {HTMLElement} */ (e.target).closest('a[data-open], a[data-close]');
  if (enlace) e.preventDefault();
});

// Invitar a una liga: el menú de compartir del móvil o, si no hay, el enlace copiado
for (const enlace of document.querySelectorAll('a[data-compartir]')) {
  const texto = /** @type {HTMLElement} */ (enlace.querySelector('[data-texto]'));
  const antes = texto.textContent;
  enlace.addEventListener('click', async (e) => {
    e.preventDefault();
    const { href, dataset } = /** @type {HTMLAnchorElement} */ (enlace);
    const url = new URL(href, location.href).href;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: `${dataset.compartir}, en N1 Basket Manager`, url });
      await navigator.clipboard.writeText(url);
      texto.textContent = 'Enlace copiado';
    } catch (fallo) {
      if (/** @type {Error} */ (fallo).name === 'AbortError') return; // ha cerrado el menú sin compartir
      texto.textContent = 'No se ha podido copiar';
    }
    setTimeout(() => (texto.textContent = antes), 2500);
  });
}

for (const modal of document.querySelectorAll('dialog[open]')) {
  const dialogo = /** @type {HTMLDialogElement} */ (modal);
  dialogo.close();
  dialogo.showModal();
}

// Con teclado, al volver de un cambio el foco sigue en la carta de la que se salió, no al principio de la página
const SITIO = 'manager-sitio';
/** @type {{ ruta: string, y: number, estantes: [string, number][], carta: string } | null} */
const sitio = JSON.parse(sessionStorage.getItem(SITIO) ?? 'null');
sessionStorage.removeItem(SITIO);
const enfocarCarta = () => {
  if (!sitio?.carta) return;
  // Si ya no está (vendida), la primera de la página: mejor que perder el foco
  const carta = document.querySelector(`.carta[data-jugadora="${CSS.escape(sitio.carta)}"]`) ?? document.querySelector('.carta');
  /** @type {HTMLElement | null} */ (carta)?.focus({ preventScroll: true });
};

// Un modal que abre la URL (?ficha=…, ?editar=1): al cerrarlo se quita de la dirección, para que recargar
// no lo abra otra vez.
for (const dialogo of document.querySelectorAll('dialog[open]')) {
  dialogo.addEventListener('close', () => {
    if (/** @type {HTMLDialogElement} */ (dialogo).open) return; // el cierre de arriba, para abrirlo como modal
    enfocarCarta();
    const u = new URL(location.href);
    for (const x of ['ficha', 'editar', 'borrar', 'borrar-cuenta', 'filtrar', 'leyenda', 'unirse', 'codigo', 'abandonar', 'expulsar', 'renombrar']) u.searchParams.delete(x);
    history.replaceState(history.state, '', u);
  });
}

// Un nombre no admitido se dice una vez: cerrarlo con la × o con Escape vale como «Entendido»
document.querySelector('#avisos')?.addEventListener('close', (e) => {
  const dialogo = /** @type {HTMLDialogElement} */ (e.currentTarget);
  const formulario = dialogo.querySelector('form');
  if (dialogo.open || !formulario) return; // el cierre de arriba, para abrirlo como modal
  fetch(formulario.action, { method: 'POST', body: new URLSearchParams(/** @type {any} */ (new FormData(formulario))) }).catch(() => {}); // si falla, se vuelve a decir
});

// Fichar o vender desde una ficha, o barajar una plantilla, recarga la página: se vuelve al mismo sitio, con cada estante donde estaba.
/** @param {string} [carta] la que se accionó con el teclado @param {string} [boton] el `aria-label` del botón, si fue con el teclado */
const recordarSitio = (carta = '', boton = '') => {
  const estantes = [...document.querySelectorAll('.cartas--fila')].map((e) => [e.getAttribute('aria-label'), e.scrollLeft]);
  sessionStorage.setItem(SITIO, JSON.stringify({ ruta: location.pathname, y: scrollY, estantes, carta, boton }));
};
// La carta cuya ficha se abrió con el teclado (Firefox da detail 1 también a la tecla Intro): al volver, el foco va a ella
let conTeclado = sitio?.carta ?? '';
document.addEventListener('click', (e) => {
  const pulsado = /** @type {HTMLElement} */ (e.target);
  const carta = /** @type {HTMLElement | null} */ (pulsado.closest('a.carta'));
  if (carta) conTeclado = carta.matches(':focus-visible') ? carta.dataset.jugadora ?? '' : '';
});
document.addEventListener('submit', (e) => {
  const barajar = e.submitter?.matches('[data-sitio]') ? e.submitter : null;
  if (barajar || /** @type {HTMLElement} */ (e.target).closest('dialog')) recordarSitio(conTeclado, barajar?.matches(':focus-visible') ? barajar.getAttribute('aria-label') ?? '' : '');
});
// Plantilla recién elegida: si las cartas quedan por debajo de la pantalla (móvil), se baja hasta ellas para verlas entrar
const estreno = document.querySelector('.app__estreno');
if (estreno && estreno.getBoundingClientRect().top > innerHeight / 2) estreno.closest('section')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });

if (sitio) {
  const { ruta, y, estantes } = sitio;
  if (ruta === location.pathname) {
    for (const [nombre, x] of estantes) document.querySelector(`.cartas--fila[aria-label="${CSS.escape(nombre)}"]`)?.scrollTo({ left: x, behavior: 'instant' });
    scrollTo({ top: y, behavior: 'instant' });
    if (!document.querySelector('dialog[open]')) enfocarCarta();
    if (sitio.boton) /** @type {HTMLElement | null} */ (document.querySelector(`button[aria-label="${CSS.escape(sitio.boton)}"]`))?.focus({ preventScroll: true });
  }
}

// La tira de jornadas arranca en la que se está viendo (o en la próxima), no en la primera
const tira = document.querySelector('.app__tira-lista');
const vista = tira?.querySelector('[aria-current], .app__tira-semana--proxima');
if (tira && vista) tira.scrollLeft += vista.getBoundingClientRect().left - tira.getBoundingClientRect().left - (tira.clientWidth - vista.clientWidth) / 2;

const guia = /** @type {HTMLDialogElement | null} */ (document.querySelector('dialog[data-guia]'));
// Escape o el fondo cierran la guía: cuenta como «Saltar»
guia?.addEventListener('cancel', (e) => {
  e.preventDefault();
  /** @type {HTMLFormElement | null} */ (guia.querySelector('form[action$="/guia"]'))?.requestSubmit();
});
