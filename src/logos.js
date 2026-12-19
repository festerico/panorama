// Logos completos (wordmarks) de los medios, si los tenés: guardá el archivo en public/logos/<identificador>.svg
// y sumá el identificador acá. Mientras no exista, se usa el ícono del sitio del medio y, si falla, las iniciales.
// El identificador es el nombre del medio en minúsculas, sin tildes y con guiones: "El País" -> "el-pais".
export const LOCAL_LOGOS = new Set([]);

export const logoSlug = name => String(name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
