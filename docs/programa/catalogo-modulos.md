# Catálogo master de módulos (M1–M14)

Priorización alinhada à **soma** competitiva ([posicionamento](../product/posicionamento-soma-competidores.md)) e diferenciais D1–D10.

**Canônico programa (2026-12-07):** IDs **M1–M14** e épicas UX **UX-D1–UX-D8** reconciliados com o [debate CPO](debates/debate-cpo.md). Épicas de código **E0–E6** seguem [debate CTO](debates/debate-cto.md) e [blueprint](../architecture/blueprint-desenvolvimento.md); implementação permanece **bloqueada** até mandato CEO ([critico-consolidado.md](critico-consolidado.md)).

Identificadores **M\*** são contrato de produto; código usa inglês (`porteria`, `pqrs`, …).

## Tabla maestra

| ID | Nombre (es-CO) | Descripción breve | Doc producto | Superficie | P. demo | Épica ing. | Épica UX doc |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **M1** | Directorio y onboarding | Unidades, copropietarios, residentes, coeficientes mínimos | [empresa administradora](../product/modulo-empresa-administradora.md) | Web admin | **P0** | E0 | UX-D1 |
| **M2** | Acceso y roles | Auth multi-tenant, RBAC por copropiedad | empresa admin | Todas | **P0** | **E0** | (transversal) |
| **M3** | Portería y acceso | Visitantes, QR, bitácora, ingreso | [hardware](../product/modulo-control-acceso-hardware.md), [mercado](../product/mercado-inicial-colombia.md) | PWA Campo | **P0** | **E1** | UX-D2, UX-D6 |
| **M4** | Paquetería | Recepción y entrega de correspondencia | mercado | PWA Campo | P1 | E1 ext. | — |
| **M5** | PQRS | Radicado, plazos configurables, historial | mercado | Web + PWA Residente | **P0** | **E1** | UX-D3 |
| **M6** | Comunicaciones | Avisos al conjunto (push/email) | mercado | Web + canales | **P0** | E1–E2 | UX-D4 |
| **M7** | Reservas | Zonas comunes, calendario | mercado | PWA Residente | P1 | E2+ | — |
| **M8** | Cartera | Cuotas, estados de cuenta | [pagos](../product/modulo-pagos-residente.md) | Web + Residente | P1 lectura / P2 edición | **E3** | UX-D7 |
| **M9** | Pagos en línea | PSE, wallets (Wompi) | [integracion-wompi](../engineering/integracion-wompi.md) | PWA Residente | P2 | E3 | — |
| **M10** | Asambleas | Convocatoria, quórum, votación, acta | mercado | Web + Residente | P2 | **E6** | — |
| **M11** | Mantenimiento | Órdenes de trabajo staff | [personal](../product/modulo-personal-colaboradores.md) | PWA Campo | P2 (slice demo) | E5 | UX-D6 |
| **M12** | IoT / MQTT | Puertas, sensores, automatización | hardware, [blueprint](../architecture/blueprint-desenvolvimento.md) | API + Campo | demo story | E2 | — |
| **M13** | Contabilidad, DIAN, NIIF | Libro, export, rol contador | [contabilidad](../product/modulo-contabilidad-dian-niif.md) | Web `/contador` | P2 | **E4** | — |
| **M14** | Dashboards ejecutivos | KPIs operativos y portfolio | posicionamento D7 | Web Director / Admin | P0 slice | Transversal | UX-D5 |

**Leyenda prioridad demo:** P0 = narrativa obligatoria 15–20 min; P1 = segunda reunión; P2 = post-cierre comercial.

> **Nota histórica:** versões anteriores do hub CEO numeravam módulos de forma diferente (ex. PQRS como M4). Use **esta tabela** em dashboards, jornadas e debates novos.

## Épicas de implementação (código E0–E6)

| Épica | Módulos (M1–M14) | Primeiro incremento técnico | Gates (crítico) |
| --- | --- | --- | --- |
| **E0** | M1, M2 | Auth multi-tenant, `management_company_id`, RLS skeleton, health | G-TENANT, G-STAGING |
| **E1** | M3, M4, M5, M6 (MVP) | CRUD visitantes, PQRS radicado, outbox plazos, API + páginas es-CO stub | G-TENANT, G-LEGAL-PQRS |
| **E2** | M12, M7 (opc.) | Adapter OEM + ingest MQTT cloud; reservas se capacidade | G-HW-OEM |
| **E3** | M8, M9 | PaymentIntent, Wompi webhook, cartera ledger stub | G-FISC, G-PAY |
| **E4** | M13 | PUC + comprobante manual; cola DIAN sandbox | G-FISC |
| **E5** | M11 | Staff tasks + turnos API | G-TENANT |
| **E6** | M10 | Asamblea convocatoria MVP | G-LEGAL-ASM |

*Horizonte 90d debate CTO: E0→E1→E2 endurecimento; cartera/pagos fora do dia 90.*

## Épicas UX demo (UX-D1–UX-D8)

Renomeadas no debate CPO (onde figuravam como E1–E8) para **não colidir** com E0–E6 de engenharia.

| UX | Entregable documental / diseño | Módulo |
| --- | --- | --- |
| UX-D1 | Conjunto demo cargable &lt; 10 min (wire + copy es-CO) | M1 |
| UX-D2 | Flujo residente → portería &lt; 60 s | M3 |
| UX-D3 | PQRS crear + lista + SLA visual | M5 |
| UX-D4 | Aviso tras evento portería | M6 |
| UX-D5 | Dashboard Admin (4 widgets) + Director (3) | M14 |
| UX-D6 | PWA Campo: shells portería/staff + PIN | M3, M11 |
| UX-D7 | Estado de cuenta mock coherente (solo lectura) | M8 |
| UX-D8 | Design system es-CO (tokens, contraste, glosario UI) | Transversal |

Ver [dashboards-personas.md](dashboards-personas.md), [jornadas-usuario.md](jornadas-usuario.md).

## Dependências entre módulos

```mermaid
flowchart TD
  M2[M2 Auth] --> M1[M1 Directorio]
  M1 --> M3[M3 Portería]
  M3 --> M6[M6 Comunicaciones]
  M1 --> M5[M5 PQRS]
  M5 --> M6
  M2 --> M14[M14 Dashboards]
  M3 --> M14
  M5 --> M14
  M8[M8 Cartera] -.->|P1 mock| M14
  M3 --> M12[M12 MQTT]
  M8 --> M9[M9 Pagos]
  M8 --> M13[M13 Contabilidad]
```

## Exclusiones explícitas (fase programa)

- Facturación electrónica DIAN como promesa de producto terminado (M13 + E4).
- Cumplimiento automático Ley 675 en copy (solo plazos configurables + legal).
- Seis aplicaciones nativas en tienda (ver debate CPO rodada 2).
- Biometría en portería por defecto (gate G-DPA-BIO).

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-07 | Reconciliação CEO + debate CPO: M1–M14, UX-D\*, E0–E6, links produto |

### Sub-capacidades em M1–M14 (paridad explícita)

| Sub-cap. | es-CO | Módulo | U# |
| --- | --- | --- | --- |
| Lista negra visitante | Bloqueo por documento/placa | M3 | U39 |
| Pre-registro WhatsApp | Enlace visitante → portería | M3 + M6 | U46 |
| Parqueadero visitante | Cupo temporal ligado a visita | M7 ext. | U15 |
| Feature flags por plan | Módulos activables | M2 | U44 |
| Onboarding constructora | Carga masiva unidades | M1 | U48 |
| Migración legado | Excel / Siigo / ERP | M1 + M13 | U36, U32 |
| Flujo Copropio | Residente avisa → admin → vigilante | M3 | U47 |

> **Nota histórica:** versões anteriores do hub CEO numeravam módulos de forma diferente (ex. PQRS como M4). Use **esta tabela** em dashboards, jornadas e debates novos.


## Plano de integrações (M21–M26)

Submódulos documentais alinhados às votações **D1–D5** ([judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md), canónico main); **não** duplicam IDs M1–M14.

| ID | Nombre (es-CO) | Decisión programa (D*) | Épica ing. | Gate |
| --- | --- | --- | --- | --- |
| **M21** | Wompi — titular por copropiedad | D1 | E3 | G-PAY |
| **M22** | Pasarela — checkout y settlement | D1 | E3 | G-PAY |
| **M23** | Aliado PT DIAN (sandbox→prod) | D2 | E4 | G-FISC |
| **M24** | WhatsApp / comunicaciones transaccionales | D3 | E1–E2 | G-OPS |
| **M25** | Edge acceso en conjunto | D4 | E2 | G-HW-OEM |
| **M26** | MQTT producción — ACL y datos | D5 | E2 | G-HW-OEM |

Detalhe técnico futuro: ADR-002 (pagos), ADR-004 (OEM/MQTT) quando versionados no repo principal.


## Operación extendida (M15–M17)

IDs reservados COO; **no** colisionan con integraciones M21–M26. Wireframes UI: prefijo **OPS-WF** ([wireframes-texto-ops-wf.md](wireframes-texto-ops-wf.md)).

| ID | Nombre (es-CO) | Doc producto | Épica doc |
| --- | --- | --- | --- |
| **M15** | Patrimonio y activos | [patrimonio](../product/modulo-patrimonio-activos.md) | E5 |
| **M16** | Proveedores y compras | [proveedores](../product/modulo-proveedores-contratos.md) | E5+ |
| **M17** | Operación multi-sede | [operación multi-sede](../product/modulo-operacion-multi-sede.md) | E5 / onboarding DB-B |

Índice departamento: [departamento-administrativo-operaciones.md](../product/departamento-administrativo-operaciones.md). Debate: [debate-coo.md](debates/debate-coo.md).


## Marketplace y dashboards (M27–M30)

Canónico main + [wireframes-texto/m27-m30](wireframes-texto/README.md). Relacionado: [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md).

| ID | Nombre (es-CO) | Descripción breve | Superficie |
| --- | --- | --- | --- |
| **M27** | Marketplace conjunto | Catálogo de servicios/proveedores del conjunto (demo doc) | Web + Residente |
| **M28** | Ofertas y cupones | Campañas es-CO sin hardcode PSP | Web Admin |
| **M29** | Dashboard integrado Director | KPIs M8/M5/M14 cross-sede | Web Director |
| **M30** | Dashboard integrado Admin | Operación diaria + integraciones M21–M26 | Web Admin PH |
| **M31** | Transferencias y conciliación | Lotes post-Wompi, excepciones cartera↔banco | Web Admin PH |

*Pantallas: main `wireframes-texto/m27`–`m30`; flujos M31: [blueprint](../architecture/blueprint-desenvolvimento.md) (`transfer/`, shell DB-F).*
