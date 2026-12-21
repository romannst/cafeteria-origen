# Sesión de seguridad — Persona 4 (Nikolas Ramos)

## Contexto
- Funcionalidad: F6/F10 (cola, estados y rendimiento)
- Fallas: 28 (límite de costo/paginación máxima) y 30 (campos sensibles / control de acceso a listado)

## Pedido al agente
Se pidió ayuda para aplicar TDD en la funcionalidad de cola/estados/rendimiento y para definir pruebas de seguridad de paginación/campos sensibles.

## Resultado aplicado
- Se escribieron tests antes de la implementación (rojo) para autorización, transiciones y paginación.
- Se implementaron resolvers/validaciones/loaders (verde).
- Se agregó validación de tope de paginación (`limite`/`pagina`) y verificación de que `Usuario` no exponga password/hash/token.

## Verificación pendiente de ejecución en entorno real
- Correr `vitest` de los tests de cola/seguridad.
- Ejecutar conteo SQL con 20 pedidos contra DB real.
- Probar E2E de barista hasta `LISTO`.
- Validar regla global de costo/alias/profundidad configurada por Persona 1.
