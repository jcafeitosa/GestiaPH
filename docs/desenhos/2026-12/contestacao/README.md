# GestiaPH — Contestação de perda de pontos e avaliação do responsável · Relatório-mestre

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/contestacao/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D21:** contestação nasce e vive no SAC com protocolo, histórico e SLA (D21); fechar ticket não fecha PQRS nem processo disciplinar.


Ordens do Julio (2026-12-12 13:46 e 13:47 -05): analisar em que nível o colaborador
pode contestar a perda de pontos fornecendo evidências, justificativa e testemunhas;
e em que casos/níveis o sistema precisa da avaliação do responsável para aplicar as
punições previstas em lei. Times sob a Lume no centro, autonomia total.
Desenho/documentação pronto para codar; não é implementação nem assessoria jurídica.

## Entregas
- [01 · Níveis e base legal](01-niveis-legal.md) — Security + FDE C
- [02 · Desenho da contestação](02-desenho-contestacao.md) — FDE + System Designer C
- [03 · Spec executável](03-spec-executavel.md) — Architect + Database + Design Patterns C
- Backlog atualizado: `../blueprint/06-backlog-ondas.md` (B2.9 + seção contestação)

## Resposta direta 1 — pode contestar nos 4 níveis, inclusive leve

Muda a **profundidade**, não o direito. Leve contestável porque acumula e escala
(3 leves/90d → média), porque erro de máquina existe e porque o custo de revisar é
assimétrico ao dano de um registro errado que vira antecedente.

| Nível | Pontos | Profundidade | Prazo p/ contestar | Quem decide | Efeito enquanto contesta |
|---|---|---|---|---|---|
| Leve | −1..−5 | **P1** revisão simples no app | 5 dias úteis | Líder ≠ quem aplicou | Ponto congelado/pendente |
| Média via A (só pontos) | −6..−15 | **P2** revisão reforçada + traslado da evidência | 5 dias úteis | Líder/admin ≠ aplicador | Congelado |
| Média via B (advertência formal) | −6..−15 | **P3** descargos formais art. 115 | Defesa ≥5 dias (lei) | Empregador | Sanção e débito não firmes |
| Grave | −16..−40 | **P3**, + **P4** audiência c/ testemunhas se prova controvertida | Defesa ≥5 dias (lei) | Empregador, decisão motivada | Débito só após decisão firme |
| Extremamente grave | −41..−80 | **P3/P4** imediato, sem esperar faixa | Defesa ≥5 dias (lei) | Empregador, decisão motivada | Idem; medida de segurança não suspende se risco atual (revisão ≤72h, 0 pontos) |

Depois da decisão cabe **impugnação ≥5 dias úteis em instância distinta**, com efeito
suspensivo sobre sanção e débito (desenho além do mínimo: a lei manda impugnação,
não fixa o efeito — marcado ⚠ no anexo 01). Gatilhos sobem a profundidade em
qualquer nível: autoria disputada, cruzamento de faixa, reincidência em jogo,
alegação de acoso/discriminação, fuero.

Distinção que organiza tudo: **contestação de pontos** é revisão de registro/
avaliação (sem rito legal próprio; fundamento Ley 1581 — acesso e retificação do
dado — mais desenho de justiça da plataforma); **defesa disciplinar** é contra
sanção e tem rito obrigatório (CST art. 115, Ley 2466/2025: traslado total das
provas, descargos ≥5 dias, decisão motivada, impugnação). A fronteira é o
**efeito**, não o nome que se dá ao ato. E 1 fato = 1 débito = 1 contraditório:
nas vias com processo, os descargos *são* a contestação dos pontos — ninguém se
defende duas vezes pelo mesmo fato, nem é punido duas vezes (non bis in idem).

## Resposta direta 2 — punição prevista em lei nunca é automática

Regra verificada e desenhada: **o sistema detecta, registra e propõe; punição
legal só vale com avaliação, motivação e assinatura do responsável humano do
empregador, após o processo.** Matriz completa no anexo 01 §10; fluxo da fila de
avaliação no anexo 02 §10; invariante testável no anexo 03 §3.

| Consequência | Sistema sozinho | Exige responsável humano |
|---|---|---|
| Perda de pontos leve/média via A (evidência objetiva) | Detecta, propõe nível/pontos, registra `pendente`, congela na contestação, estorna por silêncio | Validação na triagem (sensor sozinho nunca debita); débito contestado só confirma com decisão de quem não aplicou |
| Advertência formal (média via B em diante) | Monta pliego, traslado, prazos | Aprovação assinada do empregador após descargos |
| Suspensão (≤8 dias/≤2 meses, art. 112) e multa (≤1/5 salário-dia, art. 113) | Propõe dentro dos tetos do RIT | Decisão motivada do empregador após art. 115 + fuero_check |
| Terminación con justa causa (art. 62/66) | Entrega dossiê com hash; nunca rotula justa causa | Ato exclusivo do empregador, motivo declarado no ato |
| Glosa / score de serviço (empresa) | Calcula agregado, abre contraditório | Aprovação humana após contraditório da empresa; nunca abaixo da tarifa mínima |
| Pedido de substituição (terceirizado) | Dossiê do serviço | Solicitação humana sobre o serviço, anti-coadministração |
| Medida imediata de segurança (retirar do posto, revogar acesso) | Alerta e registra | Ordenada por humano responsável; é proteção reversível, não sanção; revisão ≤72h |

Quem é o responsável, por vínculo: empregador direto (copropiedad ou
administradora, conforme quem emprega); **só a empresa** para terceirizado — o
cliente cobra o serviço, não disciplina empregado alheio; **consejo nunca**
sanciona, residente nunca, plataforma nunca é juiz (consejo nem tem rota de
sanção na spec, 403 testado). Silêncio do responsável: pontos caem/estornam a
favor do colaborador, mas **sanção nunca nasce do silêncio** — não entra débito
grave, execução não acontece, caso escala. Delegação só a suplente pré-registrado;
nunca autoaprovação; empréstimo de PIN é falta grave.

## Como contesta (síntese; detalhe no anexo 02)
App com PIN sem email, ≤3 toques a partir do extrato, offline, áudio; papel
assistido com escriba neutro para quem não tem smartphone; formulário guiado em
es-CO de 9 passos. Prazos anti-armadilha: contam da notificação efetiva, turno
noturno e licença/férias protegem o colaborador, Baileys (D6) só avisa sem
conteúdo e não inicia prazo. Decisão ≤10 dias úteis; silêncio da gestão =
contestação aceita quanto aos pontos.

**Evidências:** 11 tipos (foto, leitura QR/NFC D19, câmera, minuta, documento,
atestado só como categoria sem diagnóstico, áudio, mensagens, registro de
sistema, testemunha, evidência fora da plataforma), com hash e legal hold; pedir
revisão da evidência da gestão vale como anexar; evidência que some depois da
contestação resolve a favor do colaborador. **Justificativas:** 8 famílias (força
maior, ordem de superior, falta de insumo/EPP, falha de sistema, emergência, erro
de identidade/escala, ausência justificada, "cumpri a regra") mapeadas aos códigos
F-001–F-204, com efeito excluir/anular/reclassificar/transferir. **Testemunhas:**
residente, líder, colega, terceiro; declaração na plataforma com PIN/assinatura;
3 níveis de reserva de identidade com limite duro — **prova secreta não condena
sozinha**; retaliação contra testemunha é falta extremamente grave; testemunha
subordinada ao avaliador sobe a instância. Ônus de quem acusa; in dubio pro
disciplinado.

**Resultados:** anular, reduzir, reclassificar de nível ou manter — sempre com
motivação; extrato registra **estorno append-only com hash**, sem apagar histórico,
com recálculo retroativo. **Anti-abuso dos dois lados:** perder contestação não é
falta (0 pontos); evidência falsa intencional provada vira falta grave/extremamente
grave em processo separado; avaliador que perde repetidamente é auditado (6
métricas, janela 90d); residente em retaliação perde peso até zero; limite de
1 contestação por fato + 1 impugnação, fato novo reabre — sem cota mensal que
bloqueie defesa. **Por vínculo:** terceirizado contesta perante a empresa e o
cliente só vê agregado; autônomo/empresa contesta no score de serviço (regime B);
classe residente na reputação (C); regime D não tem pontos a contestar.

## Spec (síntese; anexo 03)
Agregado único no M52 sem módulo novo, unificando apelação de pontos e impugnação
art. 115 e absorvendo `staff_score_appeals`: 16 estados, 6 tabelas novas + 7
estendidas (RLS regra C), 16 contratos Zod, 24 rotas, 7 jobs de prazo, telas
colaborador PIN/líder/admin/empresa/testemunha, seed es-CO com 5 casos (leve
procedente, média improcedente, grave com testemunha reservada, extremamente
grave com impugnação, má-fé), testes cross-tenant/cross-role e das invariantes
(decisor ≠ aplicador, estorno com hash, efeito suspensivo, nenhuma sanção
`vigente` sem assinatura humana). 4 épicos E-CON-1..4, ~9 sem-equipe incrementais
(corte E-CON-1+4 = 5 sem), Onda 2/B2.9, 1 fatia de migration na fila viva sem slot
prometido. Gate G-FAL se aplica: advogado trabalhista CO valida antes de vender
validade jurídica ou ativar consequência real.

## Reconciliações do centro
- Silêncio na impugnação formal: mantém suspensão da sanção e escala; pontos
  estornam, sanção não se firma nem se revoga por silêncio (salvo RIT mapeado no
  G-FAL prever efeito pleno).
- Terminación fica suspensa até a impugnação interna ser decidida (desenho além
  do mínimo legal, a validar no G-FAL).
- Colaborador pode vir acompanhado (inclusive advogado, custo dele) sem dilatar
  os prazos legais.
- Caducidade de desenho: leve/média via A não notificada em 30 dias não debita
  (a lei não fixa prazo disciplinar; vale a inmediatez — incerteza registrada).

## Números crus
4/4 níveis contestáveis · profundidades P1–P4 · contestação 5 dias úteis congela ·
defesa ≥5 dias (lei) · impugnação ≥5 dias úteis instância distinta suspensiva ·
decisão ≤10 dias úteis, silêncio = pontos aceitos · 11 tipos de evidência · 8
justificativas · 5 tipos de testemunha/3 reservas · 4 resultados · 0 punição
automática, 0 sanção por silêncio, 0 autoaprovação · spec 6+7 tabelas, 16
contratos, 24 rotas, 16 estados · 4 épicos ~9 sem-equipe (corte 5) · gate G-FAL.


## Anexos publicados

- [01-niveis-legal.md](01-niveis-legal.md)
- [02-desenho-contestacao.md](02-desenho-contestacao.md)
- [03-spec-executavel.md](03-spec-executavel.md)
