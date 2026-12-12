// domain/catalogos-editoriales.ts
const CODIGOS_IDIOMA = ["es", "en", "fr", "pt", "de", "it", "ja", "zh", "ru", "ar"];

const displayNames = new Intl.DisplayNames(["es"], { type: "language" });

export const IDIOMAS_DISPONIBLES = CODIGOS_IDIOMA.map((code) => {
  const nombre = displayNames.of(code) ?? code;
  return {
    codigo: code,
    etiqueta: nombre.charAt(0).toUpperCase() + nombre.slice(1), // Ej. "Español", "Inglés"
  };
});

export const CATEGORIAS_OBRA = [
  "Fantasía",
  "Ciencia Ficción",
  "Romance",
  "Misterio / Thriller",
  "Terror / Horror",
  "Novela Histórica",
  "Aventura",
  "Drama",
  "Policial / Negra",
  "Distopía",
  "Realismo Mágico",
  "Ficción Contemporánea",
  "Comedia / Sátira",
  "Poesía",
  "Teatro / Dramaturgia",
  "Ensayo",
  "Biografía / Memorias",
  "Crónica / Periodismo",
  "Infantil y Juvenil",
  "Autoayuda / Desarrollo Personal",
] as const;
