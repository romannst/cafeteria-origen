# Evidencia del punto de partida del TP final

Verificación de que el TP final parte del TP4 con todo en verde.

| Dato | Valor |
|---|---|
| Commit verificado | `16c3c35` (rama `tp-final` = `master` = tag `tp4-entrega`) |
| Fecha | 7 de diciembre de 2026 |
| Entornos | Linux (Ubuntu), donde se generaron los `.txt`, y Windows con Docker Desktop, donde se repitió la verificación |
| Node (dentro del contenedor) | v22.23.5 |
| Docker | 29.4.2 |
| Docker Compose | v5.1.3 |

Las versiones de Docker corresponden a la verificación en Windows.

## Comandos (dentro del contenedor)

```bash
docker compose up -d --build
docker compose exec app npm test               2>&1 | tee npm-test.txt
docker compose exec app npm run test:seguridad 2>&1 | tee test-seguridad.txt
docker compose exec app npm run check:security 2>&1 | tee check-security.txt
```

## Totales de base

Las PRs siguientes no pueden bajar estos números sin justificarlo en la PR.

| Batería | Total | Detalle |
|---|---|---|
| `npm test` | **28** | productos 9, pedidos 5, auth 6, reportes 8 (incluye "Sitio web") |
| `npm run test:seguridad` | **29** | seguridad 24, login 3, fuerza bruta 2 |
| `npm run check:security` | **37/37** | controles críticos |

## Problemas conocidos

**Base de una corrida anterior.** Los scripts de `docker/initdb/` solo se ejecutan
con el volumen vacío. Si la base viene del TP4, le falta la columna
`pedidos.usuario_id` y fallan todos los tests con `must be owner of table pedidos`.
Se resuelve recreando el volumen:

```bash
docker compose down -v   # ⚠️ borra TODOS los datos de la base local
docker compose up -d
```

**Puerto 8080 ocupado.** Crear un `.env` en la raíz con `APP_PORT=8090`. En
PowerShell, guardarlo en ASCII para que Docker Compose lo lea:
`Set-Content -Path .env -Value "APP_PORT=8090" -Encoding ascii`.

**Terminal de VS Code en Windows.** Puede no mostrar algunas líneas de salidas
largas. Para verificar, redirigir a un archivo con `docker compose exec -T ... > salida.txt`.