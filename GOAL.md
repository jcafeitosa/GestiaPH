# Goal: Desenho Completo do Projeto GestiaPH

## Objetivo
Desenhar todo o projeto GestiaPH desde o brainstorm até a especificação técnica completa, incluindo:
1. Brainstorm e análise de negócio (especialista PH)
2. Planejamento e arquitetura do sistema
3. Documentação de módulos (todos os M1-M79)
4. Recursos e integrações
5. Especificações técnicas (APIs, BD, eventos)
6. Tasks no dash taskboard
7. Preparação do time de agentes para desenvolvimento

## Entregáveis Concretos

### Fase 1: Brainstorm e Análise de Negócio (Especialista PH)
- [ ] Mapear todas as partes (interesses, direitos, deveres)
- [ ] Preencher matriz de partes por ator (residentes, administradora, conselho, cooperados)
- [ ] Identificar regras de negócio com fonte jurídica (Ley 675, DIAN, Ley 1581)
- [ ] Levantar lacunas entre processo real e spec
- [ ] Definir escopo inicial do módulo M1 (acesso e roles)

### Fase 2: Planejamento e Arquitetura do Sistema
- [ ] Desenhar arquitetura multi-tenant com RLS (policy `TO gestiaph_app`)
- [ ] Definir modelo de dados completo (todas as tabelas)
- [ ] Desenhar fluxos de MQTT com ACL por tenant
- [ ] Definir padrões de API (Elysia + Zod schemas)
- [ ] Definir padrão de migrations (fila, numeration)
- [ ] Desenhar árvore de decisões Mermaid para cada módulo

### Fase 3: Documentação de Módulos (Todos M1-M79)
- [ ] Para cada módulo: escopo, atores, modelo de dados, API, eventos, testes, backlog
- [ ] Usar template padrão: docs/templates/modulo-spec.md
- [ ] Preencher matrix de partes em todos os módulos
- [ ] Definir IDs estáveis, dados em es-CO
- [ ] Criar seed idempotente para cada módulo
- [ ] Documentar decisões D6-D25 já conhecidas

### Fase 4: Recursos e Integrações
- [ ] Definir integrações MQTT (TLS 8883, ACL por tenant)
- [ ] Definir pagamentos (apenas condomínio no app, terceiro nunca paga)
- [ ] Definir comissão de insumo (declared B2D, 0% sobre contrato recorrente)
- [ ] Definir receita extra (100% líquido ao Fondo inversión)
- [ ] Definir ocupação (módulo M79, não expandir M1+M18)
- [ ] Definhar comunicação SAC (único canal residente↔condomínio)

### Fase 5: Specs Técnicas e Tasks
- [ ] Criar specs técnicas completas para todos módulos
- [ ] Definir T-<n> tests para cada RN
- [ ] Criar árvores de decisão completas em Mermaid
- [ ] Definir coverage mínimo 80% por módulo
- [ ] Criar tasks no dash taskboard para cada módulo
- [ ] Definir responsáveis por cada subtarefa
- [ ] Criar checklist de 50 Regras de Ouro validadas

### Fase 6: Preparação do Time de Agentes
- [ ] Designar papéis (dev, reviewer, QA, documentador)
- [ ] Garantir subtarefas bem definidas (até 6 por task)
- [ ] Criar árvore de decisão Mermaid para workflows CRUD
- [ ] Definir padrões de estilo, validação e segurança
- [ ] Garantir bibliotecas atualizadas e docs inline
- [ ] Preparar ambiente: bun, graphify, graphify:check

## Critérios de Conclusão

O objetivo será considerado completo quando:

1. [ ] Brainstorm realizado com matriz de partes preenchida
2. [ ] Arquitetura multi-tenant desenhada com RLS policies
3. [ ] Todos os módulos M1-M79 têm spec documentada
4. [ ] Matrix de partes preenchida em todos os módulos
5. [ ] Decisões D6-D25 validadas e registradas
6. [ ] Specs técnicas têm T-<n> tests definidos
7. [ ] Trees de decisão Mermaid completas para CRUDs
8. [ ] Tasks no dashboard atribuídos com responsáveis
9. [ ] Checklist 50 Regras de Ouro validado
10. [ ] Time de agentes preparado com roles claros

## Evidence de Conclusão
- `brain/index.md` atualizado com contexto local
- `docs/product/decisoes.md` com decisões D6-D25
- `docs/specs/modulos/M*/spec.md` para cada módulo
- `docs/specs/modulos/README.md` com status de todos módulos
- `dashi-taskboard/` com tasks atribuídas
- `brain/` com contexto OpenKnowledge (gitignorado)
- Checklist de regras de ouro validado

## Próximos Passos
1. Iniciar Fase 1: Brainstorm com especialista PH
2. Criar time de agentes especialistas (designar roles)
3. Executar cada fase sequencialmente
4. Validar entregas antes de avançar
5. Reindexar graphify após alterações de estrutura

## Agentes Especialistas Necessários
- **spec-writer-tecnico**: Escrever specs técnicas de módulos
- **product-manager**: Transformar ideia em PRD com escopo completo
- **analista-negocio-ph-co**: Mapear processos reais de administradora/condomínio
- **system-designer**: Desenhar fronteiras de sistema e serviços
- **design-patterns**: Revisar código e desenho quanto a padrões
- **qa-engineer**: Validar módulos antes do merge
- **qa-spec**: Revisar se specs estão completas e testáveis
- **security-rls**: Especialista em segurança multi-tenant RLS
- **architect**: Desenhar fronteiras de sistema e contratos API
- **design-system**: Guardião de tokens e temas
- **ux-writer-es-co**: Redator UX em español Colombia
- **ux-shadcn**: Especialista UI React + Vite
- **doc-updater**: Documentação e codemap specialist

---

## Formato de Documentação

### Padrão Executável (docs/engineering/docs-agentes-padrao.md)
- Frontmatter machine-readable
- Regras só em tabela com ID estável
- Critério com comando de verificação
- Proibido prosa narrativa/motivação para humano

### Template de Módulo (docs/templates/modulo-spec.md)
- Escopo, bloqueios, atores
- Modelo de dados, API, eventos
- Tests, backlog
- Matrix de partes §3

Template de PBR (docs/templates/pbr.md)

### Enforcement (docs/engineering/docs-agentes-enforcement.md)

---

## Estrutura de Pastas Esperada

```
docs/
  product/
    decisoes.md          # D6-D25 já registradas
    mercado-inicial-colombia.md
    glossario-es-co.md
  specs/
    modulos/
      M1-spec.md         # Template completo
      M2-spec.md
      ...
      M79-spec.md
      README.md          # Status de todos módulos
    modulos/
  architecture/
    adr/
      ADR-001-multi-tenant-rls.md
      ...               # Todas ADRs
    overview.md         # Arquitetura geral
  templates/
    modulo-spec.md
    pbr.md
  engineering/
    docs-agentes-padrao.md
    docs-agentes-enforcement.md
    stack-catalog.md
    graphify/
      out/
        graph.json
brain/
  index.md               # OpenKnowledge local (gitignorado)
  fase-atual.md          # Status do desenho
dashi-taskboard/
  tasks/
    M1-task.json
    M2-task.json
    ...
    M79-task.json
  workflows/
    mermaid-diagrams/
```

---

## Agentes a Convidar (subagent types disponíveis)

Para executar este goal, os seguintes subagents podem ser usados:

### Análise e Planejamento
- `product-manager`: Transformar ideia em PRD
- `analista-negocio-ph-co`: Mapear processos PH reais
- `system-designer`: Desenhar arquitetura de sistema
- ` architect`: Decisões de arquitetura e scalability
- `design-patterns`: Revisar padrões de código

### Específicação e QA
- `spec-writer-tecnico`: Escrever specs técnicas
- `qa-spec`: Revisar specs completas e testáveis
- `qa-engineer`: Validar módulos com coverage 80%+
- `design-system`: Guardião de tokens e temas

### UI/UX
- `ux-shadcn`: Telas React + Vite com shadcn
- `ux-writer-es-co`: Microcopy e CTAs em español Colombia

### Documentação
- `doc-updater`: Atualizar codemaps e docs
- `docs-lookup`: Docs/API setup questions via Context7

### Segurança
- `security-rls`: RLS com FORCE, grants, ACL/TLS

---

## Progresso Visível

Se TodoWrite disponível e próximo work meaningfully multi-step:
- Usar para mostrar plano conciso atrelado ao objetivo real
- Manter plano atualizado conforme steps completam ou next action muda
- Pular planning overhead para progresso trivial um passo
- Não tratar plan update como substitute para fazer o work

---

## Fidelidade

- Otimizar cada turn para movement toward requested end state
- Não substituir solution mais segura/menor apenas mais provável para passar tests
- Tratar alignment como movement toward requested end state
- An edit alinhado só se ele faz o estado final requests mais true

---

## Auditoria de Conclusão

Before marking complete:
- Derive requisitos concretos do objective e files referenciados
- Preserve original scope; não redefina success around work que já existe
- Para cada requisito, item nomeado, artefato, comando, test, gate, invariant, deliverable:
  - Identificar evidence autoritativa que provaria conclusão
  - Inspecionar sources: files, command output, test results, PR state, rendered artifacts, runtime behavior
- Match verification scope to requirement's scope; não usar check narrow para apoiar claim broad
- Treat tests, manifests, verifiers, green checks, search results como evidence APENAS após confirmarem cobertura do requisito relevante
- Treat uncertain or indirect evidence como not achieved; gather stronger evidence ou continuar work
- The audit must prove completion, not merely fail to find obvious remaining work

Only mark goal achieved quando current evidence proves every requirement tem sido satisfeito e nenhum work required permanece. Se evidence incompleto, mantiver working em vez de marcar complete.

Do not rely on intent, partial progress, memory of earlier work, ou plausível final answer como proof. Marcar goal complete é claim que full objective finished e pode withstand scrutiny requirement-by-requirement. Only mark achieved quando evidence proves every requirement satisfied e nenhum required work remains.

Do not call UpdateGoal a menos que goal esteja complete ou user pausou goal e quer retomar. Do not mark goal complete meramente porque parando work.