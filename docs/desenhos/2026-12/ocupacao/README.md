# GestiaPH — Ocupação e vínculos: proprietários, inquilinos e temporários

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/ocupacao/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Reconciliação D20/D21:** pagamento de estadia/hóspede↔anfitrião nunca pelo app (D20); contato residente↔condomínio sobre ocupação via SAC com registro (D21); QR/PIN de acesso conforme D19 quando aplicável.


**Ordem do Julio (2026-12-12 14:31 -05):** analisar como o sistema identifica
inquilinos, proprietários e inquilinos temporários (Airbnb e outros, se
autorizado), prevendo todas as situações dentro da plataforma.
**Correção de estrutura (14:35 -05):** duas categorias — **Proprietários** e
**Inquilinos** — com subdivisões dentro de cada uma; o que não couber nos
dois ramos é nomeado e justificado; a categoria existe no modelo de dados e
nas telas, não só no documento. Princípios permanentes aplicados: matriz de
todas as partes do ecossistema; nenhuma lacuna só nomeada — tudo passa do
brainstorm à documentação pronta para desenvolvimento.

**Anexos:** [01 · Estado atual com evidência](01-estado-atual-evidencia.md)
(System Designer/Database/Design Patterns C) ·
[02 · Catálogo de situações e legal CO](02-catalogo-situacoes-legal-co.md)
(Security/FDE/Integrations-API C) ·
[03 · Desenho, matriz e spec](03-desenho-matriz-spec.md)
(System Designer/Architect/Database/Design Patterns/Security/FDE C) ·
[04 · Fluxo Airbnb autorizado, check-in/check-out, notificações e
chaves](04-fluxo-airbnb-checkin-checkout.md) (ideia do
Julio 2026-12-12 14:40/14:42 -05; peças 04a fluxo, 04b exceções/
privacidade/matriz, 04c spec delta, 04d controle de chaves) ·
[05 · Cadastro completo e simples de inquilinos
temporários](05-cadastro-inquilino-temporario.md)
(diretriz do Julio 2026-12-12 14:47 -05; peças 05a formulário/regras,
05b documento/privacidade/matriz, 05c simplicidade/spec delta).
Backlog atualizado em `../blueprint/06-backlog-ondas.md`.
É desenho/documentação pronto para codar, não implementação.

## Resposta direta

**Hoje o sistema quase não identifica ninguém.** Existem só 2 relações
pessoa↔unidade (`copropietario`, `residente`) e nenhuma é operável ponta a
ponta: a tabela do vínculo existe e é lida, mas não há rota nem tela para
criar, encerrar ou listar o vínculo — só seed/SQL. No ramo **Inquilinos**,
nada existe: `inquilino` tem 0 ocorrências no clone, `arrendatario` só em
docs, `airbnb` uma vez numa proposta. Visitante é lista somente-leitura de
nome+hora, sem unidade, documento, autorização ou check-out. Das 26
situações avaliadas no clone: **0 suportadas, 8 parciais, 5 só spec, 13
ausentes**. Quem sai do conjunto mantém o login, porque `memberships` não
tem vigência nem revogação.

## A taxonomia de dois ramos (correção do Julio)

- **Proprietários** (`branch=propietario`): 13 situações catalogadas
  (residente, não residente, copropriedade múltipla, usufruto,
  uso/habitação, herança/sucessão, fidúcia, PJ, promessa/leasing, tempo
  compartilhado, parqueadero/depósito, embargo, insolvência), 9 subdivisões
  no modelo de dados.
- **Inquilinos** (`branch=inquilino`): 13 situações (longo prazo ≥30 dias,
  coarrendatário/codeudor, subarrendamento, cessão, comodato, familiar,
  temporário turístico autorizado e não autorizado, co-living, comercial,
  contratos de 29 dias, estudante/paciente, institucional), 10 subdivisões.
- **Fora dos dois ramos** (`fuera_de_rama`, explícito e justificado): 14
  situações em 4 motivos — vínculo trabalhista (empregado doméstico,
  porteiro), presença sem tenência (hóspede de residente, visitante,
  apoderado), estado/evento/processo (unidade vazia, ocupação irregular,
  despejo, mudança no meio do mês, morte do ocupante) e condição
  transversal (menor, estrangeiro, capacidade/apoio, separação/medida de
  proteção). No modelo, 5 subdivisões residuais com
  `branch_exception_reason` obrigatório.
- **O ramo é atributo do vínculo temporal, não da pessoa:** a mesma pessoa
  pode ser proprietária numa unidade e inquilina em outra; troca de ramo =
  novo vínculo, história preservada. A categoria vive em
  `occupancy_bond.branch + subdivision` validado contra catálogo, e nas
  telas como navegação primária `Propietarios | Inquilinos | Fuera de rama`.

## Locação curta (Airbnb e outros)

- Linha divisória colombiana: **<30 dias = vivienda turística/hospedaje;
  ≥30 dias = Ley 820**; o canal não muda a natureza.
- Proibir/limitar só vale com regulamento de copropiedad registrado;
  reformar a destinação exige **70% dos coeficientes** (Ley 675 art. 46).
  Circular ou ata de 51% não cria proibição. Silêncio do regulamento é
  estado próprio (`no_expresa_en_RPH`), nem autorização nem proibição.
- RNT prévio e obrigatório para o anfitrião, renovação 1 jan–31 mar, TRA
  por hóspede, SIRE para estrangeiro; parafiscal Fontur 2,5 por mil não
  transferível ao usuário.
- A plataforma pode exigir fonte do regulamento, RNT vigente, hóspedes e
  capacidade; não pode declarar legalidade, reter documento, multar por
  reserva sem base no regulamento, despejar nem ensinar evasão de 29 dias.
  Detecção de locação não autorizada sem vigilância abusiva: sinais
  proporcionais, agente sinaliza, humano decide; **0 sanções automáticas**.

## Desenho e spec

Vínculo de ocupação como entidade (ramo, subdivisão, tipo, unidade,
pessoa/empresa, vigência, evidência, estado, autorizante rastreável,
responsáveis financeiros), 5 eixos separados, 11 estados, QR temporário
com expiração e PIN sem email na portería (offline), check-in/out de
hóspede, teto de hóspedes/noites e taxa de uso só se o regulamento
aprovar, privacidade Ley 1581 com minimização, contestação para todas as
partes. Matriz de **16 partes** do ecossistema, cada linha virando
permissão, tela ou teste. Brainstorm de 24 ideias: 14 entram, 6 expansão,
4 recusadas com motivo (reconhecimento facial, scraping de Airbnb,
bloqueio/multa automática, documento+selfie de visitante).

Enquadramento **decidido: módulo novo M79 (D25, Julio 2026-12-13)** —
fecha o gate G-M79-ENQUADRAMENTO/D-M79-1; não expandir M1+M18 (a varredura
de cobertura havia registrado "zero módulo novo além de M76/M77/M78", e a
decisão supera esse registro). M79 segue planejado · 0% · P1 · SD — não
pronto: seguem abertos G-M79-LEGAL-CO, D-M79-REGISTRO e D-M79-INTEGRACAO,
e a migration segue sem slot. Não trava o corte vendável.

## Cadastro de inquilinos temporários (diretriz 14:47)

Todos os que pernoitam cadastrados individualmente, com documento de
identificação anexado no cofre cifrado (foto/arquivo, OCR com confirmação
humana, portería vê últimos 3 dígitos e nunca a foto, retenção curta
Ley 1581 — reformula só a PR-02 do 04b; retenção física, selfie e facial
seguem proibidos), período com horas de check-in/out e demais
informações em formulário de 4 camadas/31 campos: essencial <2 min
(p95 medido no seed e no piloto), completa sem fricção (acompanhantes,
menores com responsável, veículo, pet, canal/código da reserva, RNT
herdado, acessibilidade, emergência). Simplicidade: importar reserva sem
scraping, reuso de hóspede recorrente por referência cifrada, link seguro
sem conta para o hóspede completar os dados, rascunho, lote, app/web,
offline. **Gate no banco:** sem cadastro completo
(`completa_para_acceso`), sem QR/PIN e sem entrega de chave — exceções
com dono humano, 0 sanções automáticas. Épicos E-REG 7,0 sem-equipe,
corte vendável 3,5; gate jurídico CO com 12 perguntas. Detalhe no
anexo 05.

## Números crus

40 situações (13 proprietários · 13 inquilinos · 14 fora de ramo) · estado
atual 0/26 suportadas · 22 lacunas numeradas (6 P0) · matriz 16 partes ·
10 tabelas novas + 5 estendidas, RLS regra C `TO gestiaph_app` · 18
contratos Zod · 25 rotas · 26 telas nos 7 contextos (huésped: 0 telas,
QR/PIN) · seed es-CO 18 cenários · 46 testes · 6 épicos, **15,5
sem-equipe**, corte vendável **6,0** (fundação do vínculo +
portería/credencial) · migration em 5 fatias na fila viva, sem slot
prometido · gate jurídico CO com 10 perguntas antes de prometer ao cliente.

## Decisões do Julio (nenhuma trava o corte vendável)

1. ~~M79 novo (recomendado) vs. expandir M1+M18~~ — **decidido: módulo novo
   M79 (D25, Julio 2026-12-13)**; gate G-M79-ENQUADRAMENTO/D-M79-1 fechado.
   M79 segue planejado · 0% · P1 · SD, migration sem slot.
2. Huésped temporário por registro com validação posterior (recomendado)
   vs. aprovação prévia por estadia.
3. Prioridade da integração Airbnb/iCal (importar reservas) vs. registro
   manual assistido no piloto.
4. Voto do arrendatário e documento/retenção de visitante-hóspede: entram
   no gate jurídico CO com recomendação nos anexos.


## Anexos publicados

- [01-estado-atual-evidencia.md](01-estado-atual-evidencia.md)
- [02-catalogo-situacoes-legal-co.md](02-catalogo-situacoes-legal-co.md)
- [03-desenho-matriz-spec.md](03-desenho-matriz-spec.md)
- [04-fluxo-airbnb-checkin-checkout.md](04-fluxo-airbnb-checkin-checkout.md)
- [04a-fluxo-ponta-a-ponta.md](04a-fluxo-ponta-a-ponta.md)
- [04b-excecoes-privacidade-matriz.md](04b-excecoes-privacidade-matriz.md)
- [04c-spec-delta.md](04c-spec-delta.md)
- [04d-controle-chaves.md](04d-controle-chaves.md)
- [05-cadastro-inquilino-temporario.md](05-cadastro-inquilino-temporario.md)
- [05a-formulario-regras.md](05a-formulario-regras.md)
- [05b-documento-privacidade-matriz.md](05b-documento-privacidade-matriz.md)
- [05c-simplicidade-spec-delta.md](05c-simplicidade-spec-delta.md)
