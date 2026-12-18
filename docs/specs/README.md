# Specs técnicas do projeto GestiaPH

Índice das specs de todo o projeto. Cada spec separa o que está planejado do que existe no repo, com evidência `caminho:linha`.

Status (ver legenda): `real` · `parcial` · `fixture` · `spec-only`.

- `real`: implementado com persistência e testes.
- `parcial`: parte implementada; o restante está em spec.
- `fixture`: rotas e handlers existem, mas os dados são em memória (`apps/api/src/modules/domain/dev-fixtures.ts`, `tenant/dev-store.ts`) e não há tabela em `apps/api/src/db/schema.ts`.
- `spec-only`: sem código.

Estado no momento (**snapshot de 2026-12-09 desta página**): **0 `real`**, **11 `parcial`**, **4 `fixture`**, **37 `spec-only`** (52 módulos: M1–M53 sem M41). Preparo então: **52 `bloqueado`**, 0 `documentado` ou `pronto`. **O estado vigente é o [índice único de módulos](../modulos/README.md) (M1–M79, 78 módulos sem M41; auditoria de 2026-12-12) — esta página não é o catálogo vigente** e a tabela abaixo é mantida como histórico datado. Fonte do snapshot: campo `Status`/`Estado` no topo de cada spec então.

## Aplicações e pacotes

| Spec | Escopo | Status |
| --- | --- | --- |
| [apps-api.md](apps-api.md) | `apps/api`: rotas, auth, tenant, pagamentos, integrações | parcial |
| [apps-web.md](apps-web.md) | `apps/web`: painel admin, consejo, portería, login | parcial |
| [apps-marketing.md](apps-marketing.md) | `apps/marketing`: site público (`main` com 1 página; PR #45 com 14) | parcial |
| [packages-contracts.md](packages-contracts.md) | `packages/contracts`: schemas compartilhados | parcial |
| [packages-openbot-plugin.md](packages-openbot-plugin.md) | `packages/openbot-plugin`: plugin de agente | parcial |
| [data-model.md](data-model.md) | `apps/api/src/db/schema.ts` e migrations; RLS por tabla y migrations en el journal | parcial |
| [infra-ci-deploy.md](infra-ci-deploy.md) | CI, compose, nginx, Mosquitto, env | parcial |

## Módulos — snapshot 2026-12-09 (M1–M53, sem M41); vigente no índice único

Ordem numérica. Evidência e preparo vêm do cabeçalho de cada spec. Gates = IDs listados na seção 2 (Bloqueios) de cada spec; o estado de cada gate está na spec e em [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md). M49–M51 têm ID provisório (pendente CEO, D-R1); M52/M53 já têm código mergeado e constam `parcial` no índice único (RF-125, reconciliação 2026-12-14). Catálogo histórico: [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md) (snapshot M1–M53 + anexos M59–M68).

| Módulo | Nome | Evidência | Preparo | Gates bloqueantes (IDs) | Spec |
| --- | --- | --- | --- | --- | --- |
| M1 | Directorio y onboarding | spec-only | bloqueado | G-DOC-E0, G-LEGAL-OPS, G-STAGING, G-TENANT | [M1](modulos/M1-directorio.md) |
| M2 | Acceso y roles | parcial | bloqueado | G-COMPLIANCE-AUDIT, G-OBS-DASHBOARD, G-PLATFORM-ADMIN, G-STAGING, G-TENANT | [M2](modulos/M2-acceso-roles.md) |
| M3 | Portería y acceso | parcial | bloqueado | G-DPA-BIO, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-OPS, G-TENANT | [M3](modulos/M3-porteria.md) |
| M4 | Paquetería | parcial | bloqueado | G-DPA-BIO, G-LEGAL-MKT, G-MOBILE-STORE, G-OPS, G-OPS-04, G-TENANT | [M4](modulos/M4-paqueteria.md) |
| M5 | PQRS | parcial | bloqueado | G-AGENT-OPS, G-COMMS-RETENCION, G-IA, G-LEGAL-PQRS, G-OPS, G-TENANT | [M5](modulos/M5-pqrs.md) |
| M6 | Comunicaciones | spec-only | bloqueado | G-COMMS-EMAIL-SMS, G-COMMS-LIMITES, G-COMMS-PLATFORM, G-COMMS-RETENCION, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-LEGAL-PQRS, G-LEGAL-WHATSAPP, G-NATS-BUN, G-OPS, G-TENANT, G-WA-TEMPLATE | [M6](modulos/M6-comunicaciones.md) |
| M7 | Reservas de zonas comunes | parcial | bloqueado | G-COMMS-PLATFORM, G-FISC, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-OPS, G-PAY, G-TENANT | [M7](modulos/M7-reservas.md) |
| M8 | Cartera | spec-only | bloqueado | G-LEGAL-COBRANZA, G-PAY, G-TENANT | [M8](modulos/M8-cartera.md) |
| M9 | Pagos en línea | parcial | bloqueado | G-FISC, G-LEGAL-MKT, G-PAY, G-TENANT | [M9](modulos/M9-pagos-en-linea.md) |
| M10 | Asambleas | spec-only | bloqueado | G-COMPLIANCE-AUDIT, G-LEGAL-ASM, G-LEGAL-ESIGN, G-TENANT | [M10](modulos/M10-asambleas.md) |
| M11 | Mantenimiento | parcial | bloqueado | G-HW-OEM, G-OPS, G-TENANT | [M11](modulos/M11-mantenimiento.md) |
| M12 | IoT / MQTT | spec-only | bloqueado | G-DPA-BIO, G-HW-OEM, G-OPS, G-OPS-02, G-STAGING, G-TENANT | [M12](modulos/M12-iot-mqtt.md) |
| M13 | Fiscal, contabilidad, DIAN | spec-only | bloqueado | G-FISC (cabeçalho; seção 2 sem tabela de gates) | [M13](modulos/M13-fiscal-contabilidad.md) |
| M14 | Dashboards ejecutivos | fixture | bloqueado | G-COMPLIANCE-AUDIT, G-COUNCIL-SHELL, G-FISC, G-LEGAL-COBRANZA, G-LEGAL-COMMS-HORARIO, G-OBS-DASHBOARD, G-OPS, G-PLATFORM-ADMIN, G-TENANT | [M14](modulos/M14-dashboards.md) |
| M15 | Citofonía y VoIP | spec-only | bloqueado | G-COMMS-PLATFORM, G-DPA-BIO, G-DPA-REC, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-MOBILE-STORE, G-OPS, G-PAY, G-TENANT | [M15](modulos/M15-citofonia-voip.md) |
| M16 | Documentos y contratos | spec-only | bloqueado | G-GOOGLE-WORKSPACE, G-LEGAL-ASM, G-LEGAL-ESIGN, G-LEGAL-MSA, G-TENANT | [M16](modulos/M16-documentos-contratos.md) |
| M17 | Encuestas | parcial | bloqueado | G-COMMS-PLATFORM, G-COMMS-RETENCION, G-LEGAL-ASM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-LEGAL-OPS, G-TENANT | [M17](modulos/M17-encuestas.md) |
| M18 | Mudanzas y censos | spec-only | bloqueado | G-DPA-BIO, G-HW-OEM, G-LEGAL-COBRANZA, G-LEGAL-OPS, G-TENANT | [M18](modulos/M18-mudanzas-censos.md) |
| M19 | IA y canales | spec-only | bloqueado | G-AGENT-OPS, G-AGENT-OS, G-COMMS-EMAIL-SMS, G-COMMS-PLATFORM, G-COMMS-RETENCION, G-IA, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-LEGAL-WHATSAPP, G-TENANT | [M19](modulos/M19-ia-canales.md) |
| M20 | Medios indoor | spec-only | bloqueado | G-ADS, G-HW-OEM, G-LEGAL-MKT, G-MEDIA, G-TENANT | [M20](modulos/M20-medios-indoor.md) |
| M21 | Seguridad del conjunto | parcial | bloqueado | G-COMMS-PLATFORM, G-COMPLIANCE-AUDIT, G-DPA-BIO, G-HW-OEM, G-LEGAL-COMMS-HORARIO, G-LEGAL-MKT, G-OBS-DASHBOARD, G-OPS, G-PLATFORM-ADMIN, G-SAC-TIER, G-TENANT | [M21](modulos/M21-seguridad-conjunto.md) |
| M22 | Gestión jurídica | spec-only | bloqueado | G-AGENT-OPS, G-LEGAL-COBRANZA, G-LEGAL-COMMS-HORARIO, G-LEGAL-MSA, G-LEGAL-OPS, G-TENANT | [M22](modulos/M22-gestion-juridica.md) |
| M23 | Patrimonio y activos | spec-only | bloqueado | G-DPA-BIO, G-FISC, G-OPS, G-TENANT | [M23](modulos/M23-patrimonio.md) |
| M24 | Proveedores | spec-only | bloqueado | G-ACCOUNTABILITY, G-COMPLIANCE-AUDIT, G-FISC, G-PAY, G-TENANT | [M24](modulos/M24-proveedores.md) |
| M25 | Convivencia y sanciones | spec-only | bloqueado | G-AGENT-OPS, G-COMMS-PLATFORM, G-LEGAL-COMMS-HORARIO, G-LEGAL-OPS, G-LEGAL-PQRS, G-TENANT | [M25](modulos/M25-convivencia.md) |
| M26 | Seguros y riesgos | spec-only | bloqueado | G-ACCOUNTABILITY, G-COMMS-PLATFORM, G-COMPLIANCE-AUDIT, G-FISC, G-LEGAL-OPS, G-OBLIGATIONS-CAL, G-TENANT | [M26](modulos/M26-seguros.md) |
| M27 | Vitrine de profesionales | spec-only | bloqueado | G-ADS, G-LEGAL-MKT, G-LEGAL-MSA, G-MARKETPLACE, G-TENANT | [M27](modulos/M27-vitrine.md) |
| M28 | Directorio de administradoras | spec-only | bloqueado | G-ADS, G-LEGAL-MKT, G-LEGAL-MSA, G-MARKETPLACE, G-TENANT | [M28](modulos/M28-directorio-administradoras.md) |
| M29 | Plataforma de publicidad (Ads) | spec-only | bloqueado | G-ADS, G-COMPLIANCE-AUDIT, G-LEGAL-MKT, G-LEGAL-MSA, G-MARKETPLACE, G-PAY, G-TENANT | [M29](modulos/M29-ads.md) |
| M30 | Catálogo de parceiros | spec-only | bloqueado | G-ADS, G-LEGAL-MKT, G-LEGAL-MSA, G-LEGAL-OPS, G-MARKETPLACE, G-TENANT | [M30](modulos/M30-parceiros.md) |
| M31 | Cambio de administradora | spec-only | bloqueado | G-FISC, G-LEGAL-OPS, G-MIGRATION-ADMIN, G-PAY | [M31](modulos/M31-cambio-administradora.md) |
| M32 | Rendición de cuentas y licitaciones | fixture | bloqueado | G-ACCOUNTABILITY, G-COMPLIANCE-AUDIT, G-FISC, G-LEGAL-ASM, G-LEGAL-ESIGN, G-TENANT | [M32](modulos/M32-rendicion-licitaciones.md) |
| M33 | SAC multinivel | parcial | bloqueado | G-COMPLIANCE-AUDIT, G-LEGAL-PQRS, G-LEGAL-WHATSAPP, G-OPS, G-PLATFORM-ADMIN, G-SAC-TIER, G-TENANT | [M33](modulos/M33-sac.md) |
| M34 | Compliance y auditoría | spec-only | bloqueado | G-AGENT-OPS, G-COMPLIANCE-AUDIT, G-DPA-BIO, G-LEGAL-ASM, G-OBS-DASHBOARD, G-PLATFORM-ADMIN, G-TENANT | [M34](modulos/M34-compliance.md) |
| M35 | Finanzas y conciliación | fixture | bloqueado | G-AGENT-OPS, G-BANK-MCP, G-FIN-RECON, G-FISC, G-PAY, G-TENANT | [M35](modulos/M35-finanzas-conciliacion.md) |
| M36 | Aprobaciones y firma electrónica | parcial | bloqueado | G-AGENT-OPS, G-LEGAL-ASM, G-LEGAL-ESIGN, G-LEGAL-OPS | [M36](modulos/M36-firma-aprobaciones.md) |
| M37 | Observabilidad de dashboards | spec-only | bloqueado | G-AGENT-OPS, G-COMPLIANCE-AUDIT, G-OBS-DASHBOARD, G-PLATFORM-ADMIN | [M37](modulos/M37-observabilidad.md) |
| M38 | Google Workspace | spec-only | bloqueado | G-COMPLIANCE-AUDIT, G-GOOGLE-WORKSPACE, G-LEGAL-MSA, G-OBS-DASHBOARD | [M38](modulos/M38-google-workspace.md) |
| M39 | Control de asistencia | spec-only | bloqueado | G-AGENT-OPS, G-DPA-BIO-STAFF, G-DPA-GEO, G-HW-OEM, G-RH-LABORAL, G-RH-PAYROLL-EXPORT, G-RH-TIME-ENGINE | [M39](modulos/M39-asistencia.md) |
| M40 | Cliente de escritorio | spec-only | bloqueado | G-AGENT-OS, G-DESKTOP-CLIENT, G-DESKTOP-NIGHTLY-SYNC, G-IA | [M40](modulos/M40-escritorio.md) |
| M42 | Agent OS (GAOS) | spec-only | bloqueado | G-AGENT-OPS, G-AGENT-OS, G-IA, G-PLATFORM-ADMIN, G-TENANT | [M42](modulos/M42-agent-os.md) |
| M43 | Portal proveedor | fixture | bloqueado | G-COMPLIANCE-AUDIT, G-FIN-RECON, G-LEGAL-ESIGN, G-TENANT, G-VENDOR-PORTAL | [M43](modulos/M43-portal-proveedor.md) |
| M44 | Calendario de obligaciones | parcial | bloqueado | G-COMPLIANCE-AUDIT, G-LEGAL-COMMS-HORARIO, G-OBLIGATIONS-CAL, G-OBS-DASHBOARD, G-TENANT | [M44](modulos/M44-calendario-obligaciones.md) |
| M45 | Tesorería del consejo | spec-only | bloqueado | G-FIN-RECON, G-FISC, G-PAY, G-TENANT | [M45](modulos/M45-tesoreria-consejo.md) |
| M46 | Secretaría de asamblea | spec-only | bloqueado | G-AGENT-OPS, G-COMPLIANCE-AUDIT, G-COUNCIL-SHELL, G-GOOGLE-WORKSPACE, G-LEGAL-ASM, G-LEGAL-ESIGN, G-TENANT | [M46](modulos/M46-secretaria-asamblea.md) |
| M47 | ERP Siigo / Helisa | spec-only | bloqueado | G-COMPLIANCE-AUDIT, G-FISC, G-TENANT | [M47](modulos/M47-erp-siigo-helisa.md) |
| M48 | OCR de facturas | spec-only | bloqueado | G-COMPLIANCE-AUDIT, G-FISC, G-IA, G-TENANT | [M48](modulos/M48-ocr-facturas.md) |
| M49 | Concesiones y autoservicio (provisório) | spec-only | bloqueado | G-COMMS-PLATFORM, G-COMPLIANCE-AUDIT, G-FISC, G-PAY, G-SCOPE, G-TENANT | [M49](modulos/M49-concesiones-autoservicio.md) |
| M50 | Infraestructura, energía y telecom (provisório) | spec-only | bloqueado | G-FISC, G-LEGAL-OPS, G-PAY, G-TENANT | [M50](modulos/M50-infraestructura-energia-telecom.md) |
| M51 | Locación de espacios ociosos (provisório) | spec-only | bloqueado | G-COMPLIANCE-AUDIT, G-FIN-RECON, G-FISC, G-LEGAL-ASM, G-LEGAL-COBRANZA, G-LEGAL-ESIGN, G-MARKETPLACE, G-PAY, G-TENANT | [M51](modulos/M51-locacion-espacios-ociosos.md) |
| M52 | Equipo operativo y administrativo (provisório) | spec-only | bloqueado | G-AGENT-OPS, G-AGENT-OS, G-COMMS-PLATFORM, G-DPA-BIO-STAFF, G-DPA-GEO, G-DPA-GEO-RES, G-LEGAL-COMMS-HORARIO, G-OPS, G-PANICO-HUMANO, G-RH-EVAL, G-RH-LABORAL, G-RH-PAYROLL-EXPORT, G-RH-TIME-ENGINE, G-TENANT | [M52](modulos/M52-equipo-operativo.md) · [Alta de copropiedad + catálogo](modulos/M1-anexo-alta-copropiedad-catalogo.md) |
| M53 | Anti-fraude (provisório) | spec-only | bloqueado | G-ACCOUNTABILITY, G-AGENT-OPS, G-AGENT-OS, G-COMPLIANCE-AUDIT, G-DPA-BIO-STAFF, G-DPA-GEO, G-FISC, G-LEGAL-ASM, G-LEGAL-COBRANZA, G-LEGAL-ESIGN, G-LEGAL-MSA, G-MARKETPLACE, G-MIGRATION-ADMIN, G-OBS-DASHBOARD, G-PAY, G-PLATFORM-ADMIN, G-TENANT | [M53](modulos/M53-anti-fraude.md) |
| M65 | Comunicación en tiempo real (LiveKit) | spec-only | parcial | G-LK-TOKEN, G-LK-CROSS, G-LK-WEBHOOK, G-LK-REC, G-LK-TLS, G-LK-SECRETS, G-LK-PII, G-TENANT | [M65](modulos/M65-comunicacion-tiempo-real-livekit.md) |

## Gates

Os dossiês de gates (estado canônico proposto, dono, ação externa, backlog) estão em [docs/programa/gates/README.md](../archive/2026-12/programa/gates/README.md). Cada spec cita os gates que bloqueiam o módulo.

## Pendências transversais

- IDs de catálogo: conflitos resolvidos em [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md) (seção "Resoluções de IDs", D-O3(5): catálogo é fonte de IDs). Registro: [registro-conflitos/LotFontes.md](../archive/2026-12/programa/registro-conflitos/LotFontes.md). Specs que citem os IDs antigos do COO (M15–M17, M21–M26 integrações, M27–M31 marketplace) devem ser revisadas pelo dono da spec.
- Idioma: as specs de módulo usam português/espanhol mistos; a convenção do repo (pt-BR em engenharia) não foi aplicada de forma uniforme. Padronizar em revisão.
- Nenhuma spec tem aprovação do CEO. A aprovação de escopo e de gates segue `docs/programa/critico-consolidado.md`.
