# 05 · Cadastro completo e simples de inquilinos temporários

**Diretriz do Julio (2026-12-12 14:47 -05):** os proprietários devem
cadastrar **todos** os inquilinos temporários, anexando os dados e o
documento de identificação, assim como outras informações como período
da estadia e qualquer outra informação importante; precisa ser simples,
porém completo. Princípios: matriz de todas as partes do ecossistema;
tudo não coberto passa do brainstorm à documentação pronta para
desenvolvimento. Times sob a Lume (System Designer, Architect, Database,
Design Patterns, Security, Integrations/API, FDE — C assinando).
É desenho/documentação pronto para codar, não implementação.

**Peças deste anexo:**
[05a · Formulário em camadas e regras](05a-formulario-regras.md)
(System Designer/FDE C) ·
[05b · Documento, privacidade e matriz](05b-documento-privacidade-matriz.md)
(Security/FDE C) ·
[05c · Simplicidade e spec delta](05c-simplicidade-spec-delta.md)
(Architect/Database/Design Patterns/Integrations-API C).
Base: [relatório-mestre](README.md),
[04 · Fluxo Airbnb autorizado](04-fluxo-airbnb-checkin-checkout.md)
(04a fluxo, 04b exceções/privacidade, 04c spec, 04d chaves).

## A resposta em uma linha

**Todos os que pernoitam são cadastrados individualmente, com documento
anexado no cofre, num formulário em camadas cujo essencial fecha em
menos de 2 minutos — e sem cadastro completo não nasce QR/PIN nem se
entrega chave.**

## Formulário em camadas (05a)

4 camadas (0 herdada sem digitação · 1 essencial · 2 completa ·
3 revisão/gate), **31 campos tabelados** (F-01..F-31), cada um com nome
es-CO, obrigatório/opcional/condicional, por quê, validação, quem
preenche e quem vê.

- **Essencial (<2 min; solo ~60–90 s, ~12 toques; 1 tela, 3 blocos,
  9 campos digitados):** unidade, período com horas de check-in/out,
  hóspede principal com documento, responsável 24h pré-preenchido,
  contato do hóspede com opt-in, contagem de pessoas.
- **Completa sem fricção (+20–40 s por adulto):** todos os acompanhantes
  adultos com documento; menores como contagem + faixa etária +
  responsável nomeado (sem documento próprio por padrão); veículo/placa,
  pet (animal de assistência separado), canal e código da reserva, RNT
  somente-leitura herdado da autorização (não se digita por estadia),
  acessibilidade/necessidades, contato de emergência, idioma,
  observações com visibilidade separada (portería × interna),
  declarações de regras e aviso de privacidade versionados.
- **Declaração negativa é dado:** "sin vehículo / sin mascota" distingue
  "não declarou" de "declarou que não"; opcional vazio não é incompleto,
  mas declarado "sim" torna o detalhe condicional-obrigatório.
- Família de 4 + carro + pet: ~3–3,5 min pelo anfitrião, ou ~45–60 s
  dele via link de autopreenchimento do hóspede sem conta (ele preenche,
  anfitrião revisa e confirma). Checklist de completude em linguagem
  simples: *"Faltan 2 datos para emitir la credencial"*.

## Documento de identificação (05b)

Reconciliação central com o 04b: **o anexo do documento de cada adulto é
obrigatório no cadastro completo**, reformulando só a PR-02 (foto/arquivo
permitidos pelo canal de cadastro, com consentimento, cofre cifrado,
mascaramento, retenção curta e acesso auditado). As outras 11 proibições
ficam intactas — retenção física do documento segue proibida e reforçada
(PR-01), sem selfie/facial e sem decodificar o código de barras da
cédula (contém biometria). Cadastro sem anexo só como estado provisório
fundamentado, com prazo e dono humano, sem negação automática.

- Envio por **link seguro de uso único do titular** (sem conta, WhatsApp
  não é via oficial de documento) ou anexo pelo anfitrião com ratificação.
- **OCR de lista branca (5 campos)** para pré-preencher, com confirmação
  humana obrigatória e tratamento de erro; OCR nunca confirma sozinho.
- **9 tipos aceitos** CO e estrangeiro (cédula, cédula de extranjería,
  passaporte com MRZ ICAO, PPT/ETPV, outro migratório, documento de
  origem; tarjeta de identidad e registro civil só conferência visual)
  + 5 apoios não primários (*contraseña* não é documento). Validação só
  de formato — a plataforma não emite selo de autenticidade.
- **Conferência na portería:** visual, com devolução imediata; a portería
  vê últimos 3 dígitos e **nunca a foto**.
- **Cofre separado:** envelope encryption, chave por tenant, TLS, URL
  assinada curta, log append-only; matriz campo×parte (12 campos ×
  10 papéis); retenção em 11 categorias (imagem check-out+90 dias, OCR
  bruto ≤7 dias, número anonimizado ≤12 meses); texto completo de
  autorização es-CO com escopos separados; direitos Ley 1581 com prazos
  parametrizados e contestação; **14 itens "nunca pedir"** com motivo
  (motivo de viagem/procedência são da TRA do prestador, não da
  copropiedad). Menor desacompanhado escala (Ley 679/1336), sem score.
- 12 fontes oficiais CO citadas no 05b; **gate jurídico CO com
  12 perguntas**, cada uma com recomendação aplicada e ponto de variação.

## Simplicidade (05c)

- **Importar reserva** Airbnb/Booking/direta: API oficial condicionada a
  parceria, iCal sem identidade (cai em pendente de dados), manual —
  **0 scraping**, nunca pedir senha da plataforma; tabela do que vem × o
  que falta, dedupe e cancelamento.
- **Hóspede recorrente** reusado por referência cifrada + índice cego
  HMAC, escopo tenant+anfitrião, consentimento separado e revogável,
  expiração de 12 meses — sem duplicar dado sensível.
- **Link seguro sem conta** para o hóspede completar os próprios dados:
  token de 256 bits guardado só como hash, escopo de 1 estadia/hóspede,
  expira em 7 dias ou check-in+2 h, idiomas es/en/pt; Baileys só com
  opt-in do hóspede, padrão é o anfitrião compartilhar o link.
- Rascunho com autosave e retomada cross-device (expira em 30 dias),
  edição até o check-in com matriz por momento, **cadastro em lote**
  CSV/planilha multi-unidade (modelo es-CO, dry-run, sucesso parcial,
  expurgo em 24 h), app e web com paridade, offline do anfitrião e da
  portería com tabela de conflitos por tipo de fato (portería vence o
  fato físico), acessibilidade WCAG 2.2 AA testável.

## Regras e gate (05a + 05c)

- **3 níveis de completude:** `borrador` → `esencial_completa` (confirma
  a estadia) → `completa_para_acceso` (todos os adultos identificados
  com documento + menor com responsável + aceite de regras + placa se
  veículo). Gate de completude com **10 itens (G-01..G-10)**, cada falta
  com a frase es-CO exata.
- **Gate no banco:** QR/PIN (`access_credential`) e entrega de chave
  (`key_loan`, 04d) só inserem com `completa_para_acceso` — sem cadastro
  completo, sem credencial e sem chave. Únicas saídas: socorro (E14) e
  registro presencial assistido que completa o gate na portería.
  **10 exceções com dono humano nomeado** (`owner_person_id`);
  0 sanções automáticas.
- Duplicidade por chave de dedupe (código/documento; reimportação
  atualiza, não duplica) e **sobreposição de estadias** na mesma unidade
  bloqueada por constraint de horas; **capacidade máxima** = menor entre
  unidade e política, antes e depois da chegada.
- **Quem cadastra além do proprietário: 8 vias válidas** (coproprietário,
  gestor/co-anfitrião delegado, inquilino longo prazo com autorização
  expressa, admin assistido, portería assistida, link do hóspede sem
  confirmar, importação sem confirmar) com limites duros de delegação:
  mandato, sem subdelegação, ninguém aprova a própria exceção.
- Edição por estado (antes/depois do check-in, reemissão de credencial,
  retificação auditada); cancelamento/no-show revoga credencial, não
  consome teto de noites e não cria pernoite fictício.
- Matriz de **16 partes** do cadastro (05a/05b; + canal de reserva como
  fronteira nomeada), cada linha virando permissão, tela ou teste.
  Brainstorm de 14 ideias: 9 entra · 3 expansão · 2 recusado (formulário
  por WhatsApp; autocadastro na portería como fluxo normal).

## Spec delta e aceite (05c, sobre o 04c sem duplicar)

8 tabelas novas + 6 estendidas, RLS regra C `TO gestiaph_app` em tudo ·
28 invariantes de banco · 26 contratos Zod · 30 rotas (3 públicas do
link) · 11 telas (hóspede: 1 página de link, 0 contas) · 6 templates
N-REG es-CO · seed es-CO com 16 cenários · **64 testes**, incluindo
5 cronometrados/acessibilidade · mais 32 testes DOC-T do 05b e 20 de
aceitação do 05a (deduplicar ao publicar).

**Meta de tempo medida, não prometida:** essencial com orçamento de
75 s típico e **p95 < 120 s**, com definição fechada de medição (t0/t1,
exclusões, scripts cronometrados no seed/E2E em aparelho modesto/4G,
telemetria agregada sem dado pessoal) e critério de aceite no piloto:
p95 < 120 s em ≥30 cadastros reais. Se o gate jurídico exigir campo a
mais, ele entra no nível `completa_para_acceso` e o <2 min é protegido
por link/reuso/importação — nunca afrouxando o gate.

Épicos **E-REG: 6 épicos, 7,0 sem-equipe** incremental sobre
E-AIR-02/03 (deduplicar), **corte vendável 3,5** (essencial + link +
iCal/manual). Migration em 5 fatias F-REG na fila viva, sem slot
prometido, dependências sobre F-AIR nomeadas.

## Números crus

31 campos em 4 camadas · essencial <2 min (p95 medido no seed/piloto) ·
3 níveis de completude · gate 10 itens no banco · 9 tipos de documento ·
11 categorias de retenção · 14 "nunca pedir" · 8 vias de cadastro ·
10 exceções com dono humano · matriz 16 partes · 8 tabelas novas +
6 estendidas RLS regra C · 28 invariantes · 26 contratos · 30 rotas ·
11 telas · seed 16 cenários · 64 testes + 32 DOC-T + 20 aceitação
(deduplicar) · E-REG 7,0 sem-equipe, corte vendável 3,5 · gate jurídico
CO 12 perguntas · 0 contas de hóspede · 0 scraping · 0 documento retido,
0 selfie, 0 facial · 0 QR/PIN/chave sem cadastro completo (exceto
socorro) · 0 sanções automáticas · desenho/documentação, não
implementação.
