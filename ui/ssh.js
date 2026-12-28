const equipo = /^[a-zA-Z0-9][a-zA-Z0-9.-]*$/;
const usuario = /^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/;

function puerto(valor) {
  const numero = Number(valor);
  if (!Number.isInteger(numero) || numero < 1 || numero > 65535) {
    throw new Error('Los puertos deben estar entre 1 y 65535.');
  }
  return String(numero);
}

function citar(texto) {
  return "'" + texto.replaceAll("'", "'\\''") + "'";
}

export function comandoSsh(perfil) {
  if (!usuario.test(perfil.usuario) || !equipo.test(perfil.bastion) || !equipo.test(perfil.destino)) {
    throw new Error('Revisa el usuario y los nombres de los servidores. Usa DNS o IPv4.');
  }
  if (perfil.llave && !perfil.llave.startsWith('/') && !perfil.llave.startsWith('~/')) {
    throw new Error('Usa una ruta absoluta o una ruta que empiece por ~/ para la llave.');
  }
  // OpenSSH ejecuta este comando local tras autenticar y preparar el reenvío.
  // OSC 777 se consume en xterm sin imprimir texto en la consola.
  const args = [
    '-o', 'PermitLocalCommand=yes', '-o', "LocalCommand=printf '\\033]777;argos-lista\\007'",
    '-tt', '-o', 'ExitOnForwardFailure=yes', '-o', 'ServerAliveInterval=30', '-o', 'ConnectTimeout=15',
  ];
  if (perfil.llave) args.push('-i', perfil.llave);
  args.push(
    '-p', puerto(perfil.puertoSsh),
    '-L', `127.0.0.1:${puerto(perfil.local)}:${perfil.destino}:${puerto(perfil.remoto)}`,
    `${perfil.usuario}@${perfil.bastion}`,
  );
  const aviso =
    `Conectando a ${perfil.usuario}@${perfil.bastion}:${puerto(perfil.puertoSsh)}… ` +
    `(localhost:${puerto(perfil.local)} → ${perfil.destino}:${puerto(perfil.remoto)}). ` +
    'Cierra la sesión SSH para desconectar el túnel.';
  return `printf '%s\\n' ${citar(aviso)}; exec /usr/bin/ssh ` + args.map(citar).join(' ');
}
