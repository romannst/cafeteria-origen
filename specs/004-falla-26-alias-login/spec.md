# Especificación 004 — Falla 26: fuerza bruta de login con alias

**Responsable:** Julián Peralta · **Tests:** `limite-alias.test.ts`, `rate-limit-login.test.ts`, `tests/seguridad/falla-26-alias-login.test.ts` · **Controles:** `GQL-05`, `GQL-06`

## Amenaza
El límite del TP4 (`express-rate-limit`) cuenta **peticiones HTTP**. En GraphQL una sola petición puede traer muchos `login` con alias (`a0: login(...) a1: login(...) …`), con lo que se prueban cientos de contraseñas contando "un intento". Además el límite por ruta ya no se puede escribir: todo viaja a `/graphql`.

## Cómo se observa (antes de corregir)
```bash
curl -s localhost:3000/graphql -H 'Content-Type: application/json' -d '{"query":"mutation { a: login(usuario:\"admin\",contrasena:\"1\"){id} b: login(usuario:\"admin\",contrasena:\"2\"){id} c: login(usuario:\"admin\",contrasena:\"3\"){id} }"}'
```
## Requisitos
- **RF-1** Una operación con más de **5 alias** se rechaza **antes de ejecutar** (regla de validación): `TOO_MANY_REQUESTS`, HTTP 400, sin probar ninguna contraseña.
- **RF-2** El límite de login se cuenta **por intento**: cada llamada a `login` reserva un cupo **antes** de verificar la contraseña, así tampoco lo esquivan peticiones en paralelo.
- **RF-3** Máximo **5 intentos por cuenta** y **20 por IP** cada 15 minutos. La cuenta se normaliza (`trim`, minúsculas) y el bloqueo aplica aunque la cuenta no exista.
- **RF-4** Un login correcto devuelve el cupo (los éxitos no cuentan). Una entrada inválida no consume cupo.
- **RF-5** Superado el límite: `TOO_MANY_REQUESTS` con `Demasiados intentos. Probá de nuevo en unos minutos.` y la contraseña ni se verifica.

## Criterios de aceptación
CA-1 6 alias rechazados / 5 aceptados (también en fragmentos y anidados; un fragmento repetido cuenta una vez) · CA-2 nunca se verifican más de 5 contraseñas por cuenta, vengan como vengan, ni en paralelo · CA-3 mayúsculas, espacios y cuentas inexistentes comparten contador · CA-4 los éxitos no consumen cupo · CA-5 20 intentos por IP · CA-6 entradas inválidas no consumen cupo · ventana de 15 min y memoria acotada (unidad).

## Hallazgo
`login` devuelve `Usuario!` (no nulo): el primer `login` fallido de una operación con alias **anula toda la operación y frena los siguientes** (GraphQL ejecuta las mutaciones en serie). Esa propiedad ayuda pero depende del esquema; por eso el límite se cuenta igual por intento y los alias se limitan de todos modos.

## Costos asumidos
Quien conoce un usuario puede **bloquearlo 15 minutos** fallando a propósito; los contadores viven en memoria (se pierden al reiniciar y no se comparten entre instancias; en producción real: Redis).
