# AnimeList v1.4.0 — Biblioteca por filas

- Inicio se rehace como una lista vertical de filas independientes: Continuar viendo, Para ver, Viendo actualmente, Favoritas, listas personales, Completadas/Abandonadas y géneros. Solo aparecen las filas con contenido y se respetan los filtros de Organizar.
- Cada fila tiene su propio desplazamiento horizontal, sin bucle ni duplicación de datos. Se conserva su posición durante la sesión, también al salir del área visible o cambiar de sección.
- Pósteres con una vista parcial del siguiente (aproximadamente 18% de su ancho, cuando hay más contenido). La última posición también termina alineada.
- Inercia nativa normal, ajuste por tarjeta alineado a la izquierda, scroll anidado y bloqueo direccional de la plataforma. Se eliminan los saltos de recentrado y el capturador de gestos del carrusel anterior. Las flechas de cada fila permiten navegar con ratón.
- En web se configura CSS scroll-snap horizontal. Las filas no convierten los gestos verticales en desplazamiento horizontal mediante JavaScript.
- Se retiran el modo horizontal en bucle y sus opciones de Interfaz/Organizar. Explorar conserva la cuadrícula y las fichas vuelven a centrarse en la lectura y el progreso vertical.
- Perfil en la barra inferior, con resumen de la biblioteca y acceso a copias. Inicio vuelve al centro de los cinco iconos. Por petición del usuario, la sincronización entre dispositivos queda para otra actualización: no se crean cuentas ni se suben datos a ningún servicio.
- Filtro junto al buscador de la biblioteca: Más recientes, Más antiguos, Nombre (A–Z), Más capítulos y Menos capítulos. La fecha es la incorporación a la biblioteca; se registra desde esta versión en las nuevas fichas. Las entradas antiguas sin fecha conocida aparecen al final. Los capítulos suman todas las temporadas; los totales desconocidos se sitúan al final.
- Optimización: filas y tarjetas virtualizadas, componentes y cálculos memorizados, callbacks estables, índice débil de títulos para búsqueda, comparador de nombres reutilizado, conservación de referencias de las fichas sin cambios, consultas concurrentes de portadas agrupadas y una sola lectura inicial de búsquedas recientes.
- Compatibilidad con bibliotecas/copias anteriores y normalización del historial previo para mantener Deshacer acciones al introducir la fecha de incorporación.

## Descarga

Descarga AnimeList-Android.apk e instálalo encima de la versión anterior. Exporta antes una copia JSON. El ZIP de código fuente incluye el proyecto y sus pruebas. SHA256SUMS.txt permite comprobar los archivos descargados.

## Validación y límites

Las pruebas comprueban agrupación de categorías, independencia de posiciones de filas, geometría de la vista parcial, alineación de los extremos, los cinco órdenes de búsqueda, almacenamiento y compatibilidad. La inercia, los gestos diagonales y el aspecto final deben comprobarse en un móvil físico: configurar las propiedades nativas y probar los cálculos no sustituye esa prueba. La medición de búsqueda en Node.js tampoco representa FPS de Android.
