---
modulo: M50
estado: planejado
completude: 3
dono: DB
prioridade: P3
---

# M50 Infraestructura, energía y telecom (antenas, eletropostos, solar): spec técnica

> **Estado auditado (2026-12-12):** `planejado` · 3% · P3 · dono DB — [índice único de módulos](../../modulos/README.md). Sem código; provisória pendente de decisão D-R1/D-J. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Status de evidência: `spec-only`. Nenhuma tabela, rota, contrato ou tela de infraestrutura, energia ou telecom existe no repo (seção 9).
Status de preparação: `bloqueado` (bloqueado por G-TENANT, G-FISC, G-PAY, G-LEGAL-OPS, D-R1 e D-R3 (D-R2 decidida D24, 2026-12-13), D-M50-1 a D-M50-9 e pareceres do asesor de Colômbia (Q-1 a Q-8)).
ID provisório, pendente CEO (D-R1). Não reutilizar IDs M1–M48.
Jurisdição: CO (primeira implementação), núcleo neutro. Regulação de telecom, energia e urbanismo é adaptador por país (seção 8).
Origem: [analise-receitas-condominio.md](../../archive/2026-12/programa/analise-receitas-condominio.md) lacuna R11 (energia, telecom, painéis solares). Pedido do usuário: antenas 5G, eletropostos e geração solar como fontes de receita extra.
Produtos relacionados: [modulo-gestion-energia-utilities.md](../../product/modulo-gestion-energia-utilities.md) (GAP-20, leitura de medidores de áreas comuns); [modulo-patrimonio-activos.md](../../product/modulo-patrimonio-activos.md) (M23).

---

## 1. Escopo

Entra (planejado; nenhum componente existe):
- Cadastro de **ativos de infraestrutura** sobre bens comuns: ponto de instalação de antena ou rádio (telhado, barrilete, cobertura), ponto de recarga de veículo elétrico (vagas de visitantes ou áreas comuns), sistema solar (telhado, garagem), com vínculo ao ativo de M23 quando já cadastrado.
- **Contratos de uso de bem comum** com operador de telecom, ISP, operador de recarga ou empresa de energia: partes, área ou ponto ocupado, prazo, valor fixo mensal por m² ou percentual sobre faturamento bruto, reajuste, obrigações de instalação e remoção. Valores e percentuais são [PENDIENTE-ASESOR] (Q-1, Q-2).
- **Cobrança de receita de contrato** ao operador: geração de títulos de receita a favor do fundo ou conta definido em D-R2 (M8 para acompanhamento; M9 se houver cobrança eletrônica); a contabilização é de M13 (G-FISC).
- **Medição de consumo partilhado** para eletropostos e solar: leitura por medidor (manual ou importada por CSV), rateio do consumo a usuários ou unidades quando o regimento permitir, e extrato do período. Regra de rateio é [PENDIENTE-ASESOR] (Q-5).
- **Registro de excedente solar** (créditos ou venda de excedente) somente como registro de valor informado pela empresa ou pelo operador de rede; não calcula tarifa nem emite fatura de energia.
- **Documentos** de contrato, licença, certificado de conformidade e apólice de responsabilidade via M16 e M26.
- **Relatório ao consejo e prestação de contas** de receita de infraestrutura via M45 (destino D-R2) e M14.

Não entra (cada item com D-n na seção 14):
- Cálculo de tarifa de energia, fatura ao residente por kWh, ou revenda de energia a terceiros (ver R-3 em seção 13 e Q-4).
- Projeto elétrico, dimensionamento de solar ou laudo técnico de antena (responsabilidade do fornecedor e de engenheiro habilitado).
- Negociação ou intermediação com operadoras (o produto não é correduría nem comparador de propostas).
- Controle de equipamento de rede, telemetria de inversor ou integração com medidor inteligente (AMI), que pertence a INT-* e a GAP-20 P3 (D-M50-3).
- Licenciamento urbanístico e registro de radiação: são processos do órgão do país; GestiaPH apenas guarda o documento (M16).

Público: administrador PH (cadastro e contrato), consejo (aprovação e relatório), contador (lançamento, via M13), jefe de mantenimiento (inspeção de ponto), residente (consulta de extrato de rateio, se permitido).

Épica: ext. (agrupa com M23, M24). Enquadramento no catálogo a confirmar com CEO (D-R1).

---

## 2. Bloqueios

| ID | Bloqueio | Efeito em M50 | Fonte | Estado |
|----|----------|---------------|-------|--------|
| G-TENANT | RLS por `coproperty_id` em tabelas de domínio não implementado; teste de vazamento entre tenants pendente | Bloqueia criação de `infra_sites`, contratos e medições; GA | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (linha 25) | `en progreso` |
| G-FISC | DIAN e NIIF: lançamento de receita e tratamento de imposto (IVA sobre aluguel, retenção) em M13 | Bloqueia títulos de receita e conciliação com contabilidade | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (linha 31) | `en progreso` |
| G-PAY | PSP e cobrança eletrônica de receita de terceiro (operador paga ao conjunto) | Bloqueia cobrança online de contrato; cobrança manual não bloqueada | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (linha 32) | `en progreso` |
| G-LEGAL-OPS | Regimento de bem comum e destino de receita sem parecer | Bloqueia cadastro de contrato de uso de bem comum | [critico-consolidado.md](../../archive/2026-12/programa/critico-consolidado.md) (linha 43) | `abierto` |
| D-R1 | Aprovação do ID M50 e do módulo | Bloqueia numeração e backlog | [analise-receitas-condominio.md](../../archive/2026-12/programa/analise-receitas-condominio.md) | pendente CEO |
| D-R2 | Destino da receita de bem comum (antenas/energia/telecom) | Lançamento e relatório seguem o destino D24 | [analise-receitas-condominio.md](../../archive/2026-12/programa/analise-receitas-condominio.md) | `decidida` (D24, Julio, 2026-12-13): 100% líquido ao Fondo de inversión y mejoras (FINV); split só com ata (RN-8) |
| D-R3 | Comissão de marketplace ou intermediação | Bloqueia qualquer comissão sobre contrato | [analise-receitas-condominio.md](../../archive/2026-12/programa/analise-receitas-condominio.md) | pendente CEO + CFO + CCO |

Gates de telecom, energia e urbanismo não existem no catálogo. Registrar como gate novo após D-R1: G-INFRA-LEGAL (ver seção 11).

---

## 3. Atores e permissões e matriz de partes

| Papel (código) | Rótulo de produto (es-CO) | Pode | Não pode |
|----------------|----------------------------|------|----------|
| `admin_ph` | Administrador PH | Cadastrar ativo e contrato; registrar medição; registrar títulos de receita | Aprovar contrato sozinho quando a regra exigir consejo |
| `accountant` | Contador | Ler contratos, medições e títulos; exportar para M13 | Editar contrato |
| `director` | Director de administradora | Ler portfólio de vários conjuntos | Alterar dados de outro tenant |
| `presidente_consejo`, `tesorero_consejo`, `secretario_consejo`, `consejero` | Consejo (shell de consejo) | Ler relatório e aprovar contrato quando o regimento exigir | Editar medição |
| `porteria` | Portería | Ler ponto de inspeção de acesso | Ver contrato ou valor |
| `staff` | Equipo de mantenimiento | Registrar inspeção e leitura de medidor | Ver valor de contrato |
| `residente` | Residente | Ver extrato de rateio de eletroposto (se regra aprovada) | Ver contrato de operador |
| `platform_operator` | Operador GestiaPH | Suporte auditado | Acessar dados de contrato sem registro em M34 |

Papéis `copropietario` e `residente` seguem o modelo de M1. Referência: `apps/api/src/auth/roles.ts`, `Role` (linhas 6–19) e `COUNCIL_SHELL_ROLES`.

---

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente/copropietário | bem comum valorizado, consumo justo | extrato de rateio quando o regimento permitir | pagar consumo próprio; medição individual minimizada | próprio extrato | assembleia: aprovar contrato relevante | cota/consumo (D20) | PQRS/SAC |
| Operador telecom/ISP/recarga/energia | ponto de instalação estável | usar área/ponto contratado | instalação, manutenção e remoção; declarar faturamento bruto | próprio contrato/ponto | operar | canon/percentual ao conjunto (Fondo de inversión y mejoras) | via contrato/SAC |
| Admin_ph | contrato e medição sob controle | cadastrar ativo (M23), leitura manual/CSV, título de receita | correção de leitura preserva original; período fechado imutável | contratos e medições | fechar período | — | via consejo |
| Consejo | receita e impacto aprovados | aprovar contrato e regra de rateio | valores só com asesor (Q-1/Q-2/Q-5), nunca constante de código | relatório agregado | aprovar contrato | — | apontar medição divergente |
| Administradora/contador | receita contabilizada (M13) | acompanhamento via M8, contabilização M13 | sem emissão fiscal aqui (G-FISC) | leitura | — | assinatura/honorário fora do app (D20) | via SAC/contrato |
| Plataforma (GestiaPH) | infraestrutura sem telemetria invasiva | — | sem AMI/inversor nesta spec; acesso registrado M34 | métricas de contrato | — | custo da operação | — |

## 4. Histórias e regras

- US-1: como administrador PH, quero cadastrar um ponto de antena no barrilete, para oferecer a área ao operador.
- US-2: como administrador PH, quero registrar o contrato com operador, com valor e prazo, para acompanhar a receita.
- US-3: como consejo, quero aprovar o contrato antes da assinatura, para cumprir o regimento.
- US-4: como contador, quero ver os títulos de receita de infraestrutura por período, para conciliar com M13.
- US-5: como administrador PH, quero registrar leitura de medidor de eletroposto, para rateio do consumo.
- US-6 (GAP-20 P2): como residente, quero ver meu extrato de rateio, para conferir o valor cobrado.

Regras (todas as cifras e regras de rateio em [PENDIENTE-ASESOR]):
- M50-R001 (RN-1): contrato de uso de bem comum exige `status = aprobado` por consejo quando D-M50-1 definir alçada; sem alçada definida, o cadastro fica em `borrador` e não gera títulos.
- M50-R002 (RN-2): modelo de remuneração é um de `fijo_m2`, `porcentaje_bruto`, `mixto`. Percentual entre 0 e 100 é validação técnica; limite comercial é [PENDIENTE-ASESOR] (Q-1, hipótese do pedido 5%–15%, não validada para Colômbia).
- M50-R003 (RN-3): receita de percentual exige declaração de faturamento bruto do operador por período; sem declaração, o período não fecha.
- M50-R004 (RN-4): medição de eletroposto é imutável após fechamento de período; correção gera nova linha com motivo.
- M50-R005 (RN-5): ativo com contrato vencido sem renovação gera obrigação em M44 (tipo de obrigação conforme Q-7).
- M50-R006 (RN-6): remoção de ponto de instalação não pode ocorrer enquanto houver contrato `vigente` vinculado.
- M50-R007 (RN-7): todo ativo tem `country_code` e `regulatory_profile_id`; regras de telecom, energia e urbanismo são lidas do perfil, nunca de constante no código.
- M50-R008 (RN-8): destino da receita de antenas/energia/telecom (D24, 2026-12-13; fecha D-R2): 100% do líquido ao Fondo de inversión y mejoras (FINV), separado do fundo legal de imprevistos; split só com ata de assembleia; nunca imprevistos/operativo por padrão e não reduz a cuota direto (só via presupuesto aprovado).

---

## 5. Modelo de dados

Proposta, não implementado. Todas as tabelas de domínio levam `coproperty_id` e `country_code` (ADR-001; multi-país).

| Tabela | Campos principais | Observação |
|--------|-------------------|-----------|
| `infra_sites` | `id`, `coproperty_id`, `country_code`, `kind` (`antena`, `eletroposto`, `solar`), `asset_id` (M23, nullable), `location` (torre, barrilete, garagem, visitantes), `area_m2`, `status`, `created_at` | `status`: `disponible`, `ocupado`, `inactivo` |
| `infra_contracts` | `id`, `coproperty_id`, `site_id`, `counterparty_id` (M30 ou M24, nullable), `model` (`fijo_m2`, `porcentaje_bruto`, `mixto`), `fixed_amount`, `pct_bps` (basis points), `start_date`, `end_date`, `status` | valores em [PENDIENTE-ASESOR] |
| `infra_revenue_periods` | `id`, `contract_id`, `period`, `gross_declared`, `amount_due`, `status` (`abierto`, `cerrado`) | fechamento imutável (RN-4) |
| `infra_meter_readings` | `id`, `site_id`, `meter_ref`, `read_at`, `value`, `unit`, `source` (`manual`, `csv`), `reason_correction` | medição de eletroposto e solar |
| `infra_allocations` | `id`, `reading_id`, `unit_id` (M1), `share_bps`, `amount` | rateio; regra em Q-5 |
| `infra_documents` | `id`, `site_id`, `contract_id`, `m16_document_id`, `kind` (`licencia`, `certificado`, `poliza`) | M16 guarda o arquivo |
| `infra_regulatory_profiles` | `id`, `country_code`, `sector` (`telecom`, `energia`, `urbanismo`), `rules_json`, `source_ref`, `approved_by` | conteúdo vem do adaptador; vazio até Q-1 a Q-8 |

Não há coluna de país em valor de contrato além de `country_code` na linha. Moeda: `COP` com precisão de centavos definida em M13.

---

## 6. API

Proposta; prefixo `/v1/infra` e escopo de tenant pela sessão.

| Método | Rota | Papel | Uso |
|--------|------|-------|-----|
| `GET` | `/v1/infra/sites` | admin_ph, accountant, consejo | listar pontos |
| `POST` | `/v1/infra/sites` | admin_ph | cadastrar ponto |
| `PATCH` | `/v1/infra/sites/:id` | admin_ph | atualizar; bloqueado se houver contrato vigente (RN-6) |
| `POST` | `/v1/infra/contracts` | admin_ph | criar contrato em `borrador` |
| `POST` | `/v1/infra/contracts/:id/approve` | consejo | aprovar (RN-1) |
| `POST` | `/v1/infra/periods/:id/close` | admin_ph | fechar período (RN-3, RN-4) |
| `POST` | `/v1/infra/meter-readings` | admin_ph, staff | registrar leitura |
| `POST` | `/v1/infra/meter-readings/import` | admin_ph | importar CSV (GAP-20 P2) |
| `GET` | `/v1/infra/reports/revenue` | consejo, accountant | relatório por período |

Erros: `409` para estado inválido (contrato não aprovado, período fechado); `422` para percentual fora de faixa. Nenhuma rota aceita `country_code` do cliente; ele vem do perfil do conjunto.

---

## 7. Eventos

| Evento | Produtor | Consumidor | Uso |
|--------|----------|------------|-----|
| `infra.contract.approved` | M50 | M16, M34 | arquivar aprovação; auditoria |
| `infra.period.closed` | M50 | M8, M13 | gerar título e lançamento (G-FISC) |
| `infra.reading.recorded` | M50 | M23 | histórico de consumo do ativo |
| `infra.contract.expiring` | M50 | M44 | obrigação de renovação (RN-5) |

Entrega via outbox conforme ADR-020 (`proposed`). Não há evento sem `coproperty_id`.

---

## 8. Requisitos não funcionais

- Isolamento por `coproperty_id` em todas as tabelas; teste de vazamento entre tenants obrigatório antes de GA (G-TENANT).
- Auditoria de aprovação, fechamento de período e correção de leitura em M34.
- Dados de medição e contrato: retenção definida em D-5 de M16 (categoria FIN e LEG).
- Desempenho: listagem paginada por `site` e por período; leitura em lote por CSV até 10 000 linhas em job.
- Observabilidade: contagem de pontos por status e de períodos abertos há mais de 60 dias, sem valor de contrato em log.

## Jurisdição (multi-país)

| Item | CO | Núcleo neutro | Adaptador por país |
|------|-----------------|---------------|--------------------|
| Modelo de contrato (fixo, percentual, misto) | Sim | Sim | — |
| Licença urbanística de antena ou solar | Sim, órgão municipal (a confirmar) | Só guarda documento | Sim (Q-6) |
| Regime de radiação não ionizante de telecom | Sim, órgão nacional (a confirmar) | Só guarda certificado | Sim (Q-6) |
| Autogeração solar, créditos e excedente | Sim, regime setorial (a confirmar) | Só registra valor informado | Sim (Q-4) |
| Revenda de energia ao residente | Regime de serviço público (a confirmar) | Bloqueado até parecer | Sim (Q-4) |
| Imposto sobre receita de aluguel | M13, DIAN | Sim, campo de imposto | Sim |
| Brasil | Fora do sistema (D-O1) | — | — |

Nenhum termo, órgão, norma ou regra brasileira deve aparecer no código ou nos dados proposto. Referência de arquitetura: [multi-pais-nucleo-y-adaptadores.md](../../architecture/multi-pais-nucleo-y-adaptadores.md).

---

## 9. Estado real no repo

Confirmado por busca (`antena`, `telecom`, `solar`, `energy`, `charg`, `lease`, `arriendo`, `country`) em `apps/api/src`, `apps/web/src`, `packages/contracts/src` e `apps/api/db/migrations`:
- Nenhum resultado de domínio. Único hit de `current_setting` é RLS em `apps/api/src/db/schema.ts` (linhas 7–9), de `coproperty_id` e `management_company_id`.
- `apps/api/src/db/schema.ts` tem `managementCompanies` (linha 11), `coproperties` (linha 29) e `memberships` (linha 50). Não há campo `country_code`.
- Migrações: `0000_better_auth_core.sql` e `0001_tenant_rls.sql`. Nenhuma tabela de infraestrutura.
- `apps/api/src/integrations` contém só `agents` e `openbot`. Não há `packages/mcp-adapters`; INT-MCP-REG está registrado em [acta-g0-1-renumeracion-catalogo.md](../../archive/2026-12/programa/acta-g0-1-renumeracion-catalogo.md) sem código.
- Medição de energia de áreas comuns existe só como produto ([modulo-gestion-energia-utilities.md](../../product/modulo-gestion-energia-utilities.md)); sem código.

---

## 10. Testes

Planejado, não implementado. Aceite (temático 11): nenhum contrato gera título sem aprovação do consejo registrada; receita de operador entra 100% líquida ao Fondo de inversión y mejoras (D24, 2026-12-13); medição individual só com base legal do asesor. Testes numerados:

- T-M50-1 Isolamento: contrato, ponto e medição de um conjunto não aparecem para outro (RLS em CI, bloqueante, G-TENANT; policy nova `TO gestiaph_app`, regra C).
- T-M50-2 Máquina de estado: auditado não gera título sem aprovação (RN-1); período fechado rejeita escrita (RN-4); ponto com contrato vigente não pode ser removido (RN-6).
- T-M50-3 Percentual: valor fora de 0–100 falha em validação; faixa comercial vem de perfil, não de constante.
- T-M50-4 Correção de leitura cria nova linha e preserva a original.
- T-M50-5 Multi-país: perfil de país sem regra ativa bloqueia contrato de energia e telecom com `409`.
- T-M50-6 Matriz de partes: residente não vê valor de contrato do operador; operador não vê medição de outro operador nem de residente nominal.
- T-M50-7 Seed es-CO: contrato demo de antena e eletroposto com medição manual, sem valor comercial real.
- Os testes não devem fixar percentual, valor ou norma de país antes de Q-1 a Q-8.

---

## 11. Debate e decisões

Simulação, não decisão do CEO. Uma linha por papel.

| Papel | Posição |
|-------|---------|
| CEO | Sem impacto direto na medição manual; decide ID e enquadramento (D-R1). |
| CTO | Adaptador por país para telecom e energia; sem constante de país no núcleo. |
| SD | Contrato e período como entidades separadas; fechamento imutável. |
| SA | Sem impacto na arquitetura de dados além de `country_code` e perfil. |
| DP | Medição de residente só com base legal definida pelo asesor; minimizar dado de consumo individual. |
| CPO | Escopo com medição manual e CSV; medição automática fora do sistema (D-M50-3). |
| CFO | Percentual sobre bruto exige declaração do operador; risco de receita não verificada. |
| COO | Ponto de inspeção exige rotina de mantenimiento (M11) antes de GA. |
| CMO | Sem impacto; não promover energia solar como economia sem cálculo aprovado. |
| CHRO | Sem impacto. |
| CCO | Sem impacto direto; comissão de intermediação depende de D-R3. |
| CCS | Residente não vê valor de contrato de operador; extrato de rateio só se regra aprovada. |
| CSO | Dado de medição é de baixo risco; registrar acesso de consulta em M34. |
| Legal | Telecom, energia e urbanismo sem fonte; nenhum texto de contrato sem parecer. |
| Crítico | Risco de receita sem base legal e de revenda de energia não autorizada; bloquear antes de qualquer GA. |

Decisões pendentes:

| D | Pergunta | Dono |
|---|----------|------|
| D-R1 | Aprovar ID M50 e o módulo; ou tratar como extensão de M23 e M8. | CEO + CTO |
| D-R2 | Destino da receita de bem comum (antenas/energia/telecom). | `decidida` (D24, Julio, 2026-12-13): 100% do líquido ao Fondo de inversión y mejoras (FINV), separado de imprevistos; split só com ata de assembleia; não reduz cuota direto (RN-8). Substitui a resolução provisória fundo ordinário/investimento conforme asamblea. |
| D-R3 | Comissão de intermediação: parte do conjunto ou só GestiaPH. | CEO + CFO + CCO |
| D-M50-1 | Alçada de aprovação de contrato (consejo ou administrador). | pendente CEO; parte jurídica `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` ([resolução](../../archive/2026-12/programa/resolucoes-juridicas-retencao-2026-12-10.md#m50-d-m50-1-e-d-r2-alçada-de-contrato-e-destino-da-receita)) |
| D-M50-2 | Gate novo G-INFRA-LEGAL para telecom, energia e urbanismo. | pendente CEO |
| D-M50-3 | Medição automática (AMI, IoT, telemetria de inversor): fora do sistema desta spec. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): medição automática fica fora do sistema: fora de escopo |
| D-M50-4 | Tarifa, faturamento de kWh ao residente e venda de energia a terceiros: fora do sistema (R-3, Q-4). | pendente CEO + asesor |
| D-M50-5 | Projeto, dimensionamento e laudo técnico de solar ou antena: fora do sistema. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): projeto e laudo técnico ficam fora do sistema: fora de escopo |
| D-M50-6 | Intermediação, cotação e comparação de operadoras: fora do sistema. | pendente CEO + CCO |
| D-M50-7 | Licenciamento urbanístico como processo: fora do sistema; GestiaPH só guarda documento (M16). | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): licenciamento urbanístico como processo fica fora; o M50 só guarda documento (M16): fronteira já definida |
| D-M50-8 | Publicidade externa em empena ou fachada: pertence a M20 e à decisão de licença. | `aceita` (delegada pelo dono ao coordenador, 2026-12-10): publicidade externa pertence ao M20: fronteira já definida |
| D-M50-9 | Operação no Brasil: fora do sistema (D-O1). | D-O1 (decisão do dono) | `aceita` |

---

## 12. Perguntas abertas

- Q-1 (dono: asesor): existe faixa de percentual ou valor por m² usual em Colômbia para antena, eletroposto e solar? Hipótese do pedido de 5%–15% não validada.
- Q-2 (dono: asesor + CFO): o regimento permite contrato de bem comum com operador e qual alçada?
- Q-3 (dono: asesor): tributação de receita de aluguel e de cessão de área comum; quem retém?
- Q-4 (dono: asesor): autogeração solar e revenda de energia a residente: qual regime setorial aplica? Pode o conjunto cobrar consumo de eletroposto?
- Q-5 (dono: asesor): regra de rateio de consumo de eletroposto entre unidades.
- Q-6 (dono: asesor): licença urbanística e certificado de radiação para antena: órgãos, prazos e quem solicita.
- Q-7 (dono: CPO + Legal): o vencimento de contrato de bem comum entra em M44 e com qual tipo de obrigação?
- Q-8 (dono: CEO): aceitar GA com medição apenas manual e CSV, sem medição automática (D-M50-3)?

---

## 13. Riscos

| ID | Risco | Mitigação |
|----|-------|-----------|
| R-1 | Receita declarada por operador não verificável | Exigir declaração por período e direito de auditoria em contrato (Q-2) |
| R-2 | Regime de telecom ou urbanismo muda a viabilidade do ponto | Bloquear cadastro sem licença anexada; perfil por país |
| R-3 | Revenda de energia pode caracterizar atividade regulada | Bloquear cobrança de kWh ao residente até parecer (Q-4) |
| R-4 | Dado individual de consumo de residente (eletroposto) | Minimização e base legal definida por DP e asesor |
| R-5 | Receita de bem comum lançada fora do destino D24 gera conflito de prestação de contas | RN-8/D-R2 (D24): FINV por padrão, split só com ata; relatório separado em M45 |

---

## 14. Fora de escopo

- Tarifa, faturamento de kWh ao residente e venda de energia a terceiros. D-M50-4 (pendente CEO + asesor).
- Projeto, dimensionamento e laudo técnico de solar ou antena. D-M50-5 (pendente CEO).
- Intermediação, cotação e comparação de operadoras. D-M50-6 (pendente CEO + CCO).
- Integração com medidor inteligente, inversor ou AMI (INT-* e GAP-20 P3). D-M50-3 (pendente CEO).
- Licenciamento urbanístico como processo; GestiaPH só guarda documento. D-M50-7 (pendente CEO).
- Publicidade externa em empena ou fachada (pertence a M20 e à decisão de licença). D-M50-8 (pendente CEO).
- Operação no Brasil: fora do sistema (D-O1).

---

## 15. Backlog

| ID | Item | Dependência |
|----|------|-------------|
| M50-1 | Cadastro de ponto e vínculo com M23 | G-TENANT, D-R1 |
| M50-2 | Contrato de uso de bem comum com aprovação de consejo | D-R2, Q-2, Q-6 |
| M50-3 | Períodos de receita e título para M8 | G-FISC, G-PAY, D-R2 |
| M50-4 | Leitura manual de medidor e rateio | Q-5, GAP-20 P1 |
| M50-5 | Importação CSV de medidor | GAP-20 P2 |
| M50-6 | Perfil de país para telecom, energia e urbanismo | Q-4, Q-6, G-INFRA-LEGAL |
| M50-7 | Relatório de receita de infraestrutura para consejo (M14, M45) | D-R2 |
| M50-8 | Extrato de rateio para residente | Q-5, DP |
| M50-9 | Medição IoT ou AMI: ver D-M50-3 (fora do sistema) | INT-*, GAP-20 P3 |
