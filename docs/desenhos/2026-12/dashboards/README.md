# GestiaPH — Desenho de dashboards por papel (relatório-mestre, 2026-12-12)

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/dashboards/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** pagamento protegido/comissão a profissional classe residente supersedidos pela D20 (só dados de pagamento, comprovante e confirmação; residente paga fora); contato residente↔condomínio e condomínio↔administradora só via SAC (D21) — conversa com profissional classe residente fica na plataforma, fora do SAC do condomínio.


**Coordenação:** Lume (centro do círculo). **Times (C assina):** Arquiteto (plataforma), System Designer+FDE (administradora/condomínio), FDE (residentes/profissionais), Segurança+Banco de Dados (papéis/permissões/modelo), Design Patterns+Integrações/API (estado atual/padrões/contratos). Material local pronto para publicar; nenhum PR aberto (não colide com organização/PRs).

**Specs por dashboard:** [plataforma](dashboard-plataforma.md) · [administradora+condomínio](dashboard-administradora-condominio.md) · [residentes+profissionais](dashboard-residentes-profissionais.md) · [papéis/permissões/modelo](papeis-permissoes-modelo.md) · [estado atual/padrões/contratos](estado-atual-padroes-contratos.md)

## Barra de progresso (números crus)

```
Dashboards desenhados   ██████████ 7/7 contextos (plataforma, administradora, condomínio, consejo/governo, residente, profissional-condomínio, profissional-residente)
Telas v1 vendável       █████░░░░░ 43/97 rotas (≈44%) · ≈36 com backend real
Plataforma              █░░░░░░░░░ 2/24 telas alvo (2/12 no recorte v1) · backend ~28 rotas sem UI
Administradora L1       ░░░░░░░░░░ 0/12
Condomínio L2           ███████░░░ 23/34 (68%)
Contador multi          ░░░░░░░░░░ 0/6
Residente               █░░░░░░░░░ ~10% do desenho (5 nav, 2 escritas, 0 pagar/visitas/asamblea)
Profissional cond. (A)  ███░░░░░░░ ~30% (licitação M43 pronta; conta/contrato/pagamento não)
Profissional resid. (B) █░░░░░░░░░ ~10% (contrato+cliente M27; backend 0)
Matriz papel×módulo     ██████████ 74/74 módulos · 34 papéis (18 atuais + 16 novos)
```

## Tese central

O GestiaPH tem **um dashboard de condomínio razoável e quase nada ao redor dele**: quem compra/implanta (administradora) não tem dashboard (0/12 — o papel `director` cai nas telas de um único condomínio), quem opera o SaaS tem backend L0 testado sem UI (2/24 telas), residente não consegue pagar a cuota nem registrar visita, e profissional não tem conta em nenhuma das duas classes. O desenho alvo é **um shell, sete contextos** (plataforma, administradora, condomínio, governo/consejo, residente, profissional-condomínio, profissional-residente) com troca de contexto escopo+papel auditada, BFF tipado por shell e notificações M74 como espinha dorsal.

## Hierarquia e papéis

Plataforma → administradora (**vínculo**, não pai) → condomínio (tenant de isolamento RLS) → unidades/residentes; profissionais transversais em duas classes. Catálogo de 34 papéis/sub-papéis e matriz papel × 74 módulos em [papéis/permissões/modelo](papeis-permissoes-modelo.md). Regras que mandam: nenhuma consulta da administradora cruza `coproperty_id` por baixo do RLS (agregados via views KPI estreitas + drill-down com troca de contexto); operador lê tenant só via support session/break-glass auditado, nunca dinheiro individual; **impersonation proibida** (act-as leitura no lugar).

## Profissionais: as duas classes

- **Classe condomínio (A/C):** jurídico, contábil, técnico e vigilância da copropiedad. Contrata e paga o condomínio (CxP, sem comissão da plataforma); licitação M43 já existe e vira a via de entrada; verificação com tarjeta profesional/RUT/pólizas/PILA e validade.
- **Classe residente (B/R):** liberal pessoal, serviços do lar e cuidado. Contrata o residente e paga **fora do app** (D20: sem Wompi/retenção/comissão transacional; só dados de pagamento + comprovante + confirmação; monetização lead fee/assinatura); reputação e disputa desenhadas.
- **Mesmo profissional nas duas classes: sim** — identidade única, perfis e engagements separados, contexto ativo explícito, dados que não atravessam e bloqueio de conflito de interesse. Classe residente **nunca** é membership do condomínio: engagement com a unidade, sem GUC de copropiedad — é a fronteira de isolamento mais crítica do desenho.

## Confronto com o estado atual

44 rotas registradas (37 app + 7 públicas); ≈36 telas reais, 4 mock (agentes 100% mock), 4 shell/null/501. ~17/74 módulos têm alguma tela; M17 encuestas tem backend completo e zero UI (desbloqueio mais barato). Divergência de premissa registrada: os shells de soporte/cumplimiento/observabilidad/marketplace/sistema **não existem no clone auditado** — plataforma tem 2 telas reais e ~28 rotas `/v1/platform/*` testadas sem UI (11 telas são só "API pronta, falta tela", zero migration). Duplicações: 3 componentes de KPI, ECharts+Recharts, SectionTabs paralelas ao registry, strings fora de locales.

**P0 transversais:** `supervisor_seguridad` não cabe no check SQL de memberships (ninguém pode ter o papel em produção) e falta em `COPROPERTY_ROLE_IDS` (quebra parse de sessão); residente/consejo dependem do vínculo de gestão — traspaso da administradora derruba o condomínio e autogestão é irrepresentável; sem isolamento por papel/unidade no banco (policy só por copropiedad); helper RLS ainda gera `TO public` (156/160 fora da regra C); operação L0 por SQL; importação só CSV (`.xlsx` de Siigo reprova no primeiro piloto); seed demo sem director/consejo/profissional.

## Ordem de construção recomendada

1. Higiene sem migration (role ids, tela M17, KPI único, locales) + fila #514 → #659 → #634.
2. Fundação de papéis: check de papéis, desacoplar residente da gestão, modelo de vínculos (antes de qualquer dashboard novo).
3. Dashboard plataforma sobre backend pronto (11 telas sem migration) + BFF por shell.
4. Núcleo M74 notificações (WhatsApp via Baileys não oficial — D6, opt-in; push/PWA) + registro SAC de toda saída (D21).
5. Condomínio operável: M3/M4 portería → M5 PQRS → M8→M9→M13 dinheiro; residente pagar/visitas/asamblea.
6. Administradora L1 em duas ondas (operativa já, financeira depois do dinheiro).
7. Profissionais: conta+engagement classe condomínio reusando M43 → vitrine/contratação classe residente com pagamento fora do app (D20).
8. Motor de dashboard M14 (layout/grants) por último; PWA antes de app nativo.

## Decisões só do Julio (recomendação nas specs)

Modelo de planos/preço e tela comercial da plataforma; papel ops e break-glass de escrita; administradora no piloto (sim, mínimo, 3–10 conjuntos) e agregado L1 por padrão (Ley 1581); export Siigo antes do livro interno; comissão do marketplace classe residente (supersedida pela D20 — lead fee/assinatura); verificação manual assistida; sem exclusividade de profissional; garantia limitada em disputa; PWA agora vs nativo; WhatsApp oficial no piloto (decidido contra — D6 Baileys); SAC canal único (D21); papel abogado com centro jurídico P2; BFF antes do motor M14; rotas es-CO.


## Anexos publicados

- [dashboard-administradora-condominio.md](dashboard-administradora-condominio.md)
- [dashboard-plataforma.md](dashboard-plataforma.md)
- [dashboard-residentes-profissionais.md](dashboard-residentes-profissionais.md)
- [estado-atual-padroes-contratos.md](estado-atual-padroes-contratos.md)
- [papeis-permissoes-modelo.md](papeis-permissoes-modelo.md)
