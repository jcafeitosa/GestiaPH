# GestiaPH — Avaliação e pontuação de colaboradores (1000 pontos)

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/pontuacao/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D21:** avaliação, contestação e comunicação ao colaborador/condomínio com registro no SAC quando for contato residente↔condomínio ou condomínio↔administradora; pontuação nunca gera sanção automática.


> **AUDITORIA-C (2026-12-12):** DIVERGÊNCIA NÃO RESOLVIDA de teto/faixas da pontuação: anexo 02/relatório/faltas/autonomia usam teto 1050/piso 0 (Excelente ≥1020); spec 03/backlog usam techo 1200/piso 400 (Destacado ≥1050, simulação 1177/1024/965). Não implementar faixas até decisão canônica registrada — ver achado C-05 da auditoria frente C.


Ordem do Julio (2026-12-12): brainstorm e planejamento de sistema justo — todos iniciam
com **1000**, ganham/perdem pontos por pontualidade, frequência, início/término de
tarefas, qualidade (residentes/líderes), proatividade e outros; baixo rendimento leva à
substituição. Times sob a Lume no centro, autonomia total. Spec executável.

Anexos: `01-brainstorm-dimensoes.md` (FDE + System Designer C) ·
`02-justica-processo-legal.md` (Security + FDE C) · `03-spec-simulacao.md`
(Architect + Database + Design Patterns C). Backlog atualizado em
`../blueprint/06-backlog-ondas.md` (B2.9 + seção Pontuação).

## Resposta direta: módulo novo ou existente?

**Adicionar a existente — sem módulo novo.** A pontuação é extensão do **M52 Equipo
operativo (workforce)**, fatia M52-5 ampliada de ciclo periódico para ledger contínuo
que alimenta `performance_reviews`.

Fundamento verificado no clone: a spec M52 já é dona da avaliação (ciclo, rubrica,
supervisor→admin, RN-6 vendor fora → `VendorScorecard` M24, RN-7 ninguém fecha a
própria, gate G-RH-EVAL aberto); o código workforce já existe (`modules/workforce/`,
seed, migration `0101_m52_staff_core`, tabelas `staff_teams/staff_role_catalog/
staff_members/staff_assignments/staff_change_log`), faltando só as tabelas de review.
Módulo novo duplicaria dono, identidade e gates — mesmo padrão de manutenção (M11),
check-points (M21) e marketplace (M43/M24). Produtores donos do fato: M21
check-points, M11 OT, M5 PQRS, M39/M52 escalas, M76 SG-SST; M52 é dono do ledger.

## Todos os tipos de integrantes (56 linhas, 7 contextos/34 papéis)

Inventário completo no anexo 01, sem duplicar pessoa: plataforma 6, administradora 8
(empresa + 6 papéis + admin_ph), governo/operação 15, unidade 9 (copropietário
residente/não residente, arrendatario, familiar, autorizado/visitante, apoderado,
trabalhador da unidade, locatário comercial), profissionais classe condomínio 9,
classe residente 5, não-humanos/externos 4. Cada linha: quem é, vínculo
(direto/terceirizado/autônomo/empresa/morador), pontua ou não e por quê, quem avalia
quem, dimensões aplicáveis.

Quatro regimes — pontuação é do **vínculo/engagement**, não da pessoa nem ranking único:
**A** colaborador 1000 (operacional/administrativo recorrente); **B** score de
serviço/contrato (empresa fornecedora, administradora-empresa, profissional classe C);
**C** reputação marketplace (classe R); **D** sem pontuação (moradores, consejo,
visitantes, trabalhador da unidade, plataforma, não-humanos, autoridades). Conflitos
nomeados: administradora não pontua revisor fiscal; residente é insumo amostral, nunca
avaliador disciplinar; consejo avalia serviço agregado, nunca nota individual de
terceirizado; plataforma não pontua colaborador de tenant.

Lacunas de papel (6): **vigilante sem papel** em `roles.ts`/workforce — o tipo mais
pontuável é o menos representado; `supervisor_seguridad` não persistível (P0);
`staff_operations` mistura aseo/jardinería/piscina/todero; fronteira
portería×vigilante pendente; `service_supervisor`/`vendor_member`/
`management_membership` só propostos; staff sem email/PIN. Sem vínculo representável,
não há score — pré-requisito.

## Dimensões (12 × 7 tipos = 84 células)

D1 pontualidade · D2 frequência/ausência · D3 rondas/check-points · D4 prazo
(início/término) · D5 qualidade (líder/residente/evidência/retrabalho) · D6
proatividade · D7 SG-SST · D8 trato · D9 ativos/insumos · D10 relevo/comunicação ·
D11 registro/evidência · D12 colaboração. Cada uma com fonte de evidência (M21, M11,
M39/M52, M5, M23/M24, M44, M74, M76), avaliador, frequência, risco de injustiça e
mitigação. D6/D12 só somam, com teto. Vínculo muda consequência/visibilidade/quem
disciplina, não a dimensão. **Não pontua** (18 itens): ausência justificada, atributos
protegidos, denúncia de boa-fé/recusa insegura, falta de insumo/EPP, falha de
sistema/QR, clima, volume bruto, velocidade, PQRS bruta, resultado de terceiro,
certificação como gate binário, falta grave fora da gamificação.

## Desenho justo a partir de 1000

1000 = cumprir o esperado (nem prêmio nem castigo). Catálogo +/− completo no anexo 02;
grave só após contraditório; *non bis in idem* (1 fato = 1 débito). Tetos: dia −30
(−80 grave), semana −60; positivo +8/dia, +20/mês; fonte residente −20/+10 por 90d;
supervisor único −40; sensor sozinho −20. Decaimento meia-vida 30/45/90/180d;
recuperação +3/semana limpa até 1000; plano cumprido perdoa 50% do resíduo — ninguém
condenado para sempre. Normalização por denominador de oportunidades, turno noturno
×0,85, carga, emergência/falta de insumo exclui. Amostra: calibração <30d/<20
turnos/<100 oportunidades (sem consequência); robusto ≥60 turnos/≥300
oportunidades/≥2 fontes. Anti-gaming: ronda rápida = suspeita (não débito), qualidade
com janela 24–72h, amostragem universal 5–10%, viés de avaliador, conluio em
quarentena, retaliação de residente com 5 camadas (queixa contra quem cumpre regra é
marcada pelo contexto).

**Reconciliação de faixas (decisão do centro):** os anexos 02 e 03 propuseram escalas
distintas. Canônica é a do anexo 02, mais conservadora e ancorada no processo legal:
teto 1050, piso 0, janela 90d; **Excelente ≥1020 · Esperado 980–1019 · Atenção
930–979 · Risco 850–929 · Crítico <850**, histerese 3d. A simulação do anexo 03
(teto 1200) vale como prova de direção — separação e recuperação — e deve ser
recalibrada para a escala canônica como critério de aceite do épico E-PUN-1, em modo
sombra de 60 dias antes de ativar faixas.

## Processo humano e legal (Colômbia, fontes no anexo 02)

Achado que muda o desenho: a **Ley 2466/2025** reescreveu o CST art. 115 — devido
processo disciplinar é lei expressa: 11 princípios (presunção de inocência, *in dubio
pro disciplinado*, proporcionalidade, *non bis in idem*) + 7 passos obrigatórios,
defesa ≥5 dias, traslado de provas, decisão motivada, impugnação. Mapa completo:
RIT arts. 104–120 (sanção fora do RIT proibida), baixo rendimento art. 62-9 + Decreto
1072, fuero/estabilidade reforçada, Ley 1581, terceirização/coadministração,
vigilância DL 356/1994 (tarifa mínima, conserje ≠ vigilante), acoso Ley 1010.

Fluxo: alerta privado ≤24h → justificativa 48h–5d → conversa 7d → plano de melhoria
30–60d com recursos obrigatórios → contraditório formal art. 115 → decisão humana
motivada → impugnação ≥5d com instância distinta e correção retroativa. Alerta não é
memorando disciplinar. **Pontuação é evidência, não sentença.**

Substituição por baixo rendimento: AND de 7 critérios (amostra robusta + crítico ≥30d
+ plano falhado + 2 fontes + coorte + impugnações decididas + fuero atestado sem
motivo gravado + mapeamento RIT/SLA); dossiê com hash; solicitação à empresa sobre o
**serviço**, com texto-modelo anti-coadministração ("não solicitamos desligamento de
pessoa determinada"); glosa nunca abaixo da tarifa mínima. Caminho positivo:
reconhecimento opt-in, bônus só via empregador, prioridade de turno, capacitação
pontua — ponto que só pune não retém bom colaborador.

Invariantes: 0 automação punitiva, 0 dado sensível no motor (fuero só
`cleared/blocked`), 0 ranking público nominal, score não viaja entre empresas,
retenção bruto 12m / score 24m / auditoria 36m. Gate jurídico G1–G7 antes de vender
consequência disciplinar.

## Integração e spec executável

6 tabelas RLS regra C `TO gestiaph_app`, 11 contratos Zod, 18 rotas, seed es-CO com
3 extratos realistas, testes cross-tenant/role, aceite verificável, 4 épicos
E-PUN-1..4 (~11 sem-equipe, Onda 2 dentro de B2.9, modo sombra 60 dias). Integração:
M21 QR/NFC pelo app (D19), M11 OT, M5 PQRS, M52/M39 escalas, M24 SLA/glosa agregado
sem ponto de vendor, M76 SG-SST, M74 Baileys (D6) com feedback privado, dashboards
7 contextos — colaborador vê o próprio extrato e apela, líder vê equipe, consejo só
agregado k≥5 sem ranking vexatório, fila L1 da administradora, audit hash-chain de
cada ponto. Apelação em 5 dias úteis congela o ponto; silêncio da gestão em 10 dias =
apelação aceita.

## Simulação 90 dias (anexo 03, escala a recalibrar)

Excelente termina destacado sem bater no teto; mediano oscila em Cumple e um mês ruim
isolado só leva a Observación, recuperando em ~2 semanas boas; baixo rendimento entra
em plano de melhoria após padrão sustentado (não um tropeço), sai do plano e volta a
Cumple no fim dos 90 dias. Separação final excelente−baixo = 212 pontos na escala
simulada: distingue com clareza e a recuperação é real em 3–8 semanas.

## Números crus

56 tipos de integrantes · 4 regimes · 12 dimensões × 7 tipos · 18 itens que não
pontuam · 6 lacunas de papel · hoje 0% de ledger (workforce/M52 parcial) · desenho
6 tabelas, 11 contratos, 18 rotas · 4 épicos, ~11 sem-equipe, modo sombra 60d ·
13 fontes legais citadas · decisões ao Julio (não travam): piloto só SLA de serviço
vs nominal já, bônus via empregador, nominal só p/ direto e agregado p/ terceirizado
(recomendação dos três: sim).


## Anexos publicados

- [01-brainstorm-dimensoes.md](01-brainstorm-dimensoes.md)
- [02-justica-processo-legal.md](02-justica-processo-legal.md)
- [03-spec-simulacao.md](03-spec-simulacao.md)
