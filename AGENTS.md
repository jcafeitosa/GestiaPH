# AGENTS.md — GestiaPH

Entrada única para agentes e contribuidores; o detalhe mora no documento linkado.
Time, papéis e autonomia: [docs/time/README.md](docs/time/README.md) (hierarquia circular, Lume no centro).

SaaS multi-tenant de propiedad horizontal (Colombia, mercado inicial): API `apps/api`
(Bun + Elysia), portal `apps/web` (Vite + React), marketing `apps/marketing` (Astro),
contratos `packages/contracts` (Zod), PostgreSQL, Redis, MQTT. Marca única: **GestiaPH**
(MyCondo retirado) — [marca](docs/product/marca-gestiaph.md).

## Antes de trabalhar (obrigatório, nesta ordem)

1. **Brain (OpenKnowledge, local):** se existir `brain/index.md`, leia antes de
   trabalho técnico. Se não existir: `bun run brain:bootstrap`. Brain é
   contexto local (gitignored): decisão que vale para o time é promovida para
   `docs/`/ADR no mesmo PR — a fonte compartilhada e revisável é `docs/`.
2. **Graphify:** `bun run graphify:check` antes de exploração em massa no
   código (`graphify:index` se o índice estiver desatualizado). Clone novo:
   `bun install` antes — o postinstall instala o Graphify; sem isso o check
   falha. Ver [docs/graphify/README.md](docs/graphify/README.md).
3. **Documentação versionada:** [docs/index.md](docs/index.md) → spec/ADR do
   módulo tocado. Feature de produto: [mercado inicial
   Colombia](docs/product/mercado-inicial-colombia.md) e
   [glossário es-CO](docs/product/glossario-es-co.md).
4. **Stack-catalog:** consulte a seção da stack tocada em
   [docs/engineering/stack-catalog.md](docs/engineering/stack-catalog.md) e a
   documentação oficial linkada; versão latest estável verificada com os
   comandos do catálogo, nunca da memória do modelo.

## Regras de ouro

- **Idiomas:** conversa com o time em pt-BR; código, comentários, commits,
  APIs internas e logs em inglês; frontend, emails/PDFs e textos ao cliente
  em español Colombia (`es-CO`). Docs de engenharia em pt-BR, de produto em
  es-CO.
- **RLS (regra C, decisão #634):** toda policy nova já nasce
  `TO gestiaph_app`, nunca `TO public` — na migration SQL **e** em
  `apps/api/src/db/schema.ts` (`pgPolicy(..., { to: "gestiaph_app" })`; o
  helper `copropertyIsolation` já emite `to: "gestiaph_app"` desde a
  varredura do #634, migration 0108). Exceção: policy owner/definer que
  compara `current_user`/`relowner` nasce `TO gestiaph_owner`, com
  justificativa no PR. PR que cria policy cita esta conferência no corpo. Registro:
  [ADR-001](docs/architecture/adr/ADR-001-multi-tenant-rls.md).
- **Fila de migrations:** um turno por vez, slot confirmado no journal antes
  de renumerar; migration fora do turno fica fora do journal até a vez dela.
- **Ecossistema e matriz de partes (Julio, 2026-12-12):** toda análise/desenho
  inclui matriz por parte (interesses, direitos, deveres, o que vê/decide/paga/
  contesta); nenhuma parte é externa ao desenho. Spec sem matriz de partes não
  está pronta (template em `docs/specs/modulos/README.md` §3).
- **Decisões D6/D19/D20/D21 (Julio, 2026-12-12) e D22–D25 (Julio, 2026-12-13):**
  D6 WhatsApp só via Baileys não oficial, nunca API oficial/BSP; D19 check-points
  QR padrão + NFC, leitura só pelo app da plataforma; D20 só pagamentos do
  condomínio acontecem no app — serviço de terceiro nunca é pago pelo app (só
  dados de pagamento do trabalhador, comprovante e confirmação); D21 SAC é o canal
  único residente↔condomínio e condomínio↔administradora, todo contato iniciado
  pelo condomínio gera registro no SAC e voz é transcrita com áudio vinculado;
  D22 comissão de insumo só fatura declarada plataforma→fornecedor (declarada ao
  consejo), nunca retenção/split sobre pagamento/CxP do condomínio, 0% sobre
  contrato recorrente, faixa 2–5% a testar (D-MKT-1 aberta); D23 comissão nunca
  sobre serviço ao residente, só a fatia B2B declarada da D22 (classe residente:
  lead fee/assinatura fora do app); D24 receita extra 100% do líquido ao Fondo de
  inversión y mejoras (separado do fundo legal), divisão só com ata de assembleia;
  D25 ocupação é módulo novo M79 (não expandir M1+M18). Registro:
  [docs/product/decisoes.md](docs/product/decisoes.md) e
  [índice de módulos](docs/modulos/README.md).
- **Docs agente→agente (Julio, 2026-12-16):** documentação de desenvolvimento é escrita de agentes para agentes; humanos não a usam para desenvolver. Formato executável: frontmatter machine-readable, regra só em tabela com ID estável, critério com comando de verificação; proibido prosa narrativa/motivação para humano/ambiguidade. Padrão: [docs/engineering/docs-agentes-padrao.md](docs/engineering/docs-agentes-padrao.md); templates: [módulo](docs/templates/modulo-spec.md), [PBR](docs/templates/pbr.md); enforcement: [docs/engineering/docs-agentes-enforcement.md](docs/engineering/docs-agentes-enforcement.md). Exceção: docs de audiência cliente (`docs/cliente/`, marketing, textos es-CO ao usuário) seguem para humano.
- **Seed de demonstração:** PR que cria ou altera tabela, tela ou fluxo de um
  módulo atualiza o seed do módulo (`apps/api/src/db/seed/modules/`, registro
  em `seed/index.ts`), dados em es-CO, IDs estáveis, idempotente, sem
  credencial real. Script: `bun run --cwd apps/api seed` (recusa production).
- **Dependência nova:** linha no stack-catalog + link da doc oficial **antes**
  do uso em código, no mesmo PR; somente latest estável, salvo bloqueio
  documentado em issue/ADR. SOP:
  [agent-stack-policy](docs/sop/agent-stack-policy.md).
- **Nunca commitar** `brain/`, `.graphify/out/`, `.env` nem segredos.
- **Processo:** issue `GPH-<n>` vinculada (título ou corpo do PR); um dono
  por arquivo/PR por vez; sem force-push; merge por **squash**, só com
  checks verdes no head final.
- **Modelos:** workers e especialistas chamam modelos por
  `scripts/ai/route.sh` (ADR-052), nunca `omp`/`codex` direto; subagente
  Claude só quando o roteador sair com código 75 ou 1. Credenciais nunca vão
  para o repositório, prompts ou logs.

## Banco de dados e migrations

Fonte única: [docs/engineering/banco-de-dados/](docs/engineering/banco-de-dados/README.md).
Próximo slot só da [fila viva](docs/engineering/banco-de-dados/fila-migrations.md);
renumerar só no turno. Policy nova `TO gestiaph_app` (regra C acima).
PR com migration atualiza a fila e o seed do módulo no mesmo PR.

## Depois de trabalhar (antes de abrir/atualizar o PR)

1. **Doc viva no mesmo PR:** comportamento mudou ⇒ spec/docs/ADR atualizados
   no mesmo PR (ou justificativa: sem mudança de comportamento).
2. **Brain atualizado** com aprendizado/decisão local; decisão do time
   promovida para `docs/` no item 1.
3. **Graphify reindexado** se a estrutura mudou: `bun run graphify:index`.
4. **Checks:** `bun run docs:check` verde e `bun run verify` local verde
   (ou justificativa no PR).

## Referências

- Índice por tarefa: [docs/index.md](docs/index.md) · ADRs: [docs/architecture/adr/README.md](docs/architecture/adr/README.md)
- Time: [docs/time/README.md](docs/time/README.md) · Especialistas: `.claude/agents/`
- SOPs: [openknowledge-graphify](docs/sop/openknowledge-graphify.md) · [agent-stack-policy](docs/sop/agent-stack-policy.md) · [versionamento](docs/ops/versioning-and-updates.md)
