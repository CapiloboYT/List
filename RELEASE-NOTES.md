# AnimeList v1.3.0 — Explorar y navegación

Primera parte de la nueva actualización de AnimeList.

- Explorar en la barra inferior. La cabecera superior conserva Biblioteca y Organizar; Buscar de AniList y Estrenos se trasladan a Explorar.
- Categorías encima del buscador: En emisión, Calendario, Animes, Películas y Estrenos.
- En emisión y catálogo con portadas reales, fichas, sinopsis y carga por páginas de 24 resultados.
- Filtros combinables: TV (incluye TV corta), película, OVA, especial y ONA; estado En emisión, Finalizado y Pausado; año de inicio y varios géneros. El estado de emisión es distinto al estado personal Pendiente/Viendo/etc.
- Orden por relevancia/popularidad, más recientes, más antiguos, nombre A–Z/Z–A y más/menos capítulos. Nombre ordena según el título romaji de AniList.
- Al cambiar de categoría se limpian los filtros incompatibles de tipo/estado. Aplicar un tipo o estado que contradice la categoría cambia a la categoría correspondiente.
- Calendario de emisiones reales de AniList por día, con episodio y hora local del teléfono. Su catálogo puede cambiar y las fechas pasadas pueden estar incompletas.
- Estrenos contiene el calendario personal de próximas temporadas guardado previamente. No se pierde ninguna fecha ni aviso.
- Búsquedas recientes separadas para AniList y biblioteca: hasta diez, persistentes, sin duplicados, con repetición, eliminación individual y borrado completo. Se guardan al buscar; la biblioteca también recuerda el término al abrir un resultado.
- Biblioteca con vista vertical o carrusel horizontal en bucle. Se cambia desde Organizar, Interfaz o el control de la biblioteca. La preferencia queda guardada.
- Explorar permite cuadrícula vertical o carrusel horizontal en bucle. El bucle recorre los resultados cargados; Cargar más amplía la colección. No duplica series en la biblioteca.
- Las fichas de biblioteca permiten desplazarse a la anterior/siguiente deslizando horizontalmente o usando flechas; el contenido sigue desplazándose verticalmente. Se usa el orden y filtros actuales cuando la ficha pertenece a ellos; si no, toda la biblioteca.
- El catálogo conserva categoría, resultados y filtros al cambiar entre Inicio y Explorar durante la sesión.
- Corrección verificada contra AniList: se omiten los filtros opcionales vacíos en lugar de enviarlos como null, que causaba un error del servidor.

## Descarga

Descarga AnimeList-Android.apk de esta publicación e instálalo encima de la anterior. Exporta antes una copia JSON. No necesita Expo Go ni credenciales de GitHub. El ZIP de código fuente incluye el proyecto y las pruebas; SHA256SUMS.txt permite comprobar los archivos descargados.

## Validación y límites

Las pruebas comprueban filtros, paginación, respuestas tardías, reintentos, búsquedas recientes, bucles y composición de pantallas. Los gestos y la apariencia final deben probarse en un móvil físico. Las fechas del calendario externo dependen de AniList y no activan por sí solas recordatorios personales.
