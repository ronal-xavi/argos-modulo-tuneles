import { comandoSsh } from './ssh.js';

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
      <style>
        :host { display:block; overflow:auto; height:100%; color:inherit; font:inherit }
        section { max-width:56rem; margin:auto; padding:1.5rem; }
        h2 { margin-top:0 }
        form, ul { border:1px solid color-mix(in srgb,currentColor 20%,transparent); border-radius:.65rem; padding:1rem }
        .campos { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr)); gap:1rem }
        label { display:grid; gap:.35rem }
        button, input { font:inherit; color:inherit; border:1px solid color-mix(in srgb,currentColor 30%,transparent);
          background:transparent; border-radius:.35rem; padding:.5rem }
        button { cursor:pointer }
        button:hover, input:focus { background:color-mix(in srgb,currentColor 10%,transparent) }
        .acciones { display:flex; flex-wrap:wrap; gap:.5rem; margin-top:1rem }
        li { display:flex; flex-wrap:wrap; align-items:center; gap:.5rem; padding:.45rem 0 }
        li span { flex:1 1 15rem; overflow-wrap:anywhere }
        ul:empty { display:none }
      </style>
      <section>
        <h2>Túneles</h2>
        <p>Reenvía un puerto de este equipo mediante SSH. Para desconectar, cierra la pestaña del túnel en Terminal.</p>
        <ul aria-label="Perfiles guardados"></ul>
        <form>
          <div class="campos"></div>
          <div class="acciones">
            <button type="submit" value="conectar">Conectar</button>
            <button type="submit" value="guardar">Guardar perfil</button>
            <button type="reset">Nuevo perfil</button>
          </div>
        </form>
        <p role="status"></p>
      </section>`;
    const form = vista.querySelector('form');
    const estado = vista.querySelector('[role=status]');
    const lista = vista.querySelector('ul');
    let editando = null;
    let perfiles = [];
    try {
      const datos = JSON.parse(localStorage.getItem(almacenamiento) ?? '[]');
      if (Array.isArray(datos)) perfiles = datos.filter((p) => typeof p?.id === 'string');
    } catch {
      estado.textContent = 'No se pudieron leer los perfiles guardados.';
    }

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

    const guardar = (nuevos) => {
      localStorage.setItem(almacenamiento, JSON.stringify(nuevos));
      perfiles = nuevos;
      mostrar();
    };
    const conectar = async (perfil) => {
      await this.argos.terminal.abrir({ comando: comandoSsh(perfil) });
      estado.textContent = 'Comprueba el resultado de la conexión en Terminal.';
    };
    const ejecutar = async (accion) => {
      try {
        await accion();
      } catch (error) {
        estado.textContent = error?.mensaje ?? error?.message ?? String(error);
      }
    };
    const mostrar = () => {
      lista.replaceChildren();
      for (const perfil of perfiles) {
        const fila = document.createElement('li');
        const texto = document.createElement('span');
        texto.textContent = `${perfil.nombre} · localhost:${perfil.local} → ${perfil.destino}:${perfil.remoto}`;
        fila.append(texto);
        for (const [nombre, accion] of [
          ['Conectar', () => conectar(perfil)],
          ['Editar', () => {
            editando = perfil.id;
            for (const [campo] of campos) form.elements.namedItem(campo).value = perfil[campo] ?? '';
            form.elements.namedItem('nombre').focus();
          }],
          ['Eliminar', async () => {
            if (await this.argos.avisos.confirmar(`¿Eliminar el perfil «${perfil.nombre}»?`)) {
              guardar(perfiles.filter((p) => p.id !== perfil.id));
              if (editando === perfil.id) form.reset();
              estado.textContent = 'Perfil eliminado.';
            }
          }],
        ]) {
          const boton = document.createElement('button');
          boton.type = 'button';
          boton.textContent = nombre;
          boton.onclick = () => void ejecutar(accion);
          fila.append(boton);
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
        if (evento.submitter?.value !== 'guardar') return conectar(perfil);
        comandoSsh(perfil);
        perfil.id = editando ?? crypto.randomUUID();
        guardar([...perfiles.filter((p) => p.id !== perfil.id), perfil]);
        editando = perfil.id;
        estado.textContent = 'Perfil guardado.';
      });
    };
    mostrar();
  }
}

customElements.define('argos-tuneles', ArgosTuneles);
