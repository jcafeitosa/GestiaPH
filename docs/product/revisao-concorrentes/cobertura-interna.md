# Cobertura interna: capacidades x módulos

Status: matriz docs-only. Branch `docs/module-readiness`, worktree `/tmp/wt-gates`. Nenhuma spec nova; nenhum código alterado.
Jurisdição: `CO` (fase atual). Não é parecer jurídico.

## Fontes

- Catálogo: `docs/programa/catalogo-modulos.md` (tabela maestra, linhas 27-84; IDs com conflitos, ver seção "Conflitos de ID").
- Specs: `docs/specs/modulos/M*.md`. Estado de evidência e preparo lido da linha de status de cada spec (tabela abaixo).
- Matriz legada: `docs/product/cobertura-100-concorrentes.md` (C-001 a C-091, U1 a U69). Não usada como fonte de cobertura interna; ver nota no fim.
- Receitas: `docs/programa/analise-receitas-condominio.md` (R1 a R12).
- Integração: `docs/architecture/integracion-modulos-receitas-equipo.md`.

## Regras da matriz

- **Cobertura**: `Coberta` = módulo dono com spec e escopo explícito para a área; `Parcial` = área coberta só por módulos de apoio ou com sub-capacidade central sem módulo; `LACUNA` = nenhum módulo.
- **Estado de evidência** e **preparo** seguem `docs/specs/modulos/README.md:7-18`.
- Célula sem cobertura marcada `LACUNA`.
- Gates: IDs de `G-*` citados nas specs; estado do gate não é repetido aqui (ver `docs/programa/critico-consolidado.md`).

## Estado dos módulos citados

| Módulo | Nome (spec) | Evidência | Preparo | Fonte (linha de status) |
| --- | --- | --- | --- | --- |
| M1 | Directorio y onboarding | spec-only | bloqueado | `docs/specs/modulos/M1-directorio.md:3-4` |
| M2 | Acceso y roles | parcial | bloqueado | `docs/specs/modulos/M2-acceso-roles.md:3-4` |
| M3 | Portería | fixture | bloqueado | `docs/specs/modulos/M3-porteria.md:3-4` |
| M4 | Paquetería | fixture | bloqueado | `docs/specs/modulos/M4-paqueteria.md:5-6` |
| M5 | PQRS | fixture | bloqueado | `docs/specs/modulos/M5-pqrs.md:3-4` |
| M6 | Comunicaciones | spec-only | bloqueado | `docs/specs/modulos/M6-comunicaciones.md:3-4` |
| M7 | Reservas | fixture | bloqueado | `docs/specs/modulos/M7-reservas.md:3-4` |
| M8 | Cartera | spec-only | bloqueado | `docs/specs/modulos/M8-cartera.md:3-4` |
| M9 | Pagos en línea | parcial | bloqueado | `docs/specs/modulos/M9-pagos-en-linea.md:3-4` |
| M10 | Asambleas | spec-only | bloqueado | `docs/specs/modulos/M10-asambleas.md:3-4` |
| M11 | Mantenimiento | fixture | bloqueado | `docs/specs/modulos/M11-mantenimiento.md:3` |
| M12 | IoT / MQTT | spec-only | bloqueado | `docs/specs/modulos/M12-iot-mqtt.md:3-4` |
| M13 | Fiscal y contabilidad | spec-only | bloqueado | `docs/specs/modulos/M13-fiscal-contabilidad.md:4-5` |
| M14 | Dashboards | fixture | bloqueado | `docs/specs/modulos/M14-dashboards.md:3-4` |
| M15 | Citofonía y VoIP | spec-only | bloqueado | `docs/specs/modulos/M15-citofonia-voip.md:3-4` |
| M16 | Documentos y contratos | spec-only | bloqueado | `docs/specs/modulos/M16-documentos-contratos.md:3-4` |
| M17 | Encuestas | spec-only | bloqueado | `docs/specs/modulos/M17-encuestas.md:4` |
| M18 | Mudanzas y censos | spec-only | bloqueado | `docs/specs/modulos/M18-mudanzas-censos.md:5-6` |
| M19 | IA y canales | spec-only | bloqueado | `docs/specs/modulos/M19-ia-canales.md:3-4` |
| M20 | Medios indoor | spec-only | bloqueado | `docs/specs/modulos/M20-medios-indoor.md:3-4` |
| M21 | Seguridad del conjunto | fixture | bloqueado | `docs/specs/modulos/M21-seguridad-conjunto.md:3-4` |
| M22 | Gestión jurídica | spec-only | bloqueado | `docs/specs/modulos/M22-gestion-juridica.md:3-4` |
| M23 | Patrimonio | spec-only | bloqueado | `docs/specs/modulos/M23-patrimonio.md:3` |
| M24 | Proveedores | spec-only | bloqueado | `docs/specs/modulos/M24-proveedores.md:3-4` |
| M25 | Convivencia y sanciones | spec-only | bloqueado | `docs/specs/modulos/M25-convivencia.md:1-2` |
| M26 | Seguros y riesgos | spec-only | bloqueado | `docs/specs/modulos/M26-seguros.md:3-4` |
| M27 | Vitrine de profesionales | spec-only | bloqueado | `docs/specs/modulos/M27-vitrine.md:3-4` |
| M28 | Directorio administradoras | spec-only | bloqueado | `docs/specs/modulos/M28-directorio-administradoras.md:3-4` |
| M29 | Publicidad (Ads) | spec-only | bloqueado | `docs/specs/modulos/M29-ads.md:3-4` |
| M30 | Catálogo de parceiros | spec-only | bloqueado | `docs/specs/modulos/M30-parceiros.md:3-4` |
| M31 | Cambio de administradora | spec-only | bloqueado | `docs/specs/modulos/M31-cambio-administradora.md:3-4` |
| M32 | Rendición y licitaciones | fixture | bloqueado | `docs/specs/modulos/M32-rendicion-licitaciones.md:3-4` |
| M33 | SAC multinivel | fixture | bloqueado | `docs/specs/modulos/M33-sac.md:3-4` |
| M34 | Compliance y auditoría | spec-only | bloqueado | `docs/specs/modulos/M34-compliance.md:2-3` |
| M35 | Finanzas y conciliación | fixture | bloqueado | `docs/specs/modulos/M35-finanzas-conciliacion.md:2` |
| M36 | Aprobaciones y firma | fixture | bloqueado | `docs/specs/modulos/M36-firma-aprobaciones.md:2-4` |
| M37 | Observabilidad | spec-only | bloqueado | `docs/specs/modulos/M37-observabilidad.md:2-3` |
| M38 | Google Workspace | spec-only | bloqueado | `docs/specs/modulos/M38-google-workspace.md:2-3` |
| M39 | Control de asistencia | spec-only | bloqueado | `docs/specs/modulos/M39-asistencia.md:2-3` |
| M42 | Agent OS (GAOS) | spec-only | bloqueado | `docs/specs/modulos/M42-agent-os.md:2-3` |
| M43 | Portal proveedor | fixture | bloqueado | `docs/specs/modulos/M43-portal-proveedor.md:2-3` |
| M44 | Calendario de obligaciones | fixture | bloqueado | `docs/specs/modulos/M44-calendario-obligaciones.md:2-3` |
| M45 | Tesorería consejo / fondos | spec-only | bloqueado | `docs/specs/modulos/M45-tesoreria-consejo.md:2-3` |
| M46 | Secretaría de asamblea | spec-only | bloqueado | `docs/specs/modulos/M46-secretaria-asamblea.md:2-3` |
| M47 | ERP Siigo / Helisa | spec-only | bloqueado | `docs/specs/modulos/M47-erp-siigo-helisa.md:2-3` |
| M48 | OCR facturas proveedor | spec-only | bloqueado | `docs/specs/modulos/M48-ocr-facturas.md:2-3` |
| M49 | Concesiones y autoservicio | spec-only | bloqueado | `docs/specs/modulos/M49-concesiones-autoservicio.md:5-6` |
| M50 | Infraestructura, energía y telecom | spec-only | bloqueado | `docs/specs/modulos/M50-infraestructura-energia-telecom.md:3-4` |
| M51 | Locación de espacios ociosos | spec-only | bloqueado | `docs/specs/modulos/M51-locacion-espacios-ociosos.md:5-6` |
| M52 | Equipo operativo | spec-only | bloqueado | `docs/specs/modulos/M52-equipo-operativo.md:3-4` |
| M53 | Anti-fraude y base de conocimiento | spec-only | bloqueado | `docs/specs/modulos/M53-anti-fraude.md:3-4` |

Nota: M40 (`M40-escritorio.md:2`, spec-only) e M41 (inexistente no catálogo) não entram nas áreas abaixo.

## Matriz

Coluna "Estado" = estado de evidência de cada módulo listado. Coluna "Fonte" = `path:line` de cada célula com cobertura.

| # | Área de capacidade | Cobertura | Módulo(s) que cobrem | Estado de evidência | Preparo | Gates bloqueantes | Lacunas | Fonte (path:line) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Portaria / controle de acceso | Coberta | M3; M12 (hardware); M2 (roles) | M3 fixture; M12 spec-only; M2 parcial | bloqueado | G-TENANT, G-OPS, G-DPA-BIO, G-HW-OEM | Registro de visita, check-in/out e bitácora persistente sem tabela. Acceso físico sem cliente MQTT. Sem RLS em visitas. | M3 `docs/specs/modulos/M3-porteria.md:3,13`; M12 `docs/specs/modulos/M12-iot-mqtt.md:3`; M2 `docs/specs/modulos/M2-acceso-roles.md:3` |
| 2 | Visitantes e encomendas | Coberta | M3 (visitantes); M4 (paquetería) | M3 fixture; M4 fixture | bloqueado | G-TENANT, G-OPS, G-OPS-04, G-DPA-BIO, G-MOBILE-STORE | Sem escrita de encomendas; sem estados nem tabela em M4. Pre-registro WhatsApp depende de M6/M19. | M3 `docs/specs/modulos/M3-porteria.md:3`; M4 `docs/specs/modulos/M4-paqueteria.md:6` |
| 3 | Citofonía / comunicação com portaria | Coberta | M15 (citofonía); M3 (listagem); M6 (avisos) | M15 spec-only; M3 fixture; M6 spec-only | bloqueado | G-HW-OEM, G-DPA-REC (sem registro na tabela de gates), G-LEGAL-MKT, G-COMMS-PLATFORM, G-TENANT | Nenhuma rota, cliente WebRTC ou integração de voz. Gravação sem gate registrado. | M15 `docs/specs/modulos/M15-citofonia-voip.md:3,29`; M3 `docs/specs/modulos/M3-porteria.md:3` |
| 4 | Cartera / cobrança / pagos (PSE, Wompi) | Coberta | M8 (cartera); M9 (pagos Wompi/PSE); M22 (cobranza jurídica) | M8 spec-only; M9 parcial; M22 spec-only | bloqueado | G-PAY, G-LEGAL-COBRANZA, G-LEGAL-COMMS-HORARIO, G-FISC, G-TENANT | M9 sem persistência de `payment_intents`; webhook sem gravação (`apps/api/src/payments/wompi-routes.ts:98-108`). M8 sem módulo em código. | M8 `docs/specs/modulos/M8-cartera.md:3,21`; M9 `docs/specs/modulos/M9-pagos-en-linea.md:4,24`; M22 `docs/specs/modulos/M22-gestion-juridica.md:3` |
| 5 | Contabilidad y fiscal (DIAN, facturación electrónica) | Coberta | M13 (contabilidad/DIAN); M47 (ERP); M48 (OCR a CxP) | M13 spec-only; M47 spec-only; M48 spec-only | bloqueado | G-FISC, G-TENANT | Sem libro, PUC, FE, RADIAN nem export. FE depende de G-FISC (estado conflitante). Factura electrónica não é promesa de produto (`docs/programa/catalogo-modulos.md:196`, verificado). | M13 `docs/specs/modulos/M13-fiscal-contabilidad.md:4,16-17`; M47 `docs/specs/modulos/M47-erp-siigo-helisa.md:2`; M48 `docs/specs/modulos/M48-ocr-facturas.md:2,6` |
| 6 | Presupuesto, tesorería y conciliación | Parcial | M45 (tesorería consejo); M35 (finanzas y conciliación) | M45 spec-only; M35 fixture | bloqueado | G-FIN-RECON, G-FISC, G-TENANT, G-BANK-MCP | Presupuesto: LACUNA (nenhuma spec de orçamento anual). Conciliação: sem importação OFX/CSV nem matcher (`M35:2`). Fondos de reserva sem regla (R8). | Tesorería M45 `docs/specs/modulos/M45-tesoreria-consejo.md:2-3`; Conciliação M35 `docs/specs/modulos/M35-finanzas-conciliacion.md:2`; Presupuesto: LACUNA |
| 7 | Asambleas, actas y gobierno (consejo, votaciones) | Coberta | M10 (asambleas); M36 (aprobaciones/firma); M46 (secretaría); M17 (encuestas) | M10 spec-only; M36 fixture; M46 spec-only; M17 spec-only | bloqueado | G-LEGAL-ASM, G-LEGAL-ESIGN, G-COMPLIANCE-AUDIT, G-TENANT | Quórum, votación identificada e acta sin código. M36 só fixture sem identidade de votante. Estado de G-LEGAL-ASM conflitante. | M10 `docs/specs/modulos/M10-asambleas.md:3-4`; M36 `docs/specs/modulos/M36-firma-aprobaciones.md:2,45`; M46 `docs/specs/modulos/M46-secretaria-asamblea.md:2`; M17 `docs/specs/modulos/M17-encuestas.md:4` |
| 8 | PQRS y comunicaciones (Ley 2300) | Coberta | M5 (PQRS); M6 (comunicaciones); M19 (inbox/IA canales) | M5 fixture; M6 spec-only; M19 spec-only | bloqueado | G-LEGAL-PQRS, G-TENANT, G-IA, G-COMMS-PLATFORM, G-LEGAL-COMMS-HORARIO, G-LEGAL-WHATSAPP | Sem tabela de PQRS (`M5:3`); sem canal de envío; horario Ley 2300 `[PENDENTE-ASESOR]` (`M6:80`). | M5 `docs/specs/modulos/M5-pqrs.md:3,11`; M6 `docs/specs/modulos/M6-comunicaciones.md:3,80`; M19 `docs/specs/modulos/M19-ia-canales.md:3,11` |
| 9 | Reservas y espacios comunes | Coberta | M7 (reservas) | M7 fixture | bloqueado | G-TENANT, G-HW-OEM, G-PAY, G-OPS, G-FISC | Sin tabela de reservas; tarifa e depósito não definidos (RN-12, RN-13; `analise-receitas-condominio.md:15`). Sem tarifário por espaço (D-R4). | M7 `docs/specs/modulos/M7-reservas.md:3,40` |
| 10 | Proveedores, órdenes de trabajo y mantenimiento | Coberta | M24 (proveedores); M11 (órdenes de trabajo); M43 (portal proveedor); M48 (OCR) | M24 spec-only; M11 fixture; M43 fixture; M48 spec-only | bloqueado | G-TENANT, G-FISC, G-HW-OEM, G-OPS, G-VENDOR-PORTAL, G-COMPLIANCE-AUDIT | M24 sem tabela `vendors`; M11 só cambio de estado (`M11:13,62`); M43 stub com token fixo. | M24 `docs/specs/modulos/M24-proveedores.md:3,12`; M11 `docs/specs/modulos/M11-mantenimiento.md:3,13,62`; M43 `docs/specs/modulos/M43-portal-proveedor.md:2` |
| 11 | Inventario y activos | Coberta | M23 (patrimonio/activos) | M23 spec-only | bloqueado | G-TENANT, G-FISC, G-DPA-BIO, G-OPS | Sem tabela de activos; alta contable depende de M13. Valor referencial pendente CEO (D-4). | M23 `docs/specs/modulos/M23-patrimonio.md:3,12` |
| 12 | Nómina y RH (asistencia, contratos, colaboradores) | Coberta | M39 (asistencia); M52 (equipo operativo) | M39 spec-only; M52 spec-only | bloqueado | G-RH-LABORAL, G-RH-TIME-ENGINE, G-RH-PAYROLL-EXPORT, G-DPA-BIO-STAFF, G-DPA-GEO, G-RH-EVAL, G-TENANT | Sem nómina nem PILA (proibido por G-RH-LABORAL, `M39:6,27`). Contratos e colaboradores sem tabela. | M39 `docs/specs/modulos/M39-asistencia.md:2,6-7,27`; M52 `docs/specs/modulos/M52-equipo-operativo.md:3` |
| 13 | Seguridad (incidentes, rondas, pánico) | Coberta | M21 (seguridad); M52 (atención humana de pánico) | M21 fixture; M52 spec-only | bloqueado | G-TENANT, G-OPS, G-HW-OEM, G-DPA-BIO, G-LEGAL-MKT, G-AGENT-OPS | Incidentes só em memória (`M21:4`). Sem rondas persistentes. Pánico sem runbook em E1 (`M4` ver G-OPS). Sem plantão humano implementado. | M21 `docs/specs/modulos/M21-seguridad-conjunto.md:4,10`; M52 `docs/specs/modulos/M52-equipo-operativo.md:30,34` |
| 14 | IA y agentes | Coberta | M19 (IA y canales); M42 (Agent OS / GAOS) | M19 spec-only; M42 spec-only | bloqueado | G-IA, G-AGENT-OS, G-AGENT-OPS, G-TENANT, G-LEGAL-WHATSAPP | Sem inbox, fila, AiRun, ToolCall nem kill switch (`M42:2`). `integrations/openbot` não conta como GAOS (`M42:27`). | M19 `docs/specs/modulos/M19-ia-canales.md:3,11`; M42 `docs/specs/modulos/M42-agent-os.md:2,27` |
| 15 | IoT y hardware (MQTT, cámaras, cerraduras, eléctrico) | Coberta | M12 (MQTT, cerraduras); M20 (player kiosk); M39 (reloj); M21 (CCTV referencia) | M12 spec-only; M20 spec-only; M39 spec-only; M21 fixture | bloqueado | G-HW-OEM, G-DPA-BIO, G-TENANT, G-STAGING, G-MEDIA, G-INFRA-LEGAL | Sem cliente, topic ou tabela MQTT. Cámaras: só bookmark de referência. Monitoreo eléctrico (medidores, telemetría): LACUNA; M50 cubre contrato de energía, não telemetría. | M12 `docs/specs/modulos/M12-iot-mqtt.md:3`; M20 `docs/specs/modulos/M20-medios-indoor.md:3`; M50 `docs/specs/modulos/M50-infraestructura-energia-telecom.md:3`; eléctrico: LACUNA |
| 16 | App del residente y portal | Parcial | M2 (roles por residente); M5, M6, M7, M8, M9, M16, M18, M30 (superficies residente) | M2 parcial; demais spec-only ou fixture | bloqueado | G-TENANT, G-PLATFORM-ADMIN, G-COMMS-PLATFORM, G-DESKTOP-CLIENT | Sem spec consolidada de shell/portal residente; superfície distribuída por módulo. Apps nativas iOS/Android sem spec de shell (`catalogo-modulos.md:17`). | M2 `docs/specs/modulos/M2-acceso-roles.md:3`; M5 `docs/specs/modulos/M5-pqrs.md:3`; M18 `docs/specs/modulos/M18-mudanzas-censos.md:5` |
| 17 | Transparencia y rendición de cuentas | Coberta | M32 (rendición y licitaciones); M34 (compliance, auditoría); M25 (insumo de asamblea) | M32 fixture; M34 spec-only | bloqueado | G-ACCOUNTABILITY, G-FISC, G-COMPLIANCE-AUDIT, G-TENANT, G-LEGAL-ASM, G-LEGAL-ESIGN | Licitação e cotização sem handler (`M32:3`). Escrita de rendición inexistente (`M32:47`). | M32 `docs/specs/modulos/M32-rendicion-licitaciones.md:3,12`; M34 `docs/specs/modulos/M34-compliance.md:2` |
| 18 | Marketplace de servicios y parceiros | Coberta | M27 (vitrine); M28 (administradoras); M29 (ads); M30 (parceiros) | M27, M28, M29, M30 spec-only | bloqueado | G-MARKETPLACE, G-ADS, G-LEGAL-MKT, G-LEGAL-MSA, G-TENANT | Sem tabela, rota ou fixture em nenhum dos quatro. Comissão de parceiros sem destino definido (R5, D-R3). | M27 `docs/specs/modulos/M27-vitrine.md:3-4`; M28 `docs/specs/modulos/M28-directorio-administradoras.md:3`; M29 `docs/specs/modulos/M29-ads.md:3`; M30 `docs/specs/modulos/M30-parceiros.md:3,12` |
| 19 | Cartelería y publicidad | Coberta | M20 (medios indoor); M29 (ads) | M20 spec-only; M29 spec-only | bloqueado | G-MEDIA, G-ADS, G-LEGAL-MKT, G-HW-OEM, G-TENANT | Sem código de pantalla, lista de reprodução ou CMS (`M20:3`). Venda de ingresos por pantallas bloqueada (R4). | M20 `docs/specs/modulos/M20-medios-indoor.md:3,12`; M29 `docs/specs/modulos/M29-ads.md:3` |
| 20 | Concesiones y autoservicio (conveniencia) | Coberta | M49 (concesiones y autoservicio) | M49 spec-only | bloqueado | G-TENANT, G-FISC, G-PAY, G-COMPLIANCE-AUDIT, D-1 a D-5 (CEO/asesor) | Sem tabela ni rota. Sem gate próprio no catálogo (conflito D-12). Percentuais `[PENDENTE-ASESOR]`. | M49 `docs/specs/modulos/M49-concesiones-autoservicio.md:5-6,48` |
| 21 | Infraestructura, energía y telecom | Coberta | M50 (infraestructura, energía, telecom) | M50 spec-only | bloqueado | G-TENANT, G-FISC, G-PAY, G-LEGAL-OPS, G-INFRA-LEGAL (novo, não registrado) | Sem tabela ni rota. Regulação de telecom e urbanismo `[PENDENTE-ASESOR]`. Bloqueado sem D-R1 a D-R3. | M50 `docs/specs/modulos/M50-infraestructura-energia-telecom.md:3-4` |
| 22 | Espacios ociosos y locación | Coberta | M51 (locación de espacios ociosos) | M51 spec-only | bloqueado | G-TENANT, G-PAY, G-FISC, G-LEGAL-ASM, G-LEGAL-ESIGN | Sem tabela ni rota. Destino da receita (D-R2) pendente. Cobre R2 e R3 da análise de receitas. | M51 `docs/specs/modulos/M51-locacion-espacios-ociosos.md:5-6` |
| 23 | Anti-fraude y base de conocimiento | Coberta | M53 (anti-fraude e base compartilhada); M33 (KB de SAC) | M53 spec-only; M33 fixture | bloqueado | G-AGENT-OPS, G-TENANT, G-COMPLIANCE-AUDIT, G-FISC, G-PAY, G-MARKETPLACE, G-LEGAL-MSA | Sem tabela ni evento (`M53:3`). KB global de tenant depende de G-LEGAL-MSA. Agregado com k/n `[PENDENTE-ASESOR]`. | M53 `docs/specs/modulos/M53-anti-fraude.md:3,19`; M33 `docs/specs/modulos/M33-sac.md:27` |
| 24 | Equipo operativo y administrativo | Coberta | M52 (equipo operativo); M44 (calendario de obligaciones) | M52 spec-only; M44 fixture | bloqueado | G-AGENT-OPS, G-TENANT, G-RH-TIME-ENGINE, G-RH-EVAL, G-OPS, G-OBLIGATIONS-CAL | Sem tabela de pessoal (`M52:3`). Calendário só em fixture (`M44:2`). | M52 `docs/specs/modulos/M52-equipo-operativo.md:3`; M44 `docs/specs/modulos/M44-calendario-obligaciones.md:2` |
| 25 | Observabilidad y status page | Parcial | M37 (observabilidad); M14 (dashboards) | M37 spec-only; M14 fixture | bloqueado | G-OBS-DASHBOARD, G-PLATFORM-ADMIN, G-COMPLIANCE-AUDIT | Só liveness `GET /health` existe (`M37:2`). Status page pública: LACUNA (citada em `M33:255` sem spec própria). | M37 `docs/specs/modulos/M37-observabilidad.md:2,10`; M14 `docs/specs/modulos/M14-dashboards.md:3`; status page: LACUNA |
| 26 | Integraciones ERP / Google | Coberta | M47 (Siigo/Helisa); M38 (Google Workspace) | M47 spec-only; M38 spec-only | bloqueado | G-FISC, G-GOOGLE-WORKSPACE, G-LEGAL-MSA, G-TENANT, G-OBS-DASHBOARD | Sem cliente ERP nem OAuth Google (`M38:2`). ADR-006 `proposed`. | M47 `docs/specs/modulos/M47-erp-siigo-helisa.md:2`; M38 `docs/specs/modulos/M38-google-workspace.md:2,10` |
| 27 | Multi-país (country_pack) | LACUNA | — (nenhum módulo dono; regra transversal em README e specs) | — | bloqueado (D-J1 pendente CEO) | D-J1 (CEO); pareceres `[PENDENTE-ASESOR]` por país | Sem módulo ou spec própria de pacote de país. Arquitetura referenciada em `docs/architecture/multi-pais-nucleo-y-adaptadores.md`, citada por M26/M49 sem entregável. | Regra: `docs/specs/modulos/README.md:46-54`; D-J1: `docs/specs/modulos/M26-seguros.md:41`; `docs/specs/modulos/M49-concesiones-autoservicio.md:46` |

## Totais

- Áreas `Coberta`: 23.
- Áreas `Parcial`: 3 (áreas 6, 16, 25).
- Áreas `LACUNA`: 1 (área 27, sem módulo dono).
- Células `LACUNA` dentro de áreas cobertas/parciais: presupuesto (6), eléctrico/telemetría (15), status page (25).

## Receitas (R1-R12) sobre a matriz

Receitas sem módulo ou com lacuna de módulo (fonte: `docs/programa/analise-receitas-condominio.md:15-27`):
- R2 e R3: cobertas por M51 (spec-only), não por M7/M8 como antes.
- R4: M20/M29 bloqueados.
- R8 (fondos de reserva): LACUNA de regra em M45.
- R9 (serviços extras com cota): LACUNA (sem módulo).
- R11 (energia, telecom, solar, reciclagem): M50 cobre contrato, não venda de reciclagem: parcial.

## Conflitos de ID (afetam leitura da matriz)

- M3 aparece duas vezes no catálogo com nomes de app distintos ([NÃO VERIFICADO: linhas exatas no catálogo]).
- M4, M5, M6, M7, M9, M10, M11, M13, M14 duplicados em linhas do catálogo ([NÃO VERIFICADO: linhas exatas no catálogo]).
- M15, M16, M24, M26 com nomes diferentes no bloco de operação e de integrações (`docs/programa/catalogo-modulos.md:52-53,61,267-268` [NÃO VERIFICADO no catálogo]; ver `docs/specs/modulos/M11-mantenimiento.md:270`, D-5).
- M25 é Convivencia (acta G0-1) mas também Edge de acceso no plano de integrações (`M25-convivencia.md:4`).
- M27-M31 têm dois sentidos no catálogo ([NÃO VERIFICADO: linhas do catálogo]; R5 cita `catalogo-modulos.md:274-286`).
- M41 não existe. M40 e M42 seguem o catálogo sem conflito.
- Os IDs desta matriz são os das specs (`docs/specs/modulos/M*.md`).

## Matriz legada

`docs/product/cobertura-100-concorrentes.md` (C-001 a C-091, U1 a U69) ainda usa IDs antigos (ex.: NÃO VERIFICADO: catálogo cita U33–U48). Não foi usada para cobertura; mapeamento C/U para estas áreas fica para revisão separada.
