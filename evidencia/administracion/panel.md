# 040 · Recorrido a mano del panel de administración (T062)

Escenarios 1–6 de [quickstart.md](../../specs/040-administracion/quickstart.md), recorridos a
mano en el navegador el 2026-12-17 contra `docker compose up -d --build`
(panel en `http://localhost:8090/admin.html`). Capturas en [`capturas/`](capturas/).

**Resultado: los seis escenarios salieron como se esperaba.**

| # | Escenario | CA | Resultado | Captura |
|---|---|---|---|---|
| 1 | Login `admin` → Resumen: facturación total, pedidos registrados, producto más vendido y unidades por tipo (`espresso · filtrado · pasteleria`) | CA-26 | ✔ | [escenario-1-resumen.png](capturas/escenario-1-resumen.png) |
| 1 | Pestaña Reportes: facturación, pedidos, **ticket promedio** y más vendido con sus unidades; los valores coinciden con el Resumen | CA-26 | ✔ | [escenario-1-reportes.png](capturas/escenario-1-reportes.png) |
| 2 | Usuarios: columnas #, Usuario, **Nombre**, Rol (en minúscula) y Acciones | CA-27 | ✔ | [escenario-2-usuarios.png](capturas/escenario-2-usuarios.png) |
| 2 | Cambiar `mozo` a barista → la lista se actualiza; en la ventana de incógnito con la sesión de `mozo`, al recargar vuelve al login | CA-27, CA-4 | ✔ | [escenario-2-sesion-cerrada.png](capturas/escenario-2-sesion-cerrada.png) |
| 3 | Cambiar el rol propio → "No se pudo actualizar: No podés cambiar tu propio rol." y sigue `admin` | CA-5 | ✔ | [escenario-3-rol-propio.png](capturas/escenario-3-rol-propio.png) |
| 4 | Ventas por origen sin fechas → Brasil, Colombia y Etiopía con su total y el detalle por producto debajo | CA-28 | ✔ | [escenario-4-ventas.png](capturas/escenario-4-ventas.png) |
| 4 | Desde 10/12/2026 y hasta 01/12/2026 → `"desde" no puede ser posterior a "hasta".` y la tabla queda vacía | CA-28, CA-14 | ✔ | [escenario-4-fechas.png](capturas/escenario-4-fechas.png) |
| 5 | Herramientas: `127.0.0.1` y `db` → "Hay conexión", sin la salida de `ping` | CA-29 | ✔ | [escenario-5-conexion.png](capturas/escenario-5-conexion.png) |
| 5 | `db; ls` → "Error: El servidor no está en la lista permitida.", sin repetir el valor | CA-21, CA-29 | ✔ | [escenario-5-inyeccion.png](capturas/escenario-5-inyeccion.png) |
| 6 | Login `mozo` → el Resumen muestra "No se pudo cargar · No tenés permisos para esta operación." (los pedidos los sigue viendo, como corresponde a su rol) | CA-24 | ✔ | [escenario-6-mozo-sin-permisos.png](capturas/escenario-6-mozo-sin-permisos.png) |
| extra | Sesiones cruzadas en el mismo navegador (ver observación 2): la pantalla decía `admin` y el servidor respondió FORBIDDEN al cambiar un rol | CA-24 | ✔ | [escenario-2-extra-forbidden.png](capturas/escenario-2-extra-forbidden.png) |

Control cruzado del escenario 4 contra el 1: las unidades por origen suman 10 + 6 + 2 = 18, más
las 2 de pastelería (sin origen) dan las 20 de "unidades por tipo" (12 + 6 + 2). Lo facturado
por origen suma $ 117.000; los $ 5.000 que faltan para la facturación total ($ 122.000) son,
por diferencia, lo de pastelería, que no tiene origen (no se ve en las capturas).

Las fechas mal formadas (CA-13) no se pueden probar desde el panel, porque
`<input type="date">` siempre manda `AAAA-MM-DD`. Ese caso lo cubren
`tests/unit/graphql/validacion-admin.test.ts` y `tests/resolvers/administracion.test.ts`.

## Observaciones

1. **Contenedor con código viejo.** El contenedor `app` seguía con el código de antes de la
   fase 8, y `probarConexion` respondía "Error interno del servidor" hasta que se corrió
   `docker compose restart app`. Aunque `src/` está montado, el servidor no recarga solo:
   después de cambiar código del servidor hay que reiniciar `app` antes de probar. Con el
   reinicio, `127.0.0.1` y `db` dieron "Hay conexión" y `db; ls` se rechazó sin repetir el valor.
2. **Dos roles a la vez necesitan dos navegadores distintos** (o uno en incógnito). Las
   ventanas normales del mismo navegador comparten la cookie de sesión. Al cruzarse las
   sesiones, la pantalla seguía mostrando `admin` (el estado que el panel cargó antes), pero
   el servidor resolvió el rol desde la cookie vigente y devolvió FORBIDDEN. Es la conducta
   correcta: el rol se controla en el resolver y no en el front (AGENTS.md, regla 6). El
   desfase de la pantalla es solo visual.
3. **Sesión vencida por inactividad.** `probarConexion` mostró "Error: Necesitás iniciar
   sesión" (UNAUTHENTICATED). El panel muestra el mensaje pero no vuelve solo al login: hay
   que recargar. Se anota como posible mejora, fuera del alcance de 040.
4. La base de desarrollo tiene usuarios `func_*` ("Usuario de prueba"), que dejaron los tests
   heredados que corren contra la misma base. No afectan el recorrido.
