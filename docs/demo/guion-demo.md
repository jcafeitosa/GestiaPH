---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-12
---

# Guion de demo (15–20 min, sobre el seed real)

Roteiro comercial honesto: solo se muestra lo que el seed y el código
hacen hoy. Preparación: [seed-y-usuarios.md](seed-y-usuarios.md).
Jornadas de referencia: J1 visitante, J2 PQRS, J5 cartera, J7 pago,
J21 transparencia (`docs/programa/jornadas-usuario.md`, contrato interno).

| Min | Jornada | Usuario | Qué mostrar |
| --- | --- | --- | --- |
| 0–3 | — | `dev-admin@` | Entrar como administración; estructura administradora → copropiedades A/B; cambiar de copropiedad activa |
| 3–7 | J1 visitante | `dev-porteria@` | Turno de portería: registrar visitante, paquetería; excepción: visitante sin autorización |
| 7–11 | J2 PQRS | `dev-a@` → `dev-admin@` | Residente radica PQRS; administración la ve y responde; tiempos de respuesta |
| 11–14 | J5 cartera | `dev-a@` | Consulta de cuota/cartera del residente — **solo consulta**; la cartera con mora realista aún no está sembrada (handoff FDE-13..17) |
| 14–17 | J7 pago | `dev-a@` | Flujo de pago de cuota hasta donde el entorno lo permita; **pago Wompi real no se promete en demo** sin credenciales sandbox del cliente |
| 17–20 | Aislamiento | `dev-c@` / `dev-vinculo-suspendido@` | Otro tenant no ve A/B; vínculo suspendido se muestra como estado, no como error |

## No mostrar todavía (decirlo, no esconderlo)

- **Consejo / director / revisor fiscal**: ya tienen login demo (ver
  [seed-y-usuarios.md](seed-y-usuarios.md)), pero sus pantallas no se han
  recorrido en este guion. J21 transparencia se cuenta como diseño, no se
  navega como consejo hasta la auditoría de jornadas.
- **Cartera completa y pago en línea cerrado**: dependen de seed
  realista y de Wompi del cliente (ver
  [seed-y-usuarios.md](seed-y-usuarios.md)).
- Citofonía/hardware: requiere profile `realtime`/`access` y hardware;
  fuera del guion estándar.

Cierre sugerido: piloto máximo 3 conjuntos, primer valor = portería o
PQRS en uso real (ver [implantación](../implantacion/README.md)).
