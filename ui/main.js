import { iniciar, observar, sesionDe } from './sesiones.js';
import { crearSelector } from './selector.js';
import { comandoSsh } from './ssh.js';

const icono = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19v-7a8 8 0 0 1 16 0v7M2 19h20M8 19v-7a4 4 0 0 1 8 0v7M10 14h4m-2-2 2 2-2 2"/></svg>';
const almacenamiento = 'argos.tuneles.perfiles.v1';
const campos = [
  ['nombre', 'Nombre', 'text'],
  ['bastion', 'Bastión SSH', 'text'],
  ['usuario', 'Usuario SSH', 'text'],
  ['puertoSsh', 'Puerto SSH', 'number', '22'],
  ['destino', 'Servidor de destino', 'text'],
  ['remoto', 'Puerto de destino', 'number'],
  ['local', 'Puerto local', 'number'],
  ['llave', 'Ruta de la llave (opcional)', 'text'],
];

class ArgosTuneles extends HTMLElement {
  disconnectedCallback() { this.dejar?.(); }
  connectedCallback() {
    const vista = this.shadowRoot ?? this.attachShadow({ mode: 'open' });
    vista.innerHTML = `
      <link rel="stylesheet" href="${new URL('./tuneles.css', import.meta.url)}">
      <section class="tuneles" aria-label="Túneles">
        <header class="cabecera">
          <span class="marca">${icono} <strong>Túneles</strong></span>
          <span class="recuento"></span>
          <button class="primario nuevo" type="button">＋ Nuevo túnel</button>
        </header>
        <div class="cuerpo">
          <div class="vacio">
            ${icono}
            <h2>Sin túneles</h2>
            <p>Agrega un bastión y un destino para abrir tu primer túnel SSH.</p>
            <button class="primario nuevo" type="button">Agregar túnel</button>
          </div>
          <div class="grupos" aria-label="Túneles guardados"></div>
          <p class="estado" role="status"></p>
        </div>
        <dialog aria-labelledby="titulo-editor">
          <form>
            <header class="editor-cabecera">
              <h2 id="titulo-editor"></h2>
              <button class="cerrar" type="button" aria-label="Cerrar">×</button>
            </header>
            <div class="campos"></div>
            <div class="clasificacion">
              <div class="campo-selector">
                <span id="etiqueta-seccion">Sección</span>
                <div id="seccion"></div>
              </div>
              <label id="nombre-seccion" hidden>Nombre de la sección
                <input id="seccion-nueva" maxlength="80">
              </label>
            </div>
            <p class="estado error" role="alert"></p>
            <footer class="acciones">
              <button class="cancelar" type="button">Cancelar</button>
              <button type="submit" value="conectar">Probar en Terminal</button>
              <button class="primario" type="submit" value="guardar">Guardar túnel</button>
            </footer>
          </form>
        </dialog>
      </section>`;
    const form = vista.querySelector('form');
    const dialogo = vista.querySelector('dialog');
    const estado = vista.querySelector('[role=status]');
    const errorEditor = vista.querySelector('[role=alert]');
    const gruposVista = vista.querySelector('.grupos');
    const selectSeccion = crearSelector(vista.querySelector('#seccion'), {
      etiquetadoPor: 'etiqueta-seccion',
    });
    const nuevaSeccion = vista.querySelector('#seccion-nueva');
    const activarNueva = () => {
      const nueva = selectSeccion.value === 'nueva';
      nuevaSeccion.parentElement.hidden = !nueva;
      nuevaSeccion.required = nueva;
    };
    selectSeccion.onchange = () => {
      activarNueva();
      if (selectSeccion.value === 'nueva') nuevaSeccion.focus();
    };
    dialogo.addEventListener('close', () => selectSeccion.cerrar());
    let editando = null;
    let perfiles = [];
    for (const [nombre, texto, tipo, inicial] of campos) {
      const etiqueta = document.createElement('label');
      const campo = document.createElement('input');
      etiqueta.textContent = texto;
      campo.name = nombre;
      campo.type = tipo;
      campo.defaultValue = inicial ?? '';
      campo.required = nombre !== 'llave';
      if (tipo === 'number') {
        campo.min = '1';
        campo.max = '65535';
      }
      etiqueta.append(campo);
      vista.querySelector('.campos').append(etiqueta);
    }

    const claveSeccion = (nombre) => (nombre ?? '').trim().toLocaleLowerCase('es');
    const secciones = () => {
      const nombres = new Map();
      for (const perfil of perfiles) {
        const clave = claveSeccion(perfil.seccion);
        if (clave && !nombres.has(clave)) nombres.set(clave, perfil.seccion.trim());
      }
      return nombres;
    };

    const abrirEditor = (perfil) => {
      form.reset();
      editando = perfil?.id ?? null;
      errorEditor.textContent = '';
      const opciones = [...secciones()].sort(([, a], [, b]) => a.localeCompare(b, 'es'));
      selectSeccion.opciones([
        { valor: '', texto: 'Sin sección' },
        ...opciones.map(([clave, nombre]) => ({ valor: `existente:${clave}`, texto: nombre })),
        { valor: 'nueva', texto: 'Crear nueva sección…' },
      ]);
      const clave = claveSeccion(perfil?.seccion);
      selectSeccion.value = clave ? `existente:${clave}` : '';
      activarNueva();
      vista.querySelector('#titulo-editor').textContent = perfil ? 'Editar túnel' : 'Nuevo túnel';
      if (perfil) {
        for (const [campo] of campos) form.elements.namedItem(campo).value = perfil[campo] ?? '';
      }
      dialogo.showModal();
      form.elements.namedItem('nombre').focus();
    };
    for (const boton of vista.querySelectorAll('.nuevo')) boton.onclick = () => abrirEditor();
    for (const boton of vista.querySelectorAll('.cancelar, .cerrar')) {
      boton.onclick = () => dialogo.close();
    }

    const conectar = async (perfil) => {
      estado.textContent = '';
      await iniciar(this.argos.terminal, perfil);
    };
    const ejecutar = async (accion) => {
      errorEditor.textContent = '';
      try {
        await accion();
      } catch (error) {
        const salida = dialogo.open ? errorEditor : estado;
        salida.textContent = error?.mensaje ?? error?.message ?? String(error);
      }
    };
    const mostrar = () => {
      gruposVista.replaceChildren();
      vista.querySelector('.vacio').hidden = perfiles.length > 0;
      vista.querySelector('.recuento').textContent = perfiles.length
        ? `${perfiles.length} ${perfiles.length === 1 ? 'túnel' : 'túneles'}`
        : '';
      const grupos = new Map();
      const nombres = secciones();
      for (const perfil of perfiles) {
        const clave = claveSeccion(perfil.seccion);
        if (!grupos.has(clave)) grupos.set(clave, []);
        grupos.get(clave).push(perfil);
      }
      const orden = [...grupos.keys()].sort((a, b) =>
        a && b ? nombres.get(a).localeCompare(nombres.get(b), 'es') : Number(!a) - Number(!b),
      );
      for (const clave of orden) {
        const bloque = document.createElement('section');
        bloque.className = 'grupo';
        const encabezado = document.createElement('h2');
        encabezado.textContent = nombres.get(clave) ?? 'Sin sección';
        const lista = document.createElement('ul');
        bloque.append(encabezado, lista);
        gruposVista.append(bloque);
        for (const perfil of grupos.get(clave)) {
          const fila = document.createElement('li');
          const nombrePerfil = document.createElement('strong');
          nombrePerfil.textContent = perfil.nombre;
          const ruta = document.createElement('p');
          ruta.className = 'ruta';
          ruta.textContent = `localhost:${perfil.local} → ${perfil.destino}:${perfil.remoto}`;
          const bastion = document.createElement('p');
          bastion.className = 'bastion';
          bastion.textContent = `${perfil.usuario}@${perfil.bastion}:${perfil.puertoSsh}`;
          const acciones = document.createElement('footer');
          acciones.className = 'acciones';
          const sesion = sesionDe(perfil.id);
          const cabecera = document.createElement('div');
          cabecera.className = 'perfil-cabecera';
          cabecera.append(nombrePerfil);
          if (sesion) {
            const indicador = document.createElement('span');
            indicador.className = 'indicador';
            indicador.textContent = sesion.texto;
            indicador.setAttribute('role', 'status');
            fila.dataset.estado = sesion.estado ?? 'abriendo';
            cabecera.append(indicador);
          }
          fila.append(cabecera, ruta, bastion, acciones);
          const opciones = sesion?.activa ? [
            ['Ver terminal', () => sesion.control?.mostrar()],
            ['Desconectar', () => sesion.control?.cerrar()],
          ] : [
            ['Conectar', () => conectar(perfil)],
            ['Editar', () => abrirEditor(perfil)],
            ['Eliminar', async () => {
              if (await this.argos.avisos.confirmar(`¿Eliminar el perfil «${perfil.nombre}»?`)) {
                perfiles = await this.argos.invocar('perfiles_quitar', { id: perfil.id });
                sesion?.control?.cerrar();
                mostrar();
                if (editando === perfil.id) form.reset();
                estado.textContent = 'Perfil eliminado.';
              }
            }],
          ];
          for (const [nombre, accion] of opciones) {
            const boton = document.createElement('button');
            boton.type = 'button';
            boton.textContent = nombre;
            boton.onclick = () => void ejecutar(accion);
            if (nombre === 'Conectar' || nombre === 'Ver terminal') boton.className = 'primario';
            if (sesion?.activa && !sesion.control) boton.disabled = true;
            acciones.append(boton);
          }
          lista.append(fila);
        }
      }
    };
    form.onreset = () => { editando = null; };
    form.onsubmit = (evento) => {
      evento.preventDefault();
      void ejecutar(async () => {
        const perfil = Object.fromEntries([...new FormData(form)].map(([clave, valor]) => [clave, valor.trim()]));
        if (!perfil.nombre) throw new Error('Escribe un nombre para el perfil.');
        if (evento.submitter?.value === 'conectar') {
          await conectar(perfil);
          dialogo.close();
          return;
        }
        comandoSsh(perfil);
        perfil.id = editando ?? crypto.randomUUID();
        await carga;
        const seleccion = selectSeccion.value;
        if (seleccion === 'nueva') {
          const nombre = nuevaSeccion.value.trim();
          if (!nombre) throw new Error('Escribe un nombre para la sección.');
          perfil.seccion = secciones().get(claveSeccion(nombre)) ?? nombre;
        } else {
          perfil.seccion = secciones().get(seleccion.slice('existente:'.length)) ?? '';
        }
        perfiles = await this.argos.invocar('perfiles_guardar', { perfil });
        mostrar();
        dialogo.close();
        estado.textContent = 'Perfil guardado.';
      });
    };
    const cargar = async () => {
      let anteriores = null;
      let origen = null;
      try {
        origen = localStorage.getItem(almacenamiento);
        if (origen !== null) {
          const datos = JSON.parse(origen);
          if (!Array.isArray(datos)) throw new Error('Se esperaba una lista de perfiles');
          anteriores = datos;
        }
      } catch {
        estado.textContent = 'No se pudieron leer los perfiles guardados anteriormente.';
      }
      perfiles = await this.argos.invocar('perfiles_cargar', { anteriores });
      mostrar();
      if (anteriores !== null && localStorage.getItem(almacenamiento) === origen) {
        localStorage.removeItem(almacenamiento);
      }
    };
    this.dejar = observar(mostrar);
    const carga = cargar();
    void ejecutar(() => carga);
  }
}

customElements.define('argos-tuneles', ArgosTuneles);
