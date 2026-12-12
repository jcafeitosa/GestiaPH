---
title: Módulo — Cambio de contador y de abogado (continuidad de vínculos del conjunto)
status: proposed
locale_producto: es-CO
module_id: M31 (subflujos C y A)
capa: B-C
gates: G-MIGRATION-ADMIN, G-FISC, G-LEGAL-OPS, G-LEGAL-COBRANZA
---

# Cambio de contador y de abogado

Extiende [M31 cambio de administradora](modulo-cambio-administradora.md) con dos subflujos que comparten el mismo modelo de continuidad: **entra quien recibe con todo el contexto**, **sale quien pierde acceso en el momento acordado**, y **nada queda sin dueño** en el intervalo.

Este documento es **spec de producto y de control**. No es asesoría legal ni fiscal. Las decisiones D1–D5 (§10) están cerradas por evidencia del repo; Legal (abogado CO) y CFO revisan sus puntos residuales antes de E1.

## 1. Garantías del sistema

Lo que GestiaPH **garantiza** (verificable en sistema):

| ID | Garantía | Evidencia |
| --- | --- | --- |
| G1 | Ningún registro del `coproperty_id` queda sin acceso para el entrante en el go-live (salvo los que el contrato excluya expresamente). | Checklist de inventario 100 % validado; conteos T0 igualados |
| G2 | Acceso del saliente deja de funcionar en el corte de cada escopo (no solo en la administradora). | Revocación de sesiones, tokens, papeles y credenciales registrada con timestamp |
| G3 | Ningún dato se borra en la transición. Se preserva historial, versiones y autoría original. | Auditoría inmutable; `coproperty_management_history` |
| G4 | Todo plazo vivo (PQRS, expediente, cartera, póliza, contrato) tiene **un dueño explícito** después del corte. | Lista de plazos con owner antes de `RLS_SWITCH` |
| G5 | Cada entidad tiene **un solo escritor** en cada momento. | Tabla de ownership por fase (sección 4) |
| G6 | Períodos fiscales cerrados no cambian sin Legal + CFO. | `fiscal_period.closed_at` |
| G7 | Cada acción de transición tiene doble registro: quien la pidió y quien la aprobó. | Dual control en API (ver sección 7) |
| G8 | Cada parte puede exportar su parte del paquete antes del corte. | Paquete de salida firmado por hash |

Lo que GestiaPH **no garantiza** (límites explícitos, a mostrar en UI y contrato):

- Corrección jurídica o fiscal de los datos ni de decisiones tomadas por personas.
- Que un contador o abogado externo acepte el traspaso en el plazo.
- Pérdida de información que una parte nunca cargó al sistema (papel, correo, cuenta bancaria fuera de Wompi).
- Ausencia de error humano en la carga manual previa al corte.

"Sin perjuicio" se implementa como **controles + reversibilidad antes del commit + evidencia**, no como promesa absoluta. Rollback automático solo antes del commit (ver M31).

## 2. Modelo de vínculos

| Vínculo | Entidad técnica | Escopo | Dueño de la decisión |
| --- | --- | --- | --- |
| Administradora | `coproperty.management_company_id` | Tenant L1 (RLS) | Copropiedad + saliente + entrante (M31) |
| Contador del conjunto | Usuario con rol `contador_ph` + vínculo M24 `categoria = contable` | `coproperty_id` | Copropiedad (contrato propio con el conjunto) |
| Contador de la administradora | Usuario staff L1 | `management_company_id` → `coproperty_id` según contrato | Administradora; sigue a M31 |
| Abogado externo | Usuario invitado `abogado_externo` + vínculo M22 | Expediente(s) `coproperty_id` | Copropiedad (mandato de representante legal / asamblea) |

**Regla:** el contador o el abogado **nunca** adquieren rol L1. No aparecen en `coproperty_management`.

*Decisión D1 (cerrada):* el contrato contable es con el **conjunto** (ver §10).

*Decisión D2 (cerrada):* el abogado de un expediente sigue al **mandato** del conjunto, no a la administradora (ver §6 y §10).

## 3. Ciclo de vida común

```mermaid
stateDiagram-v2
  [*] --> SOLICITADO
  SOLICITADO --> INVENTARIO: consentimiento de la copropiedad
  INVENTARIO --> PREPARACION: inventario validado (conteos T0)
  PREPARACION --> TRANSICION: entrante acepta; saliente confirma
  TRANSICION --> CORTE: fecha de corte alcanzada + checklist
  CORTE --> REVOCADO: acceso del saliente revocado
  REVOCADO --> HYPERCARE: entrante opera
  HYPERCARE --> CERRADO: 14 días sin incidentes P1
  SOLICITADO --> CANCELADO
  INVENTARIO --> CANCELADO
  PREPARACION --> CANCELADO
  TRANSICION --> DISPUTA: conflicto de datos o de plazos
  DISPUTA --> TRANSICION: resuelto con acta
```

| Fase | Qué pasa | Acceso del entrante | Acceso del saliente |
| --- | --- | --- | --- |
| INVENTARIO | Se listan entidades, conteos y plazos vivos | Ninguno | Lectura (genera export) |
| PREPARACION | Entrante revisa sandbox del conjunto (preview) | Lectura sombra | Lectura |
| TRANSICION | Ventana de convivencia. Ownership por entidad (sección 4) | Escritura solo en entidades que ya le pertenecen | Escritura solo en entidades que aún le pertenecen |
| CORTE | Congela escrituras en la entidad que cambia; cierra período si aplica | Escritura total | Solo lectura |
| REVOCADO | Revoca sesiones, tokens, credenciales y papeles | Pleno | Ninguno (lectura de auditoría por 30 días, a confirmar G-LEGAL-OPS) |

**Tiempo máximo de acceso residual:** la revocación del saliente se ejecuta en el mismo job de `RLS_SWITCH`, con objetivo ≤ 1 h. Se registra cada revocación. Un fallo parcial deja el corte en estado `REVOCADO_PARCIAL` y bloquea el cierre hasta resolver.

## 4. Ownership por entidad (quién escribe, cuándo)

Regla operativa: en `TRANSICION` cada entidad tiene **un escritor**. El cambio de escritor ocurre en un punto de corte por entidad, no en todas a la vez.

| Entidad | Escritor antes del corte | Escritor después | Corte |
| --- | --- | --- | --- |
| Unidades, residentes, censo (M1, M18) | Saliente L1 | Entrante L1 | `RLS_SWITCH` |
| PQRS abiertos (M5) | Saliente | Entrante | Al fin de la ventana; PQRS abiertos se reasignan uno a uno |
| Cartera y pagos (M8, M9) | Saliente | Entrante | `FISCAL_CUT` (sin duplicar cobros) |
| Libro y períodos (M13) | Contador anterior | Contador nuevo | `FISCAL_CUT` (sección 5) |
| Facturas proveedor (M24) | Contador anterior | Contador nuevo | Facturas en tránsito se reconcilian; no se reabren causaciones cerradas |
| Expedientes jurídicos (M22) | Abogado anterior / saliente | Según decisión por expediente | Decisión explícita (sección 6) |
| Plazos y calendario (M22, M26) | Quien tenga el expediente | Owner nombrado por el conjunto | Antes de `RLS_SWITCH`; sin plazo huérfano |
| Documentos (M16) | Saliente | Entrante | `RLS_SWITCH` |
| IoT y portería (M12, M3) | Saliente (credenciales) | Entrante (rotación) | `RLS_SWITCH` |
| Google Workspace (M38) | Saliente | Entrante | Revocación de tokens del saliente en `REVOCADO` |

## 5. Subflujo: cambio de contador

**Objetivo:** que el contador entrante continúe la contabilidad sin reabrir períodos cerrados y sin perder causaciones ni comprobantes.

| Paso | Control |
| --- | --- |
| 1. Consentimiento | Acta de asamblea o consejo adjunta; contador saliente notificado |
| 2. Inventario contable | Períodos abiertos y cerrados; causaciones pendientes; facturas en `Enviado a contador`; conciliación Wompi en vuelo; exógena; FE pendiente; estado DIAN |
| 3. Corte | `fiscal_period` del último período cerrado; el período en curso se cierra o se traslada según decisión de CFO del conjunto |
| 4. Paquete de entrega | Balance de prueba, auxiliares, comprobantes, conciliación bancaria, hash por archivo |
| 5. Revocación | Usuario del contador saliente pierde escritura en M13 y M24 en `REVOCADO`; lectura histórica se mantiene para auditoría |
| 6. Post | Contador entrante firma primer cierre; diferencias de saldo con paquete de entrega se registran como incidente |

Reglas:
- Ninguna causación cerrada se reabre por cambio de contador. Corrección = asiento nuevo con referencia.
- La firma del contador saliente en un período cerrado sigue visible (auditoría).
- El contador entrante no ve asientos de otros conjuntos de la administradora.

## 6. Subflujo: cambio de abogado

**Problema:** el mandato de un abogado en litigio es del conjunto. Un cambio mal hecho puede dejar un plazo judicial sin dueño.

Por cada expediente abierto (M22), el conjunto decide una opción **obligatoria**:

| Opción | Efecto en sistema | Requisito |
| --- | --- | --- |
| **Continuar** | Sin cambio de abogado; solo cambia el dueño administrativo del expediente | Ninguno adicional |
| **Transferir** | Nuevo abogado invitado; poder/mandato adjunto; plazos re-asignados | Poder adjunto + aceptación del nuevo abogado |
| **Cerrar** | Expediente pasa a estado final; plazos pendientes se listan para acción humana | Acta de cierre |

Reglas:
- Ningún expediente pasa a `CONTINUAR` por omisión. Si el conjunto no decide, el expediente queda en `DISPUTA` y bloquea el corte del subflujo (no bloquea la administradora, salvo que el expediente sea de administración).
- **Plazos judiciales y calendario de M22** migran siempre y mantienen alertas 90/60/30 días.
- El abogado saliente pierde acceso en `REVOCADO` a los expedientes transferidos. Conserva lectura solo si el mandato lo permite.
- Honorarios, cobranza judicial (G-LEGAL-COBRANZA) y acceso a cartera no se transfieren sin acta.
- Si el abogado accede a datos personales, aplica G-LEGAL-MSA (encargado de tratamiento).

*Decisión D3 (cerrada, configurable):* lectura del abogado saliente **30 días**, igual que M31; Legal confirma (§10).

## 7. Controles transversales

- **Dual control:** toda acción de revocación y de cambio de escritor la pide un usuario y la aprueba otro con permiso distinto (tesorero / presidente / administrador).
- **Conteos T0 y T1:** antes del corte y después del go-live se comparan conteos por entidad (unidades, PQRS abiertos, saldos de cartera, expedientes, plazos, facturas abiertas). Diferencia ≠ 0 bloquea `CERRADO`.
- **Hash del paquete:** cada export de salida y de entrada tiene SHA-256 registrado.
- **Auditoría:** eventos `transfer.*` con actor, aprobador, IP, versión de términos y entidad.
- **Notificación:** correo y aviso en app a las tres partes en cada cambio de estado. Texto es-CO.

## 8. Métricas y SLA

| Métrica | Objetivo |
| --- | --- |
| Revocación del saliente tras `RLS_SWITCH` | ≤ 1 h (100 % auditada) |
| Entidades con conteo T0 = T1 | 100 % antes de `CERRADO` |
| Plazos judiciales sin dueño tras corte | 0 |
| Facturas en tránsito sin reconciliar a 5 días del corte | 0 |
| Incidente P1 post-corte resuelto | ≤ 4 h |

## 9. Gates y responsables

| Gate | Pregunta a cerrar | Dueño |
| --- | --- | --- |
| G-MIGRATION-ADMIN | Flujo tripartito y ownership por entidad | Legal + CTO |
| G-FISC | Corte de período y transferencia de libro | CFO |
| G-LEGAL-OPS | Plazo de lectura (30 días), mandato y textos | Legal |
| G-LEGAL-COBRANZA | Expedientes de cobranza judicial en transferencia | Legal + CFO |

## 10. Decisiones (cerradas 2026-12-08)

| ID | Decisión | Evidencia en el repo | Revisión humana residual |
| --- | --- | --- | --- |
| D1 | Titular del contrato contable: **el conjunto** | Contador nunca es L1 (§2); M31 sólo mueve la administradora; un contrato con la administradora haría el cambio dependiente de M31 | Legal revisa plantilla del contrato contable |
| D2 | Abogado de litigio sigue al **mandato del conjunto** (por expediente) | §6 `transfer_decision` por expediente, sin default | Legal valida que el mandato no dependa de la administradora |
| D3 | Lectura del abogado saliente: **30 días** | Igual al plazo de M31; configurable por tenant, no es un valor legal fijado | Legal confirma el plazo; si cambia, sólo se edita la configuración |
| D4 | Contador de transición: **rol temporal con vencimiento fijo a 30 días**, prorrogable una vez con aprobación del conjunto | Coherente con dual control y revocación ≤1 h (G3, G5) | ninguna técnica |
| D5 | Facturas en tránsito en el corte: **se reconcilian al `coproperty_id`; no se reabren** el período fiscal cerrado | Período fiscal cerrado no se reabre (G6); reconciliación por entidad | CFO confirma el procedimiento contable |

## 11. Pendiente de implementación (E1+)

- Modelo de rol `contador_ph` y `abogado_externo` con escopo `coproperty_id` (sin L1).
- Tabla de ownership por entidad y job de revocación con estado `REVOCADO_PARCIAL`.
- Expediente M22 con campo `transfer_decision` obligatorio por expediente abierto.
- Tests de fuga: un contador o abogado no lee otro `coproperty_id`; tests de revocación tras corte.

## Referencias

- [M31 cambio de administradora](modulo-cambio-administradora.md)
- [M22 gestión jurídica](modulo-gestion-juridica.md)
- [M24 proveedores y contratos](modulo-proveedores-contratos.md)
- [Blueprint tenant RLS](../../../architecture/blueprint-tenant-rls.md)
- [Playbook onboarding CS](../../../implantacion/playbook-onboarding.md)
