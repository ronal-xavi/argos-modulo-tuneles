# Cambios

## 1.0.4

- La conexión abre una sesión interactiva en el bastión con el reenvío de puerto activo.
- Los túneles se agrupan en secciones que puedes elegir o crear en el editor.
- El selector de sección es un desplegable con el diseño de Argos (no la lista del sistema) y se maneja con el teclado: ↑↓, Inicio, Fin, Enter y Esc.

## 1.0.3

- Los perfiles se guardan en la carpeta de datos del módulo y se importan una sola vez desde el almacenamiento del WebView.
- Backend propio (sidecar en Rust) para leer y escribir `perfiles.json` con bloqueo y escritura atómica. Un perfil antiguo incompleto se importa con los campos que falten vacíos.

## 1.0.2

- Al conectar, la terminal muestra «Conectando a usuario@bastión…» con la ruta del túnel, en lugar de quedar en blanco mientras `ssh` intenta conectar.
- `ConnectTimeout=15`: si el bastión no responde (por ejemplo, una red que bloquea el puerto 22), el error aparece a los 15 segundos y no a los 75.

## 1.0.1

- Nuevo diseño con la identidad de Argos (tokens de color, tipografía y controles): cabecera con recuento, tarjetas por túnel con ruta y bastión, y estado vacío con acceso directo.
- Crear y editar un túnel se hace en un diálogo, con los errores dentro del propio diálogo. «Probar en Terminal» conecta sin guardar.

## 1.0.0

- Primera versión: perfiles SSH para reenviar un puerto local (`127.0.0.1`) a través de un bastión. Conectar abre una pestaña de Terminal con `ssh -NT -L …`; cerrarla desconecta.
- Autenticación con el agente SSH o con la ruta de una llave (se guarda la ruta, no el archivo).
- Requiere Argos Core 0.3.1.
