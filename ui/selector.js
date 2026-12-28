// Desplegable con el diseño de Argos (como ar-selector de Core), sin la lista del sistema.
// Teclado: ↑↓ Inicio Fin para moverse, Enter o Espacio para elegir, Esc o Tab para cerrar.

const chevron =
  '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>';
const check =
  '<svg class="check" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>';

let contador = 0;

/**
 * Convierte `anfitrion` en un desplegable. Devuelve un objeto con `value`, `opciones(lista)`
 * y `onchange`, parecido a un `<select>`. `lista` es `[{ valor, texto }]`.
 */
export function crearSelector(anfitrion, { etiquetadoPor } = {}) {
  const id = `selector-${++contador}`;
  anfitrion.classList.add('selector');
  anfitrion.innerHTML = `
    <button type="button" class="disparador" aria-haspopup="listbox" aria-expanded="false"
      aria-controls="${id}">
      <span class="texto"></span>${chevron}
    </button>
    <div class="pop" id="${id}" role="listbox" tabindex="-1" hidden></div>`;
  const disparador = anfitrion.querySelector('.disparador');
  const texto = anfitrion.querySelector('.texto');
  const pop = anfitrion.querySelector('.pop');
  if (etiquetadoPor) {
    disparador.setAttribute('aria-labelledby', `${etiquetadoPor} ${id}-valor`);
    pop.setAttribute('aria-labelledby', etiquetadoPor);
  }
  texto.id = `${id}-valor`;

  let lista = [];
  let valor = '';
  let activa = -1;
  const api = { onchange: null };

  const marcarActiva = (i, desplazar = false) => {
    pop.children[activa]?.classList.remove('activa');
    activa = i;
    const fila = pop.children[activa];
    if (fila) {
      fila.classList.add('activa');
      pop.setAttribute('aria-activedescendant', fila.id);
      if (desplazar) fila.scrollIntoView({ block: 'nearest' });
    } else {
      pop.removeAttribute('aria-activedescendant');
    }
  };

  const pintar = () => {
    texto.textContent = lista.find((o) => o.valor === valor)?.texto ?? '';
    pop.replaceChildren(
      ...lista.map((opcion, i) => {
        const fila = document.createElement('div');
        fila.setAttribute('role', 'option');
        fila.id = `${id}-${i}`;
        fila.className = 'opcion';
        fila.setAttribute('aria-selected', String(opcion.valor === valor));
        fila.innerHTML = check;
        const etiqueta = document.createElement('span');
        etiqueta.textContent = opcion.texto;
        fila.append(etiqueta);
        fila.onpointerenter = () => marcarActiva(i);
        fila.onclick = () => elegir(i);
        return fila;
      }),
    );
    marcarActiva(activa);
  };

  const mover = (i) => {
    if (!lista.length) return;
    marcarActiva((i + lista.length) % lista.length, true);
  };

  const abierto = () => !pop.hidden;

  const cerrar = (devolverFoco = true) => {
    if (!abierto()) return;
    pop.hidden = true;
    disparador.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', fuera, true);
    if (devolverFoco) disparador.focus();
  };

  const abrir = () => {
    if (abierto() || !lista.length) return;
    // Abre hacia el lado con espacio para la lista.
    const caja = disparador.getBoundingClientRect();
    const margen = 8;
    const separacion = 4;
    const abajo = window.innerHeight - caja.bottom - margen - separacion;
    const arriba = caja.top - margen - separacion;
    pop.style.left = `${caja.left}px`;
    pop.style.width = `${caja.width}px`;
    pop.style.maxHeight = '';
    pop.hidden = false;
    const abreAbajo = pop.offsetHeight <= abajo || abajo >= arriba;
    pop.style.maxHeight = `${Math.max(0, Math.min(240, abreAbajo ? abajo : arriba))}px`;
    pop.style.top = abreAbajo ? `${caja.bottom + separacion}px` : '';
    pop.style.bottom = abreAbajo ? '' : `${window.innerHeight - caja.top + separacion}px`;
    disparador.setAttribute('aria-expanded', 'true');
    pop.focus({ preventScroll: true });
    marcarActiva(Math.max(0, lista.findIndex((o) => o.valor === valor)), true);
    document.addEventListener('pointerdown', fuera, true);
  };

  const elegir = (i) => {
    const opcion = lista[i];
    if (!opcion) return;
    const cambio = opcion.valor !== valor;
    valor = opcion.valor;
    cerrar();
    pintar();
    if (cambio) api.onchange?.();
  };

  function fuera(evento) {
    if (!evento.composedPath().includes(anfitrion)) cerrar(false);
  }

  disparador.onclick = () => (abierto() ? cerrar() : abrir());
  disparador.onkeydown = (evento) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(evento.key)) {
      evento.preventDefault();
      abrir();
    }
  };
  pop.onkeydown = (evento) => {
    const acciones = {
      ArrowDown: () => mover(activa + 1),
      ArrowUp: () => mover(activa - 1),
      Home: () => mover(0),
      End: () => mover(lista.length - 1),
      Enter: () => elegir(activa),
      ' ': () => elegir(activa),
      // Esc cierra la lista, no el diálogo que la contiene.
      Escape: () => cerrar(),
      Tab: () => cerrar(),
    };
    const accion = acciones[evento.key];
    if (!accion) return;
    if (evento.key !== 'Tab') evento.preventDefault();
    evento.stopPropagation();
    accion();
  };

  Object.defineProperty(api, 'value', {
    get: () => valor,
    set: (nuevo) => {
      valor = lista.some((o) => o.valor === nuevo) ? nuevo : (lista[0]?.valor ?? '');
      pintar();
    },
  });
  api.opciones = (nuevas) => {
    lista = nuevas;
    if (!lista.some((o) => o.valor === valor)) valor = lista[0]?.valor ?? '';
    pintar();
  };
  api.enfocar = () => disparador.focus();
  api.cerrar = () => cerrar(false);
  return api;
}
