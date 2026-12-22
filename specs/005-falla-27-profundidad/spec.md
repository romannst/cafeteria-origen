# Especificación 005 — Falla 27: sin límite de profundidad

**Responsable:** Julián Peralta · **Tests:** `tests/unit/graphql/limite-profundidad.test.ts`, `tests/seguridad/falla-27-profundidad.test.ts` · **Control:** `GQL-04`

## Amenaza
El esquema tiene relaciones circulares: `Pedido.mesa → Mesa.pedidos → Pedido.mesa → …`. Una consulta anidada decenas de niveles obliga al servidor a recorrerlas (CPU, memoria, consultas a la base) con un request de pocos bytes.
```graphql
{ pedidos { mesa { pedidos { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } } } }
```
## Requisitos
- **RF-1** Máximo **6 niveles** por operación; el campo raíz es el nivel 1. 6 se acepta, 7 se rechaza con `TOO_MANY_REQUESTS` (HTTP 400) **antes de ejecutar** cualquier resolver.
- **RF-2** Cuentan los campos dentro de fragmentos con nombre y en línea. Cada fragmento se mide una vez (una cadena de fragmentos duplicados no hace explotar la regla) y un ciclo de fragmentos no la cuelga.
- **RF-3** `__typename` y la introspección no suman niveles.
- **RF-4** El máximo es un parámetro de la regla (`reglaLimiteProfundidad(max)`), por defecto `MAX_PROFUNDIDAD = 6`.

## Criterios de aceptación
CA-1 6 sí / 7 no / ataque de 30 y de 200 niveles rechazado rápido · CA-2 fragmentos · CA-3 por HTTP no se ejecuta ningún resolver · CA-4 `__typename` · CA-5 máximo configurable · cada operación del documento se mide por separado.

## Por qué 6
Las pantallas del cliente necesitan como mucho `pedidos → items → producto → variedad` (4 niveles); 6 deja margen sin permitir recorridos circulares largos. El límite de **costo** (falla 28, Integrante 4) complementa: la profundidad no alcanza para frenar una consulta ancha.

## Cómo se observa
Mandar el ataque de 30 niveles antes de la corrección y medir la respuesta; después de la corrección responde 400 de inmediato.
