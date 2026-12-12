# Catálogo master de módulos (M1–M75, sem M41)

> Estado/completude por módulo: [índice único de módulos](../../../modulos/README.md) (auditoria 2026-12). Este catálogo registra ID, nome e escopo; não duplicar estado aqui.


Priorización alinhada à **soma** competitiva ([posicionamento](../../../product/posicionamento-soma-competidores.md), **U1–U55**) e diferenciais D1–D12. **Cobertura 100 % competidores:** [cobertura-100-concorrentes.md](../../../product/cobertura-100-concorrentes.md). **Áreas operación conjunto:** [indice-modulos-gestion-conjunto.md](../../../product/indice-modulos-gestion-conjunto.md).

**Canônico programa (2026-12-09 + CEO 2026-12-08):** IDs **M1–M53, sem M41** (tabela master M1–M53; M41 não existe). Integrações técnicas usam **INT-\*** (ata [G0-1](acta-g0-1-renumeracion-catalogo.md), 2026-12-08), não IDs de módulo. M15–M16 COO consolidados em M23 e M24; M17 operação multi-sede é extensão de M14 (ata G0-1). (M15–M19 paridad; M20 cartelería **D11**; **M21–M26** áreas conjunto; **M27–M30** marketplace **D15** — vitrine, administradoras, ads, parceiros). UX **UX-D1–UX-D9** + backlog UX áreas M21–M30. Épicas de código **E0–E6** seguem [debate CTO](debates/debate-cto.md) e [blueprint](../../../architecture/blueprint-desenvolvimento.md); implementação permanece **bloqueada** até mandato CEO ([critico-consolidado.md](critico-consolidado.md)).

Identificadores **M\*** são contrato de produto; código usa inglês (`porteria`, `pqrs`, …).

**Clientes móviles:** apps nativas **iOS (Swift)** y **Android (Kotlin)** — [modulo-apps-moviles-nativas.md](../../../product/modulo-apps-moviles-nativas.md). Demo Capa A pode usar web/PWA; **promessa Capa B** = tiendas App Store / Play.

**Departamentos (RH, jurídico, financiero, administrativo, …):** paquetes por perfil cliente — [modelo-departamentos-perfil-cliente.md](../../../product/modelo-departamentos-perfil-cliente.md) (**DPT-01–DPT-20**, **P-ADM** … **P-OTR**).

**Governança e serviço (CEO 2026-12-08):** **M32** rendición + licitaciones · **M33** SAC 3 niveles · **M34** compliance y auditoría — [lacunas](analise-lacunas-areas-governanca.md).

## Tabla maestra

| ID | Nombre (es-CO) | Descripción breve | Doc producto | Superficie | P. demo | Épica ing. | Épica UX doc |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **M1** | Directorio y onboarding | Unidades, copropietarios, residentes, coeficientes mínimos | [empresa administradora](../../../product/modulo-empresa-administradora.md) | Web admin | **P0** | E0 | UX-D1 |
| **M2** | Acceso y roles | Auth multi-tenant, RBAC por copropiedad | empresa admin | Todas | **P0** | **E0** | (transversal) |
| **M3** | Portería y acceso | Visitantes, QR, bitácora, ingreso | [hardware](../../../product/modulo-control-acceso-hardware.md), [mercado](../../../product/mercado-inicial-colombia.md) | App Campo nativa + web demo | **P0** | **E1** | UX-D2, UX-D6 |
| **M4** | Paquetería | Recepción y entrega de correspondencia | [paquetería](../../../product/modulo-paqueteria-correspondencia.md) | App Campo nativa | P1 | E1 ext. | — |
| **M5** | PQRS | Radicado, plazos configurables, historial | mercado | Web + App Residente nativa | **P0** | **E1** | UX-D3 |
| **M6** | Comunicaciones | Avisos al conjunto (push/email) | [comunicaciones](../../../product/modulo-comunicaciones-conjunto.md) | Web + canales | **P0** | E1–E2 | UX-D4 |
| **M7** | Reservas | Zonas comunes, calendario | [reservas](../../../product/modulo-reservas-zonas-comunes.md) | App Residente nativa | P1 | E2+ | — |
| **M8** | Cartera | Cuotas, estados de cuenta | [pagos](../../../product/modulo-pagos-residente.md) | Web + Residente | P1 lectura / P2 edición | **E3** | UX-D7 |
| **M9** | Pagos en línea | PSE, wallets (Wompi) | [integracion-wompi](../../../engineering/integracion-wompi.md) | App Residente nativa | P2 | E3 | — |
| **M10** | Asambleas | Convocatoria, quórum, votación, acta | [asambleas](../../../product/modulo-asambleas-copropiedad.md) | Web + Residente | P2 | **E6** | G-LEGAL-ASM |
| **M11** | Mantenimiento | Órdenes de trabajo staff | [personal](../../../product/modulo-personal-colaboradores.md) | App Campo nativa | P2 (slice demo) | E5 | UX-D6 |
| **M12** | IoT / MQTT | Puertas, sensores, automatización | hardware, [blueprint](../../../architecture/blueprint-desenvolvimento.md) | API + Campo | demo story | E2 | — |
| **M13** | Fiscal completo: contabilidad, DIAN, NIIF | Libro, FE/RADIAN/exógena, rol contador | [fiscal DIAN](../../../product/modulo-fiscal-completo-dian.md) · [contabilidad](../../../product/modulo-contabilidad-dian-niif.md) | Web `/contador` | P2 | **E4** | — |
| **M14** | Dashboards ejecutivos | KPIs L0 plataforma + operativos portfolio/conjunto; shells **DB-0–F**; portfolio ops multi-sede (ext.) | [plataforma](./dashboard-plataforma-saas.md), [mapa](./mapa-dashboards-completo.md), [clientes-dashboards](./modelo-clientes-dashboards-integrados.md), [multi-sede](../../../product/modulo-operacion-multi-sede.md) | Web `/platform` + apps | P0 slice cliente; L0 E1+ | Transversal | UX-D5 |
| **M15** | Citofonía y VoIP | Llamadas portería–residente; partner o build | [citofonía](../../../product/modulo-citofonia-voip.md) | App Residente + Campo | P2 (Capa C parcial) | E6 ext. | G-MOBILE-STORE |
| **M16** | Documentos y contratos | Repositorio residente; actas adjuntas | [documentos](../../../product/modulo-documentos-contratos.md) | Web + Residente | P2 | E6 ext. | G-LEGAL-ASM |
| **M17** | Encuestas | Votación ligera no asamblea | [encuestas](../../../product/modulo-encuestas-votacion-ligera.md) | Web + Residente | P2 | E6 ext. | G-LEGAL-ASM |
| **M18** | Mudanzas y censos | Traslado, mascotas, vehículos | [mudanzas](../../../product/modulo-mudanzas-censos.md) | Web + Residente + Campo | P2 | E1 ext. | G-LEGAL-OPS |
| **M19** | IA y canales | Inbox WA/email/Telegram; Portero IA; Sophi-like | [IA canales](../../../product/modulo-ia-canales-multicanal.md) | Todas | P2 (stub Capa A) | E6 + transversal | **G-IA** |
| **M20** | Medios indoor | Cartelería digital en áreas comunes; listas, reproductores, vínculo avisos | [medios-indoor](../../../product/modulo-medios-indoor.md) | Web admin + player kiosk | P2 (1 pantalla demo) | E2 ext., E6 ext. | UX-D9 |
| **M21** | Seguridad del conjunto | Incidentes, rondas, pánico, CCTV ref., emergencias | [seguridad](../../../product/modulo-seguridad-conjunto.md) | Web + PWA Campo | P1 slice | E5 ext. | — |
| **M22** | Gestión jurídica | Expedientes, centro jurídico (asesoría + cobranza L1/L2), plazos, contratos | [jurídico](../../../product/modulo-gestion-juridica.md) · [dashboard centro](../../../product/modulo-dashboard-asesoria-juridica-cobranza.md) | Web `/centro-juridico` + invitado abogado | P2 | E6 ext. | G-LEGAL-COBRANZA |
| **M23** | Patrimonio y activos | Inventario bienes comunes, vida útil, mantenimiento | [patrimonio](../../../product/modulo-patrimonio-activos.md) | Web | P2 | E5 ext. | — |
| **M24** | Proveedores | Terceros, órdenes, facturas, evaluación | [proveedores](../../../product/modulo-proveedores-contratos.md) | Web | P2 | E4 ext. | — |
| **M25** | Convivencia y sanciones | Manual, comparendos, multas vía acta | [convivencia](../../../product/modulo-convivencia-sanciones.md) | Web + Residente | P2 | E6 ext. | — |
| **M26** | Seguros y riesgos | Pólizas, siniestros, renovaciones | [seguros](../../../product/modulo-seguros-riesgos.md) | Web | P2 | E6 ext. | — |
| **M27** | Vitrine de profissionais | Agregação opt-in prestadores M24 por área | [vitrine](../../../product/modulo-vitrine-profissionais.md) | Web + app | P2 | E6 ext. | — |
| **M28** | Administradoras licenciadas | Directorio B2B para conjuntos | [directorio-admin](../../../product/modulo-directorio-administradoras-licenciadas.md) | Web | P2 | E6 ext. | — |
| **M29** | Publicidad (Ads) | Campañas, inventario, métricas | [ads](../../../product/modulo-plataforma-publicidad-ads.md) | Web + app | P2 | E6 ext. | — |
| **M30** | Catálogo de parceiros | Ofertas app residente; gestión conjunto | [parceiros](../../../product/modulo-catalogo-parceiros-app.md) | App Residente | P2 | E6 ext. | — |
| **M31** | Cambio de administradora | Traspaso copropiedad con consentimiento 3 partes + migración integral | [cambio-administradora](../../../product/modulo-cambio-administradora.md) | Web L2/L1 | P2 | E1 ext. | — |
| **M32** | Rendición y licitaciones | Parte A conjunto→residente, **C admin→consejo**, B licitaciones; portales + plantillas | [rendición](../../../product/modulo-rendicion-cuentas-licitaciones.md) · [matrices](../../../product/matriz-portal-transparencia-m32.md) | Web L2/D + Residente | P2 | E4 ext. | **G-ACCOUNTABILITY** doc ✅ |
| **M33** | SAC multinivel | Mesas L0 plataforma, L1 administradora, L2 conjunto→residente | [SAC](../../../product/modulo-atencion-sac-multinivel.md) | Todas + DB-0 | P2 | E1 ext. | — |
| **M34** | Compliance y auditoría | Checklists, conflictos interés, audit log, privacidad 1581 | [compliance](../../../product/modulo-compliance-auditoria-control.md) | Web L0–D | P2 | Transversal | — |
| **M35** | Finanzas y conciliación multicapa | Tesorería L0/L1/L2; conciliación banco ↔ Wompi ↔ M13 | [finanzas-conciliación](../../../product/modulo-finanzas-conciliacion-multicapa.md) | DB-0/A/B/C `/finanzas` | P2 | **E4** ext. | G-FIN-RECON |
| **M36** | Aprobaciones y firma electrónica (frente dona: F4; motor de votação para atos retidos por M53) | Doble/triple/pleno consejo; **GestiaPH Sign** (módulo propio, paridad funcional e-sign) | [workflows-firma](../../../product/modulo-workflows-aprobacion-firma-electronica.md) | Web + app firmante | P2 | E4/E5 ext. | G-LEGAL-ESIGN |
| **M37** | Auditoría y observabilidad dashboards | Uso por shell/widget; salud técnica; trazas; SLA | [observabilidad-dashboards](../../../product/modulo-auditoria-observabilidad-dashboards.md) | DB-0–D `/observability` | P2 | E2/E5 ext. | G-OBS-DASHBOARD |
| **M38** | Google Workspace L1/L2 | Gmail, Calendar, Drive; **administradora** `/director/google` **o** **conjunto** `/admin/google`; CRUD por ámbito | [google-workspace](../../../product/modulo-google-workspace-conjunto.md) | DB-A + DB-B | P2 | E5 ext. | G-GOOGLE-WORKSPACE |
| **M39** | Control de asistencia y marcación | Reloj checador (ZKTeco/Hik/Dahua), turnos, novedades CST + Ley 2101, export nómina; paridad GeoVictoria/Buk operación PH | [asistencia CO](../../../product/modulo-control-asistencia-ponto-colombia.md) | DB-A + DB-B + Campo | P1 slice / P2 GA | E5 ext. | G-RH-TIME-ENGINE, G-HW-OEM, G-DPA-BIO-STAFF |
| **M40** | Cliente de escritorio | **GestiaPH Escritorio** nativo (Tauri/Electron) → GAOS | [cliente-escritorio](../../../product/modulo-cliente-escritorio.md) | DB-A + DB-B | P2 | E5 ext. | G-DESKTOP-CLIENT, G-AGENT-OS |
| **M42** | Agent OS plataforma (GAOS) | Colas, workers, tools PH, auditoría multi-tenant | [agent-os](../../../product/modulo-agent-os-plataforma.md) | DB-A/B + L0 | P1 | E5 | G-AGENT-OS, G-IA |
| **M43** | Portal proveedor | Extranet cotización/licitación M32-B | [portal-proveedor](../../../product/modulo-portal-proveedor-cotizaciones.md) | Web público token | P2 | E4 ext. | G-VENDOR-PORTAL |
| **M44** | Calendario obligaciones | Vencimientos SST, DIAN, activos, pólizas | [calendario-obligaciones](../../../product/modulo-calendario-obligaciones-regulatorias.md) | DB-B, DB-D | P2 | E5 ext. | G-OBLIGATIONS-CAL |
| **M45** | Tesorería consejo / fondos | Sub-ledger tesorero; extraordinarias M10 | [tesorería consejo](../../../product/modulo-tesoreria-consejo-fondos-m45.md) | DB-D | P2 | E4 ext. | — |
| **M46** | Secretaría asamblea (paquete) | Shell M10+M16+M38+M36 | [secretaría](../../../product/modulo-secretaria-asamblea-m46.md) | DB-D | P2 | E6 ext. | — |
| **M47** | ERP Siigo / Helisa | Sync contable administradora | [integración ERP](../../../product/modulo-integracion-contable-siigo-helisa-m47.md) | DB-A | P2 | E4 ext. | GAP-C01 |
| **M48** | OCR facturas proveedor | Ingesta → CxP borrador | [OCR proveedor](../../../product/modulo-ocr-facturas-proveedor-m48.md) | Web | P2 | E4 ext. | GAP-C10 |
| **M49** | Concesiones y autoservicio | Concesiones de espacios y servicios con operadores; autoservicio. **Provisório (pendente CEO D-R1/D-J)** | [spec](../../../specs/modulos/M49-concesiones-autoservicio.md) | — | — | pendente CEO | — |
| **M50** | Infraestructura, energía y telecom | Antenas, electroterminales y solar en áreas del conjunto. **Provisório (pendente CEO D-R1/D-J)** | [spec](../../../specs/modulos/M50-infraestructura-energia-telecom.md) | — | — | pendente CEO | — |
| **M51** | Locación de espacios ociosos | Alquiler de espacios comunes ociosos. **Provisório (pendente CEO D-R1/D-J)** | [spec](../../../specs/modulos/M51-locacion-espacios-ociosos.md) | — | — | pendente CEO | — |
| **M52** | Equipo operativo y administrativo | Personal operativo del conjunto. **Provisório (pendente CEO D-R1/D-J)** | [spec](../../../specs/modulos/M52-equipo-operativo.md) | — | — | pendente CEO | — |
| **M53** | Anti-fraude (frente dona: F7, migración 0077; avaliação preventiva por agente de IA, retém e abre votação do consejo no M36) | Prevención, detección y control de fraude. **Provisório (pendente CEO D-1)**; ID e entrada no catálogo pendentes CEO | [spec](../../../specs/modulos/M53-anti-fraude.md) | — | — | pendente CEO | — |
| **M54** | Cobranza compatible Ley 2300 | Registro de contactos, ventanas y frecuencia por jurisdicción, plantillas aprobadas. **Propuesta (CEO delegado 2026-12-10, backlog 1.º)** | [spec](../../../specs/propostas/M54-cobranza-ley-2300.md) | — | P1 | E3 ext. / E6 | G-LEGAL-COBRANZA |
| **M55** | Pagos y conciliación Bre-B | Llave Bre-B, referencia por unidad, cola de conciliación. **Propuesta (CEO delegado, backlog 2.º)** | [spec](../../../specs/propostas/M55-bre-b-pagos-conciliacion.md) | — | P1 | E3 ext. / E4 | G-PAY, G-FIN-RECON |
| **M56** | Parqueadero tarifado | Tarifas por franja y estadías vinculadas a acceso M3. **Propuesta (backlog 3.º)** | [spec](../../../specs/propostas/M56-parqueadero-tarifado.md) | — | P2 | E1 ext. / E3 | G-PAY, G-OPS |
| **M57** | Actas y convocatorias asistidas por IA | Borradores con fuente por trecho y aprobación humana obligatoria. **Propuesta (backlog 4.º)** | [spec](../../../specs/propostas/M57-actas-asistidas-ia.md) | — | P2 | E6 | G-IA, G-LEGAL-ASM |
| **M58** | Score de morosidad explicable | Priorización de cobranza con factores explícitos; sin efecto en acceso. **Propuesta, post-piloto (backlog 5.º)** | [spec](../../../specs/propostas/M58-score-morosidad.md) | — | P2 | E5 ext. | G-OBS-DASHBOARD, G-LEGAL-COBRANZA |
| **M66** | Señales del entorno desde la app de residentes | Medición de ruido iniciada por el residente como evidencia para PQRS, cobertura celular y Wi-Fi, y sensores fixos vía MQTT. Sin audio bruto, sin trilha individual, sin temperatura desde el celular. **Propuesta (CEO delegado 2026-12-10, revocable por Julio)** | [spec](../../../specs/propostas/M66-sensores-celular-residentes.md) | — | P2 | E5 ext. | G-MOBILE-STORE, G-DPA-SENSORES (nuevo, propuesto), G-DPA-GEO, G-TENANT |
| **M69** | Intranet del residente por copropiedad | Home autenticada por copropiedad: novedades, utilidades, agenda, transparencia, notificaciones, prestadores verificados, clasificados (área exclusiva de inmuebles e objetos/servicios según reglamento), cursos (LMS-lite con trilhas de afiliados Coursera e Udemy), centro documental y IA con fontes. **Propuesta (CEO delegado 2026-12-10, revocable por Julio)** | [spec](../../../specs/propostas/M69-intranet-residente.md) | — | P2 | E6 ext. | G-INTRANET, G-REGLAMENTO-REGLAS, G-CLASIFICADOS, G-TENANT, G-MARKETPLACE, G-IA |
| **M70** | Gestión de Wi-Fi en áreas comunes | Wi-Fi de áreas comunes con MikroTik y UniFi: credenciales de residentes en RADIUS con hash, convidado `gest` con senha diária determinística (rotação à meia-noite local), limites de banda e tempo, SSIDs por área (M67), métricas e privacidade de MAC/IP. **Propuesta (CEO delegado 2026-12-10, revocable por Julio)** | [spec](../../../specs/propostas/M70-wifi-areas-comunes.md) | — | P2 | E4 ext. | G-WIFI-RADIUS, G-WIFI-CONVIDADO, G-WIFI-LOGS, G-TENANT |
| **M71** | Seguridad por vídeo y control de acceso en el edge | Frigate + MediaMTX por copropiedad, eventos, snapshots e clipes sob demanda. **Propuesta (CEO delegado 2026-12-10, revocable por Julio)** | [spec](../../../specs/propostas/M71-seguridad-video-frigate-mediamtx.md) | — | P2 | E5 ext. | G-DPA-VIDEO, G-LPR-LEGAL, G-TENANT |
| **M72** | Control de trabajadores por unidad | Control de trabajadores (empleados domésticos, contratistas) por unidad. Dona: F2. **Propuesta (CEO delegado 2026-12-10, revocable por Julio)**; stub honesto publicado na auditoria 2026-12 | [spec (stub)](../../../specs/modulos/M72-trabajadores-por-unidad.md) | — | P2 | E1 ext. | G-TENANT |
| **M73** | Eventos de dominio (event store, relay y registro de eventos) | Catálogo de eventos con nombre de 4 segmentos + `.vN`, relay del outbox con entrega at-least-once, DLQ y contrato para proyectores. Spec reverse publicada na auditoria 2026-12 (ADR-034 citado inexistente) | [spec](../../../specs/modulos/M73-eventos-dominio.md) | API/worker | P0 | E2 ext. | G-TENANT |
| **M74** | Notificaciones | Entrega de alertas y avisos por canal (push, correo, WhatsApp) sobre el catálogo M73. **Gargalo**; WhatsApp via Baileys não oficial (D6, Julio 2026-12-12); spec publicada na auditoria 2026-12 | [spec](../../../specs/modulos/M74-notificaciones.md) | Todos | P0 | E5 ext. | G-TENANT |
| **M75** | Visión 360: analytics, benchmarks y predicción | Métricas de todos los módulos con tendencias, comparativo de cartera (administradora), benchmark opt-in, previsiones y alertas tempranas; IA solo narra. Regla D-4: [DoD de eventos analíticos](../../../sop/dod-modulos-eventos-analiticos.md). **Propuesta (CEO delegado 2026-12-10, revocable por Julio)** | [spec](../../../specs/propostas/M75-vision-360-analytics-prediccion.md) | — | P1 | E5 ext. | G-TENANT, G-OBS-DASHBOARD, G-IA, G-DPA-ANALYTICS (nuevo, propuesto) |

**Ecosistema:** [modulo-ecossistema-marketplace.md](../../../product/modulo-ecossistema-marketplace.md) (M27–M30).

**Leyenda prioridad demo:** P0 = narrativa obligatoria 15–20 min; P1 = segunda reunión; P2 = post-cierre comercial.

**Numeración:** próximo ID libre **M76** (2026-12-10). M71 a M75 se agregaron en esta fecha (M73 eventos, M74 notificaciones y M75 visión 360 vía #253); M72 (Control de trabajadores por unidad) es de la frente F2.

> **Nota histórica:** versões anteriores do hub CEO numeravam módulos de forma diferente (ex. PQRS como M4). Use **esta tabela** em dashboards, jornadas e debates novos.

### Resoluções de IDs (D-O3(5): catálogo é fonte)

| Colisão | Resolução |
| --- | --- |
| M3–M11 duplicadas na tabela master | Linhas duplicadas removidas; mantidas as de App Campo/Residente nativa (CEO 2026-12-08) |
| M13, M14 duplicadas após "Ecosistema" | Removidas; tabela principal é canônica |
| M15 Patrimonio, M16 Proveedores (COO) | Fundidos em **M23** e **M24** (mesmos documentos) |
| M17 Operación multi-sede (COO) | Extensão de **M14** (ata G0-1); sem ID novo |
| M21–M26 integrações (COO) | Não renumerar: M21–M26 são domínio (ata G0-1). Integrações técnicas ficam em **INT-\*** (seção abaixo) |
| M27 Marketplace conjunto (COO) | Superfície de **M27** Vitrine |
| M28 Ofertas y cupones (COO) | Fundida em **M30** Catálogo de parceiros |
| M29 / M30 Dashboards Director/Admin (COO) | Fundidos em **M14** Dashboards ejecutivos |
| M31 Transferencias y conciliación (COO) | Fundida em **M35** Finanzas y conciliación |
| M41 | Lacuna; não usar |

## Épicas de implementação (código E0–E6)

| Épica | Módulos | Primeiro incremento técnico | Gates (crítico) |
| --- | --- | --- | --- |
| **E0** | M1, M2 | Auth multi-tenant, `management_company_id`, RLS skeleton, health | G-TENANT, G-STAGING |
| **E1** | M3, M4, M5, M6 | CRUD visitantes, PQRS radicado, outbox plazos, API + páginas es-CO stub | G-TENANT, G-LEGAL-PQRS |
| **E2** | M12, M7 (opc.) | Adapter OEM + ingest MQTT cloud; reservas se capacidade | G-HW-OEM |
| **E3** | M8, M9 | PaymentIntent, Wompi webhook, cartera ledger stub | G-FISC, G-PAY |
| **E4** | M13 | PUC + comprobante manual; cola DIAN sandbox | G-FISC |
| **E5** | M11 | Staff tasks + turnos API | G-TENANT |
| **E6** | M10 | Asamblea convocatoria | G-LEGAL-ASM |
| **E6 ext.** | M20 | CMS cartelería + publicar desde M6 | G-MEDIA |
| **E2 ext.** | M20 | Player manifest + heartbeat MQTT | G-HW-OEM (ligero), G-MEDIA |
| **E5 ext.** | M21, M23 | Incidentes + activos + órdenes preventivas | G-OPS, G-DPA-BIO |
| **E4 ext.** | M24 | Proveedor + borrador CxP | G-FISC |
| **E6 ext.** | M22, M25, M26 | Expediente, centro jurídico/cobranza, convivencia, pólizas | G-LEGAL-OPS, G-LEGAL-COBRANZA |
| **E4 ext.** | M32 | Rendición periodo, licitación, portal transparencia | G-ACCOUNTABILITY |
| **E1 ext.** | M33 | Tickets SAC 3 tier + KB | G-SAC-TIER |
| **Transversal** | M34 | Audit log subscriber, checklists compliance | G-COMPLIANCE-AUDIT |
| **E4 ext.** | M35, M36, M32, M13 | Conciliación rigurosa; e-sign actas y contratos | G-FIN-RECON, G-LEGAL-ESIGN, G-FISC |
| **E5 ext.** | M37, M38, M39 | Observabilidad UI; Google APIs; asistencia + ingest reloj | G-OBS-DASHBOARD, G-GOOGLE-WORKSPACE, G-RH-TIME-ENGINE, G-HW-OEM |

*Horizonte 90d debate CTO: E0→E1→E2 endurecimento; cartera/pagos fora do dia 90. **M20** fica fora do dia 90 (Capa B).*

## Épicas UX demo (UX-D1–UX-D9)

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
| UX-D9 | Flujo «Aviso M6 → pantalla lobby» + estado offline | M20 |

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
  M6 --> M20[M20 Medios indoor]
  M12 --> M20
  M20 -.->|widgets agregados| M7[M7 Reservas]
  M20 -.->|widgets agregados| M8
  M3 --> M21[M21 Seguridad]
  M21 --> M22[M22 Jurídico]
  M21 --> M26[M26 Seguros]
  M11 --> M39[M39 Asistencia]
  M12 --> M39
  M39 --> M14
  M11 --> M23[M23 Patrimonio]
  M24[M24 Proveedores] --> M13
  M23 --> M24
  M25[M25 Convivencia] --> M5
  M25 --> M8
  M5 --> M22
  M13 --> M32[M32 Rendición]
  M32 --> M10
  M24 --> M32
  M5 -.->|enlace| M33[M33 SAC]
  M32 --> M34[M34 Compliance]
  M33 --> M34
```


## Exclusiones explícitas (programa)

- Facturación electrónica DIAN como promesa de producto terminado (M13 + E4).
- Cumplimiento automático Ley 675 en copy (solo plazos configurables + legal).
- Más de **dos** apps por plataforma en tienda (modelo SIPHO 5+ íconos); ver **2 apps/OS** en [apps móviles](../../../product/modulo-apps-moviles-nativas.md).
- Biometría en portería por defecto (gate G-DPA-BIO).
- Red publicitaria programática en cartelería (salvo flag comercial + G-MEDIA).

## Historial

| Fecha | Cambio |
| --- | --- |
| 2026-12-09 | Resolução de conflitos de IDs (D-O3(5)): M15→M23, M16→M24, M17→extensão M14; integrações em INT-\* conforme ata G0-1 (2026-12-08); duplicatas removidas; registro LotFontes |
| 2026-12-08 | **CEO:** M31 traspaso administradora triple consentimiento — [modulo-cambio-administradora.md](../../../product/modulo-cambio-administradora.md) |
| 2026-12-08 | **CEO:** dashboards L1/L2/L3 integrados — [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md) |
| 2026-12-08 | **CEO:** M27–M30 vitrine, administradoras licenciadas, Ads, catálogo parceiros — [ecossistema-marketplace](../../../product/modulo-ecossistema-marketplace.md) |
| 2026-12-08 | **CEO:** departamentos completos por perfil — [modelo-departamentos-perfil-cliente](../../../product/modelo-departamentos-perfil-cliente.md), hubs DPT RH/financiero/admin/jurídico |
| 2026-12-08 | **CEO:** apps nativas iOS Swift + Android Kotlin — [modulo-apps-moviles-nativas](../../../product/modulo-apps-moviles-nativas.md) |
| 2026-12-08 | **CEO:** M32–M34 rendición/licitaciones, SAC 3-tier, compliance — [lacunas](analise-lacunas-areas-governanca.md) |
| 2026-12-08 | **CEO:** M21–M26 (seguridad, jurídico, patrimonio, proveedores, convivencia, seguros); [índice áreas](../../../product/indice-modulos-gestion-conjunto.md) |
| 2026-12-08 | **CEO:** M20 Medios indoor, UX-D9, D11/U49/C-063; spec [modulo-medios-indoor](../../../product/modulo-medios-indoor.md) |
| 2026-12-08 | COO wave C: M15–M17; links M4/M6/M7 `product/`; OPS-WF wireframes |
| 2026-12-08 | M31 transfer/conciliación; blueprint DB-F |
| 2026-12-08 | M27–M30 marketplace/dashboards; alineación nombres canónicos main |
| 2026-12-08 | M21–M26 integrações + Judge (main canónico) |
| 2026-12-07 | Reconciliação CEO + debate CPO: M1–M14, UX-D\*, E0–E6, links produto |
| 2026-12-09 | CEO: cobertura 100 % competidores — M15–M19, U33–U48, matriz cobertura |
| 2026-12-08 | **CEO:** **M39** control asistencia Colombia + hardware reloj — [modulo-control-asistencia-ponto-colombia.md](../../../product/modulo-control-asistencia-ponto-colombia.md), benchmark GeoVictoria/Buk |
| 2026-12-08 | **CEO Ola 4 parcial:** specs **M15** citofonía, **M16** documentos; wireframe **SST-W1** (GAP-21) |
| 2026-12-08 | **CEO:** specs **M17–M19** + **ADR-008**; debates legal/integrações `accepted` |
| 2026-12-08 | **CEO:** **M10** spec; GAP-14/17/19/20/24; **G-DOC-E0** acta doc E0 |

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


## Plano de integrações (INT-\*, ata G0-1)

Integrações técnicas usam **INT-\*** (ata [G0-1](acta-g0-1-renumeracion-catalogo.md), 2026-12-08) e não ocupam IDs de módulo. Votações **D1–D5** ([judge-avaliacao-decisoes.md](judge-avaliacao-decisoes.md), canónico main) mapeiam assim.

| ID | Nombre (es-CO) | Decisión programa (D*) | Épica ing. | Gate |
| --- | --- | --- | --- | --- |
| **INT-PAY** | Wompi (titular por copropiedad) e pasarela (checkout y settlement) | D1 | E3 | G-PAY |
| **INT-DIAN** | Aliado PT DIAN (sandbox→prod) | D2 | E4 | G-FISC |
| **INT-WA** | WhatsApp / comunicaciones transaccionales | D3 | E1–E2 | G-OPS |
| **INT-EDGE** | Edge acceso en conjunto | D4 | E2 | G-HW-OEM |
| **INT-MQTT** | MQTT producción — ACL y datos | D5 | E2 | G-HW-OEM |

Detalhe técnico futuro: ADR-002 (pagos), ADR-004 (OEM/MQTT) quando versionados no repo principal.


## Operación extendida (COO)

IDs COO consolidados: **M15** Patrimonio = **M23**; **M16** Proveedores = **M24**; **M17** Operación multi-sede = extensão de **M14** (ata G0-1).


Índice departamento: [departamento-administrativo-operaciones.md](../../../product/departamento-administrativo-operaciones.md). Debate: [debate-coo.md](debates/debate-coo.md).


## Marketplace y dashboards (M27–M30)

Canónico main + [wireframes-texto/m27-m30](wireframes-texto/README.md). Relacionado: [modelo-clientes-dashboards-integrados.md](modelo-clientes-dashboards-integrados.md). Fusões: M27 Marketplace conjunto → superfície de **M27** Vitrine; M28 Ofertas y cupões → **M30**; dashboards Director/Admin → **M14**; M31 transferências → **M35**.

*Pantallas: main `wireframes-texto/m27`–`m30`; flujos de transferências/conciliación: M35 ([blueprint](../../../architecture/blueprint-desenvolvimento.md), `transfer/`, shell DB-F).*

## Plataforma L0 (M59–M63)

Módulos do contexto **plataforma** (operação da própria GestiaPH). Ecossistemas e convenção de nomes: [ecosistemas-plataforma-y-clientes.md](ecosistemas-plataforma-y-clientes.md). As páginas reais já estão na main; shells restantes em `features/plataforma/areas.ts` (soporte, cumplimiento, observabilidad, marketplace, sistema).

| ID | Módulo | Escopo | Spec | Web |
| --- | --- | --- | --- | --- |
| **M59** | Administración de clientes L0 | Ciclo de vida de la cuenta cliente GestiaPH, planes, licencias, estado | [spec](../../../specs/modulos/M59-administracion-clientes-l0.md) | `/plataforma/clientes` |
| **M60** | Facturación y finanzas SaaS L0 | Suscripción, factura electrónica de la GestiaPH, MRR, notas de crédito | [spec](../../../specs/modulos/M60-facturacion-saas-l0.md) | `/plataforma/facturacion` |
| **M61** | Ventas y CRM L0 | Leads B2B, pipeline, propuestas, handoff a onboarding | [spec](../../../specs/modulos/M61-ventas-crm-l0.md) | `/plataforma/ventas` |
| **M62** | Onboarding de clientes L0 | Provisionamiento de administradora o conjunto y checklist de go-live | [spec](../../../specs/modulos/M62-onboarding-clientes-l0.md) | `/plataforma/provisionamiento` |
| **M63** | Operaciones de plataforma L0 | Salud por servicio, incidentes, feature flags, jobs | [spec](../../../specs/modulos/M63-operaciones-plataforma-l0.md) | `/plataforma/operaciones` |
| **M64** | Barramento agentes | Registro/identidade/mandato de agentes sobre M42. **Bloqueado D-1…D-8** | [spec](../../../specs/modulos/M64-barramento-agentes.md) | — | P2 | E5 | G-AGENT-OS, G-IA |
| **M65** | LiveKit tempo real | Tokens, salas, walkie, gravação com consentimento, webhooks | [spec](../../../specs/modulos/M65-comunicacion-tiempo-real-livekit.md) | Web intercom | P1 | E6 ext. | — |
| **M67** | Tipologias/modelo espacial | Árvore espacial, unit_kind, wizard de configuração (sem alias M62). **Proposta com código mergeado, sem debate/`pronto`** | [proposta](../../../specs/propostas/M67-tipologias-copropiedad-modelo-flexivel.md) | — | P1 | E1 ext. | — |
| **M68** | Sensores fixos | Catálogo sensor×módulo via MQTT/edge. **Proposta** | [proposta](../../../specs/propostas/M68-catalogo-sensores-fijos.md) | — | P3 | E5 ext. | G-DPA-SENSORES |
