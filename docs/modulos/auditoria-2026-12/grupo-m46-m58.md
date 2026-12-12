---
snapshot: auditoria-2026-12
---

> **Snapshot imutável da auditoria de módulos 2026-12** (publicado 2026-12-12, dono C:
> Arquiteto). Fotografia datada: não editar — auditoria nova = pasta nova. Estado vivo
> mora no [índice único de módulos](../README.md) e no §9/frontmatter de cada spec.
> Caminhos `~/workspace/...` citados no texto são as fontes locais da auditoria.

# GestiaPH — Auditoria de módulos M46–M58 (lente: banco de dados)

**Autor/papel:** especialista em banco de dados do time (carta em `~/workspace/gestiaph-time-papeis.md`; coordenação: Lume). **Data:** 2026-12-12. **Método:** só leitura, sem rodar código nem consultar GitHub.
**Fontes:** repo local `~/workspace/GestiaPH` (snapshot 2026-12-11, `main` até migration `0100`), `AGENTS.md`, `docs/programa/catalogo-modulos.md`, `docs/programa/matriz-spec-codigo-2026-12-10.md`, `~/workspace/gestiaph-analise-completa.md`, specs `docs/specs/modulos/M46–M53` e propostas `docs/specs/propostas/M54–M58`, brief da regra C (`~/workspace/gestiaph-634-decisao-brief.md`).
**Pós-snapshot (informado pela coordenação, não verificado no repo local):** 0101 M52 mergeado com seed demo, 0102 M69, 0103 M75, 0104 #524, 0105 M11; backfill workforce no PR #686 aberto. Onde isso muda o estado, está marcado **[pós-snapshot]**.
**Limitações honestas:** (1) a matriz spec×código de 2026-12-10 cobre só 16 módulos com código (M1–M44 selecionados) — **nenhum de M46–M58**, logo não serve de evidência aqui; (2) brain/Graphify não foram executados (tarefa só-leitura sem rodar código) — handoff à coordenação se a fonte única exigir conferência; (3) % são estimativas minhas pela rubrica abaixo, não medição.

## Rubrica do % honesto

Pesos: spec vigente e decidida 15% · dados/RLS/migration 20% · API/contratos 20% · telas 15% · seed demo 5% · testes 15% · integrações reais 10%. "Fundação de outro módulo" (ex.: domínio puro de M10 para M46) conta no máximo metade do item. Spec detalhada mas `bloqueado`/provisória não passa de ~10/15 no item spec.

## Tabela-resumo

| Módulo | Nome | Spec | Dados/RLS | API/contratos | Telas | Seed | Testes | Integrações | **Estado** | Prioridade |
|---|---|---|---|---|---|---|---|---|---|---|
| M46 | Secretaría de asamblea (shell M10+M16+M38+M36) | vigente, `spec-only`, bloqueada | ✖ (sem tabela própria; depende de M10) | ◐ council/governance; sem `/v1/secretaria/*` | ◐ consejo (5 págs., sem secretaría) | ✖ | ◐ domínio M10 (19) + council (5) | ✖ M36/M38 não ligados | **15%** | P2 |
| M47 | ERP Siigo/Helisa | vigente, `spec-only`, bloqueada | ✖ | ✖ | ✖ | ✖ | ✖ (só fundação fiscal M13) | ✖ sem amostra oficial | **5%** | P2 |
| M48 | OCR facturas proveedor | vigente, `spec-only`, bloqueada | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ provedor não escolhido | **5%** | P2 |
| M49 | Concesiones y autoservicio | **provisória** (CEO D-R1/D-J) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | **3%** | P3 |
| M50 | Infraestructura, energía y telecom | **provisória** (CEO D-R1/D-J) | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | **3%** | P3 |
| M51 | Locación de espacios ociosos | **provisória** (CEO D-R1/D-J) | ✖ (fundação M7 reservas) | ✖ | ◐ reservas residente/admin | ✖ | ◐ fundação M7 | ✖ | **8%** | P2 |
| M52 | Equipo operativo y administrativo | **provisória**, 738 linhas, D-1..D-39 | ◐ `work_task`+`oncall_contact`; **[pós-snapshot]** staff core 0101 | ◐ tasks GET/PATCH; sem criar equipes/cargos | ◐ EquipoPage = só convites; AdminTareas | ◐ **[pós-snapshot]** seed demo do catálogo; tenant real vazio (#686) | ◐ operations/tenant-isolation | ◐ M39 pendente (#514) | **30%** | **P1** |
| M53 | Anti-fraude | **provisória** (CEO D-1), fatia núcleo real | ● 4 tabelas `fraud_*`, FORCE RLS, mas policy `TO public` (0098) | ● 5 rotas + contrato Zod | ✖ | ✖ | ● 6 arquivos, ~120 casos (grep) | ◐ porta IA + voto consejo M36 | **40%** | **P1** |
| M54 | Cobranza Ley 2300 | **proposta** P1, CEO delegado fechou; asesor aberto | ✖ sem log/plantillas | ◐ `contact-window` (regra pura, sem rota própria) | ✖ | ✖ | ◐ 19 casos contact-window + dunning M8 | ✖ canais não ligados | **15%** | **P1** |
| M55 | Pagos y conciliación Bre-B | **proposta** P1, CEO delegado fechou | ◐ `payment_intents` (0100, Wompi) | ◐ fundação M9/conciliación | ✖ | ✖ | ◐ fundação pagamentos/conciliação | ✖ Bre-B zero; Wompi só desembolso | **10%** | **P1** |
| M56 | Parqueadero tarifado | **proposta** P2, debate pendente | ✖ (`unit_type=parqueadero` só) | ✖ | ✖ | ✖ | ✖ | ✖ acesso M3 não ligado | **5%** | P2 |
| M57 | Actas asistidas por IA | **proposta** P2, debate pendente | ✖ | ✖ | ✖ | ✖ | ◐ domínio M10 + LiveKit assembleia | ✖ IA não ligada | **8%** | P2 |
| M58 | Score de morosidad | **proposta** P2 pós-piloto | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | **3%** | P3 |

**Leitura do grupo:** 13 módulos, média ≈ **12%**. Só 2 têm dado persistido próprio (M53 no snapshot; M52 pós-snapshot). 8 são spec/proposta sem nenhuma tabela, rota ou tela própria (M47–M51, M56, M58 e, em dados, M46/M54/M55/M57). Nenhum tem seed demo próprio no snapshot — violação potencial da regra do `AGENTS.md` ("todo PR que cria tabela/tela/fluxo atualiza o seed") já para M53.

## Padrões do repo (referência para a seção "Design patterns" de cada módulo)

1. **RLS por GUC de tenant:** `copropertyIsolation()` em `apps/api/src/db/schema.ts:35-42` gera policy permissiva `FOR ALL` com `coproperty_id = nullif(current_setting('app.coproperty_id',true),'')::uuid` em `USING` e `WITH CHECK` (fail-closed sem GUC). **Desvio sistêmico:** o helper nasce `to: "public"` — é exatamente o alvo da varredura #634 e da **regra C decidida por Julio (2026-12-12): toda policy nova nasce `TO gestiaph_app`**, varredura no slot dela (~0107; head com 159 policies). Consequência prática: qualquer módulo novo deste grupo que copie o helper sem ajustá-lo nasce fora da regra C. [dono: banco de dados + segurança]
2. **FK composta tenant:** padrão-ouro em M53 — `unique(id, coproperty_id)` + FK composta `(assessment_id, coproperty_id)`, impedindo referência cruzada mesmo com RLS desligada. Specs M49–M51/M54–M58 falam só em FK simples + RLS: desvio a corrigir no desenho, não depois da migration. [dono: banco de dados]
3. **Append-only + grants mínimos:** triggers de imutabilidade e `GRANT SELECT, INSERT` (sem UPDATE/DELETE) para `gestiaph_app` em `fraud_assessment`/`fraud_audit_event` (0098); UPDATE só em colunas nomeadas em `fraud_hold`. É o padrão para log de cobrança (M54), score (M58), review de acta (M46/M57).
4. **Idempotência por tenant:** `unique(coproperty_id, idempotency_key)` (M53, anúncios M6, documentos M16 com índice parcial `WHERE idempotency_key IS NOT NULL`). Specs financeiras do grupo já preveem; falta padronizar nome/índice parcial.
5. **Domínio puro sem I/O + limiares por `jurisdiction_rule`** (M10 `assembly/domain.ts`, M8 cartera/dunning, M35 conciliación, fiscal journal): regra testável sem DB; valor legal nunca hardcoded. M54 já segue (`comms/contact-window.ts`), mas com horários hardcoded provisórios — desvio consciente e documentado.
6. **Contratos Zod em `packages/contracts`** como fonte única de enums (ex.: `fraud.ts` alimenta API, CHECKs e catálogo de rotas). Módulo sem contrato = módulo sem API (M47–M51, M54–M58).
7. **Eventos/outbox** (ADR-020/024): specs citam eventos `*.v1`; nenhum módulo do grupo publica evento próprio no snapshot.
8. **Seed demo idempotente em `apps/api/src/db/seed/modules/`** (hoje: tenants, users, memberships, residents, spatial) com dados es-CO e IDs estáveis; CI `demo-seed` roda 2×. Nenhum módulo M46–M58 tem arquivo de seed no snapshot.

---

## M46 — Secretaría de asamblea · 15% · P2

- **Spec:** vigente (`docs/specs/modulos/M46-secretaria-asamblea.md`, 288 linhas), `spec-only`, preparação `bloqueado` (G-LEGAL-ASM, G-LEGAL-ESIGN, D-1..D-3/D-5/D-6). Catálogo: shell M10+M16+M38+M36, DB-D, E6 ext. Stub de produto de 10 linhas.
- **Dados/RLS:** por desenho **não cria tabela própria** na fase inicial; lê `assembly`, `assembly_item`, `convocation`, `acta_draft` de M10 — que **não existem** no schema do snapshot. Única tabela desenhada: `acta_review_event` append-only (índice `(acta_draft_id, created_at)`, `reviewed_by ≠ created_by`). Sem migration, sem RLS própria.
- **API/contratos:** spec desenha 8 rotas (4 novas `/v1/secretaria/*`, `/v1/assemblies/:id/...`); existem só `GET /v1/council/dashboard-summary` e governance approvals/vote/rendicion (`app.ts:386-395`), com widgets `null` pendentes (não fixture servida — `council/handlers.ts:13,36`, melhor que a §9 da spec afirma). Sem contrato Zod de secretaría.
- **Telas:** 5 páginas de consejo (dashboard, aprobaciones, calendario, finanzas, rendición); nenhuma de secretaría/actas. RBAC real: `secretario_consejo`, `COUNCIL_SHELL_ROLES` (`auth/roles.ts`).
- **Seed/testes:** seed ✖. Testes: domínio M10 `assembly/domain.test.ts` (19 casos: transições, quórum, convocatória, coeficientes em bigint), council-routes (5), governance (19 no total). Nenhum teste de fluxo secretaría.
- **Integrações:** LiveKit já tem sala `assembly` com gravação/consentimento (`livekit/assembly-access.ts`, contrato `calls.ts`) — fundação real e não citada como tal na spec. Firma M36 e agenda M38 não ligadas ao fluxo de acta.
- **Lacunas (≠ expansões):** tabelas M10 inexistentes bloqueiam tudo [dono: banco de dados]; `acta_review_event` sem FK composta tenant no desenho [dono: banco de dados]; rotas/contrato de secretaría [dono: integrações/API]; tela DB-D do secretario [dono: system designer]; gates jurídicos Ley 675/527 [dono: segurança]; eventos `acta_generated/acta_signed` não publicados [dono: arquiteto de soluções].
- **Expansões (depois do núcleo):** agente preparador de checklist/rascunho com mandato (RN-9), agenda Google M38 (D-6).
- **Design patterns:** segue domínio puro M10 (transições como máquina de estados, limiares via `jurisdiction_rule`) e append-only para review. Desvio: spec trata M46 como shell sem dados, mas `acta_review_event` é dado próprio com PII — precisa nascer com policy `TO gestiaph_app` (regra C), FORCE RLS e grant só INSERT/SELECT, não como "leitura de M10". [dono: design patterns]
- **Decisões pendentes:** D-1..D-3, D-5, D-6; Q-1/Q-2 asesor (quem revisa/assina acta, prazos Ley 675), Q-3 agente pode redigir texto jurídico? (HUMAN_ONLY?), Q-4 visibilidade do rascunho. Nenhuma é só de Julio; maioria asesor CO.
- **Dependências:** M10 (dados), M16 (arquivo, já em 0098), M36 (firma), M52 (cargo do agente), M57 (rascunho IA futuro).

## M47 — ERP Siigo/Helisa · 5% · P2

- **Spec:** vigente, `spec-only`, bloqueada (G-FISC, M13 sem `journal_*`, D-1..D-3). Catálogo P2/E4 ext., GAP-C01. Stub de produto de 11 linhas. D-1 fechado: piloto = export de período fechado + import com dry-run; sync viva fora de escopo.
- **Dados/RLS:** zero tabelas. Desenho: `ledger_export_run` (unique `(coproperty_id, adapter, period, mapping_version)`, `file_hash` sha256), `ledger_import_batch` (unique `(coproperty_id, file_hash)`), `chart_account_map` (unique `(coproperty_id, pack_version, source_account_code)`). Problema de desenho: chave de tenant ambígua — `coproperty_id` **ou** `management_company_id` (administradora exporta vários conjuntos); RLS com dois GUCs precisa de decisão antes da migration, senão vira policy permissiva demais. [dono: banco de dados]
- **API/contratos/telas/seed/testes:** tudo ✖ (grep `siigo|helisa|erp_sync` em apps/packages = 0 arquivos). Fundação: domínio fiscal `modules/fiscal/domain/journal.ts` + providers DIAN, sem entidade contábil persistida.
- **Integrações:** Siigo/Helisa = **nenhuma amostra oficial de arquivo no repo**; qualquer formato é inferência (Q-1). Sem dono de GAP-C01 (Q-4, decisão CEO).
- **Lacunas:** amostra oficial + validação com contador [dono: FDE — ver seção de campo; tecnicamente integrações/API]; `journal_*` de M13 [dono: banco de dados]; desenho de tenant duplo [dono: arquiteto de soluções]; contrato de export/import [dono: integrações/API]; base legal/retenção de NIT pessoa natural [dono: segurança].
- **Expansões:** sync bidirecional (explicitamente fora), outros ERPs via mesmo adaptador.
- **Design patterns:** desenho segue idempotência por hash + dry-run + aprovação humana (bom, mesmo padrão de import all-or-nothing de M1). Desvio: FK `approval_request(id)` simples e tenant ambíguo quebram o padrão FK composta; `file_hash` sem índice de busca por período além do unique composto.
- **Decisões pendentes:** D-2/D-3, Q-1 formato, Q-2 retenção Ley 1581, Q-3 tamanho de arquivo, Q-4 dono GAP-C01 (CEO/Julio).
- **Dependências:** M13 (contabilidade/DIAN/NIIF), M8/M35 (origem dos lançamentos), M48 (CxP entra no mesmo razão).

## M48 — OCR facturas proveedor · 5% · P2

- **Spec:** vigente, `spec-only`, bloqueada (G-IA escolha de provedor, G-FISC/RADIAN). P2/E4 ext., GAP-C10 (doc cumprido, código não). CEO: M48 depois de RADIAN.
- **Dados/RLS:** zero tabelas. Desenho `invoice_ingests`: índice `(coproperty_id, status)`, unique `(coproperty_id, file_hash)`, unique `(coproperty_id, supplier_nit, invoice_number)`, unique `(coproperty_id, idempotency_key)`, estados `received→extracting→needs_review/ready_to_confirm→confirmed/rejected/duplicate`. Falta: onde vive o arquivo original e o payload OCR (storage, retenção, PII de NIT) — decisão de dados antes da migration. [dono: banco de dados]
- **API/contratos/telas/seed/testes:** tudo ✖ (grep `ocr|invoice_extraction|supplier_invoice` = 0). Nem `packages/contracts/src/invoices.ts` existe.
- **Integrações:** provedor OCR não escolhido (D-2, ADR pendente; dado sai do tenant p/ terceiro); conferência RADIAN/factura eletrônica DIAN é dependência (M48-4), não integração existente.
- **Lacunas:** ADR de provedor + DPA [dono: integrações/API + segurança]; limiar de revisão dual D-1/Q-1 (CEO+CFO) [dono: system designer]; limiar de confiança Q-4 com amostra real [dono: FDE]; CxP destino em M24 sem código [dono: banco de dados]; segregação confirmador ≠ aprovador de pagamento (RN-10) precisa CHECK/trigger, não só regra de app [dono: banco de dados].
- **Expansões:** ingestão por email/WhatsApp, auto-match com orden de compra M24/M43.
- **Design patterns:** desenho segue hash-idempotência e `needs_review` fail-closed (bom). Desvio: unique por `(supplier_nit, invoice_number)` sem `country_code`/tipo de documento quebra multi-país; payload OCR em JSONB sem schema versionado vira dívida.
- **Decisões pendentes:** D-1 limiar dual, D-2 provedor, D-3 base legal/retenção, D-4/D-6; Q-1..Q-4.
- **Dependências:** M24 (CxP), M13/G-FISC (RADIAN), M53 (limiares de retenção), M47 (lançamento exportável).

## M49 — Concesiones y autoservicio · 3% · P3

- **Spec:** em `docs/specs/modulos/` mas **provisória** no catálogo (pendente CEO D-R1/D-J: módulo próprio ou extensão M7/M8?). 286 linhas, `spec-only`, bloqueada (D-1..D-13, G-TENANT/G-PAY/G-FISC).
- **Dados/RLS:** zero tabelas. Desenho mais completo do trio provisório: `concession_spaces/contracts/assignments/terms`, `sales_reports` (versionado, `supersedes_id`), `concession_settlements`, índices `(coproperty_id,status)`, `(contract_id,period)`; valores em `*_minor bigint` (bom). Riscos: `api_idempotency_keys` compartilhada proposta sem dono; EXCLUDE de solapamento citado no backlog mas não desenhado no §5; `receivable_ref`/`destination_fund` como referência solta (sem FK) para M8/M45. [dono: banco de dados]
- **API/contratos/telas/seed/testes/integrações:** tudo ✖ (grep `concession|vending` = 0). Rotas desenhadas: `POST /v1/concessions`, settlements, webhook de vendas do operador.
- **Lacunas:** decisão D-R1 de existência do módulo [dono: arquiteto de soluções, decisão Julio]; modelo econômico/canon/% Q-1 e destino da receita Ley 675 Q-2 [dono: FDE/asesor]; quem aprova contrato Q-3 [dono: system designer]; arredondamento COP Q-4 [dono: banco de dados]; adaptador de relatório do operador D-9 [dono: integrações/API].
- **Expansões:** marketplace de operadores, autoservicio com telemetria de máquina.
- **Design patterns:** segue versionamento por supersede e segregação carga≠aprovação. Desvio: três módulos provisórios (M49/M50/M51) desenham três modelos de "contrato sobre bem comum com receita" incompatíveis — sem um núcleo comum (espaço/contrato/liquidação), serão três schemas para o mesmo fato. [dono: design patterns + arquiteto de soluções]
- **Decisões pendentes:** D-1..D-13 (CEO decide D-1..D-7/D-12), Q-1..Q-7 asesor/CFO.
- **Dependências:** M23 (ativos/espaços), M8/M9 (cobrança ao operador), M45 (fundo destino), M36 (aprovação), M13 (fiscal).

## M50 — Infraestructura, energía y telecom · 3% · P3

- **Spec:** provisória (CEO D-R1/D-J), `spec-only`, bloqueada (G-TENANT/G-FISC/G-PAY/G-LEGAL-OPS, D-R1..D-R3, D-M50-1..9, Q-1..Q-8). §9 da spec está defasada (fala de 2 migrations e schema sem `country_code` — snapshot tem até 0100 e `country_code` existe).
- **Dados/RLS:** zero tabelas. Desenho: `infra_sites/contracts/documents/meter_readings/revenue_periods/allocations/regulatory_profiles`. Leitura de medidor + rateio é o coração e o ponto frágil: sem regra de rateio decidida (Q-5), `infra_allocations` não tem integridade definível (soma das alocações = leitura? arredondamento? período?). [dono: banco de dados]
- **API/contratos/telas/seed/testes/integrações:** tudo ✖ (grep `antenna|solar|telecom|energy_meter` = 0). Medição manual/CSV no desenho; automática fora.
- **Lacunas:** existência do módulo vs extensão M23/M8 (D-R1) [dono: arquiteto de soluções, decisão Julio]; regime setorial solar/eletroposto Q-4 e licenças de antena Q-6 [dono: FDE/asesor]; perfil regulatório por país [dono: system designer]; vencimento de contrato em M44 Q-7 [dono: integrações/API].
- **Expansões:** telemetria de medidores, revenda de energia, roaming de eletroposto.
- **Design patterns:** mesmo desvio de M49 (terceiro modelo de contrato/receita). Adicional: `infra_regulatory_profiles` como tabela de regra sem `jurisdiction_rule` — duplica o mecanismo existente de regra por país. [dono: design patterns]
- **Decisões pendentes:** D-R1..D-R3, D-M50-1..9, Q-1..Q-8 (Q-8 CEO: GA só com medição manual?).
- **Dependências:** M23, M8/M13/M45 (receita), M44 (obrigações), M49/M51 (fronteira de bem comum).

## M51 — Locación de espacios ociosos · 8% · P2

- **Spec:** provisória (CEO D-R1/D-J), a mais detalhada do trio (447 linhas), `spec-only`, bloqueada (D-1..D-20, exceto D-11 aceita; G-TENANT/G-PAY/G-FISC/G-LEGAL-ESIGN).
- **Dados/RLS:** zero tabelas próprias; fundação real é M7 reservas (áreas comuns, `reservation` com EXCLUDE anti-sobreposição em 0088) — o desenho de M51 (`leasable_spaces`, `lease_agreements` com EXCLUDE, `lease_periods`, `lease_revenue_entries` append-only, unique `(coproperty_id, space_code)`) deveria **reusar** o padrão de exclusão de M7 em vez de redesenhá-lo. `btree_gist` citado: exige extensão na migration e teste de concorrência. FKs simples para M23/M16/M8 no desenho — desvio do padrão composto. [dono: banco de dados]
- **API/contratos:** ✖ próprios; telas de reservas (residente/admin) são fundação de UX, não locação. Seed/testes próprios ✖.
- **Integrações:** cobrança via M8 com Idempotency-Key (desenho), firma M36, lançamento M13 — nada ligado.
- **Lacunas:** D-1 módulo vs extensão M7/M8 [dono: arquiteto de soluções, decisão Julio]; dono do inventário `leasable_spaces` vs M23/M7 [dono: system designer]; vagas comuns vs privadas Q-5 [dono: FDE]; forma/tributos do contrato Q-4/Q-7 [dono: segurança/asesor]; fronteira com M56 (vaga tarifada de visitante × vaga locada mensal) não desenhada [dono: system designer].
- **Expansões:** marketplace de espaços/comissão (D-8, fora até decisão), locação por hora para externos.
- **Design patterns:** EXCLUDE + append-only de receita alinhados ao repo. Desvio: tarifa como campo do espaço vs `space_rates` versionada aparece inconsistente entre §5 e backlog M51-4 — tarifa precisa de vigência (mesmo padrão de coeficiente versionado M1).
- **Decisões pendentes:** D-1..D-20 (CEO D-1/D-2/D-6 com CFO), Q-1..Q-10.
- **Dependências:** M7, M23, M8/M9, M36, M13, M56.

---

## M52 — Equipo operativo y administrativo · 30% · P1

- **Spec:** provisória no catálogo (CEO D-R1/D-J), mas a maior do grupo: 738 linhas, D-1..D-39, gates G-RH-LABORAL/TIME-ENGINE/PAYROLL-EXPORT/DPA-GEO/DPA-BIO-STAFF. Revisão DoR 2026-12-11; §9 já defasada pelo merge pós-snapshot.
- **Dados/RLS:** no snapshot: `work_task` (schema.ts:1053, policy via helper `TO public`, staff só atualiza tarefa própria — 0030) e `oncall_contact` (0029) — fundação de operação, não cadastro de pessoal. **[pós-snapshot]** 0101 mergeou staff core com seed demo do catálogo; porém tenant real nasce com catálogo vazio, criar staff falha sem cargo e **não há rota para criar equipes/cargos** — backfill/provisionamento no PR #686 aberto. Desenho restante: `staff_teams/role_catalog/members/assignments` (direct × management_company), `coverage_requirements/shift_plans`, competências, avaliações, `staff_change_log` append-only. Ponto crítico de dados: assignação `management_company` atravessa copropiedades — RLS por `coproperty_id` sozinha não modela; precisa policy dupla testada (RN-2 da spec). [dono: banco de dados]
- **API/contratos:** `GET/PATCH /v1/workforce/tasks` reais sobre DB (`operations/store.ts:557,574`), contrato `packages/contracts/src/workforce.ts` (só tarefas). Sem API de staff/equipes/cargos no snapshot; **[pós-snapshot]** staff core sem criação de catálogo por rota.
- **Telas:** `EquipoPage.tsx` é só convite por email/papel (M2), não gestão de pessoal; `AdminTareasPage` consome tarefas. Tela de pessoal não pode habilitar em produção antes do backfill #686.
- **Seed:** snapshot só usuário demo `staffA`; **[pós-snapshot]** seed demo do catálogo (só copropiedades demo). Seed ≠ provisionamento: confundir os dois foi a origem do buraco do tenant real.
- **Testes:** operations (contrato, tenant-isolation incluindo `work_task`, routing) reais; nenhum teste de staff/assignação/cobertura no snapshot.
- **Integrações:** M39 asistencia depende de #514 (time entries, próximo slot 0106) e #510 (UI); M11 tarefas; export de nómina/PILA fora (gate próprio).
- **Lacunas:** fechar #686 (constante compartilhada + provisionamento idempotente na criação da copropiedad + backfill + trava de tela) [dono: banco de dados]; rotas CRUD equipes/cargos [dono: integrações/API]; RLS dupla direct/management_company com teste cross-tenant [dono: segurança + banco de dados]; cobertura/turnos M52-3 [dono: system designer]; competências/avaliação dependem de asesor SST/laboral Q-2/Q-4/Q-5 [dono: FDE/asesor]; spec marcar o que 0101 já entregou (doc viva) [dono: arquiteto de soluções].
- **Expansões:** agente como colaborador com mandato (M52 §4.4, alimenta M46/M47/M53), scorecard de vendor M24.
- **Design patterns:** tarefas seguem contrato Zod + store transacional com tenant (bom). Desvios: catálogo de cargos como seed em vez de dado provisionado (anti-padrão já cobrado); `team_code`/`role_code` como FK lógica textual no desenho vs FK real composta; avaliação 360 desenhada antes da base legal.
- **Decisões pendentes:** D-1..D-39 (CEO D-1..D-19), Q-1..Q-8+ asesor (Ley 1581 de colaboradores, vigilancia, jornada, SST). Provisório formal × código mergeado = decisão de catálogo atrasada em relação ao fato. [handoff: arquiteto de soluções via Lume]
- **Dependências:** M39 (#514/#510), M11, M2 (roles/convites), M24 (vendor), M53 (segregação).

## M53 — Anti-fraude · 40% · P1

- **Spec:** provisória (CEO D-1; D-1 consta aceita por delegação na §11, falta épica no catálogo), 574 linhas, fatia núcleo §16 implementada (PR #494). Restante bloqueado (G-AGENT-OPS/COMPLIANCE-AUDIT/FISC/PAY/LEGAL-ESIGN/OBS-DASHBOARD, D-2..D-18).
- **Dados/RLS:** o melhor modelo do grupo e referência do repo: 4 tabelas em 0098 (`fraud_assessment`, `fraud_hold`, `fraud_audit_event`, `fraud_council_consumption`), FORCE RLS, FKs compostas tenant, append-only com trigger, idempotência unique por tenant, índices de velocidade/payee/budget/status, CHECKs espelhando enums do contrato, grants mínimos por coluna. **Desvio regra C:** as 12 policies da 0098 (M16+M53) nasceram `TO public` — entram na varredura #634 (~0107); não é lacuna nova, é dívida já slotada. [dono: segurança + banco de dados]
- **API/contratos:** 5 rotas reais (`POST /v1/fraud/assessments`, `GET holds[/:id]`, `POST holds/:id/release|reject` humano), contrato Zod completo `packages/contracts/src/fraud.ts` (7 tipos de ato, fail-closed: fato desconhecido = lado arriscado). Sem rota de agregados/painel (`GET /v1/fraud/aggregates` só na spec).
- **Telas/seed:** ✖/✖ — hold sem tela de consejo é operação cega; seed ausente viola regra do AGENTS.md para tabela nova. [dono: system designer (tela) / banco de dados (seed)]
- **Testes:** 6 arquivos (ai-port, decision, contract, db, http, rules), ~120 casos por grep — cobertura mais forte do grupo, incluindo DB e cross-tenant.
- **Integrações:** porta de IA com estados de falha (`ai_unavailable/timeout/invalid_output/quota`) e liberação por voto do consejo via M36 (`council-port`, consumo único por approval). Agentes de cruzamento, kill switch, tipologias e painel do proprietário: só spec.
- **Lacunas:** tela de holds para consejo + seed demo [donos acima]; quem **chama** `assessments` nos fluxos reais (vendor.bank_changed, payment.outgoing etc. ainda não estão ligados aos módulos donos — avaliação existe, enforcement nos atos não) [dono: arquiteto de soluções + integrações/API]; limiares D-3/Q-5 CFO+asesor [dono: FDE]; `fraud_alert/typology/control_rule/kill_switch` do §5.1 [dono: banco de dados]; retenção de `audit_log/fraud_alert` Q-2 [dono: segurança].
- **Expansões:** agentes de cruzamento financeiro/gobierno/RH, casos públicos anonimizados, resumo para assembleia (M10).
- **Design patterns:** referência positiva: contrato como fonte única, fail-closed, append-only, FK composta, consumo único de aprovação. Desvio único relevante: policy `TO public` herdada do helper (sistêmico, ver padrões do repo) e comentário no contrato citando "migration 0200" placeholder já renumerada para 0098 (doc drift menor).
- **Decisões pendentes:** D-2 limite do agente, D-3 limiares, D-4..D-18, Q-1..Q-10 asesor. Catálogo: tirar "provisório" ou registrar épica.
- **Dependências:** M36 (voto), M24/M9/M45 (atos avaliados), M34 (auditoria), M52 (mandato de agente).

## M54 — Cobranza Ley 2300 · 15% · P1 (proposta)

- **Spec:** proposta P1 (backlog 1.º), CEO delegado fechou decisões em 2026-12-10; D-1..D-4 de asesor abertas, G-LEGAL-COBRANZA aberto. §9 defasada: afirma "não há regra de horário" — há.
- **Dados/RLS:** zero tabelas. Desenho: `collection_contact_log` (sem DELETE por regra de banco), `collection_templates` versionadas, `collection_contact_rules`, `collection_suspensions` (unique `(coproperty_id, unit_id, reason, starts_at)`). Falta no desenho: FK composta `(unit_id, coproperty_id)`, índice de "último contato por unidade/devedor" para o teto diário ser consulta barata e à prova de corrida (lock/unique por dia local America/Bogota — sem isso, dois envios simultâneos furam a Ley 2300). [dono: banco de dados]
- **API/contratos:** regra pura real `apps/api/src/comms/contact-window.ts` (L-V 7–19, S 8–15 Bogota, feriados colombianos calculados, máx. 1 contato de cobrança/dia, bypass só `physical_safety` com auditoria) — mas sem rota, sem persistência do log, sem ligação com canais (WhatsApp/email/push) nem com dunning de M8 (`cartera/domain/dunning.ts` existe como domínio).
- **Telas/seed:** ✖/✖. **Testes:** 19 casos de contact-window + dunning — bons para a regra, zero para log/template/opt-out.
- **Integrações:** Ley 2300 é a integração (regra), canais são o veículo: nenhum ligado; plantillas aprovadas por Legal inexistentes (copy livre bloqueado por desenho).
- **Lacunas:** persistir log append-only + checagem transacional do teto diário [dono: banco de dados]; ligar contact-window ao envio real (M6 comunicações) com opt-out e acordo de pagamento prevalecendo [dono: integrações/API]; plantillas versionadas aprovadas [dono: FDE/Legal]; tela de evidência para consejo/asesor (M54-6) [dono: system designer]; parecer Q-1 (Ley 2300 aplica a cuotas Ley 675?) [dono: segurança/asesor].
- **Expansões:** discador/WhatsApp automatizado (só pós-parecer, Q-3 CEO), priorização via M58.
- **Design patterns:** domínio puro + feriados calculados (sem tabela) é elegante; desvio: horários hardcoded provisórios em vez de `jurisdiction_rule` — aceitável como provisório documentado, vira dívida se outro país entrar. Log desenhado segue append-only do repo.
- **Decisões pendentes:** D-1..D-4 asesor (janela/opt-out/WhatsApp já resolvidos provisoriamente no código), Q-1..Q-3, D-5 CEO (automático no GA?).
- **Dependências:** M8 (cartera/dunning), M6 (canais), M58 (priorização), M22 (jurídico).

## M55 — Pagos y conciliación Bre-B · 10% · P1 (proposta)

- **Spec:** proposta P1 (backlog 2.º), CEO delegado fechou; Q-1 respondida: **Wompi só cobre Bre-B para desembolsos** (`POST /v2/payouts`), não cobrança — processador de cobrança Bre-B ainda a avaliar (M55-1).
- **Dados/RLS:** zero tabelas Bre-B. Desenho: `bre_b_keys`, `bre_b_payment_intents` (unique `(coproperty_id, reference)`), `bre_b_settlements` (unique `provider_tx_id` — deveria ser unique por processador+tx, não global), `reconciliation_queue`. Fundação real: `payment_intents` (0100, unique `(coproperty_id, reference)`, policy `TO public` → varredura #634) e domínio de conciliação M35 (`conciliacion/domain/reconcile.ts`). Risco de desenho: criar `bre_b_payment_intents` paralela a `payment_intents` duplica o fato "intenção de pagamento" — preferir estender com `rail/provider`. [dono: banco de dados + arquiteto de soluções]
- **API/contratos/telas/seed:** Bre-B ✖ em tudo (grep = 0). Fundação M9 Wompi (webhook com checksum) reaproveitável como padrão.
- **Testes:** fundação pagamentos/split/conciliação; Bre-B zero.
- **Integrações:** Bre-B (Banco de la República) via processador não escolhido; comissão não repassada ao residente na v1 (D-3, valor a cotizar CFO Q-2); llave do conjunto + referência por unidad (D-5).
- **Lacunas:** escolher processador com API de cobrança documentada [dono: integrações/API + FDE]; unificar modelo de intent/settlement com M9/M35 [dono: banco de dados]; fila de conciliação manual com SLA e tela [dono: system designer]; retenção 5 anos D-4 provisória confirmar asesor Q-3 [dono: segurança].
- **Expansões:** QR Bre-B por unidad, débito recorrente, split administradora/conjunto.
- **Design patterns:** desenho segue unique de referência por tenant e settlement idempotente por tx do provedor (bom). Desvio: tabelas por trilho (`bre_b_*`) em vez de discriminador — mesmo anti-padrão a evitar em M49–M51.
- **Decisões pendentes:** Q-2 comissão CFO, Q-3 recibo/retenção asesor; processador (M55-1).
- **Dependências:** M9, M8, M35, M53 (ato payment), G-PAY/G-FIN-RECON.

## M56 — Parqueadero tarifado · 5% · P2 (proposta)

- **Spec:** proposta P2 (backlog 3.º), debate de 15 papéis pendente, D-1..D-4 pendentes. §9 correta: sem código de tarifa.
- **Dados/RLS:** zero tabelas. Desenho: `parking_tariffs`, `parking_stays` (placa hasheada, índice por copropiedad), `parking_charges_auth`. Falta: tarifa versionada com vigência, estadia aberta única por placa/vaga (unique parcial `WHERE exited_at IS NULL`), FK composta de `unit_id`, e relação com vaga física (M23/`unit_type=parqueadero` e futuro catálogo `unit_kind` do #659). [dono: banco de dados]
- **API/contratos/telas/seed/testes:** ✖. Fundação: acesso/porteria M3 e `unit_type` parqueadero — sem vínculo estadia↔acesso.
- **Integrações:** cobrança via M8/M9/M55 (link) ou caixa na porteria (Q-3 operação); hardware de acesso M3/edge não ligado.
- **Lacunas:** debate + D-1..D-4 [dono: system designer, decisão CEO/asesor]; reglamento permite cobrar visitante? Q-2 [dono: FDE/asesor]; fronteira M51×M56 [dono: arquiteto de soluções]; retenção de placa D-4 Ley 1581 [dono: segurança].
- **Expansões:** reserva de vaga visitante, tarifa dinâmica, integração LPR.
- **Design patterns:** placa hasheada desde o desenho (bom, privacidade por padrão). Desvio: cobrança desenhada como tabela própria `parking_charges_auth` em vez de cargo M8 com origem — duplicaria o fato financeiro.
- **Decisões pendentes:** D-1 backlog P3?, D-2 tolerância, D-3 autorização de cobro a unidad, D-4 retenção; Q-1..Q-3.
- **Dependências:** M3, M8/M9/M55, M51, #659 (unit_kind).

## M57 — Actas asistidas por IA · 8% · P2 (proposta)

- **Spec:** proposta P2 (backlog 4.º), debate pendente, D-1..D-4 pendentes (CEO/asesor/DP). Aprovação humana obrigatória é o núcleo.
- **Dados/RLS:** zero tabelas. Desenho: `minutes_drafts` + `minutes_draft_sources` (fonte por trecho), unique `(draft_id, version)`, aprovado imutável por trigger. Falta: FK composta para assembleia/M10, retenção de prompt/resposta (D-4) como política de dados, e não duplicar `acta_draft` de M10/M46 — M57 deveria ser **produtor** do rascunho de M46, não um segundo rascunho. [dono: banco de dados + arquiteto de soluções]
- **API/contratos/telas/seed:** ✖. Fundação real: domínio M10, LiveKit assembleia gravável com consentimento (fonte potencial: transcrição), ADR-008/M19 IA geral sem o caso de acta.
- **Testes:** domínio M10/LiveKit; IA de acta zero.
- **Integrações:** modelo/região de processamento D-2 (G-IA), custo por tenant Q-2 CFO.
- **Lacunas:** parecer D-3 (trechos que IA nunca gera) [dono: segurança/asesor]; unificar rascunho M46/M57 [dono: system designer]; pipeline gravação→transcrição→rascunho com fonte por trecho [dono: integrações/API]; entra no piloto? D-1/Q-3 CEO [decisão Julio].
- **Expansões:** convocatória assistida, resumo executivo pós-assembleia, tradução.
- **Design patterns:** fonte por trecho + imutável pós-aprovação segue append-only/proveniência do repo (bom). Desvio: `ai_runs` próprio desenhado vs AiRun de M42/M19 — um só registro de execução de IA.
- **Decisões pendentes:** D-1..D-4, Q-1..Q-3.
- **Dependências:** M46/M10, M36, M65 LiveKit, M19/M42, G-LEGAL-ASM/G-IA.

## M58 — Score de morosidad · 3% · P3 (proposta pós-piloto)

- **Spec:** proposta P2 no catálogo mas **pós-piloto** por desenho (backlog 5.º), debate pendente, D-1..D-4 pendentes. Pré-requisito duro: ≥6 meses de histórico de cartera por unidad; sem isso, estado `sin_historial`.
- **Dados/RLS:** zero tabelas. Desenho: `delinquency_scores` append-only, `delinquency_score_factors`, `delinquency_model_versions`, índice `(coproperty_id, unit_id, computed_at DESC)`. Falta: FK composta de unidad, e garantia de que score não vaza entre tenants nem para residente (RLS + papel). [dono: banco de dados + segurança]
- **API/contratos/telas/seed/testes/integrações:** ✖ em tudo. Fundação: M8 cartera (domínio), M14 dashboards sem fonte de score.
- **Lacunas:** parecer habeas data/perfilagem D-2/Q-1 [dono: segurança/asesor]; auditoria de histórico real do piloto Q-2 [dono: FDE + banco de dados]; confirmar D-3 (só priorização, sem efeito em acesso) CEO; revisão pelo residente T-6 [dono: system designer].
- **Expansões:** score de cumprimento positivo, benchmarking anonimizado de portfólio.
- **Design patterns:** append-only + fatores explícitos + versão de modelo = explicabilidade auditável (bom, mesmo espírito de M53). Desvio: nenhum estrutural; risco é de uso (score virar decisão automática), mitigado por RN-1/D-3.
- **Decisões pendentes:** D-1..D-4, Q-1..Q-3.
- **Dependências:** M8 (histórico), M54 (uso na cobrança), M14, G-OBS-DASHBOARD/G-LEGAL-COBRANZA.

---

## Lacunas de campo — lente FDE (separadas das técnicas)

Realidade de copropiedad colombiana: administrador externo ou interno, contador que vive no Siigo/Helisa, consejo voluntário que aprova pelo celular, portería com caderno, residente que paga por transferência e manda comprovante por WhatsApp. Cada item: dono **FDE** (validação em campo), com o papel técnico que recebe o handoff via Lume.

- **M46/M57 — assembleia real:** convocatória sai por email/WhatsApp e papel na portería; acta é redigida dias depois pelo secretario a partir de anotações. Sem fluxo "rascunho em 48h com revisão do presidente" validado com um secretario real, a tela DB-D nasce errada. Pedido da primeira semana: "me gera o rascunho da acta da assembleia de ontem". [dono: FDE → system designer]
- **M47 — contador manda:** nenhuma administradora troca Siigo/Helisa por promessa; o piloto só entra se exportar/importar no formato que o contador já usa, com amostra real dele (Q-1/Q-4). Onboarding = mapear PUC do conjunto uma vez, com o contador na sala. Sem isso, M47 é spec morta. [dono: FDE → integrações/API]
- **M48 — factura chega como PDF/foto:** fornecedor manda por WhatsApp/email; OCR que exige upload manual no portal não é usado. Fluxo real: caixa de entrada → extração → conferência de 30s do administrativo → CxP. Amostra real de facturas (com NIT, IVA, retenção) para calibrar `needs_review` (Q-4). [dono: FDE → integrações/API]
- **M49/M50/M51 — receita de bem comum é política, não software:** antena, local, vaga e concessão envolvem asamblea, reglamento e vizinho que se sente dono do espaço. Antes de schema: um conjunto piloto com contrato real vigente para modelar (valores, prazos, quem assinou). Percentual 5–15% é hipótese não validada (Q-1 dos três). [dono: FDE → arquiteto de soluções]
- **M52 — pessoal é terceirizado:** vigilancia e aseo costumam ser empresa externa; o "equipo" do conjunto é 2–5 pessoas + supervisor da terceirizada. Cadastro que assume CLT direto quebra no onboarding (Q-6/Q-7). Seed demo realista: 1 administrador, 1 contador externo, 3 porterías por turno, empresa de vigilancia como vendor. Pedido da primeira semana: "quem está de turno hoje e quem cobre a falta". [dono: FDE → banco de dados]
- **M53 — hold sem contexto vira chamado:** consejo que recebe retenção sem explicação em es-CO simples libera no escuro ou bloqueia pagamento legítimo (nómina da terceirizada). Tela precisa dizer o porquê em linguagem de consejo, com SLA de decisão. [dono: FDE → system designer]
- **M54 — cobrança é relacionamento:** administradora cobra vizinho que encontra no elevador; Ley 2300 (janela, 1 contato/dia, opt-out) protege, mas plantilla fria de banco destrói confiança. Validar copy com administradora real e confirmar aplicabilidade a cuotas Ley 675 (Q-1) antes de automatizar. [dono: FDE → segurança/asesor]
- **M55 — Bre-B é o pagamento do residente:** chave por celular/documento já é hábito; referência por unidad precisa ser digitável e o recibo imediato. Se conciliar exigir trabalho manual diário da administradora, ela volta ao comprovante por WhatsApp. Cotizar comissão com processador real (Q-2). [dono: FDE → integrações/API]
- **M56 — portería não é caixa:** cobrar visitante em dinheiro na portería cria risco e fila; link/QR ou cargo à unidad são os fluxos viáveis (Q-3). Reglamento de muitos conjuntos proíbe ou limita cobro de visitante (Q-2) — checar antes de vender o módulo. [dono: FDE → system designer]
- **M58 — score sem histórico é chute:** conjunto que entra no piloto traz cartera em Excel/Siigo; auditar quantos meses reais existem (Q-2) antes de prometer data. E score visível para administradora sem explicação vira rótulo no morador. [dono: FDE → banco de dados]
- **Seed demo transversal:** nenhum módulo do grupo tem seed; demo para administradora colombiana precisa de conjunto fictício coerente (torres, unidades, consejo, cartera com mora realista, facturas de fornecedor, acta anterior) em es-CO — hoje o seed cobre tenants/users/residentes/espaço, não a operação destes módulos. [dono: FDE → banco de dados]

## Decisões CEO/Julio pendentes (consolidado)

| Decisão | Módulos | Natureza |
|---|---|---|
| D-R1/D-J: M49–M52 são módulos próprios ou extensões (M7/M8/M23)? Épicas? | M49, M50, M51, M52 | Julio (catálogo provisório × código M52 já mergeado) |
| D-1 + épica de M53; tirar "provisório" | M53 | Julio (aceita por delegação, falta registrar) |
| Dono de GAP-C01 + piloto Siigo/Helisa com contador | M47 | Julio |
| Limiar dual de OCR (com CFO), provedor OCR | M48 | Julio + CFO/CTO |
| Cobrança automática no GA? (D-5) | M54 | Julio, pós-parecer asesor |
| Processador Bre-B + comissão (com CFO) | M55 | Julio + CFO |
| M56 entra? tolerância/tarifas | M56 | Julio |
| M57 no piloto? modelo/região IA | M57 | Julio |
| M58 pós-piloto, só priorização (D-3) | M58 | Julio |
| Ordem #659 × #634 na fila (ver plano) | transversal | Julio/CTO+CISO (regra C já decidida) |

Pareceres de asesor CO (não são decisão de Julio, mas bloqueiam GA): Ley 675 acta/assinantes (M46), retenção NIT/Ley 1581 (M47/M48/M52/M56/M58), destino de receita de bem comum (M49–M51), regime solar/antena (M50), Ley 2300 aplicável a cuotas (M54), habeas data de score (M58).

## Plano executável (fila de migrations e ordem)

**Regras que valem para tudo abaixo:** um turno de migration por vez, slot confirmado no journal no turno; **regra C — toda policy nova nasce `TO gestiaph_app`** (o helper `copropertyIsolation` ainda gera `TO public`: ajustar no primeiro PR que o usar ou no #634, o que vier antes — [dono: banco de dados + segurança]); FK composta tenant em tabela nova; seed demo no mesmo PR que cria tabela/tela; spec atualizada no mesmo PR (doc viva).

| Ordem | Item | Slot | Nota |
|---|---|---|---|
| 1 | #514 M39 time entries (alimenta M52) | **0106** (próximo) | Retarget p/ main, renumerar no turno, policy já `TO gestiaph_app` se criar tabela |
| 2 | #634 varredura RLS `TO public`→`gestiaph_app` | **~0107** | Renumerar (reivindica 0101 ocupada); revisão CISO; cobre 0098 (M53) e 0100 (payment_intents) |
| 3 | #659 `unit_kind` FK | seguinte (~0108) | **Conflito de ordem a decidir:** fila antiga punha #659 antes do #634; com #514 em 0106 e #634 em ~0107, #659 desliza — ou entra em 0107 e #634 em 0108. Recomendação banco de dados: #634 antes (para de nascer policy errada), #659 logo depois (destrava M51/M56). Decisão Julio/CTO+CISO via Lume |
| 4 | #686 backfill workforce (M52) | sem migration nova esperada* | Provisionamento idempotente + backfill + trava de tela; *confirmar no turno se exige migration — se exigir, entra na fila após #659 |
| 5 | M53: tela de holds + seed + ligar enforcement nos atos | sem migration (fatia atual) | Maior ganho por esforço do grupo; agregados/painel só depois com migration própria na fila |
| 6 | M54: `collection_contact_log` + templates + ligar contact-window ao envio | próximo slot livre da fila | Só após parecer asesor D-1..D-4; teto diário transacional |
| 7 | M52: rotas equipes/cargos + RLS dupla + cobertura | slot após M54 | Depende de #686 e #514 |
| 8 | M46: tabelas M10 + `acta_review_event` + overview secretaría | slot próprio | Depende de M10 dados + gates jurídicos; M57 entra como produtor do mesmo rascunho |
| 9 | M55: processador Bre-B → estender `payment_intents` (sem tabela paralela) | slot próprio | Depende de escolha de processador (FDE/integrações) |
| 10 | M47/M48: amostras reais → `journal_*` (M13) → export/import e OCR | slots próprios | Não começar schema sem amostra Siigo/Helisa e ADR de OCR |
| 11 | M49/M50/M51: núcleo comum bem-comum **depois** de D-R1 | slot único desenhado | Proibido três schemas paralelos; desenho conjunto banco de dados + arquiteto |
| 12 | M56, M57, M58 | pós-piloto/debate | M56 após #659 e fronteira M51; M57 após M46; M58 após 6 meses de histórico |

## Handoffs (achados fora do papel banco de dados, via Lume)

- **→ Segurança:** helper `copropertyIsolation` gera `TO public` (`schema.ts:35-42`) — enquanto não mudar, todo módulo novo nasce fora da regra C; 0098/0100 já na varredura #634.
- **→ Arquiteto de soluções:** M49/M50/M51 = três modelos do mesmo fato; M55 tabela paralela a `payment_intents`; M57 rascunho duplicado de M46; catálogo provisório M52/M53 atrás do código.
- **→ System designer:** M53 sem tela de holds; M52 EquipoPage é convite, não pessoal; fronteira M51×M56 não desenhada.
- **→ Integrações/API:** M47/M48/M55 bloqueados por fornecedor (amostra Siigo/Helisa, provedor OCR, processador Bre-B), não por código.
- **→ Design patterns:** specs M49–M58 desenham FK simples; padrão do repo (M53) é FK composta tenant — corrigir no desenho, não na migration.
- **→ FDE:** validações de campo da seção própria; seed demo coerente es-CO para o grupo inteiro.
- **→ Coordenação (Lume):** matriz spec×código não cobre M46–M58; §9 de M50/M52/M54 defasadas vs snapshot/pós-snapshot — organização documental deve atualizar specs no mesmo PR de cada entrega (regra da carta).

## Números finais

13 módulos · média ≈12% · 2 com dados próprios (M53, M52 pós-snapshot) · 0 com seed próprio no snapshot · 5 provisórios no catálogo (M49–M53) · 5 propostas (M54–M58, 2 P1) · próximo slot **0106 (#514)**, #634 **~0107**, #659 em seguida (ordem a confirmar) · P1 do grupo: **M52, M53, M54, M55**.
