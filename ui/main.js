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
          <ul aria-label="Túneles guardados"></ul>
          <p class="estado" role="status"></p>
        </div>
        <dialog aria-labelledby="titulo-editor">
          <form>
            <header class="editor-cabecera">
              <h2 id="titulo-editor"></h2>
              <button class="cerrar" type="button" aria-label="Cerrar">×</button>
            </header>
            <div class="campos"></div>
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
    const lista = vista.querySelector('ul');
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

    const abrirEditor = (perfil) => {
      form.reset();
      editando = perfil?.id ?? null;
      errorEditor.textContent = '';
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
      await this.argos.terminal.abrir({ comando: comandoSsh(perfil) });
      estado.textContent = 'Comprueba el resultado de la conexión en Terminal.';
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
      lista.replaceChildren();
      vista.querySelector('.vacio').hidden = perfiles.length > 0;
      vista.querySelector('.recuento').textContent = perfiles.length
        ? `${perfiles.length} ${perfiles.length === 1 ? 'túnel' : 'túneles'}`
        : '';
      for (const perfil of perfiles) {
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
        fila.append(nombrePerfil, ruta, bastion, acciones);
        for (const [nombre, accion] of [
          ['Conectar', () => conectar(perfil)],
          ['Editar', () => abrirEditor(perfil)],
          ['Eliminar', async () => {
            if (await this.argos.avisos.confirmar(`¿Eliminar el perfil «${perfil.nombre}»?`)) {
              perfiles = await this.argos.invocar('perfiles_quitar', { id: perfil.id });
              mostrar();
              if (editando === perfil.id) form.reset();
              estado.textContent = 'Perfil eliminado.';
            }
          }],
        ]) {
          const boton = document.createElement('button');
          boton.type = 'button';
          boton.textContent = nombre;
          boton.onclick = () => void ejecutar(accion);
          if (nombre === 'Conectar') boton.className = 'primario';
          acciones.append(boton);
        }
        lista.append(fila);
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
    const carga = cargar();
    void ejecutar(() => carga);
  }
}

customElements.define('argos-tuneles', ArgosTuneles);
