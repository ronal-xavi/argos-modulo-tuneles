import { comandoSsh } from './ssh.js';

// La terminal sigue viva aunque Core desmonte la vista del módulo.
const sesiones = new Map();
const vistas = new Set();
const actualizar = () => vistas.forEach(repintar => repintar());
export function observar(repintar) {
  vistas.add(repintar);
  return () => vistas.delete(repintar);
}

export function sesionDe(id) {
  return sesiones.get(id);
}

export async function iniciar(terminal, perfil) {
  const comando = comandoSsh(perfil);
  const id = perfil.id;
  if (!id) return terminal.abrir({ titulo: perfil.nombre, comando });
  const previa = sesiones.get(id);
  if (previa?.activa) return previa.control?.mostrar();
  const nueva = { texto: 'Conectando…', activa: true };
  sesiones.set(id, nueva);
  previa?.control?.cerrar();
  actualizar();
  try {
    await terminal.abrir({
      titulo: perfil.nombre,
      comando,
      alEstado(estado, control) {
        if (sesiones.get(id) !== nueva) return;
        if (estado === 'cerrada') {
          sesiones.delete(id);
        } else {
          nueva.control = control;
          nueva.activa = estado === 'abriendo' || estado === 'lista';
          nueva.texto = {
            abriendo: 'Conectando…',
            lista: 'Conectado',
            fallida: 'Error de conexión',
            terminada: 'Desconectado',
          }[estado];
          nueva.estado = estado;
        }
        actualizar();
      },
    });
  } catch (error) {
    if (sesiones.get(id) === nueva) sesiones.delete(id);
    actualizar();
    throw error;
  }
}
