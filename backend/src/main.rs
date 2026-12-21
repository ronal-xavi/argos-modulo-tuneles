use argos_sidecar::{Contexto, Error, Modulo};
use serde::{Deserialize, Serialize};
use std::fs::{self, OpenOptions};
use std::io;
use std::path::Path;

/// Los campos que falten (perfiles antiguos del WebView) quedan vacíos en lugar de
/// hacer fallar la importación entera.
#[derive(Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", default)]
struct Perfil {
    id: String,
    nombre: String,
    seccion: String,
    bastion: String,
    usuario: String,
    puerto_ssh: String,
    destino: String,
    remoto: String,
    local: String,
    llave: String,
}

#[derive(Deserialize)]
struct Carga {
    anteriores: Option<Vec<Perfil>>,
}

#[derive(Deserialize)]
struct Guardar {
    perfil: Perfil,
}

#[derive(Deserialize)]
struct Quitar {
    id: String,
}

#[derive(Default, Deserialize, Serialize)]
struct Registro {
    migrado: bool,
    perfiles: Vec<Perfil>,
}

fn actualizar(
    datos: &Path,
    cambiar: impl FnOnce(&mut Registro) -> bool,
) -> Result<Vec<Perfil>, Error> {
    let operar = || -> io::Result<_> {
        let lock = OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(false)
            .open(datos.join("perfiles.lock"))?;
        lock.lock()?;

        let ruta = datos.join("perfiles.json");
        let mut registro = match fs::File::open(&ruta) {
            Ok(archivo) => serde_json::from_reader(archivo)?,
            Err(e) if e.kind() == io::ErrorKind::NotFound => Registro::default(),
            Err(e) => return Err(e),
        };
        if cambiar(&mut registro) {
            let mut nuevo = tempfile::NamedTempFile::new_in(datos)?;
            serde_json::to_writer_pretty(nuevo.as_file_mut(), &registro)?;
            nuevo.as_file().sync_all()?;
            nuevo.persist(ruta).map_err(|e| e.error)?;
        }
        Ok(registro.perfiles)
    };
    operar().map_err(|e| {
        Error::new(
            "perfiles",
            format!("No se pudo acceder a los perfiles: {e}"),
        )
    })
}

fn cargar(ctx: &Contexto, p: Carga) -> Result<Vec<Perfil>, Error> {
    actualizar(ctx.datos(), |registro| {
        let Some(anteriores) = p.anteriores.filter(|_| !registro.migrado) else {
            return false;
        };
        for anterior in anteriores {
            if !registro
                .perfiles
                .iter()
                .any(|actual| actual.id == anterior.id)
            {
                registro.perfiles.push(anterior);
            }
        }
        registro.migrado = true;
        true
    })
}

fn guardar(ctx: &Contexto, p: Guardar) -> Result<Vec<Perfil>, Error> {
    actualizar(ctx.datos(), |registro| {
        let perfiles = &mut registro.perfiles;
        perfiles.retain(|perfil| perfil.id != p.perfil.id);
        perfiles.push(p.perfil);
        true
    })
}

fn quitar(ctx: &Contexto, p: Quitar) -> Result<Vec<Perfil>, Error> {
    actualizar(ctx.datos(), |registro| {
        let perfiles = &mut registro.perfiles;
        let cantidad = perfiles.len();
        perfiles.retain(|perfil| perfil.id != p.id);
        perfiles.len() != cantidad
    })
}

fn main() -> io::Result<()> {
    Modulo::new()
        .metodo("perfiles_cargar", cargar)
        .metodo("perfiles_guardar", guardar)
        .metodo("perfiles_quitar", quitar)
        .servir()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn perfil(id: &str) -> Perfil {
        Perfil {
            id: id.into(),
            nombre: format!("Túnel {id}"),
            ..Default::default()
        }
    }

    fn ids(perfiles: &[Perfil]) -> Vec<&str> {
        perfiles.iter().map(|p| p.id.as_str()).collect()
    }

    #[test]
    fn importa_los_anteriores_una_sola_vez() {
        let dir = tempfile::tempdir().unwrap();
        let importar = |anteriores: Vec<Perfil>| {
            actualizar(dir.path(), |r| {
                if r.migrado {
                    return false;
                }
                r.perfiles.extend(anteriores);
                r.migrado = true;
                true
            })
            .unwrap()
        };
        assert_eq!(ids(&importar(vec![perfil("a"), perfil("b")])), ["a", "b"]);
        assert_eq!(ids(&importar(vec![perfil("c")])), ["a", "b"]);
    }

    #[test]
    fn guarda_reemplaza_y_quita() {
        let dir = tempfile::tempdir().unwrap();
        let poner = |p: Perfil| {
            actualizar(dir.path(), |r| {
                r.perfiles.retain(|x| x.id != p.id);
                r.perfiles.push(p);
                true
            })
            .unwrap()
        };
        poner(perfil("a"));
        poner(perfil("b"));
        let mut editado = perfil("a");
        editado.nombre = "Editado".into();
        let lista = poner(editado);
        assert_eq!(ids(&lista), ["b", "a"]);
        assert_eq!(lista[1].nombre, "Editado");
        let lista = actualizar(dir.path(), |r| {
            r.perfiles.retain(|x| x.id != "b");
            true
        })
        .unwrap();
        assert_eq!(ids(&lista), ["a"]);
        assert!(dir.path().join("perfiles.json").is_file());
    }

    #[test]
    fn un_perfil_antiguo_incompleto_se_importa() {
        let carga: Carga =
            serde_json::from_str(r#"{"anteriores":[{"id":"x","nombre":"Viejo"}]}"#).unwrap();
        let anteriores = carga.anteriores.unwrap();
        assert_eq!(anteriores[0].id, "x");
        assert_eq!(anteriores[0].llave, "");
    }
}
