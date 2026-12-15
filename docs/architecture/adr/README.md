# Architecture Decision Records (ADR)

Índice de decisões técnicas GestiaPH. Formato: contexto → decisão → consequências.

| ADR | Título | Status |
| --- | --- | --- |
| [ADR-001](ADR-001-multi-tenant-rls.md) | Multi-tenant e RLS PostgreSQL | accepted (impl. blocked) |
| [ADR-002](ADR-002-wompi-payment-flow.md) | Fluxo Wompi → cartera → ledger | accepted (impl. gated) |
| [ADR-003](ADR-003-dian-strategy.md) | Estratégia facturación DIAN | accepted (impl. gated) |
| [ADR-004](ADR-004-access-oem-adapters.md) | Adaptadores hardware acceso + MQTT ACL | accepted (impl. gated) |
| [ADR-005](ADR-005-firma-electronica-esign.md) | Firma electrónica nativa GestiaPH Sign (M36) | accepted (impl. gated) |
| [ADR-006](ADR-006-google-workspace-delegation.md) | Delegación Google Workspace M38 | accepted (impl. gated) |
| [ADR-007](ADR-007-colombian-labor-time-engine.md) | Motor tiempo laboral Colombia M39 | accepted (impl. gated) |
| [ADR-008](ADR-008-ia-assistants.md) | IA asistida / LLM M19 | accepted (impl. gated) |
| [ADR-009](ADR-009-astro-public-saas-spa.md) | Astro público + SPA React SaaS | accepted (impl. E0) |
| [ADR-010](ADR-010-whatsapp-baileys.md) | WhatsApp vía Baileys (no BSP) | accepted (impl. gated) |
| [ADR-011](ADR-011-desktop-openbot-fork.md) | Desktop fork CopilotKit OpenBot (M40) | superseded by ADR-012 |
| [ADR-012](ADR-012-desktop-nightly-openbot.md) | Desktop fork nightly (M40) | superseded by ADR-014 |
| [ADR-013](ADR-013-agent-os-platform-runtime.md) | Agent OS plataforma (GAOS) M42 | accepted (impl. E5) |
| [ADR-014](ADR-014-runtime-nativo-sem-orca-openbot.md) | GAOS + M40 nativos; sem Orca/fork OpenBot (exclusión OpenBot superseded por ADR-021) | accepted |
| [ADR-015](ADR-015-integracao-openbot-plugin.md) | Plugin OpenBot + API integração | accepted (E5) |
| [ADR-016](ADR-016-agent-connectivity-mcp-a2a.md) | MCP Streamable HTTP entrada agentes | accepted |
| [ADR-017](ADR-017-external-services-mcp-adapters.md) | Servicios externos — adapters MCP salida | accepted (impl. I1+) |
| [ADR-018](ADR-018-google-titularidad-cuenta-y-dominio.md) | Titularidad de la cuenta Google del conjunto y modelo de dominio de correo (emenda ADR-006) | accepted |
| [ADR-019](ADR-019-operacion-por-agentes-humanos-residuales.md) | Operación por agentes; humanos sólo como alimentación y residuo | accepted (CEO 2026-12-08) |
| [ADR-020](ADR-020-plataforma-comunicaciones-notificaciones-eventos.md) | Plataforma de comunicaciones, notificaciones y eventos (outbox, envelope, preferencias, entrega) | accepted |
| [ADR-021](ADR-021-fork-openbot-servidor-contenedor.md) | Fork próprio OpenBot como servidor em contêiner | accepted |
| [ADR-026](ADR-026-openbot-modulo-monorepo-runtime-online.md) | Runtime de agente do fork OpenBot como serviço isolado; integração só por API, SSO e eventos | accepted |
| [ADR-027](ADR-027-opentelemetry-observabilidade.md) | OpenTelemetry como exportador de observabilidade e política de retenção de telemetria | proposed |
| [ADR-023](ADR-023-computer-use.md) | Computer Use como capacidade do sistema (servidor, não cliente); emenda ADR-012 §45, ADR-013 §53, ADR-021 §36 | accepted (implementação bloqueada até G-CU-SEC e G-CU-LEGAL) |
| [ADR-024](ADR-024-event-store-postgres.md) | Event store em PostgreSQL (fonte de verdade de eventos; outbox de ADR-020); EventStoreDB descartado nesta fase | proposed |
| [ADR-025](ADR-025-better-auth-ponta-a-ponta.md) | Better Auth ponta a ponta (verificação, reset, convite, seleção de copropriedade; delta de ADR-001) | proposed |
| [ADR-028](ADR-028-livekit-comunicacion-tiempo-real.md) | LiveKit como plataforma de comunicación em tempo real (self-hosted por default; tokens só pela API; salas por copropriedad) | proposed |
| [ADR-029](ADR-029-dominios-hosts-dashboards.md) | Domínios, hosts e modelo de DNS dos dashboards dos clientes | proposed |
| [ADR-030](ADR-030-modelo-espacial-configuravel-copropiedad.md) | Modelo espacial configurável por copropiedad (árvore de nós, tipos de unidad, sets de coeficientes, módulos por sector) | proposed |
| [ADR-031](ADR-031-video-seguridad-frigate-mediamtx.md) | Vídeo de segurança: Frigate NVR na borda e MediaMTX para visualização sob demanda | proposed |
| [ADR-033](ADR-033-orquestrador-deploy-ambientes.md) | Orquestrador, deploy e ambientes (Kubernetes gerenciado, GitOps, staging e produção; fecha a hospedagem do ADR-029) | proposed |
| [ADR-032](ADR-032-openbot-modulo-plataforma-integracao.md) | OpenBot como módulo da plataforma (M64): fronteira de dados, SSO, eventos NATS por organização, UI embutida e fatias | proposed |
| [ADR-034](ADR-034-eventos-dominio-catalogo.md) | Eventos de domínio: catálogo, envelope e contrato de consumo (M73) | proposed |
| [ADR-035](ADR-035-analytics-vision-360.md) | Analytics Visión 360: fatos agregados com RLS, projetores sobre M73 e predição determinística | proposed |
| [ADR-036](ADR-036-modelo-confianca-guc-tenant.md) | Modelo de confiança dos GUC de tenant: opção A agora, B' como gate de go-live | accepted (B' pendente) |
| [ADR-053](ADR-053-openbot-fork-vs-n8n-nod.md) | Fork OpenBot ou n8n-io/nod como base do runtime de agentes (M64) | accepted (CEO 2026-12-11, revogável) |
| [ADR-054](ADR-054-auditoria-cadeia-custodia-chave.md) | Custódia da chave da cadeia de auditoria (M34-1): condições do CISO antes da produção | proposed |
| [ADR-055](ADR-055-ecc-hardcoded-password-ci.md) | Auditoria ECC "Hardcoded password" em ci.yml (#669): exceção documentada + remediação do único literal | proposed (CISO pendente) |
| [ADR-051](ADR-051-paridade-dev-local-e-producao.md) | Paridade entre o ambiente local (OrbStack) e a infra de deploy: compose com perfis, Kustomize como espelho de produção | proposed |
@@
| [ADR-050](ADR-050-onboarding-casco-do-tenant.md) | Onboarding (M62): a plataforma cria só o casco do tenant (função SECURITY DEFINER auditada) | accepted (CEO 2026-12-10) |
| [ADR-052](ADR-052-roteador-modelos-balanceamento.md) | Roteador de modelos: balanceamento proativo entre Claude, Codex e NVIDIA NIM (margem por provedor, fallback com cooldown) | accepted (CEO 2026-12-11) |

**Números aposentados/nunca usados (não reutilizar):** 022 e 037–049 — sem arquivo nem citação viva; buraco registrado na auditoria total A-17 para ninguém "preencher" número antigo com decisão nova.

**Nota:** nomes canônicos únicos por ADR. Não adicionar ficheiros paralelos com sufixos diferentes para o mesmo número (conteúdo de webhooks/MQTT vive dentro de ADR-002 e ADR-004).

Aceite documental CEO: [acta-adr-aceite-documental.md](../../archive/2026-12/programa/acta-adr-aceite-documental.md).
