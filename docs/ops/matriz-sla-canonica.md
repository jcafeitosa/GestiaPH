---
title: Matriz de SLA canónica (soporte, portería, operación)
status: accepted-provisional
owner: COO
date: 2026-12-10
decision: "[DECIDIDO-CEO 2026-12-10, revogable]"
---

# Matriz de SLA canónica

Fuente única de los SLAs de GestiaPH. Sigue D-4 de M33 (el runbook operativo manda) y la decisión del CEO de 2026-12-10. Todos los valores son **política configurable** (`sac_sla_policy` por tier, prioridad y `country_code`), nunca constantes en código. **Marketing solo puede prometer lo que está en este documento**, y solo después de que exista medición (ver "Condiciones de promesa").

## 1. Taxonomía única de severidad

Una sola escala **P0–P3** (la del runbook SAC-L0). La escala P1–P4 de M33 queda reemplazada: P1–P4 → P0–P3 al implementar `sac_ticket.priority`.

| Sev. | Definición | Ejemplos |
| --- | --- | --- |
| P0 | Caída total o riesgo a datos o seguridad física | API caída, webhooks Wompi masivos fallidos, sospecha de fuga de datos, portería masiva sin servicio |
| P1 | Función crítica bloqueada para un tenant | Login imposible, pago aprobado no reflejado, MQTT de portería off en un conjunto |
| P2 | Degradación o bug aislado | Bug de módulo, permiso RBAC, onboarding atascado |
| P3 | Consulta, capacitación, mejora | Pregunta funcional |

## 2. Soporte (SAC) por nivel × severidad × canal × horario

Tiempos: primera respuesta (FRT) / resolución objetivo (TTR). El reloj corre solo en horario de cobertura; se pausa en `pendiente_cliente`.

| Nivel | Quién atiende | Sev. | FRT | TTR objetivo | Horario de cobertura | Canales |
| --- | --- | --- | --- | --- | --- | --- |
| SAC-L0 (plataforma → administradora y conjunto directo) | Soporte GestiaPH | P0 | 15 min | Escalación CTO inmediata; objetivo de mitigación se fija en el postmortem | 24×7, **solo con roster vigente**; sin acta, P0 se degrada a P1 | Pager/teléfono, correo |
| | | P1 | 1 h laborable | 8 h | Lun–Vie 8:00–18:00 COT | Correo, formulario in-app |
| | | P2 | 4 h | 2 días laborables | ídem | ídem |
| | | P3 | 1 día | 5 días | ídem | ídem |
| SAC-L1 (administradora → conjuntos) | Mesa de la administradora | P1 | 2 h | 24 h | Definido por la administradora en su contrato; **mínimo exigido** = horario laboral CO | In-app, correo |
| SAC-L2 (conjunto → residente) | Administración del conjunto | P1 | 4 h | 48 h | Definido por el conjunto; mínimo = horario laboral | In-app, PQRS |

Notas:
- L1 y L2 son compromisos de la administradora y del conjunto con sus clientes. **GestiaPH solo se compromete con L0.** Las condiciones se reflejan en contrato y términos.
- WhatsApp no es canal SLA hasta cerrar G-LEGAL-WHATSAPP. Chat en vivo fuera de alcance.
- Valores L1/L2 para P0, P2 y P3: pendientes; se heredan de L0 hasta que la administradora los configure.

## 3. PQRS (M5)

Plazos legales, no SLA comercial. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`: Ley 1755 de 2015 art. 14 (15 días hábiles por regla general, 10 para documentos, 30 para consultas); hábil vs calendario y aplicabilidad a Ley 675 siguen en revisión. El reloj (`received_at`, `due_at`) lo implementa F6; la UI no promete plazo hasta cerrar G-LEGAL-PQRS.

## 4. Operación del conjunto (metas configurables por `coproperty_id`)

| Proceso | Meta | Alerta | Estado |
| --- | --- | --- | --- |
| Visitante en portería | ≤ 3 min | — | Meta sin línea base de campo |
| Paquete entregado | ≤ 48 h | > 72 h | Meta sin línea base; M4 sin alerta |
| OT de emergencia: asignación | ≤ 2 h | — | M11 sin máquina de estados |
| Falla de portería → escalar a L2 | > 30 min sin sync | — | Runbook portería |

Son metas internas configurables, **no promesa comercial ni penalización** hasta tener datos de piloto (decisión debate COO R1).

## 5. Condiciones de promesa (marketing y ventas)

1. Ningún valor numérico se publica hasta que el KPI correspondiente se mida en producción (FRT, TTR, SLA de portería) y Legal revise el copy (O4 de la acta de roster).
2. "24×7" solo cuando existan acta de roster firmada, drill P0 ejecutado y pager operativo.
3. Se puede decir: "soporte con niveles y escalamiento"; no: tiempos de respuesta, "24×7" ni "garantizado".

## 6. KPIs para medir esta matriz (dueño COO; implementación CTO/CPO)

FRT, TTR, % de incumplimiento por nivel/severidad, CSAT (opcional P2/P3, universal al cerrar según M33 RN-11, a definir), deflexión de KB, tiempo de activación D0→`ready` del wizard M62. Diccionario completo (definición, fórmula, fuente, instrumentación, dueño): [diccionario-kpis-sla.md](diccionario-kpis-sla.md) (#413).
