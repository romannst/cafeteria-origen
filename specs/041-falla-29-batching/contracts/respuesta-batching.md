# Contrato — Rechazo de un lote de operaciones (falla 29)

## Petición

`POST /graphql`, `Content-Type: application/json`, cuerpo que es un **array JSON** (de
cualquier largo, incluido 0), por ejemplo:

```json
[
  { "query": "mutation Login($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id } }", "variables": { "usuario": "admin", "contrasena": "mala0" } },
  { "query": "mutation Login($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id } }", "variables": { "usuario": "admin", "contrasena": "mala1" } }
]
```

## Respuesta (igual en producción, desarrollo y prueba)

- Estado: `400`
- Cuerpo: un **objeto**, no un array, con un único error y sin `data`:

```json
{
  "errors": [
    {
      "message": "No se aceptan varias operaciones en una misma petición.",
      "extensions": { "code": "BAD_USER_INPUT" }
    }
  ]
}
```

- Efectos: ninguno. No se ejecuta ningún resolver, no se verifica ninguna contraseña y no se
  reserva ningún intento de login.

## Sin cambios

Un cuerpo que es un objeto (`{ "query": …, "variables": … }`) se atiende como hasta ahora.
