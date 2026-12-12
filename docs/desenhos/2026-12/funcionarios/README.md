# Funcionários e diaristas dos residentes — relatório-mestre

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/funcionarios/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** diária/salário de terceiro nunca pelo app — só dados de pagamento, comprovante e confirmação (D20); contato residente↔condomínio sobre o trabalhador via SAC (D21), sem expor dado de pagamento a portería/consejo.


Diretriz do Julio (2026-12-12 14:50 -05): a plataforma precisa prever um
módulo de controle de funcionários e diaristas dos residentes.
Desenho/documentação pronto para desenvolvimento — **não implementação**.
Princípios aplicados: matriz de todas as partes do ecossistema; tudo não
coberto do brainstorm à documentação pronta; simples porém completo.

## Anexos

- [01 · Catálogo e fronteiras legais CO](01-catalogo-fronteiras-legais-co.md)
  — Security C + FDE C
- [02 · Cadastro pelo residente e controle na portería](02-cadastro-controle-porteria.md)
  — System Designer C + FDE C
- [03 · Enquadramento e spec executável](03-enquadramento-spec-executavel.md)
  — Architect C + Database C + Design Patterns C
- [04 · Integrações e funcionalidades](04-integracoes-funcionalidades.md)
  (+ 04a mapa, 04b brainstorm, 04c spec delta)
- [05 · Pagamento a terceiros fora do app](05-pagamento-fora-do-app.md)
  (+ 05a dados de pagamento, 05b segurança, 05c spec delta)

## Resposta direta

**Hoje não existe nada**: 0 ocorrências de `domestica/diarista/empleada/
unit_worker` em código no clone; o tema vive só como proposta sem spec.
E **não é módulo novo**: o catálogo já tem o **M72 "Trabajadores por
unidad"** (sem spec, épico B2.7, Onda 2) e o papel `unit_worker` já
previsto. A recomendação é **materializar o M72**, com a ocupação
(M79 proposto) como camada de identidade/acesso e a portería como
consumidora de credencial. Fatia de M52 foi recusada: trabalhador do
residente não é colaborador do condomínio — misturar sugere coemprego
da copropiedad e quebra o regime de pontuação já decidido (regime D,
não pontua). Isso respeita o "zero módulo novo" da cobertura total.
Se o Julio recusar o M79, o fallback custa +1,5 sem-equipe com dívida
nomeada; nenhuma decisão trava o corte vendável.

## Quem entra

**24 tipos catalogados**: empregada interna e externa, diarista,
niñera/babá, cuidador de idoso, auxiliar/enfermeira domiciliar,
cozinheira, motorista, jardineiro e piscineiro da unidade, personal
trainer, professor particular, terapeuta, técnico recorrente, aseo
profundo, mascotas, au pair, mayordomo, escolta, assistente,
profissional classe residente, todero/obra, house sitter. Cada um com
natureza jurídica (dependente/empresa/autônomo/regulado), vínculo
direto com o residente × agência/empresa × marketplace classe
residente, mesma pessoa atendendo várias unidades, frequência,
risco/acesso típico. **0 dos 24 pontuam** nos 1000 pontos do M52;
empresa só tem score de serviço agregado quando contrata com o
condomínio; autônomo só reputação via marketplace classe residente;
feedback do residente é memória privada, nunca referência entre casas.

## Cadastro simples porém completo

Mesmo padrão em camadas do cadastro de inquilino temporário: essencial
em **menos de 2 minutos** (9 campos: nome, documento anexado com
foto/OCR em cofre cifrado, função, dias e horários, unidade) e camada
completa opcional (12 campos: contato, emergência, veículo, chave/PIN
próprio ou nenhum, agência, observações). Consentimento do trabalhador
em 4 escopos separados, texto es-CO pronto. **A portería vê o
necessário para identificar e autorizar** — nome, função, horário,
últimos 3 dígitos do documento, nunca a foto — e **não vê a vida
laboral**: salário, contrato e avaliações ficam fora do cadastro e
fora do alcance de administração, consejo e vizinhos (dado classe B
sem policy de leitura para eles: 0 linhas, nem sessão de suporte
abre). Link sem conta para o trabalhador completar os próprios dados;
reuso entre unidades por referência cifrada com consentimento, sem um
residente descobrir o outro.

## Controle

Entrada/saída na portería com QR/PIN/tag, offline, sem email e sem
smartphone obrigatório; notificação ao residente por app, WhatsApp
Baileys com opt-in ou email (11 templates es-CO); frequência e horas
de presença como relatório simples para o residente conferir — visível
também ao trabalhador, com nota explícita de que não é folha de
pagamento; dia extra, acompanhante e substituto com credencial
própria de validade única; fora de horário pede decisão ao residente;
**pausa e encerramento do acesso na hora**, com PIN revogado e
checklist de chave devolvida na mesma transação — e a saída sempre é
permitida. Ocorrência e contestação dos dois lados; a portería
registra e não sanciona; sem score, sem lista de bloqueio, 0 sanções
automáticas, 0 documento retido, 0 contas do trabalhador. 14 exceções
com dono humano nomeado (sem cadastro, documento vencido, menor
acompanhando, troca de residente sem herança de vínculo, proprietário
× inquilino cadastrando, agência trocando a pessoa, emergência,
offline, chave não devolvida etc.).

## Fronteiras legais CO

O condomínio **não é empregador nem coempregador** — 10 invariantes
testáveis impedem condomínio/plataforma de virarem empregador,
intermediário, agência sem registro, folha/PILA ou juiz disciplinar.
A plataforma pode **lembrar** ao residente (checklist/calendário
genérico com fonte: afiliação, PILA, prima, contrato, dotação) e
exportar para operador externo; **nunca** pagar salário, descontar,
sancionar trabalhador alheio, reter documento ou condicionar o acesso
à comprovação de PILA. Base com 21 URLs de fontes (7 oficiais),
incluindo Ley 1788/2016 (prima), Ley 2466/2025, cotização por semanas,
menor de idade, estrangeiro/PPT — e o achado que muda o desenho: o
**Decreto 0993/2026** regulamentou integralmente o trabalho doméstico
(vigente desde 6-ago-2026). Gate jurídico com 12 perguntas para
advogado trabalhista CO antes de vender validade, cálculo ou lembrete
com efeito.

## Spec e números crus

- 24 tipos · matriz 16 partes (catálogo) / 9 partes (fluxo) / 12
  partes (spec), cada linha virando permissão, tela ou teste
- 21 campos (9 essenciais + 12 completos) · 11 templates es-CO ·
  14 exceções · 10 invariantes legais + 20 invariantes de banco
- **10 tabelas novas + 5 estendidas**, RLS regra C (`TO gestiaph_app`),
  dado laboral com policy mais estreita que o tenant
- 20 contratos Zod · 28 rotas · 14 telas (trabalhador sem conta: 0)
- Seed es-CO 12 cenários (diarista em 3 unidades, interna com
  pernoite, empresa com substituição, encerramento com/sem chave…)
- 48 testes (matriz, cross-tenant, cross-residente, privacidade,
  dinheiro) · migration em 4 fatias na fila viva, sem slot prometido
- **5 épicos E-FUN-01..05, 11,0 sem-equipe, corte vendável 5,0**
  (cadastro + agenda + janela QR/PIN + portería mínima + encerramento
  que revoga); completo em B2.7/Onda 2, corte antecipável ao fim da
  Onda 1 se o piloto tiver muita diarista

## Decisões do Julio (nenhuma trava o corte vendável)

1. Par M79 (ocupação) + M72 (trabalhadores por unidade) — recomendação: sim.
2. Antecipar o corte de 5,0 sem-equipe para o fim da Onda 1.
3. Política de passe na portería (janela de tolerância de horário).
4. ~~Registro de pagamento com confirmação do trabalhador já no corte~~
   — respondida pela regra D20 abaixo (15:04/15:05): registro +
   comprovante + ack, pagamento sempre fora do app.

## Integrações e funcionalidades (2026-12-12 14:56 -05)

Anexo `04-integracoes-funcionalidades.md` (+ 04a mapa, 04b brainstorm,
04c spec delta). Catálogo mapeado 78/78: 16 integram forte, 37 fraco,
25 não por desenho (dinheiro/fiscal é recusa desenhada); 10 eventos
centrais, 12 testes INT-FUN, nenhuma integração move dado classe B
para fora do par empregador↔trabalhador. Brainstorm de 62 ideias =
36 entra (19 delta novo), 18 expansão, 8 recusadas com motivo (escrow,
crédito, folha própria, score/lista negra, screening vendido,
vigilância contínua, IA que classifica candidatas, pool do
condomínio). Spec delta de 14 funcionalidades: 13 tabelas novas + 8
estendidas, 38 contratos, 51 rotas, 11 telas, 64 testes, épicos
E-FUN-06..10 = 16,5 sem-equipe, corte do delta 4,5 (9,5 combinado).
M72 base+delta: 27,5 sem-equipe, 10 épicos. Marketplace com acesso
pronto é expansão com gate SPE, fora do corte. **Correção 15:04:**
a F4 do 04c (diária pelo app, 2,0) foi supersedida pela regra D20
abaixo — base+04c ajustada = 25,5 sem-equipe.

## Pagamento a terceiros fora do app — regra D20 (2026-12-12 15:04/15:05 -05)

Anexo `05-pagamento-fora-do-app.md` (+ 05a dados de pagamento, 05b
segurança, 05c spec delta). **Regra geral da plataforma: apenas os
pagamentos do condomínio acontecem no app** — cuota, fundos, taxas
e demais valores devidos ao condomínio pagam-se no app;
**serviços de terceiros nunca** (diarista, profissional classe
residente, fornecedor do residente): sem modo habilitado, sem
configuração por condomínio, sem intenção/trilho/custódia/comissão.
Fica só o campo de dados de pagamento informado pelo trabalhador
(Nequi, Daviplata, chave Bre-B, conta, QR validado, espécie);
residente paga fora, registra comprovante, trabalhador confirma.
Dado classe B-PAY cifrado e mascarado, 0 linhas para
administração/consejo/portería; troca de destino versionada com
alerta e ciência humana; ausência de pagamento a terceiro no app é
invariante testável por varredura de schema/rotas. Delta: 6
tabelas novas + 4 estendidas, 15 contratos, 18 rotas, 38 testes,
E-FUN-11..12 = 3,5 sem-equipe, corte 3,5. **M72 somado: 29,0
sem-equipe, 12 épicos, 145 testes, corte combinado 13,0.**
Sinalizados para reconciliação (sem reescrever agora): marketplace
classe residente/profissionais com pagamento protegido Wompi e
comissão (blueprint 05, B3.1, D4) e comissão em insumo do
marketplace de fornecedores do condomínio.


## Anexos publicados

- [01-catalogo-fronteiras-legais-co.md](01-catalogo-fronteiras-legais-co.md)
- [02-cadastro-controle-porteria.md](02-cadastro-controle-porteria.md)
- [03-enquadramento-spec-executavel.md](03-enquadramento-spec-executavel.md)
- [04-integracoes-funcionalidades.md](04-integracoes-funcionalidades.md)
- [04a-mapa-integracao-modulos.md](04a-mapa-integracao-modulos.md)
- [04b-brainstorm-funcionalidades.md](04b-brainstorm-funcionalidades.md)
- [04c-spec-delta-integracoes.md](04c-spec-delta-integracoes.md)
- [05-pagamento-fora-do-app.md](05-pagamento-fora-do-app.md)
- [05a-dados-pagamento-trabalhador.md](05a-dados-pagamento-trabalhador.md)
- [05b-seguranca-dados-pagamento.md](05b-seguranca-dados-pagamento.md)
- [05c-spec-delta-pagamento.md](05c-spec-delta-pagamento.md)
