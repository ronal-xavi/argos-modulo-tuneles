# Túneles para Argos Core

Crea perfiles de reenvío SSH local mediante un bastión. El puerto escucha en
`127.0.0.1`. La terminal muestra la confirmación de la huella del servidor,
las solicitudes de SSH y los errores. Cierra la pestaña de terminal para
desconectar. Puedes autenticarte con el agente SSH o indicar la ruta de una
llave. Los perfiles guardan la ruta, sin copiar el archivo de la llave.

Requiere Argos Core 0.3.1 o posterior (`argos.terminal.abrir` con comando). Los perfiles se guardan en `~/.argos-core/datos/argos.tuneles/perfiles.json`. Al abrir esta versión, Argos importa los perfiles del WebView y elimina la copia anterior después de confirmar la escritura.

## Empaquetar

Desde la raíz del workspace, con las dependencias del SDK instaladas:

```sh
node argos-sdk/cli/argos.mjs validar argos-modulo-tuneles
cargo build --release --manifest-path argos-modulo-tuneles/backend/Cargo.toml
node argos-sdk/cli/argos.mjs empaquetar argos-modulo-tuneles --ui argos-modulo-tuneles/ui
```

Con un paquete firmado por el editor de confianza, usa **Extensiones →
Instalar desde archivo**. Para generar un artefacto de desarrollo sin firma,
agrega `--sin-firma` al comando de empaquetado.
