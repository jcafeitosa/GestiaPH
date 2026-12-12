# GestiaPH — Módulo de manutenção preventiva (relatório-mestre)

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/manutencao/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D19/D21:** QR do ativo compartilhado com check-points (D19, leitura pelo app); aviso ao residente sobre manutenção gera registro no SAC (D21).


Ordem do Julio (2026-12-12) com foto de campo: quadro "Cronograma de mantenimientos
preventivos" do Conjunto Residencial Puerta Dorada Cristalina. Times sob a Lume no
centro, autonomia total. Specs executáveis em ``:
01 enquadramento/estado no código (Database+Architect C), 02 desenho/integrações/spec
(System Designer+Integrations C), 03 normas/catálogo/FDE (FDE+Security C).

## Números crus
```
Quadro foto        42 equipos · 7 frequências · 554 eventos/ano (189 sem diário piscina)
                   0 marcas legíveis · 0 evidência/custo/dono no quadro
Hoje no código     ≈10% do preventivo (enum preventive_plan sem produtor)
Desenho            16 tabelas · ~38 rotas · 14 contratos Zod · 21 integrações · 7 contextos
Catálogo-template  46 itens c/ checklist/evidência · seed 39 códigos es-CO
Épicos             9 fatiados W1–W3, ~22 sem-equipe · corte vendável 8 sem
```

## 1. Enquadramento — estender, não criar módulo novo
Preventivo/OT = **M11 Mantenimiento**; equipo/ativo = **M23 Patrimonio**;
certificação/vencimento = **M44**; fornecedor/contrato = **M24**; póliza = **M26**.
Blueprint já tinha épico B2.4 (Onda 2, depende M74) — ampliado, sem duplicar dono.
Código hoje: `work_task`+eventos, 3 rotas, 1 tela kanban, 96 testes; zero
`common_asset`, plano, recorrência, OT, vendor/contract, seguros. Migration em
3 turnos na fila viva (0106 #514 → 0107 #659 → 0108 #634), sem slot prometido;
policy nova `TO gestiaph_app` (regra C) — helper ainda emite `TO public`.

## 2. O desenho em uma frase
Digitalizar a matriz do quadro (ativo × mês = programado/realizado/aplazado/vencido)
e pendurar o que o quadro não tem: evidência, dinheiro, gente e prova legal.
Ativos em 3 naturezas (equipo/sistema/zona) com QR, garantia, vida útil→fundo de
reposição, criticidade; planos por calendário/uso-horas/condição IoT com janela e
tolerância (legal ≠ operacional); cronograma 13 meses gerado idempotente, vencido
derivado nunca digitado; OT offline com checklist/medições, fotos antes/depois,
assinatura, aceite segregado, achado vira corretiva; certificações como objeto
próprio que não fecha sem anexo válido, alertas 60/30/15/7/0; orçamento gerado dos
planos vs custo real → CxP; aprovações por limiar; **aplazado** com motivo de
catálogo + nova data obrigatória + teto por criticidade; SLA/escalonamento.

## 3. Integração total (21 linhas na spec)
M23 patrimônio · corretiva · M43 licitação/profissional classe condomínio ·
M24/M16 contratos/documentos · orçamento/contabilidade/CxP · **M74 Baileys**
(lembrete fornecedor T-7/2/0 com confirmação, aviso residente de corte/interdição,
fallback email/push) · portería pré-autoriza técnico · reservas bloqueiam
interdição · PQRS vira corretiva · M76 SG-SST como pré-condição de OT de risco ·
seguros (certificado vencido = risco de cobertura) · consejo/assembleia relatório
de cumprimento · L1 administradora fila de vencidos multi-conjunto + compra
coletiva · plataforma · IoT dispara por condição/horas · IA OCR certificado/fatura
com confirmação humana · audit hash-chain.

## 4. Normas e catálogo (foto conferida)
42 linhas conferidas, 10 divergências reais do quadro marcadas — incluindo a
contradição RCI (equipos semestral × certificação "no aplica"), planta abaixo da
frequência NFPA, extintores sem inspeção mensal, SG-SST cuatrimestral quando
COPASST é mensal. Normas citadas com fonte: ascensores/portões (Bogotá Acuerdo
470/2011, ONAC, NTC 5926), RCI (NSR-10, NFPA 25, bomberos Ley 1575), extintores
(NFPA 10), piscina (Ley 1209: multa 50–1.000 SMLMV + fechamento), tanque
(Decreto 1575/2007 semestral), RETIE planta/subestação/pararrayos, SG-SST
(Decreto 1072/Res. 0312), Ley 675 art. 50/15 (responsabilidade e póliza).
Catálogo-template de 46 itens com frequência corrigida, checklist e evidência por
item (certificação nunca fecha só com foto), variantes por tipo de conjunto e
**"no aplica" de primeira classe**: justificativa, aprovador, fora do denominador
mas visível, detector de contradição, proibido campo em branco.

## 5. FDE — segunda-feira sem quadro na parede
Tela "esta semana": vencidos, vencem em 30 dias, programados, por dono.
Marcar realizado em **≈55s** offline-first (tarefa, checklist, foto, custo,
concluir). Aplazado exige motivo+nova data+aprovação e tem memória. Relatório de
cumprimento de 1–2 páginas responde as 5 perguntas do consejo: o que venceu, o
que foi feito com evidência, quanto custou vs orçamento, o que está aplazado e
por quê, quais certificações vencem no trimestre.

## 6. Spec executável e backlog
16 tabelas com RLS regra C e FK composta tenant, contratos Zod nomeados, ~38
rotas com papel, telas nos 7 contextos (profissional-residente sem acesso;
residente sem custo no payload), seed demo com o catálogo da foto e 2 vencidos de
propósito, 5 templates por tipo de conjunto, importação quadro/Excel com
preview-diff sem fingir evidência histórica, testes cross-tenant/cross-role,
aceite verificável em 5 itens. 9 épicos W1–W3 com dono C; **corte vendável
E-MAN-1+2+3 ≈ 8 semanas** (quadro digital + OT com evidência + semáforo legal),
antecipável para Onda 1 se o piloto pedir. Backlog `06-backlog-ondas.md`
atualizado (B2.4 ampliado + seção manutenção).

Ressalvas: normas de 2026 e RETIE conferir texto oficial antes de regra dura;
template validar com 3–5 conjuntos reais; Baileys sempre com fallback.


## Anexos publicados

- [01-enquadramento-estado-codigo.md](01-enquadramento-estado-codigo.md)
- [02-desenho-integracoes-spec.md](02-desenho-integracoes-spec.md)
- [03-normas-catalogo-fde.md](03-normas-catalogo-fde.md)
