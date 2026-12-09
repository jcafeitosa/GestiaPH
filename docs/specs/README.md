# Specs técnicas do projeto GestiaPH

Índice das specs de todo o projeto. Cada spec separa o que está planejado do que existe no repo, com evidência `caminho:linha`.

Status (ver legenda): `real` · `parcial` · `fixture` · `spec-only`.

- `real`: implementado com persistência e testes.
- `parcial`: parte implementada; o restante está em spec.
- `fixture`: rotas e handlers existem, mas os dados são em memória (`apps/api/src/modules/domain/dev-fixtures.ts`, `tenant/dev-store.ts`) e não há tabela em `apps/api/src/db/schema.ts`.
- `spec-only`: sem código.

Estado no momento: **0 `real`**, **2 `parcial`**, **13 `fixture`**, **32 `spec-only`** (47 módulos M1–M48, sem M41, que não existe no catálogo).

## Aplicações e pacotes

| Spec | Escopo | Status |
| --- | --- | --- |
| [apps-api.md](apps-api.md) | `apps/api`: rotas, auth, tenant, pagamentos, integrações | parcial |
| [apps-web.md](apps-web.md) | `apps/web`: painel admin, consejo, portería, login | parcial |
| [apps-marketing.md](apps-marketing.md) | `apps/marketing`: site público (`main` com 1 página; PR #45 com 14) | parcial |
| [packages-contracts.md](packages-contracts.md) | `packages/contracts`: schemas compartilhados | parcial |
| [packages-openbot-plugin.md](packages-openbot-plugin.md) | `packages/openbot-plugin`: plugin de agente | parcial |
| [data-model.md](data-model.md) | `apps/api/src/db/schema.ts` e migrations; RLS real vs skeleton | parcial |
| [infra-ci-deploy.md](infra-ci-deploy.md) | CI, compose, nginx, Mosquitto, env | parcial |

## Módulos (M1–M48)

Ordem numérica. Os gates de cada módulo estão na spec.

| ID | Módulo | Status | Spec |
| --- | --- | --- | --- |
| M1 | Directorio y onboarding | spec-only | [M1](modulos/M1-directorio.md) |
| M2 | Acceso y roles | parcial | [M2](modulos/M2-acceso-roles.md) |
| M3 | Portería y acceso | fixture | [M3](modulos/M3-porteria.md) |
| M4 | Paquetería | fixture | [M4](modulos/M4-paqueteria.md) |
| M5 | PQRS | fixture | [M5](modulos/M5-pqrs.md) |
| M6 | Comunicaciones | spec-only | [M6](modulos/M6-comunicaciones.md) |
| M7 | Reservas de zonas comunes | fixture | [M7](modulos/M7-reservas.md) |
| M8 | Cartera | spec-only | [M8](modulos/M8-cartera.md) |
| M9 | Pagos en línea | parcial | [M9](modulos/M9-pagos-en-linea.md) |
| M10 | Asambleas | spec-only | [M10](modulos/M10-asambleas.md) |
| M11 | Mantenimiento | fixture | [M11](modulos/M11-mantenimiento.md) |
| M12 | IoT / MQTT | spec-only | [M12](modulos/M12-iot-mqtt.md) |
| M13 | Fiscal, contabilidad, DIAN | spec-only | [M13](modulos/M13-fiscal-contabilidad.md) |
| M14 | Dashboards ejecutivos | fixture | [M14](modulos/M14-dashboards.md) |
| M15 | Citofonía y VoIP | spec-only | [M15](modulos/M15-citofonia-voip.md) |
| M16 | Documentos y contratos | spec-only | [M16](modulos/M16-documentos-contratos.md) |
| M17 | Encuestas | spec-only | [M17](modulos/M17-encuestas.md) |
| M18 | Mudanzas y censos | spec-only | [M18](modulos/M18-mudanzas-censos.md) |
| M19 | IA y canales | spec-only | [M19](modulos/M19-ia-canales.md) |
| M20 | Medios indoor | spec-only | [M20](modulos/M20-medios-indoor.md) |
| M21 | Seguridad del conjunto | fixture | [M21](modulos/M21-seguridad-conjunto.md) |
| M22 | Gestión jurídica | spec-only | [M22](modulos/M22-gestion-juridica.md) |
| M23 | Patrimonio y activos | spec-only | [M23](modulos/M23-patrimonio.md) |
| M24 | Proveedores | spec-only | [M24](modulos/M24-proveedores.md) |
| M25 | Convivencia y sanciones | spec-only | [M25](modulos/M25-convivencia.md) |
| M26 | Seguros y riesgos | spec-only | [M26](modulos/M26-seguros.md) |
| M27 | Vitrine de profesionales | spec-only | [M27](modulos/M27-vitrine.md) |
| M28 | Directorio de administradoras | spec-only | [M28](modulos/M28-directorio-administradoras.md) |
| M29 | Plataforma de publicidad (Ads) | spec-only | [M29](modulos/M29-ads.md) |
| M30 | Catálogo de parceiros | spec-only | [M30](modulos/M30-parceiros.md) |
| M31 | Cambio de administradora | spec-only | [M31](modulos/M31-cambio-administradora.md) |
| M32 | Rendición de cuentas y licitaciones | fixture | [M32](modulos/M32-rendicion-licitaciones.md) |
| M33 | SAC multinivel | fixture | [M33](modulos/M33-sac.md) |
| M34 | Compliance y auditoría | spec-only | [M34](modulos/M34-compliance.md) |
| M35 | Finanzas y conciliación | fixture | [M35](modulos/M35-finanzas-conciliacion.md) |
| M36 | Aprobaciones y firma electrónica | fixture | [M36](modulos/M36-firma-aprobaciones.md) |
| M37 | Observabilidad de dashboards | spec-only | [M37](modulos/M37-observabilidad.md) |
| M38 | Google Workspace | spec-only | [M38](modulos/M38-google-workspace.md) |
| M39 | Control de asistencia | spec-only | [M39](modulos/M39-asistencia.md) |
| M40 | Cliente de escritorio | spec-only | [M40](modulos/M40-escritorio.md) |
| M42 | Agent OS (GAOS) | spec-only | [M42](modulos/M42-agent-os.md) |
| M43 | Portal proveedor | fixture | [M43](modulos/M43-portal-proveedor.md) |
| M44 | Calendario de obligaciones | fixture | [M44](modulos/M44-calendario-obligaciones.md) |
| M45 | Tesorería del consejo | spec-only | [M45](modulos/M45-tesoreria-consejo.md) |
| M46 | Secretaría de asamblea | spec-only | [M46](modulos/M46-secretaria-asamblea.md) |
| M47 | ERP Siigo / Helisa | spec-only | [M47](modulos/M47-erp-siigo-helisa.md) |
| M48 | OCR de facturas | spec-only | [M48](modulos/M48-ocr-facturas.md) |

## Gates

Os dossiês de gates (estado canônico proposto, dono, ação externa, backlog) estão em [docs/programa/gates/README.md](../programa/gates/README.md). Cada spec cita os gates que bloqueiam o módulo.

## Pendências transversais

- Catálogo com IDs duplicados (M3–M11 repetidos; M15–M16, M22, M24, M30–M31 com dois significados). Canonizar antes de publicar specs como contrato.
- Idioma: as specs de módulo usam português/espanhol mistos; a convenção do repo (pt-BR em engenharia) não foi aplicada de forma uniforme. Padronizar em revisão.
- Nenhuma spec tem aprovação do CEO. A aprovação de escopo e de gates segue `docs/programa/critico-consolidado.md`.
