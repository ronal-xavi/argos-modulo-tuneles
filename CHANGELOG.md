# Cambios

## 1.0.1

- Nuevo diseño con la identidad de Argos (tokens de color, tipografía y controles): cabecera con recuento, tarjetas por túnel con ruta y bastión, y estado vacío con acceso directo.
- Crear y editar un túnel se hace en un diálogo, con los errores dentro del propio diálogo. «Probar en Terminal» conecta sin guardar.

## 1.0.0

- Primera versión: perfiles SSH para reenviar un puerto local (`127.0.0.1`) a través de un bastión. Conectar abre una pestaña de Terminal con `ssh -NT -L …`; cerrarla desconecta.
- Autenticación con el agente SSH o con la ruta de una llave (se guarda la ruta, no el archivo).
- Requiere Argos Core 0.3.1.
