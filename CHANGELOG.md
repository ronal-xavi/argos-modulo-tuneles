# Cambios

## 1.0.0

- Primera versión: perfiles SSH para reenviar un puerto local (`127.0.0.1`) a través de un bastión. Conectar abre una pestaña de Terminal con `ssh -NT -L …`; cerrarla desconecta.
- Autenticación con el agente SSH o con la ruta de una llave (se guarda la ruta, no el archivo).
- Requiere Argos Core 0.3.1.
