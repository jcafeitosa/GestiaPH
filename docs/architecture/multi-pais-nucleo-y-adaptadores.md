# Multi-país: núcleo neutro, pacotes de país e adaptadores

Status: **proposta de engenharia** (`pendente CEO`, ver D-J1). Escopo: Colômbia (`CO`), única implementação. Outros países: D-J1, não decidido. Alcance previsto por país e fonte: [cobertura de países](../decisoes/2026-12-18-cobertura-paises.md). **Brasil fora do sistema (D-O1)**: não entra em nenhum adaptador, campo, regra ou spec.

Regra de plataforma (`docs/specs/modulos/README.md`, seção "Jurisdição (multi-país)"): regra legal, fiscal, de prazo, de consentimento e de documento é dado por jurisdição. Este documento define **o que muda no código** para isso e **o que entra só como plugin ou adaptador**.

## 1. Princípio

- **Núcleo neutro**: domínio (tenant, copropiedad, unidades, cartera, PQRS, reservas, operação, eventos, RBAC, auditoría) não conhece país, moeda, banco, provedor fiscal nem formato de documento.
- **Pacote de país** (`country pack`): dados e regras de um país (`CO`, depois `MX`, `PE`…). Versionado, com fonte e dono (asesor local).
- **Adaptadores**: integração com um provedor concreto (banco, PSP, facturación electrónica, validação de documento, WhatsApp BSP). Um adaptador = um provedor = um processo MCP ou módulo com interface de capacidade. Segue ADR-017 (`packages/mcp-adapters/<provider-id>/`).
- Adicionar um país **não** altera o núcleo: adiciona um pacote e os adaptadores dos provedores daquele país.

## 2. Acoplamento atual (evidência)

| # | Acoplamento | Evidência | Classe de mudança |
| --- | --- | --- | --- |
| A-1 | Moeda padrão `COP` no checkout | `apps/api/src/payments/wompi-routes.ts:57` (`?? "COP"`) | Núcleo: moeda vem da copropiedad/pacote |
| A-2 | Campo `amountCop` em tipo de domínio | `apps/api/src/modules/domain/dev-fixtures.ts:9` (fixture) | Núcleo: `amount` + `currency` |
| A-3 | URLs do Wompi fixas em `wompi.co` | `apps/api/src/wompi/config.ts:14-15` | Adaptador Wompi: config sai do núcleo |
| A-4 | Assinatura de integridade e checksum do formato Wompi | `apps/api/src/wompi/integrity.ts:11`; `apps/api/src/wompi/webhook.ts` | Adaptador Wompi |
| A-5 | Rotas `/v1/payments/wompi/*` e `/v1/webhooks/wompi` registradas diretamente | `apps/api/src/app.ts:179-186` | Núcleo expõe `/v1/payments/*` genérico; rota por provedor vira adaptador |
| A-6 | Área `"DIAN"` em enum de domínio | `apps/api/src/modules/domain/dev-fixtures.ts:37`, `:186` (fixture) | Pacote fiscal: áreas são dado por país |
| A-7 | Agent card descreve "Colombia" e tag `colombia` | `apps/api/src/integrations/agents/agent-card.ts:17`, `:61` | Pacote de país (copy e metadados) |
| A-8 | Palavras-chave de roteamento em espanhol colombiano | `apps/api/src/modules/operations/routing.ts:33` | Pacote de locale (lista por idioma/país) |
| A-9 | Catálogo de textos com único locale `es-CO` | `apps/web/src/locales/es-CO.ts`; usado em `apps/web/src/App.tsx:11` | Núcleo de i18n + pacote de locale |
| A-10 | Fuso `America/Bogota` só em documentação | `docs/specs/modulos/*.md` (NFR); sem constante no código | Pacote de país (`timezone`); coluna por copropiedad |
| A-11 | Regras legais (Ley 675, Ley 2300, Ley 1581, retenções) só em specs | `docs/specs/modulos/M8-cartera.md`, M3, M6 | Tabela `jurisdiction_rule` por país |
| A-12 | Documento de identidade (CC, NIT) não existe no código | busca sem resultado em `apps/api/src` | Adaptador/validador de documento por país |

Pontos já neutros (não mudam): timestamps com `withTimezone` (`apps/api/src/db/schema.ts:16`, `:37`); tenant por `management_company_id` e `coproperty_id` (`apps/api/src/db/schema.ts:29`, `:33`); RBAC sem país (`apps/api/src/auth/roles.ts`).

## 3. Mudanças no núcleo (obrigatórias antes do 2º país)

1. **Moeda e valores**: `amount` em menor unidade (`bigint`) + `currency` ISO 4217 por transação e por cartera. Remover default `COP` (A-1, A-2).
2. **Interface de provedor de pagamento** `PaymentProvider` (criar cobrança, consultar, webhook, verificar assinatura, config do merchant). Wompi vira o primeiro adaptador. Rotas genéricas `/v1/payments/*` e `/v1/webhooks/:provider` (A-3 a A-5). O webhook sempre persiste antes de responder (já exigido em M9, D-3).
3. **Interface de facturación electrónica** `FiscalDocumentProvider` (emitir, anular, estado, recibir). Áreas fiscais são dado do pacote (A-6).
4. **Interface de validação de documento** `DocumentIdentityValidator` (tipo, formato, dígito de verificação). Pacote define tipos aceitos.
5. **Pacote de país** tabela `country_pack` (código, moeda padrão, fuso padrão, locale, tipos de documento, provedores ativos, versão do conjunto de regras, status). Copropiedad referencia `country_code` (já prescrito na spec README, seção 5).
6. **Regras legais como dado**: `jurisdiction_rule` (`country_code`, `rule_key`, `value`, `source`, `version`, `valid_from`). Código lê regra, não constante (A-11). Já proposta em M6.
7. **Calendário de festivos e franjas horárias** por país (fonte: pacote). Franjas de Ley 2300 entram só como dado `CO`, `[PENDENTE-ASESOR]`.
8. **Locale e textos**: catálogo de textos por locale (`es-CO` como padrão de produto; outros locales `es-*` futuros). Palavras-chave de roteamento (A-8) passam a ser dado por locale.
9. **Copy e metadados** (agent card, marketing): vêm do pacote de país (A-7). Marketing segue restrito a `docs/product/copy-marketing-interino-es-co.md`.
10. **Residência de dados**: configuração por país de região de armazenamento e de provedores que recebem dados pessoais. Transferência internacional: `[PENDENTE-ASESOR]` por país.

## 4. Pacote de país (contrato)

Cada `country pack` declara, sem código de país dentro do núcleo:

| Campo | Exemplo `CO` | Obrigatório |
| --- | --- | --- |
| `country_code` | `CO` | sim |
| `status` | `ativo` / `planejado` / `bloqueado` | sim |
| `currency` | `COP` | sim |
| `timezone` | `America/Bogota` | sim |
| `locale` | `es-CO` | sim |
| `document_types` | `CC`, `NIT`, `CE`… | sim |
| `payment_providers` | `wompi` | sim |
| `fiscal_provider` | a definir por asesor/CTO (DIAN PT) | sim |
| `bank_adapters` | lista ADR-017 (Bancolombia, Davivienda, Banco de Bogotá) | não |
| `rule_set_version` | versão de `jurisdiction_rule` | sim |
| `data_protection_authority` | nome e fonte | sim |
| `asesor_legal` | dono humano por país | sim |

Um país só vira `ativo` com: pacote completo, conjunto de regras com fonte, asesor designado, adaptadores de pagamento e fiscal homologados e suíte de contrato do pacote verde.

## 5. Catálogo de adaptadores por capacidade

Nomes de provedores por país são **exemplos a validar** com asesor e CTO; não são decisões.

| Capacidade | Interface | Exemplos de adaptadores (validar) | Escreve dinheiro? |
| --- | --- | --- | --- |
| Pagamentos | `PaymentProvider` | Wompi (CO) | sim (cobrança) |
| Extrato bancário / conciliação | `BankStatementProvider` | ADR-017: Bancolombia, Davivienda, Banco de Bogotá (CO) | não (leitura por padrão, ADR-017) |
| Facturación electrónica | `FiscalDocumentProvider` | proveedor tecnológico habilitado por país (CO: DIAN) | não |
| Validação de documento | `DocumentIdentityValidator` | CC/NIT/CE (CO) | não |
| Mensageria (WhatsApp/SMS) | `MessageChannelProvider` | BSP por país; SMS por país | não |
| Calendário | `HolidayCalendarSource` | fonte oficial por país | não |
| Regras legais | `jurisdiction_rule` (dado) | Ley 675, Ley 2300, Ley 1581 (CO) | não |
| Proteção de dados | dado do pacote + DPA | autoridade por país | não |

Regra de adaptador: **provedor fiscal e de pagamento** só entram com homologação do provedor, contrato de dados e suíte de contrato. **Escrita** em banco (pagamento) exige ADR própria (ADR-017 §2).

## 6. Como adicionar um país (sem tocar o núcleo)

1. Criar `country_pack` com status `planejado`.
2. Asesor local entrega fontes de regra; carregar `jurisdiction_rule` com versão.
3. Implementar adaptadores de pagamento, fiscal e documento do país em `packages/mcp-adapters/<provider-id>/` ou módulo de interface, sem alterar interfaces do núcleo.
4. Rodar a suíte de contrato do pacote (ver §7).
5. Ativar `status = ativo` por copropiedad piloto, com decisão CEO.

Se o passo 3 exigir mudar o núcleo, a interface está errada: abrir ADR antes de alterar o núcleo.

## 7. Suíte de contrato (por capacidade e por país)

- Para cada interface, teste de contrato reutilizável: moeda com decimal correto, assinatura válida e inválida, webhook idempotente, documento válido e inválido, fuso e festivo.
- Teste de isolamento: nenhuma chamada a provedor de país X com dado de copropiedad do país Y.
- Teste de guarda Brasil (D-O1): `country_code = 'BR'` não pode ser criado. Mecanismo de rejeição na criação ou ausência de pacote: D-J3 (`pendente CEO`).

## 8. Debate de equipe (simulação, não decisão do CEO)

| Papel | Posição | Condição |
| --- | --- | --- |
| CEO | Decide o modelo pacote + adaptador e a ordem de países | D-J1, D-J2 |
| CTO | Interfaces de capacidade no núcleo; adaptadores em processo MCP (ADR-017) | Suíte de contrato obrigatória |
| SD | Pacote de país é agregado próprio, sem FK para regra de negócio | Sem `if (country)` |
| SA | Webhook por provedor, rota genérica; isolamento de credencial por copropiedad | Vault por tenant (ADR-017 §2) |
| DP | Strategy por capacidade; Registry de adaptadores | Não duplicar regra de país |
| CPO | Produto por país com copy e prazos do pacote | Copy de marketing restrito |
| CFO | Moeda e arredondamento por país; fiscal sempre por provedor habilitado | D-J4 |
| COO | Operação por país exige suporte e fuso | Plano de suporte por país |
| CMO | Copy e nomes de marca por país sob marca única GestiaPH | Aprovação local |
| CHRO | Sem impacto direto; equipe local por país é decisão de contratação | Nenhuma |
| CCO | Contratos com provedores por país | Custo de adaptador por país |
| CCS | Idioma de suporte e roteamento de palavras-chave por locale | Lista por locale |
| CSO | Residência de dados e credenciais por país; sem credencial em repo | D-J5 |
| Legal | Regras por país só com asesor local; nenhuma regra sem fonte | `[PENDENTE-ASESOR]` por país |
| Crítico | Risco de "if país" espalhado e de vazamento entre países | Guarda de Brasil e teste de isolamento (§7) |

## 9. Decisões pendentes

| ID | Decisão | Dono | Estado |
| --- | --- | --- | --- |
| D-J1 | Adotar modelo núcleo + pacote de país + adaptadores por capacidade (abrir ADR-022) | CEO | `pendente CEO` |
| D-J2 | Ordem de países após CO (ex.: MX, PE, CL, AR, EC). Brasil fora do sistema (D-O1) | CEO | `pendente CEO` |
| D-J3 | Brasil fora do sistema (D-O1). Mecanismo: guarda na criação de copropiedad (rejeitar `BR`) ou só ausência de pacote | CEO | `pendente CEO` (escopo fechado por D-O1; só o mecanismo fica pendente) |
| D-J4 | Arredondamento e moeda multi-moeda por copropiedad (um país, uma moeda?) | CFO + asesor | `pendente CEO` + asesor |
| D-J5 | Região de dados e transferência internacional por país | Asesor por país + CSO | `[PENDENTE-ASESOR]` |
| D-J6 | Adaptadores bancários: MCP oficial do provedor ou adapter GestiaPH (ADR-017 §1) | CTO | `pendente CEO` |

## 10. Próximos passos (docs-only nesta fase)

1. Abrir ADR-022 com D-J1 (status `proposta`).
2. Atualizar specs de módulo com `country_code` e pacote (já feito em M3, M4, M6, M7, M9; pendente em M8 e demais).
3. Inventário de acoplamentos A-1…A-12 como backlog técnico, sem código nesta fase (ação de implementação exige mandato CEO).
