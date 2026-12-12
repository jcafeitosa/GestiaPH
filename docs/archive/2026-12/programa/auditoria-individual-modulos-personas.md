---
title: Auditoría individual M1–M44 — personas administradora y consejo
status: accepted
locale: pt-BR
product_locale: es-CO
date: 2026-12-08
audience: CEO, CPO, gestor administradora, síndico/consejo
---

# Análisis módulo por módulo (oportunidades, gaps, lacunas)

**Lentes:**

| Persona | Qué exige del módulo |
| --- | --- |
| **Gestor P-ADM** (director + DPT-01–20) | Portfolio N conjuntos, estandarización, SLA, margen, auditoría |
| **Admin PH** (operación L2) | Día a día una copropiedad |
| **Síndico / consejo** (DB-D) | Fiscalización, aprobación, transparencia **sin** operar como empleado |
| **Colaboradores** (portería, RH, jurídico interno, contador) | Tareas acotadas, sin fugas de datos entre conjuntos |

**Leyenda lacuna:**

| Tipo | Significado |
| --- | --- |
| **DOC✅** | Spec producto canónica en `docs/product/` |
| **ENT** | Falta implementación GA en `apps/` |
| **UX** | Persona/shell incompleto para el rol |
| **EXT** | Abogado, DIAN, banco, lab hardware, demo competidor |
| **PROF** | Concorrente promete más en demo que nuestro código |

**Estado global:** cobertura atómica mercado **C-001–C-092** mapeada; esta auditoría es **profundidad operativa por rol**, no módulos órfãos.

---

## M1 — Directorio y onboarding

| Rol | Valor hoy (doc) | Lacuna / dolor | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Alta masiva unidades (P-CTR), multi-sede | ENT carga; sin **score de calidad de datos** al migrar | Wizard migración Siigo/Excel con checklist errores |
| Admin PH | CRUD unidades, coeficientes | UX: coeficiente comercial mixto sólo GAP-16 nicho | Validación Σ coeficientes = 100 % |
| Consejo | Lectura padrón copropietarios | UX: sin vista «quién vota» pre-asamblea | Export padrón M10 desde M1 |
| Colaborador adm. | — | — | Onboarding tareas M11 «primeros 30 días» |

**Melhoria:** vínculo explícito **unidad ↔ poder notarial** (M10 apoderado). **Novo módulo:** não — extensão M1.

---

## M2 — Acceso y roles

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Feature flags U44 por plan | ENT Better Auth prod; sin **delegación temporal** director→admin | Rol `suplente_director` con expiración |
| Consejo | Roles `presidente_consejo`… doc | ENT login consejo ≠ admin_ph en UI | SSO invitación consejero por email M36 |
| Contador / RF | P-CON scoped | UX: RF aún mezclado con `accountant` | Rol `revisor_fiscal` dedicado (R47) |

**Gap:** **UX** + **ENT**. Crítico para confianza consejo.

---

## M3 — Portería y acceso

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | KPI ingresos portfolio (W-D3) | PROF OEM 5 marcas vs 1 certificado | Tabla honesta Capa B en contrato |
| Portería P-CAM | QR, visitantes, lista negra | ENT app nativa Campo; sin offline robusto | Modo degradado + sync |
| Consejo | — | Sin visibilidad incidentes portería agregados | Widget DB-D «incidentes M21 ligados a acceso» |
| Seguridad DPT-08 | Bitácora | Minuta M11 aún proceso aparte | Unificar minuta ↔ visita M3 |

**Melhoria:** pre-registro WhatsApp (U46). **M novo:** não.

---

## M4 — Paquetería

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Flujo recepción→entrega | ENT; sin foto evidencia en GA | SLA 48 h KPI COO |
| Residente | Notificación | ENT push nativo | Código retiro en app |
| Consejo | — | No audita pérdidas recurrentes | Informe trimestral paquetes no reclamados |

**Gap ENT** P1 ext. E1.

---

## M5 — PQRS

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Ranking PQRS críticos W-D2 | ENT; SLA legal G-LEGAL-PQRS humano | Escalado auto a SAC M33 L1 |
| Consejo | — | PQRS **regulatorio** vs **convivencia** mezclado en percepción | Enlace a comité convivencia (ext. M25) |
| Residente | Radicado | ENT | Plazos Ley 675 en UI |

**Melhoria:** plantilla respuesta por tipo. No novo M.

---

## M6 — Comunicaciones

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Avisos, crisis GAP-23 playbook | ENT; Baileys G-LEGAL-WHATSAPP | Botón «modo crisis» M21+M6 |
| Consejo | Recibe convocatorias M10 | Sin acuse lectura consejero | Confirmación lectura acta borrador |
| Director | Comunicado portfolio | Sin aprobación consejo por conjunto | Flag «requiere no objeción consejo» |

**Gap EXT** WhatsApp; **ENT** canales.

---

## M7 — Reservas

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Zonas comunes, cupos | ENT; parqueadero visitante U15 spec suelta | Reglas max_occupancy + admin en nombre |
| Consejo | Aprueba reglamento uso | No vota cambios tarifas reserva sin M10 | Workflow M36 umbral tarifa social |

**Melhoria:** integrar cobro zona común → M8/M9.

**Código E2 dev (2026-12-08):** `GET/POST /v1/reservations`, UI `/admin/reservas` — fixtures; persistência Drizzle pendente.

---

## M8 — Cartera

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Mora agregada W-D1 | ENT ledger; acuerdos pago P2 | Simulador flujo caja mora portfolio |
| Consejo / tesorero | Lectura mora global | UX DB-D tesorería stub | Aprobación política cobranza M22 |
| Residente | Estado cuenta | ENT | Paz y salvo automático post-pago M9 |

**Crítico ENT** E3.

---

## M9 — Pagos en línea (Wompi)

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Financiero DPT-03 | PSE, wallets | ENT; checklist onboarding humano | Conciliación settlement → M35 |
| Consejo | — | No ve tasa éxito recaudo | KPI «% recaudo digital» portal L3 opcional |

**Gap EXT** onboarding comercio; **GAP-C10** OCR/Golden Pass competidores.

---

## M10 — Asambleas

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Secretario consejo | Convocatoria, acta, poderes M16 | ENT; virtual CO disclaimers Legal | Plantillas orden del día por tipo PH |
| Síndico | Quórum, votación | UX: presidente no diferenciado hasta M2 roles | Panel «quórum en vivo» DB-D |
| Gestor ADM | Soporte N asambleas | Sin calendario portfolio asambleas | Vista DB-A fechas ordinarias |

**Gap EXT** G-LEGAL-ASM; **ENT** E6.

---

## M11 — Mantenimiento / personal operativo

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | OT, turnos vigilancia | ENT; outsourcing vs planta disperso | UX única empleado vs proveedor personal |
| RH DPT-05 | KPI minutas B05 | ENT M39 integración | Taskboard inducción GAP-19 |
| Consejo | — | No ve backlog OT crítico | Informe trimestral M23+M11 en M32 A |

**Melhoria:** GPS consentimiento Habeas (doc OK).

---

## M12 — IoT / MQTT

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Tecnología DPT-15 | Puertas, sensores | **EXT** acta lab H1; ENT | Health por conjunto en M14 |
| Gestor ADM | — | 5 OEM marketing vs 1 cert | R36 crítico |
| Consejo | — | Sin entender «puerta no abre» | Status page ascensor/accès simplificado |

**Gap EXT** + **ENT** E2.

---

## M13 — Fiscal / contabilidad / DIAN

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Contador P-CON | PUC, FE, NIIF, exógena | **EXT** piloto DIAN; ENT | RADIAN recepción GAP-12 |
| Revisor fiscal | Firma balance | UX rol RF | Paquete export M34 P6 |
| Consejo | Paquete asamblea | ENT | Certificación contador workflow M32 A |
| Gestor ADM | Multi-libro por conjunto | Consolidado holding GAP-11 doc só | Dashboard cierre mes J24 |

**Maior gap operativo:** **EXT** G-FISC + **ENT** E4.

---

## M14 — Dashboards

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | DB-A portfolio | W-D4–D6 wireframes incompletos vs MVP | «Cierre mes» unificado M35+M13 |
| Consejo | DB-D P1 doc | ENT só `/consejo` stub E0.3 | Widgets W-D-C* reales |
| Plataforma L0 | DB-0 | ENT | W-P0–P8 |
| Colaborador | DB-F | ENT app Campo | Shell rol portería vs staff |

**Gap UX/ENT** transversal.

---

## M15 — Citofonía / VoIP

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Portería | Llamada residente J17 | ENT; partner vs build abierto | Fallback push si no contesta |
| Consejo | — | — | Política horarios llamadas |
| Gestor ADM | Costo minutos portfolio | Sin facturación L1 | Centro costos por conjunto |

**ENT** E6 ext.; **PROF** SmartPH/Kipo copy.

---

## M16 — Documentos y contratos

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Reglamento, actas GOV | ENT | Versionado reglamento + diff |
| Secretario consejo | Actas M10 | ENT M38 Drive duplicación | Fuente canónica: M16 vs Drive |
| Residente | Lectura PDF | ENT | Búsqueda full-text |

**Melhoria:** política retención 1581 por tipo doc.

---

## M17 — Encuestas ligeras

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Voto no asamblea | ENT | No confundir con M10 en UI |
| Consejo | Consulta vecinos | Útil pre-asamblea | Encuesta → ítem orden día M10 |

**Gap ENT**; doc ✅.

---

## M18 — Mudanzas y censos

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Vehículos, mascotas | ENT | Cobro mudanza → M8 |
| Portería | Autorización ingreso mudanza | ENT | Integración M3 visitante tipo mudanza |
| Consejo | Aprueba cupos parqueadero | Umbral M36 | — |

**ENT** E1 ext.

---

## M19 — IA y canales

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Inbox multicanal | ENT; G-IA | RAG por tenant ADR-008 |
| Admin PH | Sugerencia respuesta PQRS | ENT | Obrigatório humano approve |
| Consejo | — | Riesgo IA en decisiones | Bloquear IA en M32/M10 voto |

**PROF** vs SmartPH Sophi; **ENT** E6.

---

## M20 — Medios indoor

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Comunicaciones DPT-11 | Cartelería M6 | ENT player | Offline cache |
| Consejo | — | Aprueba contenido patrocinio | Gate G-MEDIA |
| Gestor ADM | Inventario pantallas portfolio | ENT W-A5 | SLA uptime pantalla |

**ENT** E2 ext.; gate G-MEDIA.

---

## M21 — Seguridad del conjunto

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Incidentes, rondas, pánico | ENT slice P1 | Simulacros M44 recordatorio |
| Consejo | Severidad alta | Widget DB-D incidentes | Acta simulacro M10 |
| Vigilancia | Rondas checklist | ENT app Campo | — |
| Gestor ADM | KPI seguridad portfolio | ENT | Benchmark GAP-24 opt-in |

**Melhoria:** enlace crisis GAP-23.

---

## M22 — Jurídico + centro cobranza

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Jurídico DPT-06 L1/L2 | Expedientes, plazos | ENT | SLA proceso judicial |
| Gestor ADM | Cobranza facturable L1→L2 | **EXT** contrato R35 | Dashboard honorarios M32 C |
| Consejo | Aprueba demanda | ENT M36 | Umbral litigio |
| Colaborador jurídico | Invitado abogado | ENT portal invitado | — |

**Gap EXT** G-LEGAL-COBRANZA + **ENT**.

---

## M23 — Patrimonio y activos

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Mantenimiento DPT-09 | Inventario, vida útil | ENT | OT preventiva auto desde vencimiento |
| Contador | Depreciación → M13 | ENT | — |
| Consejo | Aprueba reposición activo mayor | Umbral M32 B + M36 | — |
| Gestor ADM | Portfolio activos críticos | ENT | Mapa riesgo ascensor |

**Melhoria:** alimentar **M44** vencimientos.

---

## M24 — Proveedores

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Compras DPT-10 | CxP operativa | ENT | **M43** portal cotización |
| Consejo | Evalúa contratos vigilancia | ENT | Scorecard proveedor en licitación |
| Gestor ADM | Homologación portfolio | ENT | Lista aprobados L1 → todos L2 |

**Lacuna UX:** proveedor sin autoservicio até M43 ENT.

---

## M25 — Convivencia y sanciones

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Comparendos, manual | ENT | Comité convivencia workflow doc ✅ **ENT** |
| Consejo | Ratifica multa | Acta M10 | Separar rol comité vs consejo |
| Residente | Consulta manual | ENT | — |

**Melhoria:** GAP-P05 implementar UI.

---

## M26 — Seguros

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Pólizas, siniestros | ENT | Alerta renovación → M44 |
| Consejo | Aprueba póliza todo riesgo | M36 | — |
| Gestor ADM | Portfolio siniestros abiertos | ENT | — |

**ENT** E6 ext.

---

## M27 — Vitrine profissionais

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Opt-in prestadores M24 | ENT; G-MARKETPLACE | Disclaimer origen datos |
| Residente | Busca plomero | ENT | Lead tracking |
| Consejo | — | Conflito interés M34 | — |

**ENT** + **EXT** Legal ads/marketplace.

---

## M28 — Directorio administradoras

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Conjunto P-COP | Busca administradora | ENT | Verificación licencia (manual) |
| Gestor ADM | Ficha B2B | ENT | NPS conjuntos asociados |

**ENT**; doc ✅.

---

## M29 — Ads

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Revenue campañas | ENT; G-ADS | Aprobación consejo J14 |
| Consejo | Aprueba patrocinio | ENT | Menores / sectorial R40 |
| Residente | Ve anuncio | ENT | Opt-out 1581 |

**EXT** Legal + **ENT**.

---

## M30 — Catálogo parceiros app

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Curador ofertas | ENT J15 | — |
| Residente | Redime cupón | ENT | — |
| Consejo | Política comercial locales | — | — |

**ENT** marketplace bundle.

---

## M31 — Cambio administradora

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Conjunto / síndico | Inicia traspaso | ENT; **EXT** acta Legal | Triple consentimiento UX crítica |
| Gestor ADM saliente | Export | ENT | Corte M35 conciliación |
| Entrante | Import | ENT | Playbook CCS |

**Gap EXT** G-MIGRATION-ADMIN + **ENT**.

---

## M32 — Rendición, licitación, transparencia

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Consejo | Parte A aprobación, Parte C prestación L1 | ENT; **EXT** dictamen Legal GA | DB-D W-D-C2 central |
| Residente | Portal L3 | ENT | Niveles mínimo/estándar/ampliado |
| Gestor ADM | Parte C honorarios SLA | DOC✅ | KPI automático SAC L1 |
| Compras | Parte B licitación | ENT M43 | PROF GAP-C04 demo |

**DOC✅ forte; ENT** é o gap #1 percepção consejo.

---

## M33 — SAC multinivel

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | L1 conjuntos clientes | ENT; **EXT** roster SAC-L0 | SLA factura SaaS |
| Admin PH | L2 residente | ENT | Separar de PQRS M5 |
| Consejo | — | Escala a administradora | Ticket «prestación admin» tipo |

**EXT** Ops acta + **ENT**.

---

## M34 — Compliance y auditoría

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Control interno DPT-20 | Checklists, audit log | ENT | **M44** unificar vencimientos |
| Consejo | Conflicto interés compras | ENT | Declaración anual consejero |
| Gestor ADM | 1581 portfolio | ENT | — |
| Revisor fiscal | Export P6 | ENT | — |

**EXT** disclaimers Legal; **ENT** transversal.

---

## M35 — Finanzas y conciliación

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Financiero DPT-03 | L0/L1/L2, match banco | DOC✅; **EXT** piloto banco MCP | J24 fecho mes |
| Tesorero consejo | Lectura cuentas | UX ENT | Aprobación pagos umbral |
| Gestor ADM | Tesorería portfolio | ENT | Separar honorarios admin libro |

**Gap #2 financeiro:** **EXT** + **ENT** E4 ext.

---

## M36 — Aprobaciones y firma (GestiaPH Sign)

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Síndico | Doble/triple/pleno | ENT prod; módulo nativo doc | Cola DB-D W-D-C3 |
| Secretario | Actas M10 | ENT | Plantillas firma |
| Gestor ADM | Pagos conjunto | ENT | — |
| Proveedor externo | — | Sin firma en M43 | Firma adjudicación |

**EXT** G-LEGAL-ESIGN; moat alto; **ENT** crítico consejo.

---

## M37 — Observabilidad dashboards

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Plataforma L0 | Uso widgets | ENT | ADR OTel R37 |
| Gestor ADM | Adopción por conjunto | ENT | Coaching conjunto bajo uso |
| Consejo | — | Privacidad uso | Sin vigilar residente individual |

**ENT** E5 ext.

---

## M38 — Google Workspace

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | Gmail/Calendar/Drive conjunto | ENT; **EXT** DPA Google | Matriz CRUD por rol |
| Secretario consejo | Agenda asamblea | ENT duplicación M16 | Sync unidireccional elegido |
| Gestor ADM | Email corporativo L1 | ENT | — |

**EXT** G-GOOGLE-WORKSPACE.

---

## M39 — Asistencia / ponto Colombia

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| RH DPT-05 | Turnos, marcación, Ley 2101 | ENT; **EXT** lab reloj | Export PILA GAP-10 |
| Gestor ADM | Paridad GeoVictoria/Buk | **PROF** GAP-C11 | Integración nómina partner |
| Consejo | — | No laboral individuo | Solo indicadores agregados personal |

**EXT** Legal bio + hardware.

---

## M40 — Cliente escritorio

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | GAOS desktop | ENT spike S1–S5 | OpenBot plugin ADR-015 |
| Colaborador | — | — | — |

**ENT** E5; opcional canal.

---

## M42 — Agent OS (GAOS)

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Gestor ADM | Automatizar conciliación, SAC | ENT E5 | Tools MCP internos |
| Admin PH | Asistente PQRS | G-IA | Human-in-the-loop |
| Consejo | — | Prohibir auto-approve M36 | Policy M34 |

**ENT**; dependência M19.

---

## M43 — Portal proveedor

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Compras / consejo | Sobre cerrado M32-B | DOC✅; **ENT** | Integrar evaluación matriz |
| Proveedor | Token extranet | ENT | Firma propuesta M36 opcional |
| Gestor ADM | Menos WhatsApp cotización | ENT | Auditoría M34 |

**Prioridade ENT** E4 ext. pós M32-B core.

---

## M44 — Calendario obligaciones

| Rol | Valor | Lacuna | Oportunidad |
| --- | --- | --- | --- |
| Admin PH | «Qué vence este mes» | DOC✅; **ENT** | SST GAP-21 + DIAN + ascensor |
| Consejo | Obligaciones con acta | ENT DB-D tab | Voto prórroga |
| Gestor ADM | Portfolio vencidos | ENT DB-A | — |
| Compliance DPT-20 | Checklist vivo | ENT link M34 | — |

**Alto valor percebido; ENT** E5 ext.

---

## Candidatos a **novos** módulos (pós M44)

| ID propuesto | Nombre | Justificación | Alternativa |
| --- | --- | --- | --- |
| **M45** | **Tesorería consejo / fondos especiales** | Fondo imprevistos, cotizaciones extraordinarias — tesorero pide rol propio | Ext. M8 sub-ledger |
| **M46** | **Secretaría de asamblea** | Paquete M10+M16+M38 para secretario (no sólo rol) | Melhoria UX M10 |
| **M47** | **Integración contable viva (Siigo/Helisa)** | Administradoras maduras GAP-C01 | U32 migração batch apenas |
| **M48** | **OCR facturas proveedor** | GAP-C10 competencia Copropio | RADIAN GAP-12 primeiro |

**CEO recomendação:** não abrir M45–M48 em doc até **M32/M35/M36 ENT**; priorizar **extensões** e **M43/M44 ENT**.

---

## Síntesis por departamento (P-ADM)

| DPT | Módulos backbone | Mayor gap hoy |
| --- | --- | --- |
| 01 Dirección | M14, M32-C | ENT dashboards + SLA admin→conjunto |
| 02 Administrativo | M1,M4,M5,M6,M16,M18 | ENT operación diaria |
| 03 Financiero | M8,M9,M35 | ENT + piloto banco |
| 04 Contabilidad | M13 | EXT DIAN + ENT |
| 05 RH | M11,M39 | ENT + EXT PILA/hardware |
| 06 Jurídico | M22,M25,M10 | ENT + EXT contratos |
| 07 Portería | M3,M4,M12 | ENT Campo + EXT OEM |
| 08 Seguridad | M21 | ENT |
| 09 Mantenimiento | M11,M23 | ENT preventivo |
| 10 Compras | M24,M32-B,M43 | ENT portal proveedor |
| 11 Comunicaciones | M6,M20,M19 | ENT + EXT WA |
| 12 Gobierno | M10,M17,M36 | ENT + UX consejo |
| 13 Seguros | M26 | ENT |
| 14 Convivencia | M25 | ENT comité |
| 15 Tecnología | M12,M37 | ENT |
| 16 Marketplace | M27–30 | ENT + EXT Legal |
| 17 Traspaso | M31 | EXT Legal |
| 18 SAC | M33 | EXT Ops + ENT |
| 19 Transparencia | M32 | ENT portal |
| 20 Control | M34,M44,M37 | ENT |

---

## Síntesis consejo / síndico (qué falta sentir «control»)

1. **DB-D ENT** con M32 + M36 reales (hoy stub E0.3).
2. **Aprobaciones** visibles sin depender del admin PH.
3. **Prestación administradora** M32-C y **transparencia** L3 en el mismo relato.
4. **Calendario** M44 con obligaciones que el consejo debe firmar.
5. **Sin mezclar** votos legales M10 con encuestas M17.
6. **Revisor fiscal** con rol propio, no solo contador.

---

## Estado implementación código (2026-12-08)

| P | Item | Doc | Código dev slice |
| --- | --- | --- | --- |
| P0 | DB-D + M36 + M32 widgets | ✅ | ✅ `council` + `governance` |
| P0 | Cierre mes M35 | ✅ | ✅ `finance/month-close` |
| P1 | M44 calendario | ✅ | ✅ `obligations` |
| P1 | M5/M33/M3/M4 MVP | ✅ | ✅ rotas + `/admin` `/porteria` |
| P1 | M43 portal | ✅ | ✅ token público |
| P2 | M27–M30, M19/M42 | ✅ | 🔲 |
| EXT | DIAN, banco, Legal GA | ✅ | 🔲 |

Ver [acta-p0-p1-auditoria-implementacao.md](acta-p0-p1-auditoria-implementacao.md) e [api-slice-p0-p1-auditoria.md](../../../engineering/api-slice-p0-p1-auditoria.md).

## Prioridad CEO (impacto gestor + consejo × esfuerzo)

| P | Item | Módulos |
| --- | --- | --- |
| P0 | Shell consejo + cola M36 + rendición M32 | M14, M32, M36, M2 |
| P0 | Cierre mes financiero | M35, M13, M9 |
| P1 | Portal proveedor + licitación | M43, M32-B, M24 |
| P1 | Calendario obligaciones + SST | M44, M34, M21 |
| P1 | PQRS + SAC + portería MVP | M5, M33, M3, M4 |
| P2 | Marketplace / ads | M27–M30 |
| P2 | IA / GAOS | M19, M42 |

---

## Referencias

- [catalogo-modulos.md](catalogo-modulos.md)
- [modelo-departamentos-perfil-cliente.md](../../../product/modelo-departamentos-perfil-cliente.md)
- [personas-consejo-roles-rbac.md](../../../product/personas-consejo-roles-rbac.md)
- [analise-lacunas-areas-governanca.md](analise-lacunas-areas-governanca.md)
- [auditoria-recompetencia-2026-12-08.md](../../../product/auditoria-recompetencia-2026-12-08.md)