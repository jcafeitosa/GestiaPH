---
modulo: M48
estado: planejado
completude: 5
dono: DB
prioridade: P2
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M48 OCR de facturas de proveedor: especificação técnica

> **Estado auditado (2026-12-12):** `planejado` · 5% · P2 · dono DB — [índice único de módulos](../../modulos/README.md). Provedor OCR não escolhido (decisão pendente, ver plano). Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status: `spec-only`. Jurisdição: `CO`. Não é parecer jurídico nem contábil: regra de NIT, IVA, retenção e factura fica `[PENDENTE-ASESOR]` ou `[PENDENTE-CONTADOR]` até fonte verificada.

Estado de evidência (módulo): `spec-only`.
- Não existe código de OCR, ingestão de factura ou contas a pagar. Busca `ocr|factura|invoice|cxp|siigo|helisa` em `apps/api/src`, `apps/web/src`, `packages/contracts/src`: sem implementação.
- `packages/contracts/src/invoices.ts` não existe.
- Documento atual: `docs/product/modulo-ocr-facturas-proveedor-m48.md` (`status: draft`, `gap: GAP-C10`, 11 linhas).

Preparação: `bloqueado`. Motivo: GAP-C10 `cumplido doc` (`docs/programa/critico-consolidado.md:39`) cobre só o documento; G-IA `en progreso` (`:35`) bloqueia escolha de provedor de OCR; G-FISC (`:31`, `:86`) bloqueia RADIAN; D-1 e D-2 pendentes.

Ordem de prioridade: RADIAN primeiro (`docs/engineering/dian-radian-recepcion-fe.md`, GAP-12). M48 depende da recepção de factura eletrônica para conferir NIT e número.

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 1581, DIAN, COP, America/Bogota, NIT, es-CO; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

Entra:
- Upload de factura de proveedor em PDF, JPG ou PNG pela administradora ou pelo contador.
- Extração de NIT do emitente, número, data, total, IVA e itens com grau de confiança.
- Criação de rascunho de conta por pagar (CxP) em M24, sempre após confirmação humana.
- Estado `needs_review` quando a extração não é confiável ou quando o valor exige revisão humana (RN-4, D-1).
- Bloqueio de duplicidade por NIT do emitente + número da factura (RN-6).
- Trilha de cada etapa em M34 (auditoria append-only).

Não entra:
- Pagamento da CxP: M9 (pagos en línea) e M24. M48 não move dinheiro.
- Aprovação de pagamento: M53 RN-1 (cadastro e aprovação de pagamento em papéis distintos).
- Recepção e validação de factura eletrônica DIAN e RADIAN: `docs/engineering/dian-radian-recepcion-fe.md`.
- Export ao ERP: M47.
- Cadastro de fornecedor: M24.
- Treinamento de modelo com dado de fornecedor (fora do escopo; D-3 e RN-9).

Público: `accountant` (confirma), `admin_ph` (sobe factura e acompanha), `revisor_fiscal` (leitura, via M34), agente de extração (sem confirmação, RN-8).

Épica do catálogo: E4 ext. (`docs/programa/catalogo-modulos.md:84`, Web, P2). Gate principal: GAP-C10.

## 2. Bloqueios

| Gate | Estado | Efeito | Evidência |
| --- | --- | --- | --- |
| GAP-C10 | `cumplido doc` em `critico-consolidado.md:39` | Documento existe; não é implementação. Não libera M48 para build | [M48 atual](../../product/modulo-ocr-facturas-proveedor-m48.md) |
| G-IA | `en progreso` em `critico-consolidado.md:35` | Bloqueia escolha de provedor de OCR (M48-1) e qualquer uso de LLM sobre dado de factura | `critico-consolidado.md:35` |
| G-FISC | `en progreso` em `critico-consolidado.md:31`; `abierto` em `:86` | Bloqueia M48-4 (RADIAN) e conferência de NIT contra factura eletrônica | [ADR-003](../../architecture/adr/ADR-003-dian-strategy.md) |
| G-TENANT | `en progreso` em `critico-consolidado.md:21` | Bloqueia M48-2 (`invoice_ingests`) até RLS testado | [schema.ts](../../../apps/api/src/db/schema.ts) |
| G-COMPLIANCE-AUDIT | `en progreso` em `critico-consolidado.md:79` | Bloqueia M48-5 (trilha em M34) | [M34](M34-compliance.md) |
| M24 | `docs/specs/modulos/M24-proveedores.md` (spec) | Destino da CxP (`supplier_payables` de M24, §5/RN-11 — dono único RF-122); sem código | [M24](M24-proveedores.md) |
| D-1, D-2, D-3 | `pendente CEO + CFO`, `pendente CEO + CTO + Legal`, `pendente asesor` (§11) | Limiar de revisão, provedor de OCR e base legal de dado de NIT de pessoa natural | §11 |

Sem D-1 fechado, a revisão humana acima de limite não tem valor; a API responde `422 threshold_not_configured` (padrão de M53 §5).

## 3. Atores, permissões e matriz de partes

Legenda: `✔` permitido; `✖` negado; `✔ leitura` somente leitura; `AP` vira `ApprovalRequest` (ADR-019 §2).

| Ação | accountant | admin_ph | presidente_consejo | tesorero_consejo | revisor_fiscal | agente de extração | proveedor | residente |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Subir factura (PDF, JPG, PNG) | ✔ | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver extração e confiança | ✔ | ✔ leitura | ✖ | ✖ | ✔ leitura | ✔ | ✖ | ✖ |
| Corrigir campos extraídos | ✔ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Confirmar e criar CxP draft | ✔ (humano) | ✖ | ✖ | ✖ | ✖ | ✖ (AP) | ✖ | ✖ |
| Confirmar valor acima do limite (D-1) | ✔ + segunda pessoa | ✖ | ✔ aprova `AP` | ✖ | ✖ | ✖ | ✖ | ✖ |
| Aprovar pagamento da CxP | ✖ (M53 RN-1) | ✖ | ✔ (M24/M9) | ✔ (M24/M9) | ✖ | ✖ | ✖ | ✖ |
| Anular ingestão | ✔ com motivo | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Ver trilha (M34) | ✖ | ✖ | ✖ | ✖ | ✔ | ✖ | ✖ | ✖ |

Regras de papel:
- Quem sobe e quem confirma podem ser a mesma pessoa, mas não aprovam o pagamento da CxP que criaram (M53 RN-1 e RN-11: cruzamento sem mesma pessoa em duas etapas).
- Agente de extração lê, extrai e propõe. Não confirma CxP e não cria fornecedor (RN-8).
- Cargos e mandato de agente: M52 (§3.1 e §4.4).

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Contador | CxP rascunho sem digitar | subir, corrigir, confirmar CxP draft, anular com motivo | confirmação humana sempre; acima do limite, segunda pessoa (D-1) | extração e confiança | confirmação da CxP | — | — |
| Admin_ph | factura do fornecedor registrada | subir e ver extração (leitura) | não corrigir nem confirmar | extração | upload | — | — |
| Presidente/tesorero_consejo | pago autorizado | aprovar AP acima do limite e pago da CxP (M24/M9) | não aprovar CxP que criou (M53 RN-1) | AP e CxP | aprovação de pago | — | rejeitar AP |
| Revisor_fiscal | trilha da ingestão | leitura de extração e trilha (M34) | — | trilha | — | honorários fora do app (D20) | apontar factura indevida |
| Proveedor/fornecedor | factura reconhecida e paga | emitir factura válida (NIT, número, IVA) | dados fiscais verdadeiros | estado via administradora | — | recebe fora do fluxo de cota; pago a fornecedor é do condomínio (M24) | via SAC/administradora |
| Agente de extração | extrair com confiança | ler e propor campos | não confirma CxP nem cria fornecedor (RN-8) | documento asignado | propõe | — | — |
| DIAN | factura eletrônica válida | validar documento do emitente | — | FE do fornecedor | aceitação | — | — |
| Residente | custo do conjunto transparente | — | — | resumo de gastos via consejo | — | cota que financia a CxP (D20) | PQRS/SAC |
| Plataforma (GestiaPH) | `needs_review` quando incerto (RN-4) | — | nunca CxP automática sem humano | métricas de confiança | — | custo da operação | — |

## 4. Histórias e regras de negócio

US-1: Como `admin_ph`, subo a factura do proveedor e recebo o resultado da extração, para não digitar manualmente.
- M48-R001 (RN-1): tipos aceitos: PDF, JPG, PNG. Outro tipo: `422 unsupported_mime`. Limite de tamanho: Q-3 (sem valor fixado).
- M48-R002 (RN-2): mesmo `file_hash` no mesmo conjunto: `409 duplicate_file`; nenhum novo registro.

US-2: Como `accountant`, reviso os campos extraídos e confirmo, para criar a CxP com dado conferido.
- M48-R003 (RN-3): campos extraídos: NIT do emitente, número, data, total, IVA, itens. Cada campo com confiança (0 a 1). Campo com confiança abaixo do limite fica marcado para revisão (D-4).
- M48-R004 (RN-4): ingestão vai para `needs_review` quando: qualquer campo obrigatório falta; NIT não passa na validação do país; total acima do limite de revisão (D-1). Sem limiar configurado: `422 threshold_not_configured`.
- M48-R005 (RN-5): NIT inválido: `422 nit_invalid` com `reason` (ex.: `check_digit_mismatch`). Validação do dígito de verificação pertence ao adaptador CO (`DocumentIdentityValidator`), não ao núcleo. Fonte: `docs/architecture/multi-pais-nucleo-y-adaptadores.md`.
- M48-R006 (RN-6): NIT do emitente + número da factura já existentes no mesmo conjunto: `409 duplicate_invoice`. Tolerância de duplicidade (diferença de caractere, zero à esquerda): D-5.
- M48-R007 (RN-7): confirmação humana é obrigatória para criar CxP. Dado de confirmação (`confirmed_by`, `confirmed_at`) é registrado. Fonte: `docs/product/modulo-ocr-facturas-proveedor-m48.md` (capacidade "confirmação humana registrada").
- M48-R008 (RN-8): agente de extração nunca confirma CxP. Criar CxP por agente gera `ApprovalRequest` (ADR-019 §2, §3) e `403 human_only_action` se for direto.

US-3: Como `accountant`, sei se a factura já tem CxP, para não pagar duas vezes.
- M48-R009 (RN-9): a CxP criada aponta para a factura de origem (`invoice_ingest_id`). Dado de fornecedor não sai do tenant como agregado por `tax_id` (regra R-A4, mapa §5A, `docs/programa/mapa-superficies-fraude.md`). Base de conhecimento global: nenhuma (ver §8).
- M48-R010 (RN-10): CxP criada não é paga por M48. Pagamento segue M24 e M9 com a segregação de M53 RN-1.

Regras transversais:
- M48-R011 (RN-11): `country_code` obrigatório em `invoice_ingests` (M52 RN-12). Moeda vem de `currency_code` do pacote de país; formatos numéricos e de data do pacote (RN-12).
- M48-R012 (RN-12): IVA e tarifas são dado do pacote CO (`[PENDENTE-CONTADOR]`). Nenhuma alíquota é fixada na spec.
- M48-R013 (RN-13): arquivo original e payload extraído com PII (NIT de pessoa natural, nome) têm acesso restrito e retenção `[PENDENTE-ASESOR]` (D-3).

## 5. Modelo de dados

Proposta de engenharia. Tabelas planejadas, não existentes. Todas com `coproperty_id` (chave de tenant, RLS por `app.coproperty_id`, `apps/api/src/db/schema.ts`) e `country_code`.

| Tabela | Campo | Tipo | Nulo | PII | Tenant key | country_code | Índices / unicidade / idempotência |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `invoice_ingests` | id | uuid | não | não | — | — | PK |
| | coproperty_id | uuid | não | não | sim | — | índice (coproperty_id, status) |
| | country_code | char(2) | não | não | — | sim | RN-11 |
| | file_hash | text (sha256) | não | não | — | — | unique (coproperty_id, file_hash) (RN-2) |
| | file_ref | text | não | sim (arquivo com NIT e nome) | — | — | referência ao vault; sem conteúdo no banco |
| | mime_type | text enum | não | não | — | — | `application/pdf`, `image/jpeg`, `image/png` (RN-1) |
| | status | text enum | não | não | — | — | `received`, `extracting`, `needs_review`, `ready_to_confirm`, `confirmed`, `rejected`, `duplicate` |
| | supplier_nit | text | sim | sim (se pessoa natural) | — | — | unique (coproperty_id, supplier_nit, invoice_number) (RN-6) |
| | invoice_number | text | sim | não | — | — | |
| | issue_date | date | sim | não | — | — | `America/Bogota` na apresentação |
| | total_amount | numeric(18,2) | sim | não | — | — | moeda do pacote (`currency_code`) |
| | iva_amount | numeric(18,2) | sim | não | — | — | tarifa do pacote (RN-12) |
| | extracted_payload | jsonb | sim | sim (itens, nomes) | — | — | sem valor de segredo; campos com confiança |
| | confidence_min | numeric(5,4) | sim | não | — | — | menor confiança de campo obrigatório |
| | created_by | uuid | não | sim | — | — | FK `person(id)` |
| | confirmed_by | uuid | sim | sim | — | — | FK `person(id)`; não pode ser o aprovador do pagamento (RN-10) |
| | confirmed_at | timestamptz | sim | não | — | — | |
| | idempotency_key | text | sim | não | — | — | unique (coproperty_id, idempotency_key) (RN-7) |

Chave de idempotência: `Idempotency-Key` no upload e na confirmação. A confirmação cria CxP (escrita financeira) e exige a chave. A CxP resultante não mora no M48: é a linha `draft` de `supplier_payables` do M24 (criada pelo consumo de `invoice.ingest.confirmed.v1`; RN-11/D-6 do M24, RF-122).

## 6. API

| Método | Caminho | Papel | Entrada | Resposta | Erros |
| --- | --- | --- | --- | --- | --- |
| POST | `/v1/invoice-ingests` | accountant, admin_ph | arquivo (multipart), `Idempotency-Key` | 201 `invoice_ingest` (`status=extracting`) | 403 `forbidden_role`; 409 `duplicate_file` (RN-2); 422 `unsupported_mime` (RN-1); 413 `file_too_large` |
| GET | `/v1/invoice-ingests/:id` | accountant, admin_ph, revisor_fiscal (leitura), agente de extração | — | 200 `invoice_ingest` com campos e confiança | 403 `forbidden_role`; 404 |
| PATCH | `/v1/invoice-ingests/:id/fields` | accountant | campos corrigidos | 200 `invoice_ingest` | 403 `forbidden_role`; 409 `already_confirmed`; 422 `nit_invalid` (RN-5) |
| POST | `/v1/invoice-ingests/:id/confirm` | accountant (humano); presidente_consejo se total acima do limite (D-1) | `Idempotency-Key`, `confirmed_fields_hash` | 201 `cxp_draft` (M24) | 403 `human_only_action` (RN-8); 409 `duplicate_invoice` (RN-6); 409 `dual_approval_required` (M53 §5); 422 `threshold_not_configured` (RN-4); 422 `nit_invalid` (RN-5) |
| POST | `/v1/invoice-ingests/:id/reject` | accountant | `reason` obrigatório | 200 `invoice_ingest` | 403 `forbidden_role`; 409 `already_confirmed` |

Regras de API:
- `confirmed_fields_hash`: hash dos campos conferidos. Confirmação com hash diferente do registrado é `409 fields_changed`. Assim o humano confirma o que viu.
- Erro segue `{ error: { code, message_es_co } }`. Exemplo: `message_es_co: "El NIT del emisor no es válido."`
- Nenhum endpoint devolve arquivo original sem o papel `accountant` (RN-13).

## 7. Eventos

| Evento | Produtor | Consumidores | Campos | Entrega |
| --- | --- | --- | --- | --- |
| `invoice.ingest.received.v1` | M48 | M34 | `invoice_ingest_id`, `coproperty_id`, `file_hash`, `country_code` | outbox |
| `invoice.ingest.extracted.v1` | M48 | accountant (notificação via M6) | `invoice_ingest_id`, `status`, `confidence_min` | outbox |
| `invoice.ingest.confirmed.v1` | M48 | M24 (cria CxP draft), M34 | `invoice_ingest_id`, `confirmed_by`, `confirmed_fields_hash` | outbox |
| `invoice.ingest.rejected.v1` | M48 | M34 | `invoice_ingest_id`, `reason` | outbox |

Eventos não carregam NIT, nome nem valor. Apenas identificadores e hash.

## 8. Requisitos não funcionais

- Retenção: arquivo original, payload extraído e trilha. Prazo `[PENDENTE-ASESOR]` (D-3; Ley 1581). Sem valor fixado.
- Auditoria: cada etapa (upload, extração, correção, confirmação, rejeição) gera registro append-only em M34 (G-COMPLIANCE-AUDIT). Auditoria por M34 antes de M48-5.
- Base de conhecimento compartilhada (mapa §5A): M48 declara que nada é global. Dado de factura é de tenant. Qualquer treino ou avaliação com dado de fornecedor é proibido sem R-A4 cumprido e sem D-3.
- Tempo: `America/Bogota` em data de emissão e de confirmação.
- Idioma: corpo em pt-BR; UI em es-CO. Textos de UI: "Subir factura", "Revisar datos", "Requiere revisión", "Confirmar cuenta por pagar", "Factura duplicada". Termo de administração: "administradora", nunca "síndico".
- Moeda e formatos fiscais: `currency_code`, separador decimal, separador de milhar e formato de data vêm do pacote de país (RN-11, RN-12). Para CO, IVA e retenção são dado do pacote (`[PENDENTE-CONTADOR]`).
- Desempenho: extração não é síncrona na requisição de upload; estado `extracting` é assíncrono e notificado. Tempo-alvo não fixado (`[INFERÊNCIA]`, a validar com amostra real).

## 9. Estado real no repo

- Nenhum código de OCR, ingestão, CxP ou integração de factura. Busca `ocr|factura|invoice|cxp|siigo|helisa` em `apps/api/src`, `apps/web/src`, `packages/contracts/src`: sem hit de implementação.
- `packages/contracts/src/invoices.ts`: não existe.
- `apps/api/src/db/schema.ts`: tabelas de tenant (`management_companies`, `coproperties`, `memberships`); sem tabela de factura ou CxP.
- `docs/product/modulo-ocr-facturas-proveedor-m48.md`: documento de produto (`status: draft`, 11 linhas).
- `docs/engineering/dian-radian-recepcion-fe.md`: recepção e RADIAN, dependência de M48-4 (GAP-12).
- `docs/specs/modulos/M24-proveedores.md`: spec do destino da CxP; sem código.

## 10. Testes

| ID | Tipo | Cenário | Cobre |
| --- | --- | --- | --- |
| T-1 | unidade | Upload de tipo fora de PDF, JPG e PNG → `422 unsupported_mime` | RN-1 |
| T-2 | integração | Mesmo `file_hash` no mesmo conjunto → `409 duplicate_file`; nenhum novo registro | RN-2 |
| T-3 | unidade | NIT com dígito de verificação inválido (fixture CO marcada) → `422 nit_invalid` com `reason` | RN-5 |
| T-4 | integração | Total acima do limite sem `threshold_not_configured` configurado → `422 threshold_not_configured` | RN-4, D-1 |
| T-5 | integração | Mesmo NIT do emitente + número já confirmado → `409 duplicate_invoice` | RN-6 |
| T-6 | integração | Agente tenta confirmar → `403 human_only_action`; cria `ApprovalRequest` | RN-8 |
| T-7 | integração | Confirmação com `confirmed_fields_hash` antigo → `409 fields_changed` | §6 |
| T-8 | integração | Tenant A não lê factura do tenant B (RLS) | G-TENANT, RN-9 |
| T-9 | unidade | Payload de `revisor_fiscal` e de agente não contém arquivo original nem NIT de pessoa natural | RN-13 |
| T-10 | integração | CxP criada não tem aprovação de pagamento; quem confirmou não aprova (M53 RN-1) | RN-10 |

Todos os testes usam fixtures marcadas. Nenhum usa factura real de terceiros nem NIT real.

## 11. Debate e decisões

Debate: simulação de 15 papéis, não aprovação. Papel sem fonte: `[INFERÊNCIA]`. Não substitui decisão do CEO, do CFO ou do asesor.

| Papel | Posição | Risco | Condição |
| --- | --- | --- | --- |
| CEO | M48 depois de RADIAN; sem pressa por OCR | Lançar OCR antes da conferência com NIT | GAP-12 e G-FISC |
| CTO | Provedor de OCR por ADR (M48-1); dado enviado a terceiro é externo | Vazamento para provedor de OCR | G-IA; ADR-017 |
| SD | Estado `needs_review` explícito; confirmação registrada | Extração errada vira CxP | RN-4; RN-7 |
| SA | Tenant separado; arquivo no vault | Factura de um conjunto visível a outro | T-8; G-TENANT |
| DP | NIT de pessoa natural e nome são PII | Ley 1581 | RN-13; D-3 |
| CPO | Upload simples para `admin_ph` e `accountant` | Fricção na revisão | RN-4 com limiar claro |
| CFO | Revisão humana acima de limite; sem pagamento em M48 | Pagamento duplicado | D-1; RN-6; RN-10 |
| COO | Confirmação do contador com prazo de fila | Atraso na CxP | `ApprovalRequest` com prazo (ADR-019 §2) |
| CMO | Sem comunicação ao proveedor em M48 | [INFERÊNCIA] Nenhum | — |
| CHRO | Agente de extração com cargo em M52; sem confirmação | Agente com mandato amplo | RN-8; M52 §4.4 |
| CCO | Sem canal de cobrança; factura é insumo | [INFERÊNCIA] Nenhum | — |
| CCS | Sem atendimento direto; dúvida de factura vai ao contador | [INFERÊNCIA] Suporte sem contexto | Canal em M33 |
| CSO | Trilha append-only; arquivo com acesso restrito | Trilha editável; arquivo público | G-COMPLIANCE-AUDIT; RN-13 |
| Legal | Retenção e base legal de NIT de pessoa natural `[PENDENTE-ASESOR]` | Dado sem base legal | D-3; Q-2 |
| Crítico | Sem confirmação humana e sem chave de duplicidade, o OCR cria pagamento duplicado (mapa C-1 e C-2) | Fraude de fornecedor e pagamento duplicado | C-1, C-2, C-3 |

Decisões (D-n):

| ID | Decisão | Fonte | Estado |
| --- | --- | --- | --- |
| D-1 | Limiar de valor para revisão humana acima do qual confirmar exige segunda pessoa (`dual_approval_required`). É o limiar de **revisão OCR/confirmação do M48**, distinto dos limiares de aprovação de gasto do M24 (`approval_thresholds`, dono único RF-121): não reutiliza aquela tabela. | M53 §11.2 D-3 (limiares com CFO e Legal); M53 §5 | pendente CEO + CFO |
| D-2 | Provedor de OCR e ADR de escolha (dado sai do tenant para terceiro) | G-IA; ADR-017 | pendente CEO + CTO + Legal |
| D-3 | Base legal, retenção e acesso a arquivo e payload com NIT de pessoa natural | Ley 1581; M10 Q-9 (padrão) | pendente asesor |
| D-4 | Limiar de confiança para marcar campo como `needs_review` | Este documento (RN-3) | pendente CFO + asesor |
| D-5 | Tolerância de duplicidade (diferença de caractere, zero à esquerda no número) | Este documento (RN-6) | pendente CFO |
| D-6 | Escopo de M48: RADIAN fora deste módulo; conferência em M48-4 só depois de G-FISC (dono: CEO) | `docs/engineering/dian-radian-recepcion-fe.md`; G-FISC | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): RADIAN fora do M48; conferência só após G-FISC: dependência de gate |
| D-7 | Confirmação humana obrigatória para criar CxP | M48 atual (capacidade "confirmação humana registrada"); ADR-019 §2 | aceita |
| D-8 | Brasil fora do sistema (D-O1); GestiaPH opera somente CO neste módulo (dono: CEO) | README, seção Jurisdição (multi-país); D-O1 | aceita |

Objeções do Crítico (C-n):

| ID | Objeção | Mitigação | Teste |
| --- | --- | --- | --- |
| C-1 | OCR cria CxP sem humano: pagamento a fornecedor sem conferência (mapa C-1) | RN-7; RN-8; D-7 | T-6 |
| C-2 | Mesma factura duas vezes: pagamento duplicado | RN-2; RN-6; D-5 | T-2, T-5 |
| C-3 | Dado de NIT de pessoa natural sai do tenant para provedor de OCR sem base legal | D-2; D-3; RN-9 | T-9 |

## 12. Perguntas abertas

| ID | Pergunta exata | Dono | Prazo |
| --- | --- | --- | --- |
| Q-1 | Qual é o limiar de valor, em COP, acima do qual a confirmação de uma factura exige segunda pessoa? | CEO e CFO | antes de M48-3 |
| Q-2 | Qual base legal e retenção se aplicam ao NIT de pessoa natural e ao nome do emitente em factura (Ley 1581)? | Legal (asesor CO) | antes de M48-2 |
| Q-3 | Qual é o tamanho máximo de arquivo de factura aceito e o prazo de retenção do arquivo original? | CTO com asesor | antes de M48-2 |
| Q-4 | Qual é o limiar de confiança para marcar campo como `needs_review`, validado com amostra real de facturas? | CTO e CFO | antes de M48-3 |

## 13. Riscos e dependências

| Risco | Probabilidade | Impacto | Mitigação |
| --- | --- | --- | --- |
| Pagamento duplicado por factura repetida (C-2) | média | alto | RN-2; RN-6; T-2; T-5 |
| OCR cria CxP sem conferência humana (C-1) | média | alto | RN-7; RN-8; T-6 |
| Dado de NIT de pessoa natural enviado a provedor de OCR sem base legal (C-3) | média | alto | D-2; D-3 |
| Extração errada em total ou IVA passa sem revisão | média | médio | RN-4; `needs_review`; Q-4 |
| M48 implementado antes de RADIAN e sem G-FISC | média | médio | D-6; ordem de backlog |

## 14. Fora de escopo

- Treino de modelo com dado de fornecedor (D-3, pendente asesor; RN-9).
- Brasil: nenhum campo, regra ou integração BR (D-O1, aceita).

## Jurisdição (multi-país)

- **Colômbia (CO), específico:** NIT do emitente com validação de dígito no adaptador CO (`DocumentIdentityValidator`); factura eletrônica e RADIAN (ADR-003; `docs/engineering/dian-radian-recepcion-fe.md`); IVA e retenções do pacote CO (`[PENDENTE-CONTADOR]`); Ley 1581 (NIT de pessoa natural, D-3); `America/Bogota`; `es-CO`; COP como `currency_code` do pacote, nunca assumido como universal.
- **Reaproveitável (núcleo neutro):** upload, extração com confiança, `needs_review`, confirmação humana, chave de duplicidade, trilha e eventos. Regra de NIT e de imposto entra como dado de pacote de país (`docs/architecture/multi-pais-nucleo-y-adaptadores.md`).
- **Brasil:** fora do sistema (D-O1). Nenhum campo, regra ou integração BR.
- Nenhum valor de limiar, alíquota ou prazo é assumido como universal.

## 15. Backlog

| ID | Épica | Entrega | Dependência de gate |
| --- | --- | --- | --- |
| M48-1 | E0 | Decidir provedor de OCR por ADR (dado para terceiro; ADR-017) | G-IA; D-2 |
| M48-2 | E4 ext. | `invoice_ingests`: hash, estado, RLS e idempotência (§5) | G-TENANT; Q-2; Q-3 |
| M48-3 | E4 ext. | Extração e rascunho de CxP em M24 com confirmação humana | M24; M48-2; D-1; D-4; Q-1; Q-4 |
| M48-4 | E4 ext. | Conferência com recepção de factura eletrônica e RADIAN | G-FISC; `docs/engineering/dian-radian-recepcion-fe.md`; D-6 |
| M48-5 | E4 ext. | Trilha de cada etapa em M34 | G-COMPLIANCE-AUDIT; M34 |

## Critérios de aceite (verificação 2026-12-12)

- [ ] **US-1/RN-1/RN-2 (T-1/T-2):** upload aceita só PDF/JPG/PNG (outro tipo → 422 `unsupported_mime`) e mesmo `file_hash` no conjunto retorna 409 `duplicate_file` sem criar registro; a extração é assíncrona (`extracting`) e notificada, nunca síncrona no upload.
- [ ] **US-2/RN-3–RN-5 (T-3/T-4):** cada campo extraído (NIT, número, data, total, IVA, itens) carrega confiança; campo obrigatório ausente, confiança baixa, NIT inválido (422 `nit_invalid` com `reason`) ou total acima do limite levam a `needs_review`, e sem limiar configurado a confirmação retorna 422 `threshold_not_configured` em vez de assumir valor.
- [ ] **RN-6/RN-7 (T-5/T-7):** mesmo NIT do emitente + número já confirmado retorna 409 `duplicate_invoice`; a confirmação humana registra `confirmed_by`/`confirmed_at` e exige o `confirmed_fields_hash` do que foi visto (hash antigo → 409 `fields_changed`), criando uma única CxP draft em M24 com `invoice_ingest_id` de origem (RN-9).
- [ ] **RN-8 (T-6):** agente de extração lê e propõe campos, mas nunca confirma CxP nem cria fornecedor; tentativa direta retorna 403 `human_only_action` e gera `ApprovalRequest` para humano.
- [ ] **RN-10 (T-10):** a CxP criada nasce sem aprovação de pagamento e quem confirmou não aprova o pagamento; aprovação segue M24/M9 por `presidente_consejo`/`tesorero_consejo`, com a segregação de M53 RN-1.
- [ ] **Cross-role:** `admin_ph` sobe a factura e vê a extração em leitura, mas não corrige nem confirma; `accountant` corrige, confirma e anula com motivo (acima do limite, com segunda pessoa/`presidente_consejo` aprovando o `AP`); `revisor_fiscal` só lê extração e trilha M34; `proveedor` e `residente` não acessam extração, arquivo nem payload.
- [ ] **RLS regra C (RN-9/RN-11/RN-13, T-8/T-9):** `invoice_ingests` nasce com `ENABLE` + `FORCE ROW LEVEL SECURITY`, policy `TO gestiaph_app` (nunca `TO public`), `country_code` obrigatório e isolamento por `coproperty_id`; tenant A não lê factura do tenant B (404), arquivo original só para `accountant` e nenhum evento carrega NIT, nome ou valor.
- [ ] **Seed demo es-CO:** facturas fictícias de proveedor colombiano (PDF e JPG) marcadas `fixture`, com NIT fictício válido, IVA do pacote CO, uma ingestão `needs_review` por confiança baixa e uma `confirmed` com CxP draft, usuários `accountant`/`admin_ph`/`revisor_fiscal` e textos em es-CO, sem factura nem NIT real.
- [ ] **Verificação D20:** honorários de `revisor_fiscal` ficam fora do app; a cota do residente que financia a CxP é cargo do condomínio (M8/M9) e o pagamento ao fornecedor é do condomínio via M24/M9 — M48 não cobra serviço de terceiro do residente no app nem retém valor dele.
