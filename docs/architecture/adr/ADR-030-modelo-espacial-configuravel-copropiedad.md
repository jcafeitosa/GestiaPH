---
title: ADR-030 — Modelo espacial configurável por copropiedad (árbol de nós, tipos de unidad, sets de coeficientes e módulos por sector)
status: accepted
decision_date: 2026-12-10
decided_by: CEO (coordenador), por delegação de Julio Cezar. Revogável por Julio.
locale: pt-BR
---

# ADR-030: Modelo espacial configurável por copropiedad

## Contexto

- O modelo atual assume uma copropiedad residencial de um nível: `coproperties` → `unit` (com `unit_type` em 4 valores e `floor` inteiro). Não há torre, bloque, manzana, etapa, sector, federação nem set de coeficientes além de um por copropiedad. Ver `apps/api/src/db/schema.ts` e `apps/api/src/modules/directorio/onboarding.ts:18`.
- Os tipos reais em Colombia (torre única, conjunto de casas, multi-torre, campestre, por etapas, uso mixto, centro comercial, oficinas, parque industrial, club, federación, parqueadero, UIC, turístico) não cabem nesse modelo. Análise completa em [M67](../../specs/propostas/M67-tipologias-copropiedad-modelo-flexivel.md).
- Restrições: isolamento por tenant (RLS por `coproperty_id`, ADR-001) é inegociável; coeficientes publicados são imutáveis (RN-3, migração 0007); Ley 675/2001 regula coeficientes, asamblea y consejo; NIIF por grupo ainda aberta (M13 Q-8).

## Decisão (accepted)

1. **Árvore de nós espaciais.** Tabela `space_node` com `coproperty_id`, `parent_id`, `kind`, `code`, `name`, `sort`. Profundidade máxima 6. Consulta por subárvore com ruta materializada. `unit.node_id` aponta para o nó que contém a unidad (piso, lote, nivel). `unit.floor` vira campo derivado e é mantido por compatibilidade durante a migração.
2. **Catálogo de tipos de unidad.** Tabela `unit_kind` com código estável em inglês, etiqueta en español (Colombia) e `domain`. Valores semilla: `apartamento`, `casa`, `lote`, `local`, `local_ancla`, `oficina`, `bodega`, `parqueadero`, `deposito`, `parcela`, `habitacion_turistica`, `apartamento_turistico`. A migração mapeia `unit_type` atual para `unit_kind` sem perda (G-DATA).
3. **Sectores.** Tabela `sector` (`kind`: residencial, comercial, oficinas, industrial, club, parqueadero, general). Um sector tem nós associados, um set de coeficientes próprio opcional, uma asamblea sectorial quando o reglamento a prevê, e representación no consejo.
4. **Sets de coeficientes.** Tabela `coefficient_set` com `basis` (`area_privada`, `modulo_contribucion`, `manual`) e `scope` (`general`, `sector`, `etapa`). `coefficient_version` passa a pertencer a um set. Mantém a imutabilidade do RN-3. A soma de cada set debe ser exacta a 100%, con tolerancia de ±0.0001 por set (decisión CEO 2026-12-10, `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`).
5. **Federación como relação entre tenants.** Uma copropiedad hija é um tenant independente. A relação `federation_link` declara o escopo de dados compartilhado (agregados em leitura). Nunca há linhas de dois tenants sob o mesmo `coproperty_id`. Isso preserva o RLS e o teste cross-tenant (G-TENANT).
6. **Módulos configuráveis.** Tabela `coproperty_module_config` (`module_key`, `sector_id` opcional, `enabled`, `params` jsonb). Plantillas por tipología (T1 a T14) definem o default no onboarding. Portería e intercom (M3, M65) ganham `gate` e `node_id`, permitindo multi-portería e intercom por torre.
7. **Régimen legal por copropiedad.** Campo `coproperty.legal_regime` (`ph_ley_675`, `uic`, `otro`). `jurisdiction_rule` ganha override por copropiedad com fonte citada. Default: `ph_ley_675`.
8. **Config wizard.** O fluxo de onboarding (referenciado como M62, sem arquivo próprio) é o wizard definido na seção 3.7 da M67: tipologia, jerarquia, unidades, coeficientes, sectores, módulos, validação, publicação. Cada passo grava rascunho; a publicação cria versões imutáveis e registra `event_store` (ADR-024). UI em shadcn dashboard-01, es-CO, tema dark/light/system.
9. **Migrações.** Esta ADR não cria migração. Cada slice pega o próximo número livre com campo `when` estritamente crescente e roda `bun run db:check-journal`.

## Alternativas consideradas

- **Manter `unit` plano e colocar a hierarquia em texto livre (`block`, `tower` como strings):** descartado. Impede consultas por subárvore, validação de integridade e permissões por nó.
- **Um schema por tipología:** descartado. Multiplica migrações e código, e quebra o modelo único de RLS.
- **Federação com dados compartilhados sob o mesmo tenant:** descartado. Viola o isolamento inegociável.
- **Tipos de unidad como enum fixo no banco:** descartado. Cada novo tipo exigiria migração; catálogo com código estável permite extensão controlada.

## Consequências

- Positivas: cobre os 14 tipos do catálogo com o mesmo núcleo; coeficientes por sector e por etapa sem bifurcar código; wizard único para qualquer tipología.
- Negativas: refatoração de `unit`, de `coefficient_version` e de `visitor_log` com migrações de dados; mais superfície para testes de RLS; o wizard é um item grande.
- Riscos: complexidade antes de ter clientes reais. Mitigação: S1 entrega somente T1, T2 e T3 (ver M67 seção 5).

## Gates

- **G-TENANT:** todas as tabelas novas com `coproperty_id` e FORCE RLS; teste cross-tenant para `space_node`, `sector`, `coefficient_set`, `coproperty_module_config` e `federation_link`.
- **G-DATA:** migração de `unit_type` → `unit_kind` com contagem antes e depois, idempotente, com reversão documentada.
- **G-COEF:** soma por set validada; imutabilidade preservada; teste de publicação.
- **G-LEGAL:** cada regra legal citada com fonte oficial e marcada `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- **G-UX:** wizard em shadcn dashboard-01, es-CO, dark/light/system.
- **G-DEBATE:** debate de 15 papéis antes de `pronto`.

## Legal (provisório)

- Consejo obligatorio con más de 30 unidades (art. 53) y revisor fiscal en PH comercial y de uso mixto (art. 56): decisión del CEO 2026-12-10, `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`, revocable por Julio.

- Coeficientes por área e cálculo: Ley 675/2001, arts. 25 a 26. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Texto oficial: https://www.cancilleria.gov.co/sites/default/files/Normograma/docs/pdf/ley_0675_2001.pdf
- Uso mixto y módulos de contribución: arts. 27 y 31 (numeração a confirmar). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- NIIF por grupo: marco Decreto 2420/2015 y modificaciones; a confirmar con CTCP. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- UIC (no PH): régimen propio; artículos a confirmar. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.

## Não decidido

- Confirmación literal de los umbrales de consejo (> 30 unidades, art. 53) y revisor fiscal (art. 56) en el texto oficial.
- Modelo exato de asamblea sectorial (representación y quórum).
- Tabela de ruta materializada (`ltree` ou `path` simples).

## Referências

- [M67 Tipologias de copropiedad](../../specs/propostas/M67-tipologias-copropiedad-modelo-flexivel.md)
- [ADR-001 Multi-tenant RLS](ADR-001-multi-tenant-rls.md)
- [ADR-024 Event store](ADR-024-event-store-postgres.md)
- [ADR-028 LiveKit](ADR-028-livekit-comunicacion-tiempo-real.md)
- [Copropiedad mixta y centro comercial (GAP-16)](../../product/modulo-copropiedad-mixta-centro-comercial.md)
