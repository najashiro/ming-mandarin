# Míng · Analítica privada

El panel vive en `/admin/analytics`. La página y la API comprueban los permisos administrativos en el servidor. El cliente de estudio no recibe estadísticas del panel. No hay un proveedor de analítica adicional ni un aviso público nuevo.

## Mis visitas

En administración, abrir «Identificar mis visitas» y marcar «Este navegador es mío». Hacerlo solo en perfiles personales. La marca es una cookie de primera parte firmada, HttpOnly, válida por 90 días y eliminable con «Quitar marca». Permanece al cerrar sesión. No da acceso a la administración. Repetir por perfil o dispositivo. En navegadores compartidos la marca afecta a todos los que usen el perfil.

Sin configuración adicional, «Mis visitas» agrupa los navegadores marcados por administradores autorizados. Para reservar esta función al propietario, la variable privada opcional `ANALYTICS_OWNER_ID` admite el UUID de su cuenta de Supabase Auth. En ese caso también se reconoce al propietario por la cuenta iniciada en otros dispositivos. La marca del navegador sigue siendo útil al salir de la cuenta.

## Interpretación

- Los datos anteriores a la migración quedan en «Sin clasificar». «Todo» los incluye. El panel usa «Externas» por defecto cuando hay datos clasificados y «Todo» si solo hay histórico.
- Se distinguen pruebas fuera de producción, posibles bots conocidos, visitas propias y externas, en ese orden. La detección de automatismos es aproximada. Las sesiones expiran después de 30 minutos sin actividad y se mantienen por pestaña. La suma se basa en los inicios en la zona America/Lima.
- «Visitantes» cuenta identificadores de navegador o cuentas no anónimas. El identificador local existente se puede perder al borrar los datos. Cambiar de cuenta o de equipo puede cambiar de identidad. No se intenta unir navegadores mediante la IP.
- «Practicaron» cuenta identidades con ejercicio evaluado, Hanzi practicado o examen terminado. Los grupos de retorno se forman con la primera práctica conocida en el segmento y desplazan las fechas para observar los 7 o 30 días posteriores completos. El recorrido mide pasos ordenados dentro de la sesión.
- País, región, ciudad, equipo, sistema, navegador y origen se suman por día y segmento al comenzar la sesión, en distribuciones separadas sin una clave de visitante. El panel agrupa las ciudades y regiones con menos de cinco sesiones. La IP completa, el agente de usuario crudo, los referentes libres y los parámetros de campaña no se guardan en estas dimensiones. La IP enmascarada corresponde al acceso actual del administrador.
- Los enlaces con `utm_source=whatsapp` permiten atribuir compartidos si la aplicación de origen no proporciona un referente. Solo se transmite al colector la categoría admitida.

## Despliegue y verificación

Aplicar en orden `0015_analytics_traffic.sql` y `0016_analytics_dashboard.sql` antes de publicar el cliente. El escritor y el panel anteriores siguen operativos. Si se revierte la aplicación, los nuevos registros del escritor anterior quedan como históricos. No es necesario eliminar tablas para revertir la aplicación.

Las pruebas de `supabase/tests/analytics_traffic.sql` requieren una base local vacía con los roles de Supabase y las migraciones 0005, 0015 y 0016. Incluyen permisos, conservación del histórico, cambio de día, segmentación, cohortes y umbral de ubicación. Las pruebas con navegador contra producción deben interceptar el colector para evitar inflar las cifras.

## Usuarios

En `/admin/users`, los administradores con el rol `admin` o un correo incluido en `ADMIN_EMAILS` pueden buscar perfiles por nombre, ordenarlos y desplegar su progreso. El permiso de moderación o de comunidad por sí solo no habilita este directorio. «Excluir mi perfil» quita de la lista y de los indicadores la cuenta de la sesión. La marca de navegador del panel de visitas es independiente.

- Cada fila es un perfil de Míng, incluidos los invitados con nombre. Una persona puede tener varios perfiles. La búsqueda se envía en el cuerpo de la solicitud y la paginación devuelve hasta 20 filas.
- El día se calcula en Lima. «Activo» requiere estudio guardado hoy o en los seis días previos. «Volvieron» cuenta perfiles con actividad en al menos dos fechas de los últimos 30 días. Solo «Excluir mi perfil» afecta los cuatro indicadores generales. La búsqueda y el estado filtran la lista.
- La última actividad y los días incluyen intentos de ejercicios y Hanzi, exposiciones guardadas, inicio y entrega de exámenes y juegos vinculados. Algunas exposiciones conservan solo su fecha más reciente. Las lecciones se deducen de ejercicios con origen único en el catálogo. Una partida se vincula por su puntuación del reloj guardada o por eventos con cuenta explícita, excluyendo pruebas y bots. Los eventos anónimos de navegador quedan separados.
- La migración `0017_admin_users.sql` añade una consulta para `service_role` y una función privada que solo lee la condición de invitado. No cambia las políticas de acceso de las tablas. El panel no envía al navegador identificadores de cuenta, correos, direcciones IP ni respuestas de ejercicios. Para validar la consulta en un entorno local desechable, seguir `supabase/tests/admin_users.sql`.
