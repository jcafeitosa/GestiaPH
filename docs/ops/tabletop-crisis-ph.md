---
title: Registro de tabletop de comunicación de crisis (GAP-23)
status: draft
locale: es-CO
owner: COO (convoca); CTO (evidencia técnica)
refs: "#417 (RF-145); GAP-23"
---

# Tabletop de comunicación de crisis

Ejercicio de mesa para probar el flujo del [playbook de crisis](playbook-comunicacion-crisis-ph.md)
con las plantillas de [plantillas-comunicacion-crisis-ph.md](plantillas-comunicacion-crisis-ph.md).

**Regla:** sin ata firmada, el tabletop no cuenta como hecho. Es el mismo criterio
que el tabletop de privacidad ([runbook-incidente-privacidad.md](runbook-incidente-privacidad.md), sección 10).

## Escenario propuesto

Incendio en el sótano de la torre 2 a las 19:10. Portería confirma humo visible.
Se miden los tiempos de confirmación, elección de plantilla, envío y registro en M34.

## Guion (60 minutos)

1. **Escenario** (5 min): se lee en voz alta.
2. **Confirmación** (10 min): portería confirma el hecho y lo registra en la bitácora M21.
3. **Autorización** (10 min): el administrador autoriza el envío con `crisis_publisher`
   y elige CR-01.
4. **Envío simulado** (15 min): modo `urgente` de M6 con la plantilla; se verifica el
   registro `crisis_communication_sent` en M34 y su hash.
5. **Debrief** (20 min): qué falló, dueño de cada acción y plazo.

**Participantes sugeridos:** COO, CPO, Legal, portería y administración del piloto, CTO.

## Ata (a completar en la sesión)

| Campo | Valor |
| --- | --- |
| Fecha y hora de inicio |  |
| Participantes (nombre y rol) |  |
| Escenario usado |  |
| Minutos hasta confirmación del hecho |  |
| Minutos hasta envío |  |
| Plantilla usada (CR-xx) |  |
| Registro M34 verificado (sí/no, hash) |  |
| Decisiones |  |
| Acciones abiertas (dueño, plazo) |  |

## Estado

**No realizado.** No hay ata registrada. El criterio "Tabletop registrado" de #417 queda abierto
hasta que una sesión real llene esta tabla y el dueño la adjunte al card.
