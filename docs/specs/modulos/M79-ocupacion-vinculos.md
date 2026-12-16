---
modulo: M79
estado: planejado
completude: 0
dono: SD
prioridade: P1
---

# M79 Ocupación y vínculos: especificação técnica

> **Estado (2026-12-13):** `planejado` · 0% · P1 · dono SD. **Módulo novo
> decidido (D25, Julio 2026-12-13):** o enquadramento é módulo novo M79 (não
> expandir M1+M18) — gate G-M79-ENQUADRAMENTO/D-M79-1 **fechado** (§2).
> M79 **não está pronto**: segue planejado · 0% · P1 · SD, com
> G-M79-LEGAL-CO, D-M79-REGISTRO e D-M79-INTEGRACAO abertos e migration
> sem slot. Fontes:
> [docs/desenhos/2026-12/ocupacao/](../../desenhos/2026-12/ocupacao/README.md)
> (01 evidência · 02 catálogo/legal CO · 03 desenho/matriz/spec · 04/04a–04d
> Airbnb check-in/out e chaves · 05/05a–05c cadastro de inquilino temporário).
> Status de preparação: `documentado` com debate de 15 papéis (§11); **não é
> `pronto`** enquanto houver gate bloqueante aberto. Jurisdição: `CO` (Ley 675,
> Ley 820, vivienda turística/RNT, Ley 1581, Ley 2300; regras por
> `country_code`; Brasil fora, D-O1). Spec em pt-BR; usuário/seed es-CO;
> identificadores em inglês.

## 1. Escopo

**Tese:** quem ocupa uma unidade é um **vínculo temporal** pessoa/empresa ↔
unidade, não um atributo da pessoa. Duas categorias primárias (correção do
Julio, 2026-12-12), com subdivisões no modelo de dados e nas telas:

- **Proprietários** (`branch=propietario`, 9 subdivisões): `propietario_residente`,
  `propietario_no_residente`, `copropietario`, `usufructuario`,
  `heredero_sucesion`, `fiducia`, `propietario_pj`,
  `comprador_promesa_leasing`, `multipropiedad`.
- **Inquilinos** (`branch=inquilino`, 10): `arrendatario_vivienda` (≥30 dias,
  Ley 820), `arrendatario_comercial`, `coarrendatario`, `subarrendatario`,
  `comodatario`, `familiar`, `huesped_temporal` (<30 dias),
  `anfitrion_operador_corta`, `coliving_roommate`, `ocupante_institucional`.
- **Fora de ramo** (`branch=fuera_de_rama`, 5, com `branch_exception_reason`
  obrigatório): `visitante`, `trabajador_unidad`, `apoderado`,
  `ocupante_de_hecho`, `depositario_judicial`. Fora deliberado: proveedor
  (engagement classe C/R), staff da copropiedad (M52), administradora (link).

**Entra:** ciclo de vida do vínculo (11 estados, evidência, autorização,
responsabilidade financeira, mandato/apoderado, handover); política de ocupação
da copropiedad versionada com base legal (curta permitida/proibida/sem regra no
regulamento, tetos de hóspedes/noites, taxa de uso só com base); estadia curta
autorizada (Airbnb/Booking/direta) com check-in/check-out notificados;
**cadastro completo e simples de inquilinos temporários** — todos os que
pernoitam, individualmente, documento no cofre cifrado, essencial **<2 min**
(p95 medido); credencial QR temporário/PIN/NFC com expiração e validação
offline na portería; **controle de chaves** (inventário, custódia, entrega/
devolução, emergência lacrada, cópia, perda, não devolvida no check-out);
detecção proporcional de locação curta não autorizada (sinaliza, humano decide,
0 sanções automáticas); contestação para todas as partes; direitos Ley 1581.

**Não entra:** imobiliária/arrendamento/venda e preço de diária/arriendo
(descartado no blueprint B22; vitrine M27 cobre demanda); pagamento de estadia
hóspede↔anfitrião ou de arriendo no app (D20 — só pagamento do condomínio);
declaração de legalidade da locação, despejo, retenção de documento físico,
multa automática; reconhecimento facial, scraping de Airbnb, documento+selfie
de visitante (recusados com motivo no desenho 03 §1); folha do trabajador de
unidade (M72 trata autorização do trabalhador; aqui só o vínculo F2 e acesso);
assembleia/voto em si (M10 consome `can_vote`/mandato daqui); portería geral
(M3 consome credencial/minuta daqui).

**Público:** proprietário residente/não residente, inquilino, huésped
temporário (sem conta), familiar, visitante, trabajador, apoderado, consejo,
admin_ph, administradora, portería, vizinhos, contador/revisor, autoridade,
plataforma. **Épicas:** fundação do vínculo + portería/credencial (corte
vendável 6,0 sem-equipe), E-AIR (estadia/chaves/notificações), E-REG (cadastro
temporário 7,0; corte 3,5) — total estimado 15,5 sem-equipe no desenho.

## 2. Bloqueios

Estado vigente desta spec e do [índice de módulos](../../modulos/README.md)
(o fechamento do gate de enquadramento vive aqui e no índice — D25,
2026-12-13).

| Gate/decisão | Estado | Efeito |
|---|---|---|
| **G-M79-ENQUADRAMENTO** (D-M79-1) | **fechado — D25 (Julio, 2026-12-13)** | **Módulo novo M79 decidido** (não expandir M1+M18), com fronteiras nomeadas; supera o registro "zero módulo novo além de M76/M77/M78" da varredura de cobertura. M79 segue `planejado` · 0% · P1 · SD: migration continua sem slot e os gates abaixo seguem abertos. Não trava o corte vendável do piloto |
| G-M79-LEGAL-CO | aberto `[PENDENTE-ASESOR]` | 12 perguntas do desenho (04c §12.2/05): voto de arrendatário, documento/retenção de huésped e visitante, taxa de uso, tetos, RNT/TRA/SIRE, Fontur, medida de proteção, menor, estrangeiro — antes de prometer ao cliente |
| D-M79-REGISTRO | decidida (Carlos, 2026-12-16, por delegação do Julio): registro com validação posterior como padrão; aprovação prévia é opção de política | Huésped por registro com validação posterior (recomendado) vs. aprovação prévia por estadia (configuração da política, não padrão) |
| D-M79-INTEGRACAO | decidida (Carlos, 2026-12-16, por delegação do Julio): registro manual assistido no piloto; iCal sem scraping em fatia posterior | Prioridade Airbnb/iCal (importar sem scraping) vs. registro manual assistido no piloto |
| D6 | decidida | WhatsApp não oficial Baileys via M74, opt-in, número da administradora, fallback email/push |
| D19 | decidida | QR padrão, NFC também vale, leitura só pelo app; PIN sem email na portería como credencial complementar offline |
| D20 | decidida | Só pagamento do condomínio no app; estadia/arriendo pagos por fora, sem campo de preço nas tabelas |
| D21 | decidida | Contato residente↔condomínio e condomínio↔administradora via SAC, registro de saída, transcrição de voz |
| Migration | sem slot | 5 fatias na fila viva, um turno por vez, fora do journal até o turno; policy nova sempre `TO gestiaph_app` (regra C) |

## 3. Atores, permissões e matriz de partes

### 3.1 Permissões (resumo; detalhe P-01…P-16 no desenho 03 §4.2)

| Ação | platform | administradora | admin_ph | consejo | portería | proprietário | inquilino/anfitrião | huésped/visitante |
|---|---|---|---|---|---|---|---|---|
| Criar vínculo | ✖ | ✔ vinculado | ✔ | ✖ | ✖ | própria unidade | autorizar familiar/huésped | ✖ (link completa dados) |
| Aprovar/rejeitar vínculo | ✖ | ✔ sem autoaprovar | ✔ segregação | N2/casos | ✖ | ✖ | ✖ | ✖ |
| Política de ocupação | ✖ | propõe | publica versão | aprova/propõe à asamblea | lê | lê | lê | lê regras da estadia |
| Emitir/revogar credencial | ✖ | ✔ | ✔ | ✖ | revoga em emergência registrada | própria unidade | próprios huéspedes | usa a própria |
| Validar entrada/check-in/out | ✖ | ✖ | lê minuta | ✖ | ✔ mínimo necessário | lê própria unidade | lê própria estadia | apresenta QR/PIN |
| Entregar/receber chave | ✖ | ✔ | ✔ | emergência c/ testemunha | ✔ custódia | própria | própria/huésped | recebe/devolve registrado |
| Ver documento de huésped | ✖ | mascarado | mascarado/cofre por papel | ✖ | últimos 3 dígitos, nunca a foto | próprio huésped mascarado | próprio huésped mascarado | o próprio |
| Contestar / meus dados | ✖ | ✔ | ✔ | N2 | ✔ instrução contrária | ✔ | ✔ | ✔ via anfitrião/admin/SAC |

### 3.2 Matriz de partes do ecossistema (16 partes, desenho 03 §3)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Proprietário residente | morar, votar, autorizar ocupantes | voto por coeficiente, cartera, autorizar | cuota, regulamento, declarar ocupantes, responder por huéspedes | sua unidade inteira | quem ocupa/autoriza | cuota (+taxa se anfitrião) | tudo da unidade |
| Proprietário não residente | rentabilizar sem devedor surpresa | saber quem ocupa, aprovar subarrendo/curta, paz y salvo | cuota solidária, autorizar por escrito, RNT se anfitrião | ocupação/cartera (não a vida do inquilino) | autorizações estruturais | se inquilino falha | cobrança e flag |
| Inquilino/arrendatario | estabilidade, privacidade, serviços | uso conforme contrato/regulamento, PQRS, reservas | arriendo fora do sistema, cuota se contrato diz, declarar familiares/huéspedes | serviços/cartera conforme responsabilidade | visitas/familiares no teto | o que assumiu | taxa, flag, dado |
| Huésped temporário | entrar sem burocracia, privacidade | acesso na janela, regras/emergência, Ley 1581 | regulamento, capacidade, sair no check-out | só regras + credencial (sem conta) | nada na PH | ao anfitrião, fora do app (D20) | dado e bloqueio via anfitrião/admin |
| Visitante | entrar rápido, minimização | acesso autorizado | identificar-se proporcionalmente, sair no prazo | nada do sistema | nada | nada | coleta excessiva |
| Familiar/household | morar como família | acesso/serviços como ocupante | regulamento; responsável declara | serviços conforme permissão | visitas próprias no teto | nada direto | dado próprio |
| Trabajador de unidade | acesso digno, sem exposição | acesso no horário, privacidade | horário/regras; empregador registra | sua credencial/horário | nada | nada | dado |
| Apoderado | agir pelo mandante sem virar dono | exercer poder no alcance/prazo | não exceder o poder, prestar contas | só escopo do poder | pelo mandante nesse escopo | nada próprio | recusa do poder |
| Consejo | governar sem virar porteiro | política, N2, agregados/casos | devido processo, não expor nomes, ata | agregados + casos | política/exceções/N2 | nada | como proprietário também |
| Administrador (admin_ph) | operar com evidência e fila clara | validar, aprovar/rejeitar com motivo, abrir caso | segregação, prazos, sigilo | vínculos/evidências do tenant | validação e N1 | nada | decisão do consejo internamente |
| Administradora | escala multi-conjunto sem misturar dados | operar vinculados, comparável agregado | isolamento, traspaso sem derrubar residente | só link ativo | operação delegada | nada da unidade | via contrato |
| Portería/vigilância | turno seguro, decisão em segundos | ver o mínimo, minuta, escalar dúvida | não cobrar, não reter documento, não expor | nome/unidade/vigência/últimos dígitos/chaves | entrada pela credencial | nada | instrução contrária via supervisor |
| Residentes vizinhos | sossego, regra igual | PQRS com fato, política vigente | não vigiar/harassar; relatar fato | política e agregados (nunca huésped de quem) | via asamblea | cuota | omissão da administração |
| Plataforma GestiaPH | produto vendável, dado íntegro | agregado anonimizado, support auditada | RLS regra C, Ley 1581, 0 sanção automática | metadado/agregado | produto, não casos | infra | via contrato |
| Contador/revisor fiscal | fechar mês auditável | ler taxa/acertos e trilha | sigilo, lançamento compensatório | financeiro da ocupação (não documento) | classificação contábil | nada | lançamento ao administrador |
| Autoridade (alcaldía/MinCIT/DIAN/juez/SIC) | norma turística/fiscal/dado | requerer pelo canal legal, ordenar | devido processo, pedido proporcional | só o requerido, entrega registrada | fora do sistema | nada | — (cumpre e registra) |

Notas: anfitrião é papel momentâneo de proprietário/inquilino (I8), não parte
separada; menor é contagem sob responsável adulto, sem documento/credencial
própria; profissional classe C/R entra por engagement/mandato e só vê vínculo
se o mandato disser.

### 3.3 Telas por contexto (26 base + 15 estadia/chaves + 11 cadastro; huésped 0)

Navegação primária em toda tela de vínculos: abas
**`Propietarios | Inquilinos | Fuera de rama`**, filtro por subdivisão, depois
status/vigência; criar vínculo começa por "¿Es propietario o inquilino?".

| Contexto | Telas |
|---|---|
| Plataforma L0 | Adoção por tenant (agregado); support session escopo ocupação; retenção/anonimização |
| Administradora | Fila de validações multi-conjunto; ocupação comparada agregada; traspaso de vínculos; lote de estadias |
| Condomínio/admin | Vínculos por unidade; fila aprovação/evidência; política versionada; casos/flags e entregas a autoridade; handover; autorizações de curta; chaves/custódia; cadastro temporário |
| Portería (role) | Validar QR/PIN/documento (últimos 3 dígitos); chegadas/saídas de hoje; minuta offline; entregar/receber chave; contagem de turno |
| Governo/consejo | Política e lacunas do regulamento; mandatos de asamblea; contestação N2 e casos |
| Residente/unidade | Minha unidade: quem ocupa; autorizar arrendatario/huésped/familiar; credenciais e visitas; estadia curta e cadastro <2 min; política vigente; contestar/meus dados |
| Profissional-condomínio (C) | Contador/revisor: taxa e acertos; abogado do conjunto: caso com dossiê |
| Profissional-residente (R) | Abogado do residente: defesa no caso do cliente; contador: responsabilidade do cliente |
| Huésped/visitante | **Zero telas de produto** — credencial QR/PIN, regras e link seguro sem conta para completar os próprios dados |

## 4. Histórias e regras de negócio

- **US-1** Como admin_ph, quero cadastrar vínculo escolhendo ramo e subdivisão
  com evidência e vigência, para saber quem ocupa cada unidade e a que título.
  **Aceite:** par `(branch, subdivision)` fora do catálogo é rejeitado;
  `fuera_de_rama` sem justificativa falha; inquilino sem autorizante e
  proprietário sem % (salvo exceção registrada) não ativam.
- **US-2** Como proprietário não residente, quero autorizar arrendatario/
  subarrendo/curta e ser notificado, para não virar devedor surpresa.
  **Aceite:** autorização registrada com escopo/prazo; toda estadia da unidade
  notifica o proprietário (M74, opt-in); revogar encerra credenciais na mesma
  transação lógica com evento.
- **US-3** Como consejo/admin, quero publicar política de ocupação versionada
  com `legal_basis_ref`, para teto/taxa só valerem com base no regulamento.
  **Aceite:** sem base legal, teto não bloqueia e taxa não emite; silêncio do
  regulamento é estado próprio (`sin_regla_en_reglamento`), nem autorização
  nem proibição; versão vigente é a que vale para a estadia criada.
- **US-4** Como anfitrião autorizado, quero registrar estadia curta (<30 dias)
  e que check-in/check-out sejam notificados a mim, à portería e ao huésped.
  **Aceite:** estadia ≥30 dias orienta vínculo I1 (Ley 820) e não confirma como
  curta; capacidade/tetos/RNT validados; check-in real gera notificação
  deduplicada (M74/D6) respeitando quiet hours/Ley 2300; no-show e
  `checkout_pendiente` têm fechamento humano com motivo.
- **US-5** Como anfitrião, quero cadastrar todos os que pernoitam em <2 min
  (essencial), com documento no cofre, para o huésped entrar sem fila.
  **Aceite:** p95 do essencial <2 min medido em `stay_registration_session`;
  sem `completa_para_acceso` não há QR/PIN nem entrega de chave (gate no
  banco); portería vê últimos 3 dígitos e nunca a foto; OCR só com confirmação
  humana; link seguro sem conta, reuso com consentimento, rascunho, lote e
  importação sem scraping completam sem duplicar dado sensível.
- **US-6** Como portería, quero validar QR/PIN offline e registrar
  entrada/saída na minuta única, para decidir em segundos sem ser juiz.
  **Aceite:** QR assinado sem dado pessoal, PIN só hash com rate-limit;
  credencial expirada/revogada/fora da janela nega com motivo mínimo; eventos
  offline sincronizam idempotentes; huésped não vira visitante duplicado.
- **US-7** Como admin/portaría, quero controlar chaves por unidade/zona
  (inventário, custódia, entrega/devolução, emergência lacrada, cópia, perda),
  para nenhuma chave circular sem registro. **Aceite:** entrega sem
  `key_event` não existe; 1 custódia vigente por chave; lacre rompido exige
  testemunha e notificação imediata; cópia só de autorização aprovada;
  check-out não fecha `completada` com chave não devolvida sem ocorrência.
- **US-8** Como vizinho/admin, quero sinalizar suspeita de curta não autorizada
  com sinais proporcionais, para humano decidir sem vigilância abusiva.
  **Aceite:** flag com explicação e estado; nenhuma multa/bloqueio automático;
  vizinho nunca vê quem é huésped de quem.
- **US-9** Como qualquer parte, quero contestar vínculo, taxa, flag ou dado e
  exercer direitos Ley 1581, para devido processo. **Aceite:** contestação
  abre `en_disputa` sem suspender acesso de quem mora por si só; taxa
  contestada não vira mora; `GET /mis-datos` devolve o próprio dado mascarado.

**Regras:**

- **RN-1** Ramo é atributo do vínculo temporal, imutável após `activo`; troca
  de ramo = novo vínculo, história preservada. Mesma pessoa pode ser
  proprietária numa unidade e inquilina em outra.
- **RN-2** Linha CO: <30 dias = vivienda turística/hospedaje; ≥30 dias = Ley
  820; o canal (Airbnb/Booking/direta) não muda a natureza. Proibir/limitar
  curta só com regulamento registrado; reformar destinação exige 70% dos
  coeficientes (Ley 675 art. 46) `[PENDENTE-ASESOR]` na aplicação ao caso.
- **RN-3** RNT prévio do anfitrião quando exigível (renovação 1 jan–31 mar),
  TRA por huésped, SIRE para estrangeiro, parafiscal Fontur não transferível —
  a plataforma registra evidência/vigência, não declara legalidade
  `[PENDENTE-ASESOR]`.
- **RN-4** Exclusividade: 1 ocupação principal ativa por unidade/período;
  titularidade ativa soma ≤100%; subarrendatario dentro do contrato-mãe;
  huésped dentro da autorização do anfitrião.
- **RN-5** Credencial só para vínculo/estadia ativos ou janela futura de
  huésped, morre com vínculo/check-out/cancelamento; QR/NFC lidos só pelo app
  (D19), PIN complementar sem email.
- **RN-6** Documento de huésped: cofre cifrado M16, hash/índice cego fora dele,
  máscara por papel, retenção curta e anonimização registrada (12 meses após
  check-out no desenho, confirmar no gate legal); retenção física, selfie e
  facial proibidos.
- **RN-7** Dinheiro: taxa de uso só com base no regulamento, lançamento M8 com
  `Idempotency-Key`; estadia/arriendo nunca pagos no app (D20); nenhuma tabela
  guarda preço de diária/arriendo, depósito em custódia ou biométrico.
- **RN-8** Notificação é intenção M74 (D6 Baileys opt-in, fallback), dedupe por
  estadia/template/destinatário/gatilho; contato residente↔condomínio via SAC
  com registro de saída e transcrição (D21); cobrança respeita Ley 2300.
- **RN-9** Agente sinaliza e propõe; suspensão/revogação por infração, multa e
  bloqueio exigem humano com motivo. Vencimento automático é reversível e
  verificável.
- **RN-10** Quem sai perde acesso: encerrar vínculo revoga credencial e
  projeção `unit_membership`; login sem vínculo ativo não acessa a unidade.

## 5. Modelo de dados

Planejado; enquadramento decidido (D25, 2026-12-13 — G-M79-ENQUADRAMENTO
fechado); migration em fatias na fila viva, ainda sem slot.
**Toda tabela:** `id uuid PK`, `coproperty_id uuid NOT NULL`, `country_code
char(2) NOT NULL` (`CO`), timestamps, FK composta `(id, coproperty_id)`,
`ENABLE + FORCE ROW LEVEL SECURITY`, policies **`TO gestiaph_app`** (regra C),
grants mínimos, teste de policy por tabela. Leitura de residente exige escopo
de unidade no banco (`unit_id = current_setting('app.unit_id')` quando papel de
unidade); portería lê por view mínima `security_invoker`. Append-only sem
`UPDATE`/`DELETE` para `gestiaph_app`, hash-chain ancorada em M34.

**Catálogo global** `occupancy_bond_kind` (sem `coproperty_id`, leitura para
`gestiaph_app`): `branch`, `subdivision` (24), rótulos es-CO,
`requires_valid_to`, `requires_authorizer`, `can_vote`,
`is_primary_occupancy_candidate`, `country_code`.

| Grupo | Tabelas (colunas essenciais; PII marcada) |
|---|---|
| Vínculo (03) | `occupancy_bond` (`unit_id`, `person_id`, `branch`+`subdivision` FK ao catálogo, `branch_exception_reason`, `status` 11 estados, `valid_from/valid_to`, `origin`, `authorized_by_bond_id`, `policy_version_id`, `ownership_pct`, `is_primary_occupancy`; PII via pessoa) · `bond_event` append-only · `bond_evidence` (tipo, hash, cofre M16, verificação, retenção) · `bond_financial_responsibility` (pagador, %, avisos) · `representation_mandate` (escopo, vigência, poder) · `occupancy_policy` (versões, `legal_basis_ref`, modo de curta, tetos, taxa, horários, campos de cadastro) · `access_credential` (`qr_app|qr_temporal|pin|nfc`, hash, janela, usos, escopo, revogação) · `access_event` append-only · `occupancy_flag` · `occupancy_handover` |
| Estadia curta (04c) | `unit_short_stay_authorization` (anfitrião, política, `rnt_number/rnt_valid_to`, `max_guests`, status) · `short_stay` (janela prevista/real, `guests_count`, status 10, `channel`, `external_ref`, `fee_charge_ref` M8, `completeness_status`) · `short_stay_guest` (principal/acompanhante, documento mascarado/hash — PII sim, `is_minor` só contagem, responsável) · `short_stay_event` append-only · `stay_notification` + `stay_notification_receipt` append-only (intenção M74, `dedupe_key` única) · `short_stay_incident` |
| Chaves (04d) | `key_asset` (12 classes, `serial_code` único por tenant, cópia de, emergência lacrada + `seal_number`, status 10) · `key_custody` (projeção, 1 vigente por chave) · `key_loan` (empréstimo, janela, gate de completude) · `key_event` append-only (entrega/devolução/conteo/lacre/cópia/perda) · `key_copy_authorization` |
| Cadastro temporário (05c) | `short_stay_import_source` (API/iCal/lote, segredo cifrado M16, consentimento) · `short_stay_import_item` (hashes, dedupe) · `guest_completion_link` (`token_hash`, escopo, expiração) · `guest_identity_ref` (índice cego HMAC, cofre, escopo anfitrião) · `guest_reuse_consent` append-only · `stay_bulk_import` + `stay_bulk_import_row` · `stay_registration_session` (telemetria <2 min, sem PII) |

**Estendidas:** `person` (+`party_kind natural|juridica`), `unit_membership`
(+`bond_id`, vira projeção do vínculo; escrita direta proibida por grant),
`visitor_log` (+`bond_id/credential_id/short_stay_id/unit_id`, minuta única),
`unit` (destinação curta), cofre M16 (evidência de ocupação), `access_credential`/
`access_event` (+estadia/huésped, `check_kind`).

**Invariantes no banco:** exclusão temporal da ocupação principal e da estadia
confirmada (`EXCLUDE USING gist`); titularidade ≤100%; `valid_to>=valid_from` e
obrigatório para I7/I5/F1/F3; credencial/chave de huésped só com
`completa_para_acceso` (trigger, US-5); exatamente 1 principal adulto por
estadia; menor sem documento/credencial e com responsável; capacidade ≤ menor
entre política e autorização; duração <30 dias em toda via de entrada
(manual/importação/lote/link); dedupe de importação/lote/notificação; link não
cria conta nem alcança outra estadia; reuso só mesmo tenant+anfitrião com
consentimento ativo; custódia única e entrega transacional com `key_event`;
anonimização é transição registrada, agregados sobrevivem sem pessoa.

**Seed es-CO:** "Conjunto Mirador del Parque" — 18 cenários de vínculo (um por
ramo/subdivisão representativa + fora de ramo), 14 de estadia/chaves e 16 de
cadastro temporário sobre o mesmo conjunto: proprietário residente/não
residente, arrendatario, subarrendo, comodato, familiar com menor, curta
autorizada com RNT e check-in/out notificado, curta proibida/sem regra,
huésped recorrente com reuso consentido, link completado, lote com erro,
chave lacrada, chave não devolvida, flag em revisão, contestação. Sem dado
pessoal real; documentos fictícios no cofre; fuso `America/Bogota`.

## 6. API

Base `/v1/coproperties/:copropertyId/ocupacion`. Erros tipados:
`403 forbidden_role|segregation_violation`, `404 not_found` (cross-tenant não
vaza), `409 bond_conflict|stay_overlap`, `422 policy_forbids_short_stay|
capacity_exceeded|evidence_missing|credential_expired|credential_revoked|
registration_incomplete`, `429 rate_limited`. Escrita financeira (taxa M8) e
sincronizável (offline, lote, importação) exige `Idempotency-Key`.

| Método e caminho | Papel |
|---|---|
| `GET /catalogo-ramos` · `POST /vinculos` · `GET /vinculos?branch&subdivision&status&unitId` | conforme §3.1; ramo é filtro primário |
| `GET /vinculos/:id` · `POST /vinculos/:id/evidencia|aprobar|rechazar|terminar|revocar|suspender` | solicitante/aprovador segregado |
| `POST /vinculos/:id/responsabilidad-financiera|handover` · `POST /mandatos` · `POST /mandatos/:id/revocar` | admin/proprietário/mandante |
| `GET /politica` · `POST /politica/versiones` | leitura ampla; escrita consejo/admin com `legal_basis_ref` |
| `POST /unidades/:unitId/autorizacion-corta` · `POST /estadias` · `GET /estadias/:id` | anfitrião/admin |
| `POST /estadias/:id/huespedes` · `POST /estadias/:id/enlace-completar` · `POST /enlace/:token/completar` | anfitrião; huésped sem conta, escopo do link |
| `POST /estadias/importar` · `POST /estadias/lote` · `GET /estadias/lote/:id` | anfitrião/admin, idempotente |
| `POST /vinculos/:id/credenciales` · `POST /credenciales/:id/revocar` | anfitrião/responsável/admin; gate US-5 |
| `POST /porteria/validar` · `POST /porteria/sincronizar` · `GET /porteria/hoy` | portería, resposta mínima |
| `GET /llaves` · `POST /llaves/:id/entregar|devolver|reportar-perdida` · `POST /llaves/:id/copia` · `POST /porteria/conteo-llaves` | admin/portaría conforme custódia |
| `GET /flags` · `POST /flags/:id/revisar` · `POST /contestaciones` · `GET /mis-datos` | admin/consejo; parte afetada |

Contratos Zod planejados: `packages/contracts/src/ocupacion.ts`,
`ocupacion-corta.ts`, `ocupacion-registro.ts` (ramo discriminado, vínculo,
estadia, huésped, credencial, chave, link, lote; campos es-CO na API do tenant).

## 7. Eventos

Outbox M73; payload mínimo sem documento/preço: `coproperty_id`, IDs de
vínculo/unidade/estadia, ramo/subdivisão, timestamp.

| Evento | Consumidores |
|---|---|
| `ocupacion.vinculo_activado|terminado|revocado|vencido` | M2/M3 acesso, M8 responsabilidade, M10 voto, M74 |
| `ocupacion.estadia_confirmada|check_in|check_out|no_show|cancelada` | M74 notifica anfitrião/portaría/huésped/proprietário, M14/M75 |
| `ocupacion.registro_completo_para_acceso` | credencial/chave liberadas, M74 |
| `ocupacion.credencial_emitida|revocada` · `ocupacion.acceso_registrado` | M3 portería, M21 segurança |
| `ocupacion.llave_entregada|devuelta|no_devuelta|perdida|sello_roto` | M74 imediato ao responsável/admin, M11 se troca de fechadura |
| `ocupacion.flag_abierta` · `ocupacion.contestacion_abierta` | SAC M33, M25 caso, M74 |
| `ocupacion.taxa_uso_emitida` | M8 lançamento idempotente, M13/M45 |

## 8. Requisitos não funcionais

- Fuso `America/Bogota`; check-in/out e janelas em hora local; locale es-CO
  (huésped pode ter `guest_locale` no link); COP só na taxa M8.
- Privacidade Ley 1581: minimização, máscara por papel, cofre cifrado, índice
  cego, retenção curta de documento e anonimização registrada; log sem
  documento/telefone/corpo de mensagem.
- Auditoria M34 em toda transição; append-only com hash-chain; entrega a
  autoridade registrada com escopo.
- Offline na portería (validar QR/PIN, minuta, chave) com sincronização
  idempotente e conflito sinalizado; cadastro com rascunho/offline no app/web.
- Simplicidade medida: essencial <2 min p95 (definição fechada no desenho
  05c §6.1), 4 camadas/31 campos com defaults primeiro; acessibilidade no link
  do huésped e nas telas de portería.
- Rate-limit em PIN, link de conclusão e importação; segredo (iCal/OAuth/token)
  cifrado no cofre ou hash, nunca em claro.

## 9. Estado real no repo (2026-12-12)

**Zero código do módulo.** Conferido neste worktree (main `ec9cb33b`): nenhuma
ocorrência de `occupancy_bond`, `short_stay` ou `key_asset` em
`apps/`/`packages/`. Evidência do desenho 01: só 2 relações pessoa↔unidade
(`copropietario`, `residente`) lidas sem rota/tela de criar/encerrar/listar
(só seed/SQL); `inquilino` com 0 ocorrências no clone à época; visitante é
lista somente-leitura sem unidade/documento/check-out; `memberships` sem
vigência/revogação (quem sai mantém login). Das 26 situações avaliadas:
0 suportadas, 8 parciais, 5 só spec, 13 ausentes. Completude honesta: **0%** —
o desenho completo (40 situações, 16 partes, tabelas/rotas/telas/testes) é
documentação, não implementação.

## 10. Testes

Mapeados a US/RN; cross-tenant, role e parte obrigatórios (46 base + 60
estadia/chaves + 64 cadastro no desenho; aqui os que travam defeito plausível):

| ID | Mapeia | Caso |
|---|---|---|
| T-1 | US-1/RN-1 | `(branch,subdivision)` fora do catálogo e `fuera_de_rama` sem motivo → 422; trocar ramo de vínculo ativo falha |
| T-2 | US-2/RN-10 | Revogar autorização mata credencial e projeção; ex-ocupante não acessa unidade |
| T-3 | US-3/RN-2 | Sem `legal_basis_ref`: teto não bloqueia, taxa não emite; `sin_regla` registra sem autorizar/proibir |
| T-4 | US-4/RN-2/3 | Estadia ≥30 dias não confirma como curta; RNT vencido bloqueia confirmação nova, não estadia em curso |
| T-5 | US-4/RN-8 | Check-in notifica 1 vez (dedupe), sem opt-in suprime registrado, quiet hours/Ley 2300 respeitados |
| T-6 | US-5 | Sem `completa_para_acceso`, INSERT de credencial e `key_loan` falham no banco; p95 essencial <2 min no seed |
| T-7 | US-5/RN-6 | Portería recebe últimos 3 dígitos e nunca foto/documento; link vencido/revogado/outra estadia → resposta genérica |
| T-8 | US-6/RN-5 | QR expirado/revogado e PIN com tentativas negam; lote offline reenviado não duplica minuta |
| T-9 | US-7 | Entrega sem `key_event` impossível; lacre sem testemunha falha; check-out com chave fora abre ocorrência, não fecha |
| T-10 | US-8/RN-9 | Flag não gera multa/bloqueio; vizinho não lê huésped de outra unidade (parte) |
| T-11 | US-9 | Contestação não suspende morador nem vira mora; `mis-datos` só o próprio dado |
| T-12 | §5 regra C | Toda policy `TO gestiaph_app` + FORCE RLS; cross-tenant 404; classe R sem mandato não lê vínculo de terceiro |
| T-13 | RN-4 | Segunda ocupação principal sobreposta e titularidade >100% falham no banco |
| T-14 | D20/D21 | Nenhuma rota recebe preço/pagamento de estadia; contato de saída registrado no SAC |

## 11. Debate e decisões

Debate simulado da equipe completa (2026-12-12), resumido — não é decisão do CEO.

| Papel | Posição / objeção-condição |
|---|---|
| CEO | Decidiu G-M79-ENQUADRAMENTO: módulo novo M79 (D25, 2026-12-13), sem travar piloto |
| CTO | Vínculo como entidade; projeção `unit_membership` protege consumidores atuais |
| SD | Dono; taxonomia de dois ramos no dado e na tela, fronteiras M1/M3/M10/M18/M72 nomeadas |
| SA | Gate de completude e exclusões no banco, não só na API |
| DP | 5 eixos separados (titularidade, ocupação, acesso, financeiro, representação) |
| CPO | Cadastro <2 min é o produto; formulário completo sem fricção por camadas |
| CFO | Taxa só com base legal e lançamento M8; sem take-rate de estadia (D20) |
| COO | Portería decide em segundos, offline, sem julgar contrato |
| CMO | Sem impacto direto; curta autorizada é argumento de venda, não promessa legal |
| CHRO | Trabajador F2 sem exposição; vínculo laboral é do empregador-unidade/M72 |
| CCO | Não vender "Airbnb liberado": vender registro, política e evidência |
| CCS | SAC único (D21) para conflito de ocupação; contestação com devido processo |
| CSO | Documento em cofre, máscara, índice cego; facial/scraping recusados |
| Legal | Gate CO com 12 perguntas antes de prometer; plataforma não declara legalidade |
| Crítico | C-1: módulo novo pode virar silo — fronteiras e projeção mitigam; C-2: cadastro completo pode virar burocracia — gate só no acesso, essencial <2 min medido; C-3: detecção pode virar vigilância — sinais proporcionais, humano decide |

| ID | Decisão | Fonte | Estado |
|---|---|---|---|
| D-M79-1 | Módulo novo M79 vs. expandir M1+M18 | desenho 03 §4.1 | **decidida — módulo novo M79 (D25, Julio 2026-12-13); gate G-M79-ENQUADRAMENTO fechado** |
| D-M79-2 | Registro com validação posterior vs. aprovação prévia | desenho 04c §12.3 | pendente CEO |
| D-M79-3 | Prioridade integração Airbnb/iCal vs. manual assistido | desenho 05c | pendente CEO |
| D6/D19/D20/D21 | Baileys; QR/NFC só app; só pagamento do condomínio; SAC único | Julio 2026-12-12 | aceitas |
| D25 | Ocupação como módulo novo M79 (fecha G-M79-ENQUADRAMENTO/D-M79-1) | Julio 2026-12-13 | aceita |
| D-M79-4 | Documento/retenção, voto arrendatário, taxa/tetos, RNT/TRA/SIRE | desenho 02/04c | pendente asesor |

## 12. Perguntas abertas

| Pergunta exata | Dono | Prazo |
|---|---|---|
| ~~Registro com validação posterior ou aprovação prévia por estadia como padrão?~~ Decidido: validação posterior (D-M79-REGISTRO) | CEO (Julio) | desenho da fatia de estadia |
| ~~Integração Airbnb/iCal entra no piloto ou registro manual assistido primeiro?~~ Decidido: manual assistido no piloto (D-M79-INTEGRACAO) | CEO (Julio) | planejamento do piloto |
| As 12 perguntas do gate jurídico CO (documento/retenção, voto, taxa, RNT/TRA/SIRE/Fontur, menor, estrangeiro, proteção) | asesor | antes de prometer ao cliente |
| Retenção exata de documento de huésped/visitante e de minuta de acesso? | asesor | antes da migration |

## 13. Riscos e dependências

1. Enquadramento virar silo (módulo novo decidido na D25) → fronteiras nomeadas e projeção `unit_membership` mitigam; gate de enquadramento fechado em 2026-12-13.
2. Prometer legalidade de curta sem regulamento/RNT → RN-2/RN-3 e gate legal.
3. Vazamento de documento de huésped → cofre, máscara, índice cego, T-7/T-12.
4. Burocracia matar adoção do anfitrião → <2 min medido, link, reuso, lote.
5. Dependência de M74 (notificação), M16 (cofre), M3 (portería), M8 (taxa),
   M33 (SAC) e da fila de migrations; sem M74, check-in/out não notifica.

## 14. Fora de escopo

Sem recorte de fase; cada item com dono: imobiliária/venda/Airbnb como negócio
e preço de diária (blueprint B22 descartado), pagamento de estadia/arriendo no
app (D20), declarar legalidade/despejar/multar automático (RN-9), facial/
scraping/selfie de visitante (recusados no desenho 03), folha do trabajador
(M72/externo), voto/assembleia em si (M10), portería geral (M3).

## 15. Backlog

| ID | Item | Épica | Dependência |
|---|---|---|---|
| M79-0 | Decisão de enquadramento e registro no índice de módulos | fundação | **concluído — D25 (Julio, 2026-12-13)** |
| M79-1 | Catálogo de ramos + vínculo + evidência + projeção + seed | fundação | slot migration (M79-0 concluído) |
| M79-2 | Política versionada + autorização + responsabilidade/mandato | fundação | M79-1, gate legal p/ prometer |
| M79-3 | Credencial QR/PIN/NFC + portería offline + minuta única | corte vendável | M79-1, D19, M3 |
| M79-4 | Estadia curta + check-in/out notificado + incidentes | E-AIR | M79-2, M74/D6 |
| M79-5 | Controle de chaves completo | E-AIR | M79-3 |
| M79-6 | Cadastro temporário <2 min: cofre, link, reuso, lote, importação | E-REG | M79-4, M16 |
| M79-7 | Flags, contestação, direitos Ley 1581, anonimização | fundação | M79-1, M33/D21 |
