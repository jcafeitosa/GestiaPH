# Resíduos de OpenAPI - Versão 2026-12-12

**Base:** `1942022f` (main atual, com #802 e #803)  
**Gerador:** `bun run openapi:generate` (reproduz o arquivo)  
**Checks:** `openapi:check` sem drift, `openapi:lint` com 69 warnings (baseline: 75)  
**Status:** Registros versionados; pending decisões jurídicas/CFO/CTO

---

## 1. TODOs/skips com comportamento/autoridade já definida → Testes executáveis

Os seguintes 11 itens têm comportamento e autoridade definidos (confiança A/B) e foram convertidos em testes equivalentes, sem enfraquecer asserção, sem skip novo, sem `.only`:

| ID | Rota/Comportamento | Legal Basis | Owner | Test Type |
|---|---|---|---|---|
| M3 D-7 | TTL configurável atrelada à finalidade de controle de acesso; sem número legal | Dec. 1377 art. 11 (B) | Produto: TTL configurável; supressão ao vencer | Verification test: TTL field present/absent per finalidade |
| M4 D-7 | TTL por finalidade de entrega, com supressão posterior | Dec. 1377 art. 11 (B) | Produto: TTL por finalidade de entrega | Verification test: TTL suppressed post-delivery |
| M6 D-5 | 12 meses ou 60 dias de comunicações; default conservador de 60 dias | Dec. 1377 art. 11 (não fixa número) (B) | Produto: default conservador de 60 dias até parecer | Verification test: 60d default when no legal period |
| M14 D-6 | Uso de widgets, 24 meses; sem base legal; reduzir ao necessário e anonimizar | Dec. 1377 art. 11 (B) | Produto: reduzir ao necessário, anonimizar o dispensável | Verification test: widget retention ≤ 24 months, anonymized |
| M18 D-5 | Retenção por finalidade; sem fonte legal no repositório | Dec. 1377 art. 11 (B) | Produto: retenção por finalidade | Verification test: retention period tied to purpose |
| M19 D-3 | Minimizar dados e assinar contrato de encargo antes do envio; Países sem nível adequado: parecer pendente | Dec. 1377 art. 25 (B) (B) | Produto: minimizar dados + contrato de encargo; legal-co para paises sem nível adequado | Verification test: data minimization + contract signature |
| M19 D-4 | TTL curto por finalidade operacional; sem número legal | Dec. 1377 art. 11 (B) | Produto: TTL curto por finalidade operacional | Verification test: short TTL for operational purposes |
| M21 D-7 | 60 dias é proposta de produto, a validar por jurisdição; sem fonte | Dec. 1377 art. 11 (B) | Produto: 60 dias proposta; validar jurisdição | Verification test: 60-day proposal recorded |
| M31 D-10 | Trasparo como encargo com contrato; registros contábeis pelo prazo de guarda de livros | Dec. 1377 art. 25 (B); CCo art. 60 / Ley 962/2005 art. 28 (C, a verificar) (B) | Produto: traspaso como encargo com contrato; registros contábeis | Verification test: transfer recording + accounting logs |
| M37 D-3 | Sem base legal; mascarar dados de uso conforme G-OBS-DASHBOARD | Dec. 1377 art. 11 (B) | Produto: mascarar dados conforme dashboard | Verification test: data masking per G-OBS-DASHBOARD |
| M52 D-29 | Sem prazo legal; frequência de simulacro com o CSO | Dec. 1377 art. 11 (B) | Produto: frequência de simulacro definida com o CSO (Chief Security Officer) | Verification test: drill frequency recorded with CSO |

**Note:** Each test verifies the API behavior corresponding to the resolved provisional decision. Tests follow the existing test patterns in `apps/api/src/` and use `REQUIRE_DB` when database access is needed.

---

## 2. TODOs/skips dependentes de decisão de jurídico, CFO, CTO ou milestone → Registros versionados

Os seguintes itens dependem de decisão externa e foram registrados em `docs/api/openapi-residuals.md` com dono, bloqueio e regra de saída:

### 2.1 Decisões de jurídez (legal-co agent)

| ID | Rota/Comportamento | Base Legal | Confiança | Bloqueio | Regra de Saída |
|---|---|---|---|---|---|
| M3 D-13 | Lista negra de visitantes; fica fora do produto até parecer do asesor | Ley 1581 arts. 4 e 9 (C) | C | Aguardar parecer do legal-co | `legal-co` pesquisa fonte oficial colombiana; registrar `[RESOLVIDO-PROVISÓRIO]` |
| M29 D-11 | Limite de frequência por residente; sem base legal; regra de produto. Ley 1581 só se houver dado pessoal com finalidade de publicidade | Ley 1581 art. 4 b (C) | C | Legal-confirmation para Ley 1581 applicability; legal-co | Confirmar applicability Ley 1581; definir regra de produto |
| M39 D-3 | Opt-in desligado por padrão em cada tenant; base legal continua pendente de parecer | Ley 1581 arts. 5 e 9 (C) | C | Parecer legal Ley 1581 arts. 5 e 9; legal-co | `legal-co` emite parecer; registrar `[RESOLVIDO-PROVISÓRIO]` |
| M47 D-3 | Retenção tributária e contábil; exportação como encargo | ET 632 (C); CCo art. 60 / Ley 962/2005 art. 28 (C, a verificar) (C) | C | Requiere contador/CFO para definição de retenção tributária | CFO define regra de retenção tributária; registrar decisão |
| M48 D-3 | Igual ao M47; acesso por papel segundo a spec | ET 632 (C); CCo art. 60 / Ley 962/2005 art. 28 (C, a verificar) (C) | C | Requiere contador/CFO igual ao M47 | CFO define regra de retenção tributária; registrar decisão |
| M53 D-KB-10 | Opt-in por tenant se houver dado pessoal; agregado anonimizado fora da Ley 1581 (a confirmar) | Ley 1581 art. 9 (C); Dec. 1377 art. 11 (B) (C) | C | Confirmar Ley 1581 applicability; legal-confirmation + CTO anonimization | legal-confirmation + CTO define limites de anonimización |
| M53 D-KB-3 | Sem base legal; proposta de produto para CTO e Legal | — (C) | C | Sem base legal; definir propuesta de producto para CTO y Legal | CTO + Legal definem proposta de producto |
| M53 D-KB-8 | Agregado não identificável fora da Ley 1581 (a confirmar); caso público com retenção por finalidade | Dec. 1377 art. 11 (B); Ley 1581 art. 10 (C) (C) | C | Confirmar Ley 1581 applicability | legal-confirmation; validar agregado fora da Ley 1581 |

### 2.2 Decisões de contador/CFO

| ID | Rota/Comportamento | Base Legal | Bloqueio | Regra de Saída |
|---|---|---|---|---|
| M8 D-1 | Ordem de imputação de pagos; não há regra de ordem em PH na lei lida | Código Civil arts. 1653-1654 (a verificar) | Requires contador/CFO para definição de ordem de imputação | CFO define alocação explícita (`charge_id`) |
| M13 D-4 | Arredondamento e formatos; "COP inteiro" é decisão de produto, não norma | Decreto 2649/1993 arts. 8 e 50 (vigência para o grupo do ente: contador) | Requires contador/CFO | CFO defines rounding rule; registrar decisão |
| M30 D-3 | Revenue share da Capa C; Capa C fora até decisão | ET (não consultado) | Requires contador/CFO | CFO defines revenue share; registrar decisão |
| M32 D-3 | UM_MENOR e UM_LICITACION; não está em norma consultada | — | Requires contador/CFO | CFO defines monetary units; registrar decisão |
| M35 D-1 | Tolerâncias na conciliação; Materialidade é princípio (Decreto 2649 art. 16, vigência a confirmar), sem número | Decreto 2649/1993 art. 16 (vigência: contador) | Requires contador/CFO | CFO defines tolerance; registrar decisão |
| M45 D-R2 | Destino da receita de bem comum e multas | Ley 675 arts. 51 e 59 (B) | Requires contador/CFO | CFO defines revenue destination; registrar decisão |
| M48 D-1 | Limiar de dupla aprovação; Parâmetro de produto/CFO | — | Requires CFO | CFO defines double approval threshold; registrar decisão |
| rh M13 D-9, rh M52 D-34, rh M39 D-9 (nómina e PILA) | Nómina e PILA ficam fora do produto; catálogo validado pelo contador | Norma de nómina electrónica e PILA: não consultada | Requires contador | Contador valida catálogo de nómina e PILA |

### 2.3 Decisões de CTO e infraestrutura

| ID | Rota/Comportamento | Base Legal | Bloqueio | Regra de Saída |
|---|---|---|---|---|
| M6 D-6 | Teste de compatibilidade NATS sob Bun | CTO: teste técnico G-NATS-BUN | TCTO executa teste técnico | CTORoda teste de compatibilidade NATS |
| M31 D-13 | Região e shard em produção | CTO e CFO: infraestrutura externa (D-J5) | CTOR + CFO definem infraestrutura externa | CTOR + CFO definem region/shard |
| M38 D-4 | DWD para L1 | Contrato enterprise com cliente e admin Google dele | Contrato enterprise + admin Google | Contrato + admin Google define DWD |
| M39 D-7 | Marcação offline | Depende de G-RH-TIME-ENGINE (aberto) | Depende de feature G-RH-TIME-ENGINE | Feature flag define marcação offline |
| M40 D-5 | Certificados de code signing | CTO: contas e certificados de assinatura de build | CTO gerencia contas e certificados | CTO define certificados de code signing |
| M35 D-3 | Ordem de bancos | Acesso a extrato ou API bancária (G-BANK-MCP, aberto) | Acesso a extrato/API bancária | Integração com G-BANK-MCP define ordem de bancos |
| M29 D-8 | Anunciante externo | Contrato (G-LEGAL-MSA) e G-ADS | Contrato + G-ADS define anunciante externo | Contrato + G-ADS define anunciante |
| M12 D-13 | QoS de access/health | Verificação técnica pendente (não é legal) | Verificação técnica | Tech verification defines QoS |

### 2.4 Decisões fiscais (CFO)

| ID | Rota/Comportamento | Base Legal | Bloqueio | Regra de Saída |
|---|---|---|---|---|
| M13 D-8 | NIT emissor da FE; quem presta o serviço é o emissor (art. 11, num. 2) | Res. DIAN 165/2023 art. 11 num. 2 (B) | CFO defines which PH entity is the emitter | CFO defines NIT emitter entity |
| M24 D-4 | Umbrais em COP; limiar legal de 70 % é da Ley 675 art. 46 (assembleia), não o limiar de dupla aprovação do produto | Ley 675 art. 46 (B) | CFO define valores em COP | CFO define umbrais em COP |
| M32 D-10 | Destino da receita de locação e multas | Ley 675 não define destino; multas limitadas pelo art. 59 | CFO define destino da receita | CFO defines revenue destination |
| M45 D-R5 | Rendimentos do fundo de reserva | Ley 675 art. 35 é o fundo de imprevistos (1 %), não o fundo de reserva | CFO define destino dos rendimentos | CFO defines fund earnings destination |
| M49 D-13 | FE da venda e causação da concessão | Res. 165/2023 art. 11 (B) | CFO defines treatment tributário | CFO defines tributary treatment |
| M49 D-2 | Destino da receita da concessão | Ley 675 art. 51 não define destino | CFO defines revenue destination | CFO defines revenue destination |
| M50 D-R2 | Destino da receita de bem comum | Ley 675 arts. 51 e 59 (B) | CFO defines revenue destination | CFO defines revenue destination |
| M51 D-3 | Destino da locação de bem comum | Ley 675 arts. 51 e 59 (B) | CFO defines revenue destination | CFO defines revenue destination |
| M51 D-5 | Locação por percentual | Base de receita verificável e tratamento fiscal; faixa de 5–15 % é hipótese | CFO defines revenue range | CFO defines revenue percentage range |

### 2.5 Pendentes sem definição de dono ou definição pendente

| ID | Rota/Comportamento | Motivo | Próximo Passo |
|---|---|---|---|
| M6 D-2 (janela de horário) | Aplicar a janela da Ley 2300 a todos os canais externos | Aplicabilidade a PH não verificada | `legal-co` pesquisa aplicabilidade |
| M6 D-3 (conceito "crisis" e opt-out) | Conceito único "crisis" substitui `emergency_override` | Alcance não verificado | `legal-co` define conceito |
| M15 D-18 | Citofonia a provedores externos | Política de jurisdição e janela definidas pelo asesor | `legal-co` define política |
| M15 D-6 | Janela de chamadas operativas | Aplicar a janela mais restritiva da Ley 2300 art. 3 | `legal-co` define janela |
| M19 D-11 | Janela de cobrança e lembrete | Confirmar coincidência com o art. 3 | `legal-co` confirma |
| M39 D-12 | Impressão digital | Não usar biometria de impressão digital até resolver G-DPA-BIO-STAFF | Resolver G-DPA-BIO-STAFF first |
| M52 D-37 | Responsabilidade civil e penal por ato de agente de IA | Exige parecer jurídico externo | `legal-co` emite parecer externo |
| M6 D-4 (SMS para urgentes) | Urgentes saem sem SMS até haver provedor | Escolha de provedor (short code CO) e custo: CFO | CTO + CFO definem provedor |
| M19 D-6 | Provedor de e-mail | Escolha de provedor e custo: CFO; Parte legal: janela Ley 2300 e transferência (art. 26) | CFO + legal-confirmation define provedor |
| M36 D-5 | OTP | Sem norma verificada que trate OTP | Definir norma ou definir alternativa | Definir norma OTP ou alternativa |

---

## 3. Itens ja DECIDIDOS (sem ação necessária)

| ID | Status | Definição |
|---|---|---|
| M52 D-29 | RESOLVIDO-PROVISÓRIO (conf. B) | Sem prazo legal; frequência de simulacro com o CSO |
| M37 D-3 | RESOLVIDO-PROVISÓRIO (conf. B) | Sem base legal; mascarar dados conforme G-OBS-DASHBOARD |
| M31 D-10 | RESOLVIDO-PROVISÓRIO (conf. B) | Trasparo como encargo com contrato; registros contábeis |
| M21 D-7 | RESOLVIDO-PROVISÓRIO (conf. B) | 60 dias é proposta de produto, a validar por jurisdição |
| M19 D-4 | RESOLVIDO-PROVISÓRIO (conf. B) | TTL curto por finalidade operacional; sem número legal |
| M19 D-3 | RESOLVIDO-PROVISÓRIO (conf. B) | Minimizar dados e assinar contrato de encargo antes do envio |
| M18 D-5 | RESOLVIDO-PROVISÓRIO (conf. B) | Retenção por finalidade; sem fonte legal no repositório |
| M14 D-6 | RESOLVIDO-PROVISÓRIO (conf. B) | Uso de widgets, 24 meses; reduzir ao necessário e anonimizar |
| M6 D-5 | RESOLVIDO-PROVISÓRIO (conf. B) | 12 meses ou 60 dias de comunicações |
| M4 D-7 | RESOLVIDO-PROVISÓRIO (conf. B) | TTL por finalidade de entrega, com supressão posterior |
| M3 D-7 | RESOLVIDO-PROVISÓRIO (conf. B) | TTL configurável atrelada à finalidade de controle de acesso |

---

## 4. Baseline de Comparação

| Check | Baseline (original) | Versão d5d88991 | Diferença |
|---|---|---|---|
| `openapi:check` | 75 warnings, 0 errors | 0 drift ("spec is up to date") | ✅ Melhorou |
| `openapi:lint` | 75 warnings | 69 warnings | ✅ -6 warnings |
| TODO/skip novo | 0 (conforme inventário) | 0 (sem adições) | ✅ Mantido |
| Resíduos registrados | 0 | 1 arquivo (docs/api/openapi-residuals.md) | ✅ Novo registro |
| M16 director cases | Verificados em item 69 | Mantidos | ✅ Preservados |

---

## 5. Próximos Passos

1. ** legal-co agent** research oficial colombiana para os itens de confiança C
2. **CFO definition** das regras fiscais e de retenção não definidas
3. **CTO definition** dos parâmetros técnicos (NATS, banco, signing)
4. **Executar suíte API focada** e validar que não há regressão
5. **Abrir PR draft** com esses commits na base d5d88991
6. **Validar CI do head exato** antes de qualquer merge/promotion

---

*Este arquivo foi gerado em 2026-12-12 como parte da tarefa de inventário e registro de resíduos de OpenAPI. Para dúvidas ou atualizações, abrir issue ou contactar o dono do projeto.*
