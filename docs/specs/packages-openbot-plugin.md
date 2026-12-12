# packages/openbot-plugin (@gestiaph/openbot-plugin): spec técnica
Status: `parcial`. Catálogo, skill y servidor MCP stdio existen. El flujo de autenticación del catálogo (OAuth) no funciona: la API devuelve 501. El PAT no autentica tools en producción [INFERENCE]. Dos de cinco tools son stubs en la API.

Gates:
- G-OPENBOT-PLUGIN: abierto. Criterio: "OAuth/PAT; tools allowlist; marketplace draft; copy es-CO". Owner CTO + Legal. Bloquea marketplace y GA. Spike S-OPENBOT-1 pendiente.
- G-AGENT-OPS: abierto (referencia de operación de agentes).
- G-LEGAL-MKT: abierto o en progreso. Aplica a copy de marketplace (`catalog/plugin.json` `description`, `prompts`).
- Fuente: `docs/programa/critico-consolidado.md`.

Fuentes:
- [ADR-015 integración OpenBot](../architecture/adr/ADR-015-integracao-openbot-plugin.md) (referencia)
- [guía de integración OpenBot](../engineering/integracion-openbot-plugin.md) (referencia; citada por `packages/openbot-plugin/README.md:15`)
- [catálogo de módulos](../archive/2026-12/programa/catalogo-modulos.md) (M42 Agent OS)

## Escopo
Entra: `catalog/plugin.json` (plantilla de PR al marketplace), `skills/gestiaph-ph/SKILL.md` (bundle de skill en es-CO), `src/mcp-stdio.ts` (servidor MCP stdio para dev), `src/tools.ts` (lista de tools), `src/api-client.ts` (cliente HTTP).

No entra: fork de OpenBot ni runtime embebido (README.md "Not in scope"), almacén de datos de negocio (PostgreSQL queda en la API).

Público: usuarios de OpenBot que conectan su cuenta GestiaPH. Sin P-XXX en el código.

## Atores e permissões
- Usuario de OpenBot: conecta mediante `auth: [{id:"gestiaph-oauth", kind:"link", label:"Iniciar sesión"}]` (`catalog/plugin.json:27-33`). Flujo OAuth no implementado en la API (501).
- Dev/sideload: `GESTIAPH_PAT` (`mcp-stdio.ts:12,17-20`) enviado como `Authorization: Bearer` (`mcp-stdio.ts:24`).
- Copropiedad: `GESTIAPH_COPROPERTY_ID` opcional → cabecera `X-Coproperty-Id` (`mcp-stdio.ts:13,28`).
- Regla de skill: "Pide o usa la copropiedad activa del token OAuth" (`skills/gestiaph-ph/SKILL.md:10`). Sin implementación de token OAuth.

## Capacidades (numeradas, testables)
1. Servidor MCP stdio con nombre `gestiaph` versión `0.1.0` (`mcp-stdio.ts:15`).
2. Expone 5 tools: `gestiaph_list_coproperties`, `gestiaph_list_pqrs_open` (`limit` 1–50), `gestiaph_portfolio_summary`, `gestiaph_draft_pqrs_reply` (`pqrs_id` UUID, `intent` 1–2000), `gestiaph_open_portal_pin` (`module` ∈ {pqrs, cartera, dashboard, settings}) (`mcp-stdio.ts:37-92`).
3. Cada tool hace `POST {GESTIAPH_API_URL}/v1/integrations/openbot/tool/{toolId}` con Bearer y cuerpo JSON (`mcp-stdio.ts:22-35`).
4. Errores de la API se devuelven como texto `Tool error {status}: …` truncado a 500 caracteres (`mcp-stdio.ts:34`).
5. Catálogo con 5 prompts de ejemplo en es-CO (`catalog/plugin.json:10-14`).
6. Skill con tabla de uso por tool y reglas: lectura sin permiso extra; borradores sólo entregan texto (`SKILL.md:8-21`).
7. Cliente HTTP `apiGet` con Bearer, `X-Coproperty-Id` y error con 200 caracteres (`src/api-client.ts:7-26`).

## Modelo de dados
No aplica. Sin persistencia.

## API e contratos
- Tools (`src/tools.ts:4-10`): `GESTIAPH_TOOL_IDS` declara las mismas 5 ids que `apps/api/src/integrations/openbot/tools.ts`. Comentario de sincronía: "keep in sync with apps/api integrations/openbot/tools.ts" (`tools.ts:3`). Sincronía verificada por inspección: iguales.
- Schemas de entrada en `src/tools.ts:14-41` (Zod). El servidor MCP (`mcp-stdio.ts`) redeclara los schemas en `server.tool(…)` y no usa `toolSchemas`.
- API destino: `POST /v1/integrations/openbot/tool/:toolId` (`apps/api/src/app.ts:221`) y el alias `/v1/agents/tool/:toolId` (`app.ts:205`).
- Endpoint MCP del catálogo: `https://api.gestiaph.co/v1/agents/mcp` (`catalog/plugin.json:26`). `POST /v1/agents/mcp` sin sesión responde 401 con `WWW-Authenticate` en `tools/call`: `apps/api/src/integrations/agents/mcp-http.ts:61,103–105`, vía `requireTenantContext` (`apps/api/src/tenant/guard.ts`), que valida la cookie de sesión. No hay plugin Bearer en Better Auth, así que un token externo no autentica.
- OAuth del catálogo: `/v1/agents/oauth/*` y `/v1/integrations/openbot/oauth/*` devuelven 501 (`apps/api/src/integrations/agents/handlers.ts:139-143`).

## Integrações e eventos
- OpenBot marketplace: `catalog/plugin.json` es la plantilla de PR (`README.md:11`). No hay envío automatizado.
- URLs públicas en catálogo: `iconUrl`, `privacyPolicyUrl` (`https://gestiaph.co/legal/privacidad`), `termsUrl` (`https://gestiaph.co/legal/terminos`) (`catalog/plugin.json:8,15-16`). No verificadas en el repo: [INFERENCE] los dominios no existen aún (sin marketing desplegado, ver `apps-marketing.md`).
- Sin eventos.

## Estado real no repo (evidência)
- `packages/openbot-plugin/package.json:1-15`: `"type": "module"` (`:6`), script `mcp` = `bun run src/mcp-stdio.ts` (`:9`); dependencias `@modelcontextprotocol/sdk ^1.32.2` (`:12`), `zod ^4.6.7` (`:13`).
- `README.md:5`: "Status: E5 alpha — catalog + stdio MCP + API tool proxy".
- `src/mcp-stdio.ts:94-97`: `void GESTIAPH_TOOL_IDS` (código muerto para "docs parity"); `toolSchemas` de `tools.ts:14` no se usa en ningún archivo (grep). `src/api-client.ts` `apiGet` no se importa en ningún archivo.
- Tests: ninguno en `packages/openbot-plugin`.
- Backend de las tools (`apps/api/src/integrations/openbot/tools.ts:9-79`): `gestiaph_list_coproperties` real vía membresías; `gestiaph_list_pqrs_open` stub (items []); `gestiaph_portfolio_summary` stub (delinquent_units 0); `gestiaph_draft_pqrs_reply` 422 `not_implemented`; `gestiaph_open_portal_pin` real (URL = PUBLIC_APP_URL + módulo).
- Autenticación en API: `requireTenantContext` (`apps/api/src/tenant/guard.ts:10-59`). En producción usa sesión por cookie de Better Auth; `apps/api/src/auth/auth.ts` no incluye plugin `bearer`. [INFERENCE] El PAT del stdio no se acepta en producción.
- Versión: `packages/openbot-plugin/catalog/plugin.json:9` "0.1.0"; `apps/api` MCP `serverInfo` "0.2.0" (`apps/api/src/integrations/agents/constants.ts`, `MCP_SERVER_VERSION`); `.release-please-manifest.json` ".": "0.3.0".

## Critérios de aceite para desenvolvimento
1. `bun run mcp` con `GESTIAPH_PAT` válido y la API en dev llama a `tools/call` y recibe la respuesta de `gestiaph_list_coproperties` (test de integración con API en dev).
2. Un PAT inválido en `POST /v1/integrations/openbot/tool/:toolId` devuelve 401, no 422 (depende de API-2).
3. `GESTIAPH_TOOL_IDS` y las ids de `apps/api/src/integrations/openbot/tools.ts` se comparan en test (no por comentario).
4. Eliminar `apiGet`, `toolSchemas` y `void GESTIAPH_TOOL_IDS`, o usarlos en `mcp-stdio.ts` (un solo esquema por tool).
5. `catalog/plugin.json` valida contra el schema de OpenBot marketplace (pendiente: spike S-OPENBOT-1) y `apps[0].server.auth` apunta a un flujo que responde 200 (no 501).
6. Copy de `description` y `prompts` aprobado por Legal antes de publicar (G-OPENBOT-PLUGIN + G-LEGAL-MKT).

## Riscos e dependências (máx 5)
1. OAuth no implementado (501) y PAT no validado: el catálogo promete un flujo que no existe.
2. Tools `gestiaph_list_pqrs_open`, `gestiaph_portfolio_summary` y `gestiaph_draft_pqrs_reply` son stubs: un usuario de OpenBot puede recibir datos vacíos sin error.
3. Copy de marketplace: prohibido "no inventar datos DIAN ni cobros" (`catalog/plugin.json:41`) es sólo instrucción al agente; no hay control técnico.
4. Dependencia de la spike S-OPENBOT-1 y de decisión CTO + Legal (G-OPENBOT-PLUGIN).
5. Sin tests y con código muerto: alto riesgo de deriva entre `tools.ts` y la API.

## Fora de escopo nesta fase
- Fork o runtime embebido de OpenBot.
- Publicación automática en marketplace.
- Tools de escritura real (cobros, firma, envío de respuestas a PQRS): la skill lo prohíbe (`SKILL.md:11`).
- Integración con Wompi o DIAN desde el chat (`SKILL.md:12`).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependencia de gate)
- OPB-1: Spike S-OPENBOT-1: validar esquema de marketplace y flujo de auth. E5. G-OPENBOT-PLUGIN.
- OPB-2: Implementar OAuth o validar PAT en la API (depende de API-2 y API-3). E5. G-OPENBOT-PLUGIN.
- OPB-3: Test de sincronía de tool ids entre plugin y API. E5. G-OPENBOT-PLUGIN.
- OPB-4: Eliminar código muerto (`apiGet`, `toolSchemas`, `void …`) o usarlo. E0. G-DOC-E0.
- OPB-5: Reemplazar stubs de tools por datos reales de PQRS y cartera (depende de API-9). E5. G-OPENBOT-PLUGIN, G-LEGAL-COBRANZA.
- OPB-6: Revisión Legal de copy es-CO (`catalog/plugin.json`, `SKILL.md`). E5. G-LEGAL-MKT, G-OPENBOT-PLUGIN.
