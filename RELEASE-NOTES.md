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
