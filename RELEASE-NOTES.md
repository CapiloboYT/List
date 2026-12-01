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
