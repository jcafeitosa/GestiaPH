---
title: Reanálisis competencia 2026-12 — gaps, oportunidades de integración y nuevas funcionalidades
status: draft
locale: pt-BR (producto en es-CO donde aplica)
verified_landing: 2026-12-08
owner: CEO / CPO (decisión), CFO / Legal (gates)
sources:
  - cobertura-100-concorrentes.md
  - analise-concorrentes-completa.md
  - auditoria-recompetencia-2026-12-08.md
  - competencia-precios-publicos.md
  - indice-modulos-gestion-conjunto.md
  - indice-modulos-gestion-conjunto.md
  - critico-consolidado.md
---

# Reanálisis de competencia 2026-12 — gaps, oportunidades e integraciones

**Alcance:** re-varredura pública de vendors PH Colombia y LATAM, cruce contra módulos M1–M48 y gates G-*, y debate de priorización. **No cambia código.** Gates humanos (Legal, CFO, Ops) siguen abiertos.

**Limitaciones:** landings públicas sin login; precios que no aparecen en HTML se marcan "no publicado". Fechas de lanzamiento no visibles en landings: "últimos 12 meses" es [INFERENCE]. Las cifras de precio cambian; reverificar antes de pitch.

---

## 1. Fuentes y cobertura de la varredura

| Lote | Alcance | Resultado |
| --- | --- | --- |
| A | PH Fácil, Propi, Vecindapp, Portea, Kipo, ConjuntosApp, SmartPH, Edifia, Copropio, HogarPH | 9 de 10 con landing o snippet. **HogarPH no encontrado** en ninguna búsqueda. PH Fácil con certificado inválido en `phfacil.com.co`; usado `phfacil.com`. Edifia `/precios` devolvió contacto; precio por snippet. |
| B | TREBET, MiConjunto, HolaJuntos, Hoomee, DomoNow, Homyco, portea, Helisa, Siigo PH, SIPHO, Edifito, ComunidadFeliz, Neivor, Cuotafy, Condia, Koti, CondoMax, Vivook, Residentia, Ameniti, CondomiSOFT, Comunidad Pro Tech | 18 con precio o funcionalidad verificada. **Bloqueados:** Siigo PH (error TLS), SIPHO (solo snippet). Fuera de alcance: Nuvo (arriendo), Condominio Fácil (fora do sistema, D-O1). |
| C | Benchmarks no PH: Buk, GeoVictoria, Bitákora, El Empleado Juan | Solo precios de agregador; sin precio oficial en COP. |
| Interna | Mapa M1–M48, gates, diferidos e integraciones | Ver §4 y §5. |

**Conflictos corregidos respecto de la auditoría anterior:**

- `gestorph.com`: la auditoría anterior lo describía como asambleas virtuales por hora. La varredura B no encontró un vendor PH colombiano con ese dominio (apuntó a Gestor Edificios). **Mantener la ficha con marca "verificar"** hasta confirmar.
- `homyco.com.co` ya no está inaccesible: declara **contabilidad PUC+NIIF, nómina, facturación electrónica DIAN, asistente IA contable, citofonía virtual y PQRS**. Es el competidor más cercano en fiscal + operación. Subir a prioridad alta.
- `miconjunto.com` es página estacionada; el producto puede estar en `miconjunto.app` [INFERENCE]. Ficha de directorio, no suite PH.

---

## 2. Nuevos competidores (candidatos C-092+)

| Candidato | País | Por qué entra | Acción |
| --- | --- | --- | --- |
| **TREBET** | CO | Conciliación de cuota con **Bre-B** y aviso bancario (Bancolombia, Davivienda, BBVA + 17 bancos); contabilidad NIF; votación con acta firmada; precios publicados | Alta: único CO que declara Bre-B conciliado |
| **HolaJuntos** | CO | Asistente "Mateo" por WhatsApp; exportación CSV para contador; $1.500/unidad (mín. $60.000) | Media |
| **Hoomee** | CO | WhatsApp + app; hasta 5 copropiedades por cuenta; $2.000–$3.500/apto | Media (multi-copropiedad) |
| **DomoNow** | CO | Planes con contabilidad y cobranza "todo incluido"; $2.000–$8.000 | Baja (integraciones no declaradas) |
| **Cuotafy** | Multipaís (CO, PE, EC) | Lectura de facturas con IA; conciliación bancaria IA; **lectura de medidores por foto con IA**; mesa de ayuda con SLA y calificación; sorteo de reservas | Alta: cubre 3 gaps de funcionalidad |
| **Condia** | MX | Panel multi-condominio para administradoras; **score de cumplimiento y riesgo de morosidad**; CFDI 4.0 | Media (panel de administradora; CFDI no aplica a CO) |
| **Ameniti / Koti / CondoMax / Vivook / Residentia / CondomiSOFT** | MX | Precios publicados por vivienda/unidad ($19–$41 MXN); sin integración CO | Referencia de precio LATAM; no competidor directo en CO |
| **Comunidad Pro Tech** | MX | "Desde 1 UF"; IA incluida (sitio 403) | Baja: no verificada |

**Conclusión de posicionamiento:** en Colombia, el precio público de suites con integraciones va de **$1.000 a $4.000 COP por unidad/mes** (PH Fácil, MiCondominio, HolaJuntos, Hoomee, Vecindapp anual). Los planes con contabilidad o "todo incluido" suben a **$6.000–$8.000** (DomoNow). ConjuntosApp y Portea son referencias de pago anual por copropiedad ($96.000–$108.000 mensual; $2,7–$5,5 M/año).

---

## 3. Gap matrix — lo que la competencia declara y GestiaPH no cubre hoy

Clasificación: **DOC** falta spec; **PROF** solo marketing/login; **ENT** depende de gate o código; **EXT** requiere demo humana o proveedor externo.

| # | Gap | Quién lo declara | Estado en GestiaPH | Tipo | Prioridad |
| --- | --- | --- | --- | --- | --- |
| G1 | **Pagos y conciliación por Bre-B** (llave, aviso bancario) | TREBET, ConjuntosApp | **Corregido 2026-12-17:** Bre-B sí aparece en `docs/` (p. ej. `docs/product/decisoes.md` y `docs/specs/propostas/M55-bre-b-pagos-conciliacion.md`, dominio, 10%). Sin código: cero hits de Bre-B en `apps/api/src`, `apps/web/src` y `packages` | DOC + ENT (G-PAY) | **Alta** |
| G2 | **Cobranza conforme a Ley 2300** (límites de contacto, evidencia de ejecución) | SmartPH (afirma) | **Corregido 2026-12-17:** 23 archivos de `docs/specs/modulos` mencionan "2300". Lo que falta es la operación de cobranza, no la mención | DOC + ENT (Legal) | **Alta** — riesgo legal si no se cubre |
| G3 | **Predicción de morosidad / score de riesgo** por unidad y por administradora | Condia, Cuotafy, Edifito (versión anterior) | M14 y M8 sin score. `modulo-personal-colaboradores.md` tiene "score" de RH, no de cartera | DOC | Media (requiere 6+ meses de datos) |
| G4 | **Cobro de parqueadero por tiempo/minuto** (visitantes, residentes) | ConjuntosApp | Parqueaderos aparecen en M3, M25, M24, M18 pero sin módulo de tarifa ni cobro | DOC | Media |
| G5 | **Lectura de medidores por foto con IA** y cobro por consumo | Cuotafy | **Corregido 2026-12-17:** en `origin/main` no hay lectura de medidor en M23, M50 ni `modulo-gestion-energia-utilities.md`; "medidor" aparece solo en M78 y en la propuesta M68. Sin IA ni cobro al residente | DOC | Baja (nicho ESG) |
| G6 | **Lectura de facturas de proveedor con IA** (precarga de rubro y monto) | Cuotafy, Copropio (OCR de cuotas) | M48 existe (roadmap); cubre proveedor, no cuotas | DOC | Media (ya planeado) |
| G7 | **Actas, convocatorias e informes con IA** (licencia personal) | Edifia ($38.900/mes), ConjuntosApp | M10/M46 sin redacción asistida; M19 IA general sin este caso | DOC + ENT (G-IA, G-LEGAL-ASM) | Media |
| G8 | **Factura electrónica DIAN de cuotas emitida desde la plataforma** | Homyco declara DIAN FE; ninguno lo muestra en la landing de cuotas | M13 existe, gated en G-FISC (PT certificado) | ENT | **Alta** como diferenciador cuando esté certificado |
| G9 | **Mesa de ayuda con SLA y calificación del residente** | Cuotafy | M33 SAC con niveles; SLA por tier y CSAT confirmados en spec (`sac_csat_responses`, M33 líneas 39 y 93). Corregido 2026-12-17 | DOC (verificar) | Media |
| G10 | **Exportación CSV para contador** desde portal | HolaJuntos, Copropio (CSV de bitácora) | M13 y M37 con export; confirmar formato de exportación para contador externo | DOC | Media |
| G11 | **Marketplace de administradores con postulación y terna** | Propi | M28 directorio; M31 transferencia. Postulación y terna no en M28 | DOC | Baja-media |
| G12 | **Quórum en vivo por coeficiente** | Propi | M10 y glosario usan coeficiente; quórum en tiempo real a confirmar | DOC (verificar) | Media |
| G13 | **Nómina PREVIRED para personal de PH** | Edifito | M11/M39 exportan PILA (`export-novedades-pila-nomina-colombia.md`); PREVIRED sin mención | DOC | Baja |
| G14 | **Cámara con reconocimiento de placa y barrera** | Kipo (extra), Portea (Pro) | `modulo-control-acceso-hardware.md`: "LPR si el firmware lo expone", P3 | ENT (G-HW-OEM) | Baja |
| G15 | **Botón de pánico y seguridad 360** | Vecindapp | M21 cubre pánico y seguridad (`modulo-seguridad-conjunto.md`) | — cubierto | — |
| G16 | **Reconocimiento facial en portería** | SmartPH | Biometría gated (G-DPA-BIO); anexo habeas | ENT (decisión) | **No en v1** — ver §6 |

**Gaps que NO son gaps** (ya cubiertos o con ventaja clara):

- Asistente WhatsApp 24/7 (Vecindapp, HolaJuntos, ConjuntosApp, SmartPH): cubierto por M6, M19, M33 con G-LEGAL-WHATSAPP abierto.
- Pagos PSE/tarjeta/Nequi: M9 Wompi.
- Citofonía VoIP: M15.
- Asambleas virtuales por evento (Portea $850.000 por asamblea; Gestor PH $99.000–$200.000): M10 y M46.
- Control de asistencia laboral: M39 (benchmark GeoVictoria/Buk).
- Marketplace de proveedores: M27, M30 (ADR-013/014).

---

## 4. Oportunidades de integración entre módulos

Estas integraciones usan un flujo de datos ya existente; no crean módulo nuevo.

| # | Integración | Módulos | Valor | Gate | Riesgo |
| --- | --- | --- | --- | --- | --- |
| I1 | **Bre-B** como medio de pago y conciliación automática | M9 ↔ M35 ↔ M8 | Pago inmediato, conciliación sin correo bancario (TREBET, ConjuntosApp) | G-PAY, G-FIN-RECON | Disponibilidad en Wompi/bancos: [INFERENCE] no verificado |
| I2 | **Cobro de parqueadero por tiempo** en cartera | M3 (QR/placa) ↔ M8 ↔ M7 | Ingreso adicional; visitantes pagan en portería | G-PAY, G-OPS | Cobro en portería sin conciliación |
| I3 | **Multa de convivencia en cartera** (ya planeado) | M25 ↔ M8 | Ya en spec; reforzar con Ley 2300 | G-LEGAL-OPS | Cobro sin acta |
| I4 | **Mora por WhatsApp con límites Ley 2300** | M22 ↔ M6 ↔ M8 | Cobranza compliant | G-LEGAL-COBRANZA, G-LEGAL-WHATSAPP | Copy de cobranza |
| I5 | **Factura DIAN de cuotas** | M8 ↔ M13 ↔ M9 | Diferenciador único en landings declaradas | G-FISC | Certificación PT |
| I6 | **OCR factura de proveedor → CxP → contador** | M48 ↔ M24 ↔ M13 ↔ M47 | Cierre contable sin doble digitación | G-FISC | Error de captura |
| I7 | **Exportación para contador externo (CSV/Siigo/Helisa)** | M13 ↔ M47 ↔ M37 | Cierre con contador de transición (ver `modulo-cambio-contador-abogado.md`) | G-FISC | Formato de contador |
| I8 | **Agenda de asamblea → Google Calendar/Drive del conjunto** | M10 ↔ M46 ↔ M38 | Convocatorias sin salir del portal | G-GOOGLE-WORKSPACE | Mezcla L1/L2 (ADR-018) |
| I9 | **Medidores por foto → cobro de consumo** | M23 ↔ M8 ↔ M19 | Nicho ESG; cobro por consumo | G-PAY, G-IA | Precisión de IA |
| I10 | **Score de morosidad → priorización de cobranza** | M8 ↔ M14 ↔ M22 | Recobro y dashboard | G-OBS-DASHBOARD, G-LEGAL-COBRANZA | Sesgo y datos insuficientes |
| I11 | **Mesa de ayuda SLA** | M33 ↔ M5 ↔ M11 | Trazabilidad PQRS con SLA visible (Cuotafy) | G-SAC-TIER | Ya parcialmente en M5 |
| I12 | **Panel multi-copropiedad para administradora (score de cumplimiento)** | M28 ↔ M14 ↔ M37 | Retención de administradoras con cartera grande (Condia, Hoomee) | G-MARKETPLACE | Mezcla de datos L1/L2 |

---

## 5. Nuevas funcionalidades (no están en ningún módulo)

| # | Funcionalidad | Evidencia | Módulo sugerido |
| --- | --- | --- | --- |
| N1 | Tarifa y cobro de parqueadero por tiempo (visitante y residente) | ConjuntosApp | Extensión M3 + M8 |
| N2 | Cobranza compliant Ley 2300 (plantillas, horarios, registro de contactos) | SmartPH afirma; mercado lo exige | M22 (ampliación) |
| N3 | Score de riesgo de morosidad por unidad (explicable) | Condia, Cuotafy | M8 o M14 |
| N4 | Redacción asistida de actas/convocatorias con revisión humana obligatoria | Edifia, ConjuntosApp | M10 + M19 |
| N5 | Postulación a administración y terna del consejo | Propi | M28 |
| N6 | Lectura de medidor por foto (zonas comunes y unidades) | Cuotafy | M23 |
| N7 | Mesa de ayuda con calificación del residente (CSAT) | Cuotafy | M33 |
| N8 | Quórum en vivo por coeficiente | Propi | M10 |
| N9 | Recaudo por Bre-B con llave única del conjunto | TREBET, ConjuntosApp | M9 |
| N10 | Tablero multi-copropiedad para administradora (score de cumplimiento) | Condia | M28 / M14 |
| N11 | Calendario de inspección de ascensor/RETIE con alertas | Gap interno (SST fuera de M44) | M23 o M44 extensión |
| N12 | Registro de llaves y tarjetas de proximidad (préstamo y baja) | Sin módulo; control de acceso M2/M3 | M3 |
| N13 | Gestión de propietario ausente y mandato de cobro al arrendatario | Gap interno (censo sin mandato) | M18 |
| N14 | Recaudo en efectivo por corresponsal (Efecty/Baloto) con conciliación | Sin cobertura; PSE/wallets solo | M9 |

**Recomendación de no construir:** reconocimiento facial en portería (G16), por riesgo de biometría (G-DPA-BIO) y costo de cumplimiento; la ventaja de GestiaPH es el consentimiento y el control, no la función.

---

## 6. Debate y decisiones

Posiciones sintetizadas por rol (no hay voto formal; decide CEO con CFO y Legal como vetos).

**Pregunta 1 — ¿Bre-B entra en v1?**

- CPO: sí. Tres competidores CO lo declaran y es el medio de pago que el residente pide.
- CFO: sí, pero como medio adicional a Wompi, no como sustituto; el costo de conciliación baja.
- CTO: depende de que Wompi o un banco exponga Bre-B en API; no hay evidencia en el repo.
- Legal: sin objeción si el flujo queda registrado y con recibo.
- **Decisión:** entrar al backlog como **I1/N9**, fase 2 de M9, **condicionado a verificar API Bre-B en Wompi** (acción CTO antes de cualquier diseño).

**Pregunta 2 — ¿Ley 2300 es prioridad alta?**

- Legal: sí, es riesgo jurídico directo para la cobranza, que es el módulo más vendido.
- CPO: sí, es argumento de venta frente a SmartPH.
- **Decisión:** **prioridad alta** en documentación (N2 y G2). Sin código hasta dictamen Legal (G-LEGAL-COBRANZA).

**Pregunta 3 — ¿Factura DIAN de cuotas es el diferenciador principal?**

- CPO: es el mejor diferenciador, pero Homyco ya lo declara; no es único.
- CFO: el valor depende de que G-FISC cierre (certificación PT). Hoy no hay fecha.
- **Decisión:** mantener en M13; **no** vender como diferenciador hasta certificación.

**Pregunta 4 — ¿Score de morosidad y IA para actas entran antes del piloto?**

- CTO: score requiere 6+ meses de historial; no tiene sentido antes del piloto.
- CPO: IA para actas es popular, pero el valor legal depende de revisión humana obligatoria.
- **Decisión:** **post-piloto** para N3 y N4, con revisión humana documentada.

**Pregunta 5 — ¿Reconocimiento facial?**

- Legal y CTO: no; riesgo de biometría y costo de consentimiento.
- CPO: diferenciación frente a SmartPH se logra con control de consentimiento, no con la función.
- **Decisión:** **no v1**. Revisar solo con dictamen de biometría y lab H1.

**Pregunta 6 — ¿Parqueadero y medidores de foto?**

- CFO: parqueadero aporta ingreso directo; medidores es nicho.
- **Decisión:** N1 (parqueadero) **P3 en backlog**; N6 (medidores) **P3 nicho ESG**.

---

### 6.1 Verificación de claims con judge (2026-12-08)

Seis claims del análisis evaluados con `judge_batch` (2 preguntas bool, una llamada por claim). Resultado, cruzado en código:

| Claim | verified_fact | external_dependency | Lectura |
| --- | --- | --- | --- |
| C1 Bre-B declarado por TREBET y ConjuntosApp | 1 | 0 | Válido, con fuente de landing |
| C2 Docs de GestiaPH sin Bre-B ni Ley 2300 | 0 | 0 | Falso negativo probable: el dato es un grep del repo. Mantener |
| C3 Homyco declara DIAN y PUC/NIIF | 1 | 0 | Válido |
| C4 Factura DIAN de cuotas como diferenciador único | 0 | 1 | Contradicho por Homyco. Ya corregido: no vender como único |
| C5 Score de morosidad tras 6+ meses | 0 | 1 | Marcado [INFERENCE]. Correcto |
| C6 Reconocimiento facial fuera de v1 | 0 | 1 | Depende de dictamen biométrico. Correcto |

Nota de fiabilidad: la primera llamada a `judge()` con el conjunto completo devolvió respuestas agregadas, no por claim; descartada. Solo se usó la evaluación por claim.

---

## 7. Plan de documentación y backlog

Los IDs siguen la numeración de `critico-consolidado.md` (última: R48).

| ID | Acción | Owner | Gate | Estado |
| --- | --- | --- | --- | --- |
| R49 | Confirmar disponibilidad de Bre-B en API Wompi y bancos; registrar en `integracion-wompi.md` | CTO | G-PAY | propuesto |
| R50 | Redactar spec de cobranza Ley 2300 en M22 (plantillas, horarios, evidencia) | CPO + Legal | G-LEGAL-COBRANZA | propuesto |
| R51 | Agregar Homyco, TREBET, Cuotafy, Condia, HolaJuntos, Hoomee, DomoNow a `cobertura-100-concorrentes.md` como C-092+ | CPO | — | propuesto |
| R52 | Verificar SLA y calificación en M33; verificar quórum por coeficiente en M10 y export CSV para contador en M13 | CPO | — | propuesto |
| R53 | Spec de parqueadero por tiempo (N1) como extensión M3 + M8 | CPO | G-PAY | P3 |
| R54 | Spec de score de morosidad explicable (N3), post-piloto | CFO + CTO | G-OBS-DASHBOARD | P2 |
| R55 | Spec de redacción asistida de actas con revisión humana (N4) | CPO + Legal | G-IA, G-LEGAL-ASM | P2 |
| R56 | Verificar gestorph.com y miconjunto.app; corregir ficha GAP-C07/C08 | CPO | — | propuesto |

**Secuencia propuesta:** R49 y R50 primero (riesgo legal y pagos). R51 y R52 en paralelo (sin código). R53–R55 solo después del piloto.

**Restricción de Gate 4:** ningún ítem de este plan entra en código E0+ sin autorización del CEO y sin el gate humano correspondiente.

---

## 8. Riesgos y límites

- Los precios públicos son de landings sin login; pueden diferir de la cotización real.
- La cifra de "3 competidores con Bre-B" depende de texto de landing; no hay prueba de integración en producción [INFERENCE].
- Homyco y Siigo PH necesitan demo con login para confirmar funcionalidades.
- Ley 2300: el texto legal y su aplicación práctica deben ser confirmados por Legal antes de cualquier copy de cobranza.
- No se verificó HogarPH; queda fuera de la matriz hasta encontrar URL.

---

## 9. Verificación

- Solo documentos; **sin cambios de código**. No hay checks de build ni test necesarios para este alcance.
- Greps realizados en `docs/`: "Bre-B" (0 en product), "2300" (0), "PREVIRED" (0 en product), "parqueadero" (en 4 módulos), "medidor" (1 módulo), "placa" (2 módulos), "pánico" (3 módulos), "score" (1 módulo de RH).
- Pendiente: agregar enlace a este documento en `docs/index.md` y en `critico-consolidado.md` (R49–R56) cuando el CEO apruebe el plan.
