# Focux

App de estudio y práctica para Saber 11. [Abrir la versión pública](https://jd-pr0jects.github.io/focux/).

## Desarrollo local

Con Node.js 24.14 o posterior, ejecuta npm ci y npm run dev desde la raíz. Astro indica la URL local bajo /focux/. Usa npm run build para compilar y npm run preview para revisar la salida de dist/.

| Carpeta | Contenido |
| --- | --- |
| src/pages | Páginas de Astro |
| src/styles | Estilos globales y utilidades de Tailwind |
| src/scripts | JavaScript del navegador |
| src/data | Lectura del banco de preguntas mediante SQLite |
| database | Esquema SQL y datos versionados |
| scripts | Comandos de mantenimiento |

Astro consulta SQLite al compilar y publica una copia de solo lectura del banco dentro de la página. Cada usuario conserva su avance en el almacenamiento de su navegador. Para crear una copia editable del banco en formato SQLite, ejecuta npm run db:export. El archivo resultante es database/focux.sqlite. Los cambios que deban publicarse deben estar en database/questions.sql.

## Publicación

Después de compilar, publica dist/index.html como index.html en main y copia dist/assets/ al directorio assets/ de main. Incluye también los cambios al código fuente. Comprueba la publicación en Pages y sigue AGENTS.md para etiquetar el commit y documentar el release.
