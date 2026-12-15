---
modulo: M28
estado: planejado
completude: 0
dono: INT
prioridade: P2
---

# M28 Directorio de administradoras licenciadas: spec técnica

> **Estado auditado (2026-12-12):** `planejado` · 0% · P2 · dono INT — [índice único de módulos](../../modulos/README.md). Nenhum código. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Nenhuma tabela, rota, contrato ou tela de directorio existe no repo (seção 9).
Status de preparação: `bloqueado` (G-MARKETPLACE, G-LEGAL-MSA, G-LEGAL-MKT, G-TENANT e G-ADS em `abierto`; D-1 e D-10 resolvidas por D-O3; demais D-n pendentes).
Jurisdição: `CO` (pacote de país inicial). O núcleo é neutro: nenhuma constante de país no código; regras legais, textos de disclaimer e validade documental entram como dado (`jurisdiction_rule`, `directory_copy`). Escopo LATAM por pacote de país; Brasil fora do sistema (D-O1; seção 8).

Fontes:
- [modulo-directorio-administradoras-licenciadas](../../product/modulo-directorio-administradoras-licenciadas.md) (produto, `status: draft`, `module_id: M28`)
- [modulo-ecossistema-marketplace](../../product/modulo-ecossistema-marketplace.md)
- [modulo-cambio-administradora](../../product/modulo-cambio-administradora.md) (M31)
- [modulo-plataforma-publicidad-ads](../../product/modulo-plataforma-publicidad-ads.md) (M29)
- [catálogo de módulos](../../archive/2026-12/programa/catalogo-modulos.md) (M28: l.65; "Ofertas y cupons": l.300; M31: l.68 canônico, l.303 duplicata)
- [crítico consolidado](../../archive/2026-12/programa/critico-consolidado.md)
- [blueprint tenant RLS](../../architecture/blueprint-tenant-rls.md)
- [ADR-001 multi-tenant RLS](../../architecture/adr/ADR-001-multi-tenant-rls.md)
- [ADR-020 comunicações e eventos](../../architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md)
- [multi-país: núcleo e adaptadores](../../architecture/multi-pais-nucleo-y-adaptadores.md)
- Debates: [CCO](../../archive/2026-12/programa/debates/debate-cco.md) (rodadas 1 e 3), [CCO detalle](../../archive/2026-12/programa/debates/debate-cco-detalle-es-co.md), [CCS](../../archive/2026-12/programa/debates/debate-ccs.md), [CCS detalle](../../archive/2026-12/programa/debates/debate-ccs-detalle-es-co.md), [Legal](../../archive/2026-12/programa/debates/debate-legal.md), [SA](../../archive/2026-12/programa/debates/debate-sa.md), [Crítico](../../archive/2026-12/programa/debates/debate-critic.md)
- Modelo de referência: [M8 cartera](M8-cartera.md), [M24 proveedores](M24-proveedores.md)

## 1. Escopo

Entra (planejado):
- Directorio B2B opt-in onde conjuntos autogestionados e consejos descobrem administradoras com estado `LICENSED` (produto l.13, l.19).
- Perfil público da administradora com campos de marketing acordados (produto l.45; ficha P-ADM, l.50-58).
- Intenção anônima do conjunto até haver match (produto l.39).
- Abertura de caso M31 com `management_company_id` entrante pré-carregado, ao assinar contrato (produto l.41). M31 não existe no repo.

Exclusões do sistema (detalhe e D-n na seção 14):
- Due diligence jurídica: responsabilidade do consejo (produto l.23, l.26).
- Intermediação de contrato de administração (produto l.85).
- Ofertas e cupons: divergência de ID registrada em D-2.
- Patrocínio pago: a fonte está dividida entre M28 e M29 (D-3). Até decisão, a spec não implementa cobrança.
- Cálculo ou execução de cambio de administradora (M31).

Público: conjuntos autogestionados e consejos (leitura e intenção); administradoras (perfil próprio); staff GestiaPH (validação documental). Shells conforme a spec anterior: conjunto (DB-B, `/admin`) e administradora (DB-A, `/director`). Nenhuma dessas rotas de directorio existe.

Conflitos de ID e de nome (ver seção 11):
- M28 é "Administradoras licenciadas" na tabela master (`catalogo-modulos.md:65`, catálogo l.7). "Ofertas y cupones" (`catalogo-modulos.md:300`) perde o ID M28 por D-O3(4) (registro M28-01).
- O nome "Directorio" é homônimo de M1 (`catalogo-modulos.md:27`, M1 D-5). Ver D-8.

## 2. Bloqueios

| Gate / decisão | Estado (fonte) | Bloqueia | Fonte |
| --- | --- | --- | --- |
| G-MARKETPLACE | `abierto` (`critico-consolidado.md:67, :93, :120`) | GA de M27–M28; listado público | [crítico](../../archive/2026-12/programa/critico-consolidado.md). Conflito: l.67 diz "GA M27–M28"; l.93 diz "GA comercial M27 + M30 listados" (D-9) |
| G-LEGAL-MSA | `abierto` (l.28, l.83, l.130) | venda B2B; MSA e anexo 1581 não revisados | [crítico](../../archive/2026-12/programa/critico-consolidado.md) |
| G-LEGAL-MKT | `abierto` (critico-consolidado l.82, l.110; `en progreso` em l.27 e l.129 sem dossiê datado, D-O3(2)) | marketing público; Capa C "Partner verificado" | [crítico](../../archive/2026-12/programa/critico-consolidado.md) |
| G-ADS | `abierto` (l.68, l.94, l.121); R-CCO-3 (l.199) | rótulo e venda de patrocínio (M28-4) | [crítico](../../archive/2026-12/programa/critico-consolidado.md); [debate CCO](../../archive/2026-12/programa/debates/debate-cco.md) |
| G-TENANT | `abierto` (critico-consolidado l.327; `en progreso` em l.25, l.80, l.109, l.127 sem dossiê datado, D-O3(2)) | toda tabela com `management_company_id`; RLS | [ADR-001](../../architecture/adr/ADR-001-multi-tenant-rls.md); [blueprint](../../architecture/blueprint-tenant-rls.md). Resolve Q-6 |
| Pacote de país CO (D-J1) | `pendente CEO` | `country_code`, `jurisdiction_rule`, `directory_copy` | [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) §9 |
| M31 | não implementado | caso de traspaso (M28-5) | [M31](M31-cambio-administradora.md). ID resolvido por catálogo l.68 (D-10) |

Regra de ecossistema: "Recomendación implícita de administradoras en M28 sin programa legal" é exclusão (`modulo-ecossistema-marketplace.md:94, :100`).

## 3. Atores e permissões e matriz de partes

Papéis reais: `apps/api/src/auth/roles.ts:6-20` (`platform_operator`, `director`, `admin_ph`, `accountant`, `presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`, `revisor_fiscal`, `porteria`, `staff`, `residente`, `copropietario`).

Não existe papel de administradora nem papel de validação documental em `roles.ts`. `staff` existe (`roles.ts:17`) mas sem semântica de validação (D-5 e Q-2 definem o papel).

Matriz planejada (✔ permitido; ✖ negado; "própria" = só o `management_company_id` dono):

| Papel | Ver listado (só LICENSED) | Ver perfil público | Editar perfil | Enviar documento de licença | Validar documento / mudar estado | Enviar intenção | Ver intenções recebidas | Ver métricas internas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `staff` GestiaPH (validação; papel a criar) | ✔ | ✔ | ✖ | ✖ | ✔ (auditado) | ✖ | ✖ | ✔ (auditado) |
| Administradora (papel a criar) | ✔ | ✔ | própria | própria | ✖ | ✖ | própria | própria |
| `admin_ph` | ✔ | ✔ | ✖ | ✖ | ✖ | ✔ (Q-8) | ✖ | ✖ |
| `presidente_consejo` | ✔ | ✔ | ✖ | ✖ | ✖ | ✔ (Q-8) | ✖ | ✖ |
| `consejero`, `tesorero_consejo`, `secretario_consejo` | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| `director` | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| `accountant`, `revisor_fiscal`, `porteria` | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| `residente`, `copropietario` | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Anônimo (sem login) | ✖ (Q-4) | ✖ (Q-4) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

Regras de acesso: a validação nunca é feita pela própria administradora (RN-4). Residente e copropietário não veem o directorio (produto l.60-66 lista só P-COP/P-AUTO, P-ADM e Consejo). `platform_operator` sem acesso de negócio nesta spec [INFERÊNCIA].

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Consejo/conjunto autogestionado | achar administradora licenciada | ver só `LICENSED`, intenção anônima até match | due diligence jurídica própria | listado e perfil público | enviar intenção/contratar | honorário fora do app (D20) | via SAC/contrato |
| Administradora listada | ser descoberta por conjuntos | perfil opt-in, ver intenções recebidas após match | documento de licença válido e atualizado | próprio perfil | publicar/revogar | assinatura/destaque à plataforma declarados (D20) | validação via SAC |
| Administradora atual do conjunto | transição ordenada se houver troca | ser notificada no caso M31 | cooperar no traspaso (M31) | caso M31 | consentimento no M31 | — | via M31/SAC |
| Residente | gestão profissional do conjunto | ver resultado da contratação | — | comunicado do consejo | assembleia quando exigido | cota (D20) | PQRS/SAC |
| Staff GestiaPH (validação) | diretório confiável | validar documento e mudar estado, auditado | sem recomendação implícita sem programa legal | documentos e métricas | estado `LICENSED` | — | — |
| Plataforma (GestiaPH) | B2B sem intermediar contrato | — | sem due diligence nem intermediação de contrato | métricas do diretório | — | custo da operação | — |

## 4. Histórias e regras

Histórias:
- US-1: Como administradora, quero publicar perfil com campos de marketing acordados, para ser encontrada por conjuntos autogestionados.
- US-2: Como staff GestiaPH, quero revisar documentos de licença e mudar o estado do perfil, para que o badge reflita verificação humana.
- US-3: Como `admin_ph` ou `presidente_consejo`, quero buscar administradoras `LICENSED` e enviar intenção anônima, para pedir propuesta sem revelar meu conjunto antes do match.
- US-4: Como `admin_ph`, ao assinar contrato, quero abrir o caso M31 com a administradora pré-carregada, para iniciar o traspaso com consentimento tripartito (M31, planejado).
- US-5: Como administradora, quero ver minhas métricas internas, para gerir a operação; nenhuma outra administradora as vê.

Regras:
- RN-1: Estados `DRAFT → PENDING_REVIEW → LICENSED`; `LICENSED → SUSPENDED` exige `status_reason`. Reativação de `SUSPENDED` exige nova revisão (Q-5). Transição fora desse grafo responde 409.
- RN-2: Só `LICENSED` aparece no listado público. `SUSPENDED` sai do listado sem apagar histórico (produto l.35: "Incumplimiento o disputa activa").
- RN-3: O perfil público expõe apenas a allowlist de campos marketing (seção 5, `management_company_profile`). Métricas internas, `contact_email` e documentos nunca entram na resposta pública. Conteo de conjuntos atendidos depende de D-7.
- RN-4: Documento de licença entra como `license_document_upload` (referência M16) com estado `pending_review`; a decisão `verified_doc` ou `rejected` é de `staff` auditado (humano; rótulo de fonte "em v1", `debate-cco.md:97, :107`; automação fica em D-16). Estado `verified_doc` não equivale a parecer jurídico nem à idoneidade da administradora (produto l.82, l.94).
- RN-5: Patrocínio em destaque é separado do orgânico, com rótulo visível obrigatório. Texto do rótulo depende de D-4. Sem rótulo, a publicação é recusada (aceite 5). Proibido: "Mejor administradora", "Recomendado por GestiaPH" (produto l.94-95; `debate-cco.md:95`).
- RN-6: Disclaimers visíveis acima da dobra, obrigatórios em UI e contrato (produto l.82-85). Texto é dado em `directory_copy` por `country_code`, com versão. Listado sem disclaimer não é renderizado (fail closed).
- RN-7: A intenção do conjunto é anônima até o match. A administradora não recebe identidade (`coproperty_id`, nome, contato) antes do consentimento do conjunto (`debate-sa.md:26`).
- RN-8: CTA permitido: "Solicitar propuesta". Proibido: "Contrate aquí la administración idónea" (produto l.95, l.120).

Regras jurídicas (sem fonte validada; não são parecer):
- `[PENDENTE-ASESOR]` Critério de validade documental de licença e o que a palavra "licencia" pode afirmar no produto (Q-2). Produto l.13 usa "licencia activa" para contrato SaaS + validação documental; produto l.103 proíbe "licencia municipal" sem documento verificado.
- `[PENDENTE-ASESOR]` Tratamento de contacto de administradora e de persona natural (Ley 1581 de 2012, Q-3).
- `[PENDENTE-ASESOR]` Retenção de licença, documentos e intenções (Q-1).

## 5. Modelo de dados

Todas as tabelas planejadas: `id uuid pk`, `created_at timestamptz`, `created_by uuid`. Estado real: só `management_companies` existe (seção 9).

Chave de tenant:
- Perfil, licença e documento: `management_company_id` (RLS por `current_setting('app.management_company_id', true)`, padrão do repo: `apps/api/src/db/schema.ts`).
- Intenção: `coproperty_id` do conjunto (leitura do conjunto) e `management_company_id` alvo (leitura da administradora). A administradora não lê o `coproperty_id` antes do match (RN-7).
- Linha pública (listado): projeção sem tenant, gerada só de `LICENSED`. Separada da leitura interna (G-TENANT).

`management_companies` (existente, `apps/api/src/db/schema.ts`): `id`, `legal_name` (text, não nulo), `created_at`. RLS em `:19-25`. Sem alteração proposta além de relação com as tabelas abaixo.

`management_company_license` (planejada)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `management_company_id` | uuid fk `management_companies` | não | não | unique (`management_company_id`, `country_code`) |
| `country_code` | char(2) | não | não | index (`country_code`, `license_status`) |
| `license_status` | enum `DRAFT`, `PENDING_REVIEW`, `LICENSED`, `SUSPENDED` | não | não | index (`license_status`) |
| `status_reason` | text | sim (obrigatório em `SUSPENDED`) | não | — |
| `state_changed_at` | timestamptz | não | não | — |

`management_company_profile` (planejada)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `management_company_id` | uuid pk fk | não | não | — |
| `country_code` | char(2) | não | não | index (`country_code`) |
| `tax_id_type` | text (`country_pack.document_types`) | não | não | unique (`country_code`, `tax_id_type`, `tax_id`) — global; entidade jurídica da plataforma [INFERÊNCIA] |
| `tax_id` | text | não | não | idem |
| `public_name` | text | não | não | — |
| `cities_served` | jsonb (array de códigos de cidade) | sim | não | — |
| `years_declared` | smallint | sim | não | — |
| `marketing_copy` | text (es-CO) | sim | não | — |
| `contact_email`, `contact_phone` | text | sim | sim | — (Q-3) |

`license_document` (planejada)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `management_company_id` | uuid fk | não | não | index (`management_company_id`, `status`) |
| `country_code` | char(2) | não | não | — |
| `document_kind` | text (`jurisdiction_rule`, tipo de documento de licença) | não | não | — |
| `document_id` | uuid (M16) | não | não | — |
| `status` | enum `pending_review`, `verified_doc`, `rejected` | não | não | index (`status`) |
| `reviewed_by` | uuid (staff) | sim | não | — |
| `reviewed_at` | timestamptz | sim | não | — |

`directory_intent` (planejada)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `coproperty_id` | uuid fk (tenant do conjunto) | não | não | index (`coproperty_id`, `status`) |
| `management_company_id` | uuid fk (alvo) | não | não | index (`management_company_id`, `status`) |
| `country_code` | char(2) | não | não | — |
| `status` | enum `sent`, `matched`, `closed` | não | não | unique parcial (`coproperty_id`, `management_company_id`) WHERE `status = 'sent'` |
| `message` | text | sim | sim (texto livre do conjunto) | — |

`directory_copy` (planejada, texto de disclaimer e de rótulo por país)
| Campo | Tipo | Nulo | PII | Índice / unicidade |
| --- | --- | --- | --- | --- |
| `country_code` | char(2) | não | não | unique (`country_code`, `copy_key`, `locale`, `version`) |
| `copy_key` | text (ex.: `disclaimer.not_certified`, `label.sponsored`) | não | não | — |
| `locale` | text (es-CO) | não | não | — |
| `text` | text | não | não | — |
| `version` | int | não | não | — |

Regras de uso: `jurisdiction_rule` (`country_code`, `rule_key`, `value`, `source_ref`, `version`, `valid_from`) fornece `document_kind` válidos e validade documental (Q-2). Os valores não são constantes de código. Consumidas, não criadas aqui: `country_pack` e `jurisdiction_rule` ([multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) §3-4).

## 6. API

Planejada. Nenhuma rota existe (seção 9). Prefixos propostos: `/v1/directory/...`, `/v1/management-company/...`, `/v1/admin/...`.

Idempotency-Key: não aplicável nesta spec. Não há escrita financeira nem de pagamento. Duplicidade de intenção é tratada por unicidade parcial (`directory_intent`, seção 5), não por header [INFERÊNCIA].

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| GET | `/v1/directory/management-companies` | conjunto (matriz §3) | `city`, cursor | 200 lista só `LICENSED` | 400 cursor inválido; 403 papel |
| GET | `/v1/directory/management-companies/:id` | conjunto | — | 200 perfil público | 404 se não `LICENSED`, outro `country_code` ou inexistente |
| PUT | `/v1/management-company/profile` | administradora própria | campos da allowlist | 200 | 422 campo fora da allowlist (ex.: `contact_email` se Q-3 negar); 403 outro tenant |
| POST | `/v1/management-company/license-documents` | administradora própria | `document_kind`, `document_id` (M16) | 201 `pending_review` | 409 já há `pending_review`; 422 `document_kind` fora de `jurisdiction_rule` |
| POST | `/v1/admin/license-reviews/:id/decision` | `staff` | `decision` (`verified_doc`, `rejected`), `reason` | 201 | 403 não staff; 409 transição inválida |
| PATCH | `/v1/admin/management-companies/:id/license-status` | `staff` | `license_status` (`LICENSED`, `SUSPENDED`), `status_reason` | 200 | 422 suspensão sem motivo; 409 transição fora de RN-1 |
| POST | `/v1/directory/intents` | `admin_ph`, `presidente_consejo` (Q-8) | `management_company_id`, `message` | 201 (sem identidade do conjunto na resposta à administradora) | 404 alvo não `LICENSED`; 409 intenção `sent` já existe |

## 7. Eventos

Planejados; dependem de ADR-020 (proposto: outbox e envelope). Auditoria em M34.

| Evento | Quando | Consumidor |
| --- | --- | --- |
| `management_company.license_status_changed` | transição de RN-1 (com motivo) | M34; projeção pública; M6 (aviso à administradora) |
| `license_document.reviewed` | decisão de `staff` | M34 |
| `directory.profile_published` | perfil passa a `LICENSED` ou é alterado | projeção pública |
| `directory.intent_created` | intenção enviada (sem identidade do conjunto) | M6 (aviso à administradora) |
| `directory.intent_matched` | match com consentimento do conjunto | M31 (pré-carga, M28-5) |

## 8. Requisitos não funcionais

Retenção: `[PENDENTE-ASESOR]` (Q-1). Nenhum prazo é definido nesta spec.
Auditoria: log append-only de transição de licença, decisão documental e match (M34).
Fuso e locale: `America/Bogota` para datas de revisão; textos de produto em es-CO; documentação em pt-BR; timestamps em UTC (`timestamptz`).
Moeda: sem valor monetário nesta spec. Preço de patrocínio (produto l.130, "COP — validar CFO") depende de D-3.
Desempenho: listado paginado por cursor; índices da seção 5; projeção pública evita join com tabelas internas.
Privacidade: campos de contato e texto livre de intenção são PII; sem export público.

Separação Colômbia vs reaproveitável LATAM (Brasil fora do sistema, D-O1):

| Item | Específico da Colômbia (pacote CO) | Reaproveitável (núcleo LATAM) |
| --- | --- | --- |
| Documento de licença e tipo de identificação | `document_kind` e `tax_id_type` em `jurisdiction_rule` / `country_pack` (CO: `[PENDENTE-ASESOR]`) | `tax_id_type` + `tax_id` genérico; `document_kind` como dado |
| Validade documental | `jurisdiction_rule` (Q-2) | modelo de estados (RN-1) |
| Textos de disclaimer e rótulo | `directory_copy` com `country_code = CO`, es-CO | tabela `directory_copy` por país e locale |
| Moeda e fuso | COP, `America/Bogota` (pacote CO) | `currency_code`, `timezone` lidos do pacote |
| Residência de dados e validador por país | fora desta spec (Q-7) | — |

Integrações que tocam pagamento (patrocínio), fiscal, documento ou banco referenciam [multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md) §5. Nenhum requisito, termo ou integração brasileira. Brasil fora do sistema (D-O1).

## 9. Estado real no repo

Verificado (leitura e grep no estado atual desta spec):
- Tabela: `apps/api/src/db/schema.ts` (`managementCompanies`: `id`, `legalName`, `createdAt`). Policy: `:19-25` (`management_companies_tenant_isolation`).
- Migração: `apps/api/db/migrations/0001_tenant_rls.sql:2, :9, :19` (RLS, policy e `GRANT` a `gestiaph_app` em `management_companies`).
- RLS: `apps/api/src/tenant/rls.ts:41` (`set_config('app.management_company_id', ...)`).
- Papéis: `apps/api/src/auth/roles.ts:6-20`; `staff` em `:17`; sem papel de administradora nem de validação.
- Grep sem resultado: `grep -rn "LICENSED\|license\|directorio\|directory\|verified_doc\|Patrocin" apps/web/src packages/contracts/src apps/api/src/app.ts` retorna vazio.
- Rotas: nenhuma rota de directorio em `apps/api/src/app.ts`.
- Contratos: nenhum em `packages/contracts/src/`.
- Web: nenhuma tela de directorio em `apps/web/src`.

Conclusão: `spec-only`. Só existe a tabela de administradoras sem campos de perfil, licença ou intenção.

## 10. Testes

Planejados (nenhum existe). Mapeados a US, RN e aceites. Defeito plausível em cada um.

- T-1 (RN-1): `DRAFT → LICENSED` direto responde 409; `LICENSED → SUSPENDED` sem `status_reason` responde 422. Defeito: perfil verificado sem revisão humana.
- T-2 (RN-2, aceite 2): listado retorna só `LICENSED`; `SUSPENDED` some do listado e responde 404 por ID. Defeito: administradora suspensa visível.
- T-3 (RN-3, aceite 3): resposta pública contém só a allowlist (sem `contact_email`, sem métricas, sem `management_company_id` interno). Defeito: vazamento de dados internos.
- T-4 (RLS, aceite 4): administradora A não lê perfil interno, métricas nem intenções de B (404). Defeito: fuga cross-tenant (G-TENANT, R-4).
- T-5 (RN-7, US-3): payload de intenção recebido pela administradora não contém `coproperty_id` nem identidade do conjunto antes de `matched`. Defeito: identificação sem consentimento (`debate-sa.md:26`).
- T-6 (RN-5, aceite 5): patrocínio sem rótulo obrigatório é recusado na publicação (422). Defeito: publicidade enganosa (`debate-cco.md:102`).
- T-7 (RN-4): administradora ou `admin_ph` chamando a decisão de licença recebe 403; `verified_doc` não muda `license_status` sem decisão de `staff`. Defeito: auto-verificação.
- T-8 (RN-6): listado sem `directory_copy` vigente para o `country_code` não é renderizado (fail closed). Defeito: listado sem disclaimer.
- T-9 (aceite 1): máquina de estados completa de RN-1, incluindo reativação (`SUSPENDED → LICENSED` só após nova revisão, Q-5). Defeito: suspensão sem saída ou reativação sem revisão.

## 11. Debate e decisões

### Decisões pendentes (D-n) — índice da fila de 2026-12-10

Índice gerado a partir de [fila-decisoes-2026-12-10.tsv](../../archive/2026-12/programa/fila-decisoes-2026-12-10.tsv). Estado de todas: `pendente` (a fila não registra estado; a resposta, quando houver, vai para a linha correspondente). Mantém os IDs `D-n` já citados no texto da spec.

| D-n | Decisão | Dono (fila) | Estado |
| --- | --- | --- | --- |
| D-11 | Definir se o fluxo de M31 fica fora do software (MVP) e prazo | CEO | `pendente CEO` |
| D-12 | Decidir se listado patrocinado é proibido ou aceito na Capa B | CEO | `pendente CEO` |
| D-13 | Manter due diligence jurídica e parecer fora do sistema | CEO+Legal | `pendente CEO` |
| D-14 | Manter intermediação de contrato de administração fora do sistema | CEO+Legal | `pendente CEO` |
| D-15 | Manter NPS agregado fora de M28 até decisão de produto | CEO+CPO | `pendente CEO` |
| D-16 | Decidir automação ou manutenção humana da validação de licença | CEO+CCO+asesor | `pendente asesor` |
| D-2 | Definir ID próprio ou exclusão para ofertas e cupons | CEO | `pendente CEO` |
| D-3 | Definir se patrocínio pago fica em M28 Capa C ou em M29 | CEO+CMO+Legal | `pendente CEO` |
| D-4 | Definir rótulo do patrocínio: "Patrocinado" ou "Patrocinio" | CEO+CMO | `pendente CEO` |
| D-5 | Definir nome do estado de licença: LICENSED ou verified | CEO+asesor | `pendente asesor` |
| D-6 | Definir público-alvo: autogestionados e consejos ou compradores B2B amplos | CEO+CCO | `pendente CEO` |
| D-7 | Definir se o perfil público mostra conteo de conjuntos atendidos | CEO+CPO+DP | `pendente CEO` |
| D-8 | Definir nome "Directorio" frente ao homônimo do M1 | CEO | `pendente CEO` |
| D-9 | Definir escopo GA de G-MARKETPLACE: M27–M28 ou M27 + M30 | CEO+Critico | `pendente CEO` |

Debate é simulação, não decisão do CEO. Papéis sem fonte marcam [INFERÊNCIA].

| Papel | Posição (simulação) | Impacto |
| --- | --- | --- |
| CEO | Decide D-1, D-2, D-3, D-5 e D-8. Nome de produto (D-8) e ID (D-1) pendentes. | Decisão, não debate. |
| CTO | RLS por `management_company_id` antes de qualquer tabela pública; projeção pública separada da leitura interna; sem `Idempotency-Key` (sem escrita financeira). | Impacto alto: G-TENANT (Q-6). |
| SD | Badge "Administradora verificada" e rótulo de patrocínio com destaque visual distinto do orgânico [INFERÊNCIA]. | Impacto médio. |
| SA | Intenção anônima até match; marketplace não pode expor L1 a L2 sem consentimento (`debate-sa.md:26`). | Impacto alto (RN-7, T-5). |
| DP | Contato de administradora e texto livre de intenção são PII; retenção e base legal em Q-1 e Q-3 [INFERÊNCIA]. | Impacto alto. |
| CPO | Conteo de conjuntos atendidos no perfil público depende de D-7; listado restrito a `LICENSED`. | Impacto médio. |
| CFO | Preço de patrocínio em COP depende de D-3 e de validação (produto l.130). Sem debate próprio sobre M28 [INFERÊNCIA]. | Impacto médio. |
| COO | Sem impacto direto: fluxo de traspaso fica em M31 (produto l.74). | Motivo: M31 é o dono do processo. |
| CMO | Rótulo "Patrocinado"/"Patrocinio" e disclaimers são copy de publicidade (D-4; `debate-cco.md:94, :337`). Sem fonte de debate-cmo sobre M28 [INFERÊNCIA]. | Impacto alto (G-LEGAL-MKT). |
| CHRO | Sem impacto: M28 não cria vínculo de personal. | Motivo: fora de escopo de RH. |
| CCO | B2B puro; Capa B = listados orgânicos + patrocínio etiquetado; verificação manual no piloto (`debate-cco.md:107`). R1 marcava listado patrocinado como "Prohibido" (`debate-cco.md:29`) (D-12). | Impacto alto (D-3, D-4, D-6, D-12). |
| CCS | Onboarding de administradora e risco de `management_company_id` sintético para autogestionado (`debate-ccs.md:204`); P-AUTO com `management_company_id` nulo, sem licença M28 (`debate-ccs.md:210`). | Impacto médio (R-5). |
| CSO | Sem impacto direto nesta spec: segurança coberta por RLS (ADR-001) e log (M34). | Motivo: coberto pelos gates. |
| Legal | Opt-in vitrine; directorio sem certificação falsa (`debate-legal.md:213`, G-MARKETPLACE). Validade documental, Ley 1581 e Ley 675 `[PENDENTE-ASESOR]`. | Impacto alto (Q-1 a Q-4). |
| Crítico | C-1 "Recomendación implícita" sem programa legal (ecossistema l.94, l.100). C-2 directorio sem verificação humana vira página amarela (`debate-cco.md:101`). C-3 patrocínio sem etiqueta é publicidade enganosa (`debate-cco.md:102`). C-4 ID M28 conflitante (catálogo l.65 × l.281). C-5 G-TENANT em dois estados (critico l.25 × l.327). | Impacto alto. |

Decisões (todas `pendente`; nenhuma escolha silenciosa):
- D-1: ID M28 = Administradoras licenciadas (catálogo l.65 e l.7). Resolvido por D-O3(4): "Ofertas y cupons" (catálogo l.300) perde M28 (registro M28-01). Estado: `aceita`.
- D-2: Ofertas e cupons: ID próprio ou fora do catálogo (antigo M28-6). Estado: `pendente CEO`.
- D-3: Patrocínio pago: M28 Capa C (produto l.130, l.134; `debate-cco.md:155`) × M29 (produto l.78, l.102). `debate-cco.md:107` (M28 Capa B) é rascunho e cede ao produto (D-O3(3)); o conflito produto × produto segue aberto. Estado: `pendente CEO` + CMO + Legal.
- D-4: Rótulo do patrocínio: «Patrocinado» (produto l.78, l.102; `debate-cco.md:337`) × «Patrocinio» (produto l.113; `debate-cco.md:94`; spec anterior). Estado: `pendente CEO` + CMO.
- D-5: Nome de estado de licença: `LICENSED` (produto l.34) × `verified_doc`/`verified` (produto l.94, l.119; `debate-cco.md:97`). Estado: `pendente CEO` + asesor CO.
- D-6: Público-alvo: conjuntos autogestionados e consejos (produto l.13) × compradores B2B amplos, constructoras e inversionistas (produto l.17). Estado: `pendente CEO` + CCO.
- D-7: Conteo de conjuntos atendidos no perfil público: sim (`debate-cco.md:91`; produto l.55, l.112) × métricas operativas só para o dono (produto l.46). Estado: `pendente CEO` + CPO + DP.
- D-8: Homônimo "Directorio": M1 (`catalogo-modulos.md:27`) e M28 (`catalogo-modulos.md:65`); M1 D-5. Estado: `pendente CEO`.
- D-9: Gate G-MARKETPLACE: "GA M27–M28" (`critico-consolidado.md:67`) × "GA comercial M27 + M30 listados" (l.93). Provisório (mais restritivo): GA M27–M28. Estado: `pendente CEO` + Crítico.
- D-10: ID M31 = "Cambio de administradora" (`catalogo-modulos.md:68`, canônico). "Transferencias y conciliación" (`catalogo-modulos.md:303`) perde M31 por D-O3(4). Estado: `aceita`.
- D-11: Fluxo para M31 fora do software (rótulo de fonte "MVP: fuera", produto l.40). Prazo e escopo sem definição. Estado: `pendente CEO`.
- D-12: Listado patrocinado M28: R1 "Prohibido" (`debate-cco.md:29`) × R3 aceito na Capa B (`debate-cco.md:107`). Estado: `pendente CEO`.
- D-13: Due diligence jurídica e parecer sobre a administradora fora do sistema (responsabilidade do consejo; produto l.23). Estado: `pendente CEO` + Legal.
- D-14: Intermediação de contrato de administração fora do sistema (produto l.85). Estado: `pendente CEO` + Legal.
- D-15: NPS agregado fora de M28 até decisão de produto (produto l.56). Estado: `pendente CEO` + CPO.
- D-16: Automação da validação de licença (rótulo de fonte "humano em v1", `debate-cco.md:97, :107`): decisão de entrada ou de manutenção humana. Estado: `pendente CEO` + CCO + asesor CO.

Objeções (Crítico, resposta):
- C-1: "Recomendación implícita" sem programa legal. Resposta: RN-5, RN-8, T-6; exclusão do ecossistema.
- C-2: Directorio sem verificação humana. Resposta: RN-4, T-7; decisão só de `staff`.
- C-3: Patrocínio sem etiqueta. Resposta: RN-5, T-6; D-4 define texto.
- C-4: ID M28 conflitante. Resposta: D-1 e D-2.
- C-5: G-TENANT em dois estados. Resposta: Q-6.

## 12. Perguntas abertas

| ID | Pergunta | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Retenção de licença, documentos, intenções e log na Colômbia. | Asesor legal CO | antes do piloto |
| Q-2 | Critério de validade documental e significado de "licencia" frente à Ley 675 de 2001; o que o badge pode afirmar. | Asesor legal CO + CEO | antes de M28-2 |
| Q-3 | Tratamento de contato de administradora e de persona natural, conforme Ley 1581 de 2012. | Legal + DP | antes de M28-3 |
| Q-4 | Listado acessível sem login (público anônimo) ou só para usuários autenticados. | CMO + Legal | antes de M28-3 (G-LEGAL-MKT) |
| Q-5 | Reativação de `SUSPENDED` exige nova revisão? | CEO + Crítico | antes de M28-1 |
| Q-6 | G-TENANT: `abierto` por D-O3(2); `en progreso` não tem dossiê datado. Pergunta resolvida. | CTO | antes de M28-1 |
| Q-7 | Residência de dados e validador de licença por país na expansão LATAM. | Asesor local por país `[PENDENTE-ASESOR]` | antes do segundo país |
| Q-8 | Quem envia intenção: `admin_ph`, `presidente_consejo`, ou ambos? | CEO + CPO | antes de M28-4; recomendação CPO: ambos ([R-2](../../archive/2026-12/programa/decisoes-cpo-2026-12-09.md)) |

## 13. Riscos

- R-1: Directorio sem verificação humana vira página de amarillas e alimenta phishing (`debate-cco.md:101`). Mitigação: RN-4, T-7, D-5.
- R-2: Patrocínio sem rótulo ou linguagem de recomendação gera publicidade enganosa (`debate-cco.md:102-103`; `debate-legal.md:213`). Mitigação: RN-5, RN-8, T-6, D-3, D-4.
- R-3: Identidade do conjunto revelada antes do match (`debate-sa.md:26`). Mitigação: RN-7, T-5.
- R-4: Fuga cross-tenant de métricas e intenções. Mitigação: RLS (T-4) e G-TENANT (Q-6).
- R-5: `management_company_id` sintético de autogestionado confunde RLS e directorio (`debate-ccs.md:204`; `:210` define P-AUTO com `null`). Mitigação: `management_company_id` nulo para autogestionado; sem licença M28.

## 14. Fora de escopo do sistema

- Due diligence jurídica e parecer sobre a administradora (responsabilidade do consejo; produto l.23; D-13).
- Intermediação de contrato de administração (produto l.85; D-14).
- Ofertas e cupons (D-2).
- Patrocínio pago e pricing (D-3; M29 se confirmado).
- Cambio de administradora e transferências (M31; D-10).
- NPS agregado (produto l.56, rótulo de fonte "fase 2"; D-15).
- Integração com M27 e M30 (G-MARKETPLACE; D-9).

## 15. Backlog

- M28-1 Modelo de licença, perfil, RLS e máquina de estados (RN-1, T-1, T-4). E6 ext. Gates: G-MARKETPLACE, G-TENANT (Q-6).
- M28-2 Fila de validação documental para `staff` (RN-4, T-7). E6 ext. Gates: G-MARKETPLACE; Q-2.
- M28-3 Listado público minimizado com `directory_copy` (RN-2, RN-3, RN-6, T-2, T-3, T-8). E6 ext. Gates: G-MARKETPLACE, G-LEGAL-MKT; Q-3, Q-4, D-7.
- M28-4 Intenção anônima com rótulo de patrocínio (RN-5, RN-7, T-5, T-6). E6 ext. Gates: G-ADS, G-LEGAL-MKT; D-3, D-4, Q-8.
- M28-5 Caso M31 pré-carregado (US-4). E6 ext. Gates: M31 implementado, G-LEGAL-MSA; D-10.
- M28-6 Decisão de catálogo para ofertas e cupons (D-2). Sem gate de engenharia; decisão de produto (CEO).
