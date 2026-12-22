# Plan 004 — Alias y límite por intento

- `reglaLimiteAlias(max = MAX_ALIAS)` en `seguridad.ts`: regla de validación que recorre campos, fragmentos en línea y con nombre (cada fragmento una vez).
- `rate-limit-login.ts`: clase `LimitadorIntentos` (ventana fija, reloj inyectable, tope de entradas) y dos instancias (IP, cuenta). API: `reservarIntentoDeLogin`, `devolverIntentoDeLogin`, `reiniciarLimitesDeLogin` (tests).
- `Mutation.login`: valida → reserva → autentica → devuelve cupo si hay éxito.
- Se mantiene `express-rate-limit` donde sigue habiendo REST (cambio de contraseña).
