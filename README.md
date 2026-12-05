# AnimeList v1.5.0 — Perfiles y sincronización

- Registro, acceso por correo, recuperación de contraseña y nombre del perfil con Supabase. Sesiones protegidas con el almacenamiento seguro de Android y confirmación de correo mediante PKCE.
- Sincronización de biblioteca, favoritos, listas, puntuaciones y progreso al modificar datos, volver a la app o pulsar Sincronizar. No funciona en segundo plano con la app cerrada.
- Combinación de cambios entre dispositivos; los conflictos requieren elegir qué versión conservar. Escrituras con control de revisión para evitar sobrescribir cambios concurrentes.
- Bibliotecas separadas por cuenta. Al cerrar sesión vuelve la biblioteca local anterior. Historial, preferencias, avisos y copias automáticas permanecen separados por cuenta en cada dispositivo; no se sincronizan.
- Se conserva el uso sin cuenta y la exportación de copias JSON. Exporta una copia antes de actualizar.

## Configuración y comprobación

El proyecto Supabase necesita las tablas profiles y libraries, RLS con acceso exclusivo al propietario y el retorno com.semidan.animelist://auth/callback autorizado. La clave publicable incluida no concede acceso a las bibliotecas sin una sesión autorizada.

El correo predeterminado de Supabase solo admite destinatarios del equipo del proyecto y tiene límites reducidos. Para otros usuarios hay que configurar SMTP propio: https://supabase.com/docs/guides/auth/auth-smtp . Abre el enlace de confirmación en el mismo móvil donde empezaste el registro.

Las pruebas automáticas usan respuestas simuladas y comprueban también el SDK instalado. No sustituyen el registro real ni la prueba de sincronización en dos móviles. Estos pasos deben verificarse con el propietario del proyecto. La compilación queda documentada en GitHub Actions.

## Descarga

En Releases descarga AnimeList-Android.apk y, para el código fuente, AnimeList-Android-v1.5.0-source.zip. Cada push a main ejecuta pruebas, Expo prebuild y Gradle, y adjunta los resultados como artifact; una versión nueva publica además una release.

---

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

## Documentación de versiones anteriores (histórica)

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

## Documentación de versiones anteriores (histórica)

# AnimeList v1.2.1

- Actualizaciones desde el repositorio público, sin cuenta ni credencial de GitHub.
- Eliminado el formulario de conexión. Se intenta borrar del teléfono cualquier credencial guardada por la versión anterior; nunca se usa en las consultas públicas.
- Historial y deshacer ahora se llama Deshacer acciones.
- Iconos en Deshacer acciones, Interfaz y Acerca de, junto a los existentes de Añadir y Copias.
- Mismo identificador Android y código de versión 6 para actualizar sobre v1.2.0.

## Descarga

Descarga AnimeList-Android.apk en los archivos de esta publicación e instálalo encima de la versión anterior. Exporta antes una copia JSON. No necesita Expo Go ni iniciar sesión en GitHub.

La búsqueda de actualizaciones se realiza al abrir o volver a la app, como máximo cada 6 horas, o manualmente en Acerca de. No se instala nada automáticamente.

## Documentación de versiones anteriores (histórica)

# AnimeList v1.2.0

- Numeración oficial unificada: v1.0, v1.1 y ahora v1.2.0 (Android build 5).
- Opciones incluye Acerca de, Historial y deshacer e Interfaz.
- Calendario y reloj nativos de Android para elegir fecha y hora del estreno.
- Historial persistente de las últimas 20 acciones; deshacer la última acción, incluidos cambios de progreso y eliminación de series.
- Copias: fecha de creación, vista previa validada antes de restaurar, copia de seguridad antes del reemplazo y copias automáticas opcionales, al guardar cambios o cada 24 horas al abrir la app. Sin recordatorios de copias.
- Destino de copias privado o carpeta elegida en Android; conservación de 3, 10 o 20 copias recientes. Compartir una copia permite conservarla fuera de la app.
- Interfaz: tema oscuro, claro o del sistema; cuatro tamaños de texto y tarjetas compactas o amplias.
- Notificaciones sustituye Campana: bandeja persistente, lectura, borrado individual o completo y contador sin leer en la esquina inferior izquierda del icono.
- Borrado automático configurable: 7/30/90 días, plazo personalizado o nunca. También elimina mensajes sin leer al superar el plazo.
- Hora predeterminada para nuevos avisos, sin cambiar las horas existentes.
- Consulta opcional de nuevas versiones publicadas en GitHub al abrir o volver a la app, como máximo cada 6 horas. Comprobación manual en Acerca de o ajustes de notificaciones. El repositorio privado requiere conectar en el teléfono una credencial limitada a Contents: lectura, guardada mediante SecureStore y excluida de copias/APK. No compartir credenciales por chat.

## Descarga

Con sesión iniciada y acceso a CapiloboYT/List, descarga AnimeList-Android.apk de esta publicación. También está en Actions → Android APK → ejecución correcta → Artifacts. Instálalo encima de la versión anterior para conservar datos. Exporta antes una copia JSON. No necesita Expo Go.

## Alcance

Las copias diarias, la limpieza de la bandeja y la consulta de actualizaciones se ejecutan mientras la app está activa o al volver a abrirla. La consulta de GitHub no es un servicio de avisos con la app cerrada y no instala automáticamente. La bandeja recupera los avisos planificados desde esta versión; no recupera los antiguos ya descartados antes de instalarla. Android puede retrasar avisos por ahorro de batería.

Los cambios de código posteriores con la misma versión generan un artifact nuevo; para publicar otra actualización y avisar a los teléfonos hay que aumentar expo.version y android.versionCode. Las antiguas etiquetas se conservan para no romper enlaces; la publicación histórica v2 se muestra como v1.1.0.


## Documentación de las funciones anteriores (numeración histórica)

# AnimeList Android v1.2.0

Biblioteca personal de anime y series, con diseño oscuro, basada en la v1 facilitada por el usuario. Conserva los 78 títulos iniciales y el identificador Android `com.semidan.animelist`.

## Novedades de v2.2

- **Pantalla principal limpia**: sin buscador ni fila de estados sobre la biblioteca. La cabecera se oculta al avanzar por el contenido y reaparece al retroceder.
- **Organizar** ocupa el antiguo lugar de Copias. Contiene Todos/Pendiente/Viendo/Completado/Abandonado, géneros, favoritos, listas y orden A–Z o por nota descendente. Las series sin nota van al final; los empates, por título.
- **Barra inferior fija**: campana reservada a la izquierda, Inicio en el centro y búsqueda en tu biblioteca a la derecha. Inicio vuelve al principio de la biblioteca y muestra la cabecera. La búsqueda inferior consulta toda la biblioteca, independientemente de los filtros de Organizar. El Buscar superior consulta AniList.
- **Menú de opciones ⋮**: lista emergente con Añadir y Copias.
- **Favoritos**: pulsa la estrella de una tarjeta o márcala al editar la ficha. Filtra los favoritos en Organizar.
- **Listas personales**: al editar una ficha, escribe nombres separados por comas. Una serie puede pertenecer a varias listas. En Organizar puedes filtrar por lista o eliminar una lista conservando sus series. Una lista desaparece cuando ya no tiene series asignadas.
- **Continuar viendo**: muestra las series en estado Viendo que tienen un próximo episodio. Su botón marca un episodio como visto y actualiza la actividad reciente. Al terminar una temporada conocida pasa a la siguiente; si el total es desconocido mantiene su contador abierto. El estado Completado se sigue eligiendo manualmente.
- **Calendario mensual** en Estrenos: fechas guardadas, navegación por meses y selección de un día. Incluye series con aviso activado o sin aviso.
- **Avisos anticipados**: en la ficha puedes añadir un aviso 1, 3, 7 o 14 días antes, además del día del estreno, a la misma hora local. Solo se programan fechas futuras. Cambiar o desactivar el aviso sustituye o cancela los pendientes correspondientes.
- **Portadas sin conexión en Android**: se guardan automáticamente al cargarse en una ficha o tarjeta. En Organizar o Copias puedes descargar todas las portadas ya vinculadas, con progreso y opción de detener. Las que no tengan enlace de AniList deben vincularse primero. Límite local: 150 MB en total y 8 MB por imagen. Una copia JSON conserva enlaces, no archivos de imágenes; en otro móvil se vuelven a descargar.
- Compatibilidad con bibliotecas v1/v2 y copias anteriores: favoritos y listas nuevos empiezan vacíos, se mantienen fecha/hora de avisos y no se añaden avisos anticipados salvo que los actives.
- Versión Android 2.2.0, código 4, mismo identificador de aplicación.

El logo se creó con la herramienta integrada de generación de imágenes. El prompt está en `assets/logo-prompt.txt`.

## Funciones

- Buscar anime en AniList e importar su portada real y sinopsis.
- Abrir fichas individuales, asignar una nota de 0 a 10 y editar sinopsis.
- Temporadas independientes: nombre, episodios vistos y total opcional; botones para avanzar o retroceder un episodio.
- Fecha manual de próxima temporada, con aviso local opcional a la hora que elijas.
- Guardado local, copia local de la versión anterior y exportación/importación de archivos JSON.
- APK autónomo generado con Expo prebuild y Gradle: no requiere Expo Go, servidor de desarrollo ni cuenta Expo.

Los títulos de la v1 no contienen identificadores AniList. Para evitar asignar portadas equivocadas, abre la ficha → **Elegir portada y sinopsis en AniList**, busca el título y confirma el resultado correcto. Vincular datos conserva tus temporadas, título, notas y avisos. Los nuevos resultados de búsqueda ya incluyen portada y sinopsis. AniList puede devolver sinopsis en inglés y no incluye todas las series de imagen real.

## Descargar el APK desde GitHub

1. Entra con tu cuenta en https://github.com/CapiloboYT/List/actions.
2. Abre una ejecución de **Android APK** del último cambio en `main`.
3. Espera a que termine correctamente; una ejecución fallida no produce APK.
4. En **Artifacts**, descarga `AnimeList-Android-<commit>`. El ZIP contiene `AnimeList-Android.apk` y su suma SHA-256.
5. Extrae el ZIP en Android y abre el APK. Si Android lo solicita, permite a la aplicación desde la que abres el archivo instalar aplicaciones.

Los artifacts caducan a los 14 días. Se puede repetir el flujo desde **Run workflow**. La pestaña Actions y la descarga requieren acceso al repositorio privado. El flujo no publica la app en Google Play.

## Compilación automática

`.github/workflows/android-apk.yml` se ejecuta en cada push a `main`, en pull requests hacia `main` y manualmente. Usa Node 22, Java 17 y Android SDK; instala el archivo de dependencias bloqueadas, ejecuta las pruebas y comprueba la configuración. Después genera `android/` con `expo prebuild`, ejecuta `:app:assembleRelease` y sube el APK como artifact. El JavaScript queda incluido en la aplicación.

El APK usa la clave de desarrollo que incluye la plantilla Expo. Es una compilación para uso personal y pruebas. Para distribuirla en una tienda hará falta una clave de firma de producción propia. Mantén la misma firma al actualizar para conservar los datos; si ya tenías otro APK firmado con una clave distinta, exporta primero su biblioteca. Una biblioteca guardada dentro de Expo Go no se transfiere automáticamente al APK independiente.

## Desarrollo y verificaciones

Requisitos: Node 22 LTS (al menos 22.13), Java 17 y, para compilar localmente, Android SDK/NDK compatibles con Expo SDK 54.

```sh
npm ci
npm test
npm run check
npx expo install --check
npm run prebuild:android
cd android
./gradlew :app:assembleRelease
```

En Windows usa `gradlew.bat`. Para desarrollar: `npm start` o `npm run android`. No hace falta usar EAS Build ni proporcionar un token Expo para el flujo de GitHub.

## Datos y migración desde v1

Al iniciar, se prefiere `@animelist/library_v2`. Si no existe, se lee `@animelist/library_v1`, se valida y se escribe v2. La clave v1 se conserva. Sus episodios se asignan a **Temporada 1** porque la v1 no registraba otras temporadas; puedes añadir y ajustar las siguientes manualmente. Una biblioteca vacía permanece vacía. Si hay datos dañados o falla la escritura, no se sustituyen por la lista inicial.

Los guardados se ordenan para evitar que una escritura antigua reemplace un cambio reciente. Antes de cada guardado se conserva una versión anterior en `@animelist/recovery_v2`. Antes de importar se conserva el contenido original en `@animelist/before_restore_v2`. La importación valida el archivo completo y pide confirmar el reemplazo. Admite copias v2 y listas JSON v1.

**Exporta periódicamente y guarda el JSON fuera de la app.** Las copias locales también pueden perderse al desinstalar. Los archivos exportados incluyen los enlaces de las portadas, no sus imágenes; en un teléfono nuevo se necesita conexión para descargarlas de nuevo. Las notas, temporadas y sinopsis guardadas funcionan sin conexión.

## Avisos de temporadas

La fecha se introduce manualmente; no hay consulta automática de anuncios o cambios de estreno. Cada serie tiene un aviso del día del estreno y puede tener otro anticipado. Se reconcilia con los avisos pendientes al iniciar, guardar o volver a la app: conserva el existente si coincide, reemplaza cambios, elimina avisos de series borradas y evita reprogramar fechas pasadas. Las operaciones se ordenan para evitar duplicados.

Permite las notificaciones cuando actives un aviso. Android puede retrasarlo por las restricciones de batería, y no se garantiza entrega exacta a la hora elegida. Abre la app después de cambiar la zona horaria para ajustar los avisos pendientes. Si falla la programación se muestra un mensaje; puedes reintentar en **Opciones → Copias → Reintentar avisos**. En un teléfono real hay que verificar permisos, reinicio del dispositivo y entrega con la app cerrada.

## Solución de problemas

- **Falla `npm ci`:** conserva `package-lock.json`; revisa la primera línea de error y la conexión. Tras cambiar dependencias, actualiza el lock con `npm install` y comprueba `npx expo install --check`.
- **Falla Expo prebuild:** revisa `app.json`. AsyncStorage se enlaza automáticamente y no debe figurar como plugin Expo. El plugin de notificaciones sí es necesario.
- **Falla Gradle:** abre el paso de compilación en Actions y localiza la primera causa bajo `What went wrong`; comprueba Java 17, acceso a los repositorios de dependencias y espacio del runner.
- **Actions no arranca o no hay artifacts:** comprueba que el cambio está en `main`, que Actions está permitido en el repositorio y que la cuenta dispone de minutos de ejecución. Solo se sube el artifact si el APK existe y la compilación termina correctamente.
- **No se instala una actualización:** puede haber una firma incompatible. Exporta antes de quitar una instalación anterior. No desinstales para resolver un error de migración sin guardar una copia.
- **Sin portada:** revisa la conexión o vincula el título con el resultado correcto de AniList. El progreso no depende de esa conexión.

Las pruebas automatizadas verifican migración, conservación de datos, validación de copias, escrituras ordenadas, progreso por temporada y reconciliación de avisos. No sustituyen una prueba en un teléfono Android.

Referencias: [Expo prebuild](https://docs.expo.dev/workflow/prebuild/), [notificaciones locales](https://docs.expo.dev/versions/latest/sdk/notifications/), [artifacts de GitHub Actions](https://docs.github.com/en/actions/managing-workflow-runs/downloading-workflow-artifacts).

## Verificación y límites

Las pruebas incluyen migración, copias, favoritos/listas, orden por nota, avance por temporadas, calendario, dirección de la cabecera, avisos anticipados y persistencia de portadas. Hay pruebas de composición con controles nativos simulados; no validan medidas, gestos ni APIs de Android.

La vista previa web de desarrollo se empaquetó, pero el navegador de esta sesión no pudo conectarse al servidor local; no se completó la inspección visual. La instalación, la presentación en distintos tamaños de pantalla, los gestos y la entrega real de notificaciones requieren comprobación en un teléfono Android. La caché de imágenes solo se habilita en Android/iOS, no en la vista web.
