---
modulo: M72
estado: planejado
completude: 5
dono: ARQ
prioridade: P2
country_packs_supported: ["CO", "AR", "CL", "PY", "UY", "MX"]
---

# M72 Trabajadores por unidad: especificação completa

> **Estado auditado (2026-12-12):** `planejado` · 5% · P2 · dono ARQ —
> [índice único de módulos](../../modulos/README.md). Spec escrita no padrão de
> 15 seções de [README.md](README.md) a partir dos desenhos datados de
> [funcionarios](../../desenhos/2026-12/funcionarios/README.md) (catálogo e
> fronteiras legais CO, cadastro e portería, spec executável, integrações
> 78/78 e pagamento fora do app). Preparação: `bloqueado` — as 15 seções estão
> completas, mas os gates jurídicos CO da seção 2 e as decisões pendentes da
> seção 11 precisam de asesor/CEO antes da liberação de código. Estado e
> completude do frontmatter são os auditados e não sobem por esta spec:
> código na `main` continua zero (seção 9).
>
> **Decisões que mandam neste módulo:** **D20** — só pagamentos do condomínio
> acontecem no app; serviço de terceiro nunca é pago pelo app, fica só o campo
> de dados de pagamento do trabalhador (Nequi, Daviplata, Bre-B, conta ou QR),
> o comprovante registrado pelo residente e a confirmação do trabalhador.
> **D21** — SAC é o canal único residente↔condomínio e condomínio↔administradora;
> todo contato de saída gera registro no SAC e toda voz é transcrita com áudio
> vinculado, sem que dado trabalhista ou de pagamento vaze para
> admin/consejo/portería. Registro: [decisões](../../product/decisoes.md).
> Jurisdição: **Colômbia (`CO`)** — Ley 675, Ley 1581, Ley 1788/2016,
> Ley 2466/2025, Decreto 0993/2026, `America/Bogota`, locale `es-CO`, moeda
> COP. Regra legal/fiscal é dado por jurisdição (`country_code`), nunca
> constante espalhada no código; Brasil fora do sistema (D-O1).

> **Cobertura de países:** `CO`, `AR`, `CL`, `PY`, `UY`, `MX`. Fonte: decisão do dono por voz em 2026-12-18; confirmação escrita pendente (D-J1). `BR` fica fora do sistema (D-O1). `BO`, `EC`, `PE` e `VE` ficam fora desta rodada.

> **Jurisdição aplicável:** `CO` (implementação atual). Os demais países entram pelo pacote `country_packs/<CC>/`, conforme a [arquitetura multi-país](../../architecture/multi-pais-nucleo-y-adaptadores.md).

> - **Específico da Colômbia (`CO`):** termos citados nesta spec: Ley 675, Ley 1581, Ley 1788, Ley 2466, Ley 1636, Ley 1098, Ley 962, Ley 2300, COP, America/Bogota, es-CO, Nequi, Daviplata; o restante vem de `country_packs/CO/`.
> - **Reaproveitado nos demais países:** núcleo do módulo (modelo com `country_code`, API, eventos, RLS); a variação entra por pacote ou tabela de regras, sem ramo por país no código.
> - **`AR`, `CL`, `PY`, `UY`, `MX`:** os pacotes `country_packs/<CC>/` existem como configuração. Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados: **[PENDENTE-ASESOR]** (`AR`, `CL`, `PY` e `UY` não têm `data_protection.json`). Declarar o pacote não libera o país: exige ADR própria e revisão de gates legais.

## 1. Escopo

**Entra.** Autorização, vínculo e controle de trabalhadores vinculados a uma
unidade — quem trabalha **para o residente, dentro da unidade**: empregada
doméstica interna/externa, diarista, niñera, cuidador, enfermeira domiciliar,
cozinheira, motorista, jardineiro, piscineiro, personal trainer, professor
particular, terapeuta, técnico recorrente, aseo profundo, mascotas, au pair,
mayordomo, escolta, assistente, profissional classe residente, todero/obra e
house sitter (24 tipos, seção 4). O módulo cobre o ciclo completo:

- cadastro pelo residente em camadas (essencial em menos de 2 minutos, 9
  campos; camada completa opcional, 12 campos), documento com foto/OCR em
  cofre cifrado, consentimento do trabalhador em escopos separados (Ley 1581)
  e link sem conta para o trabalhador completar os próprios dados;
- vínculo laboral com a unidade (`unit_worker_engagement`): tipo, regime,
  agenda/janela de acesso, vigência, evidências (contrato/afiliações) em
  cofre, novidades (falta/permiso/incapacidad sem diagnóstico/vacaciones/
  accidente/reconocimiento), assistência derivada da portería e encerramento
  que revoga credencial, chave e PIN na mesma transação;
- controle na portería sobre o M3: credencial QR/PIN/tag NFC offline, sem
  email e sem smartphone obrigatório, dia extra/acompanhante/substituto com
  credencial própria de validade única, fora de horário pede decisão ao
  residente, saída sempre permitida, frequência como relatório simples para
  as duas partes conferirem (não é folha de pagamento);
- pagamento **fora do app** (D20): campo de dados de pagamento informado pelo
  trabalhador (Nequi, Daviplata, chave Bre-B, conta, QR validado, espécie),
  versionado/cifrado/mascarado, com disclosure por vínculo e alerta de troca;
  residente paga por fora, registra o comprovante externo e o trabalhador
  confirma, contesta, marca não recebido ou parcial (ack append-only);
- lembretes informativos genéricos com fonte ao residente empregador
  (formalização, PILA, prima, cesantías, dotação, vencimentos) e exportação
  dos dados que ele cadastrou para o contador/operador PILA externo dele;
- política de passe da copropiedad versionada, agregado classe C com
  k-anonimato (célula <5 suprimida), grant escopado ao profissional classe R
  do residente (contador/abogado), contestação dos dois lados e exceções com
  dono humano nomeado (14, seção 4);
- integrações mapeadas 78/78 módulos (16 fortes, 37 fracas, 25 não por
  desenho — dinheiro/fiscal é recusa desenhada), eventos M73 nomeados antes
  do código e templates es-CO via M74 com opt-in.

**Não entra** (seção 14, cada item com `D-<n>`): pagamento de terceiro pelo
app, folha/PILA própria, score/blacklist do trabalhador, agência de
colocação própria, cadastro de menor de 18 como trabalhador, biometria como
condição de entrada e qualquer regra brasileira.

**Público.** Residente empregador (copropietario/arrendatario ocupante),
trabalhador/diarista (com ou sem conta), empresa/agência que fornece a
pessoa, portería/vigilância, admin_ph, consejo, administradora, vizinhos,
profissional classe R do residente e plataforma. Pedido de campo típico:
"cadastra a empregada da unidade 502" (FDE, auditoria 2026-12-12).

**Épica.** B2.7 Censos/vida do conjunto (Onda 2 do blueprint), épicos
E-FUN-01..12 do desenho (seção 15). M72 já existe no catálogo: materializar,
não criar módulo novo. A identidade/acesso é a camada de ocupação proposta
(M79, vínculo F2 `trabajador_unidad`); o vínculo laboral é do M72; a
portería (M3) é consumidora de credencial. Se o M79 for recusado, o M72 cria
a identidade mínima própria (referência cifrada + consentimento) com custo
adicional nomeado na seção 15 — nenhuma decisão trava o desenho.

**Fronteiras que definem o módulo.**

| Vizinho | Fronteira |
|---|---|
| M52 equipo operativo / pontuação / faltas | Trabalhador da unidade **não é staff do condomínio**: zero ponto nos 1000, zero ranking, zero catálogo de faltas, zero processo disciplinar da PH, sem blacklist nem referência oculta entre casas. Avaliação é memória privada do empregador. Mesma pessoa staff M52 e diarista de uma unidade: dois vínculos sem FK nem leitura cruzada. |
| Condomínio / administradora / plataforma | **Nunca empregador nem coempregador**, nunca intermediário/agência sem registro, nunca folha/PILA, nunca juiz disciplinar. A PH regula a porta, não o contrato. |
| M3 portería / M4 paquetería | M3 valida credencial contra projeção classe A e emite `access_event`; nunca lê o vínculo laboral. Portería registra e não sanciona; documento se exibe, nunca se retém. |
| M2 acceso y roles | Papel `unit_worker` sem virar morador (sem voto, sem cuota, sem zona comum por omissão); GUCs e policies da seção 5. |
| M79 ocupação (proposto) | Identidade F2 + autorizante + vigência de presença. M72 não decide quem mora; diarista não vira ocupante nem entra no censo de pernoite (interna que dorme na unidade: pernoite declarado, censo de emergência conta, sem virar inquilina). |
| M33 SAC (D21) | Contato residente↔condomínio sobre o trabalhador passa pelo SAC; o ticket carrega só metadado classe A. Dado classe B (trabalhista/pagamento) nunca entra no ticket nem é lido por agente SAC/admin/consejo/portería. |
| M8 cartera / M9 pagos en línea | Dinheiro do trabalhador nunca transita por cuota, gateway ou plataforma (D20). Mora do residente e falta de evidência de PILA nunca bloqueiam a entrada do trabalhador. |
| M24 proveedores / M43 portal proveedor | Empresa que contrata com o **condomínio** é fornecedora da PH (score de serviço agregado do contrato com a PH). Empresa que contrata com o **residente** é regime `empresa` do M72; o condomínio não é parte e não avalia. |
| M27 vitrine / marketplace classe residente | Trabalhador contratado via marketplace pode gerar vínculo M72 quando recorrente; diarista ocasional continua classe residente sem M72. M72 não é vitrine, não fixa diária e não cobra comissão sobre o serviço. |
| M16 documentos / M34 compliance / M74 notificaciones | Cofre cifrado de documento/evidência/comprovante (M16), auditoria hash-chain e leitura via grant (M34), avisos com opt-in — WhatsApp via Baileys, não oficial (D6) — sem PIN, documento completo nem valor em template (M74). |

**Classes de dado (mandam em toda a spec).**

| Classe | Conteúdo | Quem lê | Quem nunca lê |
|---|---|---|---|
| **A — Acesso/identidade mínima** | Nome, função em linguagem simples, unidade, janela de hoje, últimos 3 dígitos do documento, tipo de documento, placa se houver veículo, notas para portería, chaves a entregar/receber | Portería (view mínima), admin_ph, empregador, o próprio trabalhador, agência só no vínculo dela | Vizinho, consejo nominal, outra unidade |
| **B — Laboral/pagamento privado** (B-PAY para destino/comprovante/ack) | Contrato, salário/diária, forma/dia de pagamento, destino de pagamento, comprovante, ack, afiliações e evidências, faltas/permisos/incapacidades, avaliação/notas privadas, liquidação de encerramento, motivo detalhado de encerramento | Empregador da unidade, o próprio trabalhador, profissional classe R com grant escopado e prazo | **Admin_ph, administradora, consejo, portería, vizinho, agente SAC, plataforma** — sem policy de leitura (0 linhas), nem sessão de suporte abre |
| **C — Agregado PH** | Contagens por tipo/regime/estado/canal, passagens/dia, credenciais vencidas, chaves fora do prazo — k-anonimato, célula <5 suprimida, sem total monetário | Consejo, admin_ph, administradora | — (não identifica pessoa nem unidade) |

### Telas por contexto

Produto es-CO; trabalhador sem conta tem link de finalidade única, não conta
obrigatória. Conta é opção do trabalhador, nunca condição para trabalhar nem
para receber.

| Contexto | Telas |
|---|---|
| Residente empregador | `Personas que trabajan en mi unidad` (lista por tipo, agenda de hoje, alertas privados, pausar/encerrar) · cadastro em camadas com prévia fiel do que a portería verá · frequência e relatório (com nota de não-folha) · contrato e afiliaciones (evidência, vencimentos) · pagamentos e novidades (registrar, ack pendente) · «Pagar por fuera y registrar» (destino mascarado do par, alerta de troca, revelar auditado ou QR validado, comprovante, estado do ack; texto explícito de que o pagamento é fora do app e não é nómina/PILA/prima) · autorizações avulsas e ocorrências · encerrar vínculo (revogação, chaves, checklist, rotação de PIN) · política de acesso (leitura) |
| Trabalhador com conta (opcional) | Meus vínculos e agendas · meus pagamentos (ack/contestar) e meus dados · «Mis datos de pago» (cadastrar/trocar/revogar destino Nequi/Daviplata/Bre-B/conta/QR validado/espécie, preferência, quais casas têm disclosure, histórico de versões) |
| Trabalhador sem conta | Link de dados/registro próprio (completar/corrigir, consentimentos, própria frequência) · link de confirmar recebimento (ver comprovante do par, confirmar/contestar/não recebido/parcial) — 0 contas, token escopado |
| Agência/empresa | Vínculos dela e proposta de substituto identificado (residente aprova) |
| Portería | Entrada/saída de hoje (busca, PIN/QR/tag, fora de horário em âmbar, só classe A) · registro assistido e entrega/devolução de chave. **0 telas/seções de pagamento** — pagamento não aparece na portería nem condiciona entrada |
| Admin_ph | Passes e credenciais (só A) · fila de exceções/contestações · handover de unidade e cofre com finalidade + log · política de passe, agregado C e entregas a autoridade |
| Consejo | Política de passe + agregado C + contestação N2 de acesso (nome só em caso N2) |
| Administradora | Agregado C comparável multi-conjunto (sem nome, sem unidade, sem valores) |
| Profissional classe R | Engagements concedidos (escopo/prazo visíveis, leitura auditada), incluindo escopos `datos_pago`/`comprobantes` quando concedidos |
| Plataforma | Adoção agregada anonimizada; classe B não tem tela de suporte nem revelação de destino |

## 2. Bloqueios

Cópia datada (2026-12-12); o estado vigente de cada gate está em
[decisoes-autonomas.md](../../programa/gates/decisoes-autonomas.md). Se os
dois divergirem, vale o registro canônico. Desenho de produto, **não
assessoria jurídica**: nenhuma promessa de validade, cálculo ou lembrete com
efeito pode ser vendida antes do gate jurídico. Nenhum gate trava o núcleo
de acesso desenhado (cadastro + credencial + lembrete genérico com fonte);
cada gate trava o que a coluna "Efeito" nomeia.

| Gate | Pergunta exata ao asesor trabalhista CO | Estado | Efeito |
|---|---|---|---|
| G-M72-01 | Ao contratar empresa de aseo/saúde para a unidade, qual a exposição real do residente-beneficiário pelo CST art. 34 (solidariedade) e que cláusula/garantia o lembrete pode sugerir sem virar assessoria? E o que a PH pode exigir para o passe sem virar coempregadora/fiscalizadora? | pendente asesor | Trava exigir evidência para o passe e copy de solidariedade |
| G-M72-02 | Prazo de adequação de vínculos antigos ao contrato escrito (Ley 2466/2025 art. 33), estado operacional do Registro Único de Trabajadores e consequência prática de não registrar após o Decreto 0993/2026? | pendente asesor | Trava afirmar obrigação/prazo de registro em tela |
| G-M72-03 | Onde termina informação genérica e começa consultoria trabalhista regulada? Copy, disclaimer e trilha de fonte bastam para checklist/calendário de formalização, PILA, prima, cesantías e dotação? | pendente asesor | Trava vender lembrete como conformidade |
| G-M72-04 | Pode estimar prima/cotização por dias com parâmetro oficial versionado (SMLMV/auxilio anuais)? Que rótulo e margem evitam responsabilidade por liquidação errada? | pendente asesor | Trava calculadora de custo/prima |
| G-M72-05 | Texto mínimo seguro de modelo de contrato para interna/externa/por dias, anexo de protocolo contra violência/assédio e cláusula de pagamento em espécie ≤30% do SMLMV — quem assina a responsabilidade pelo modelo? | pendente asesor | Trava gerar modelo de contrato no app (até lá, link para fonte oficial) |
| G-M72-06 | Em que ponto vitrine + reputação + pagamento viram gestão/colocação de emprego (autorização SPE, Ley 1636/2013) ou simples intermediário (CST art. 35)? Diarista pode estar na vitrine sem a plataforma virar agência? | pendente asesor | Trava marketplace classe residente com diarista |
| G-M72-07 | Existe fluxo de produto aceitável para trabalhador de 15–17 anos autorizado (Ley 1098/2006), ou manter menor de 18 fora do cadastro é a única posição defensável? E criança que acompanha a mãe trabalhadora? | pendente asesor | Trava cadastrar menor como trabalhador (desenho atual: não cadastra) |
| G-M72-08 | Pessoa natural empregadora doméstica deve reportar SIRE/RUTEC ao contratar estrangeiro/PPT? O que o lembrete pode dizer sem coletar status migratório além do documento de acesso? | pendente asesor | Trava copy sobre estrangeiro/PPT |
| G-M72-09 | O reglamento pode exigir registro prévio de trabalhador recorrente? Pode exigir algo além de identidade + autorização do residente (ex.: ARL de técnico de obra) sem discriminar? | pendente asesor | Trava política de passe exigente (sem `legal_basis_ref`, registra e reporta, não bloqueia) |
| G-M72-10 | Prazos Ley 1581 para registro de acesso, foto, documento no cofre, destino de pagamento e comprovante; responsável/encargado por classe de dado (em especial B com grant classe R); supressão quando há disputa trabalhista em curso; base do registro quando o trabalhador recusa consentimento? | pendente asesor | Trava prometer retenção/supressão como conformidade (padrões da seção 8 são configuráveis) |
| G-M72-11 | Quando au pair/intercâmbio ou cuidador "voluntário" vira relação laboral encoberta e o que o cadastro deve sinalizar? | pendente asesor | Trava fluxo específico de au pair além do cadastro genérico sinalizado |
| G-M72-12 | Se o MinTrabajo pede à administradora lista de trabalhadores por unidade, o que pode/deve ser entregue, com que ordem e registro? Inspeção no domicílio (consentimento escrito ou ordem judicial, salvo perigo iminente)? | pendente asesor | Trava entrega a autoridade além do pontual registrado |
| G-M72-13 | Jornada/descanso da interna (42 h/semana, Decreto 0993/2026) e registro de horas: o que registrar sem virar relógio de ponto obrigatório nem prova de horas extras? Checklist mínimo de liquidação/encerramento e documentos que o sistema pode guardar? | pendente asesor | Trava vender frequência como jornada/liquidação |
| Slot de migration | Slot próprio na fila viva, um turno por fatia (seção 15); não reusar número provisório dos drafts #247/#797 | pendente fila | Trava código com tabela nova fora do turno |
| Par M79 + M72 | Aprovar M79 (ocupação) como camada de identidade, ou recusar assumindo fallback de identidade própria no M72 | pendente CEO | Não trava o desenho; muda custo e reuso (seção 15) |
| Política de passe no piloto | Registro simples (recomendado) × exigir evidência de afiliação para o passe | pendente CEO | Exigir só com `legal_basis_ref` + G-M72-01/G-M72-09 |

## 3. Atores, permissões e matriz de partes

Quem autoriza/revoga é o **ocupante responsável da unidade** (copropietario
residente, arrendatario longo prazo, familiar/comodatario responsável) —
trabalhador de quem mora. Proprietário não residente não cadastra nem vê
frequência de trabalhador do inquilino; se contrata diarista para unidade
arrendada, cadastra como vínculo dele com ciência do ocupante e janela
combinada, sem acesso silencioso à moradia alheia. Agência não cadastra
sozinha nem aprova a própria troca; portería só faz registro assistido com
confirmação do residente. Empregador é sempre residente ou empresa nomeada —
condomínio, administradora e GestiaPH nunca aparecem como empregador,
coempregador ou pagador.

### Papel × ação

`✔` permitido · `✖` negado (sem policy/rota, 0 linhas onde é dado) ·
`✔ própria unidade` / `✔ próprio` escopado.

| Ação | Empregador residente | Trabalhador | Ocupante não empregador | Empresa/agência | Portería | Admin_ph | Consejo | Administradora | Profissional classe R | Plataforma |
|---|---|---|---|---|---|---|---|---|---|---|
| Cadastrar/editar vínculo, agenda, vigência | ✔ própria unidade | ✔ próprio (link/conta, dados dele) | ✖ | propõe pessoa/substituto | ✖ (assistido com confirmação) | ✖ | ✖ | ✖ | ✖ | ✖ |
| Autorizar dia extra/acompanhante/substituto | ✔ própria unidade | ✖ | ✔ visita fora de janela | propõe | registra chegada | decide exceção sem confirmação | ✖ | ✖ | ✖ | ✖ |
| Pausar/encerrar acesso e revogar credencial | ✔ própria unidade, efeito imediato | encerra pelo seu lado (registro) | ✖ | ✖ | supervisor revoga credencial em urgência registrada | executa handover/exceção | ✖ | ✖ | ✖ | ✖ |
| Ver classe A da passagem | ✔ própria unidade | ✔ próprio | ✔ unidade (não B) | ✔ vínculo dela | ✔ view mínima | ✔ | agregado C | agregado C | ✖ | metadado |
| Ver classe B (contrato, evidência, novidades) | ✔ própria unidade | ✔ próprio | ✖ | ✔ engagements da empresa | ✖ | ✖ | ✖ | ✖ | ✔ só com grant escopado/prazo | ✖ |
| Informar/trocar/revogar dado de pagamento (D20) | ✖ (pede cadastro, nunca digita) | ✔ próprio (conta/link); empresa: representante | ✖ | ✔ destino da empresa | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| Revelar destino completo do par | ✔ com disclosure ativa, step-up, auditoria | ✔ próprio | ✖ | ✔ da empresa | ✖ | ✖ | ✖ | ✖ | só com grant `datos_pago` | ✖ (suporte não revela) |
| Registrar pagamento externo + comprovante | ✔ própria unidade | ✖ | ✖ | ✔ da empresa | ✖ | ✖ | ✖ | ✖ | leitura com grant `comprobantes` | ✖ |
| Confirmar/contestar recebimento (ack) | ✖ | ✔ próprio (conta/link/PIN presencial); empresa: representante | ✖ | ✔ representante | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ (agente nunca dá ack) |
| Ver frequência/presença | ✔ própria unidade | ✔ própria | ✖ | só presença do dia se contrato disser | turno atual | em caso/relatório | agregado C | agregado C | com grant | ✖ |
| Abrir documento no cofre | miniatura mascarada | ✔ próprio | ✖ | ✖ | **nunca a foto** | ✔ com finalidade + log | ✖ | ✖ | ✖ | ✖ |
| Publicar política de passe | lê | lê | lê | lê | executa | ✔ com consejo | ✔ propõe/decide | operação delegada | ✖ | ✖ |
| Contestar dado/pagamento/acesso | ✔ N1 com trabalhador; N2 só acesso | ✔ N1; N2 só acesso | ✔ acesso | ✔ registro | escala dúvida | decide N1 acesso/exceção | decide N2 acesso | via contrato | ao empregador | via contrato |
| Pontuar, sancionar, multar, bloquear por informalidade | ✖ no sistema (disciplina é do empregador, fora, com devido processo dele) | — | ✖ | disciplina a sua gente fora do sistema | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |

Autonomia do agente: faixa A = vencer credencial/agenda, lembrete opt-in,
revogar no encerramento registrado, gerar agregado, expirar link; faixa B =
preparar checklist/dossiê de contestação; faixa C, nunca autônomo = encerrar
vínculo, declarar falta grave, calcular liquidação como ato, sancionar,
revelar destino, trocar dado de pagamento, registrar pagamento em nome do
residente, dar ack.

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

Matriz existente ampliada: nenhuma parte é externa ao desenho; cada linha
vira permissão, tela ou teste (seções 6, 10). Se uma tela/fluxo der a uma
parte poder que a matriz não dá (consejo vendo lista nominal, portería
julgando PILA, plataforma fixando diária), a tela está errada.

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Trabalhador por unidade (empregada/cuidador/prestador/diarista) | entrar sem fricção, receber pelo serviço, não ser exposto nem punido por informalidade alheia | autorização vigente, documento protegido (Ley 1581), consentir por escopos, ver/corrigir o próprio registro e frequência, confirmar comprovante, sair sempre, não ter documento retido | dados verdadeiros; usar só a própria credencial; respeitar horário/zonas; devolver chave/tag; dado de pagamento só para quem autorizar | própria autorização, agenda, frequência, destinos e comprovantes (A+B próprios) | consentimento/opt-in/reuso; cadastrar/trocar/revogar destino; confirmar/contestar recebimento; aceitar/encerrar pelo seu lado | recebe do residente fora do app (D20: Nequi/Daviplata/Bre-B/conta/QR/espécie); paga nada ao condomínio | contestar revogação, dado, presença e pagamento (N1 com empregador; acesso N2); via link, administração ou SAC quando o contato é com o condomínio (D21) |
| Copropietario/arrendatario autorizante (empregador residente) | casa cuidada, trabalhador da unidade cadastrado, acesso controlado, não virar passivo laboral por descuido | autorizar/revogar com vigência, pausar/encerrar na hora, ver A+B da sua unidade, grant ao seu contador/abogado | responder pela autorização; é o empregador: contrato escrito, afiliação/PILA, prima/cesantías/vacaciones/dotação conforme a lei; manter dias/horários verdadeiros; informar o trabalhador do registro | trabalhadores da unidade (documento mascarado), frequência, evidências, pagamentos/acks | autorizar/revogar, agenda, chave, suspensão, dia extra, grant classe R | paga por fora e registra comprovante (D20); salário e aportes são dele; troca de fechadura que decidir | ocorrência, gate e registro via admin_ph/SAC (D21); mérito laboral com o trabalhador/autoridade |
| Outro morador / ocupante não empregador | saber quem entra na sua casa e quando; convivência e segurança dos seus | ser informado de agenda/encerramento; privacidade | não dar ordens que criem coempregador de fato sem assumir; respeitar descanso do trabalhador interno | classe A da unidade (não B) | autorizar passagem fora da janela como visita; coautorizar se o responsável delegar | nada, salvo se também emprega | acesso indevido via empregador/SAC |
| Pessoa cuidada (criança, idoso, pessoa com deficiência) | cuidado contínuo e seguro | proteção reforçada; não ser exposta em dado de saúde no app; saída com menor só com autorização expressa de quem tem a guarda | — (não é parte contratante, salvo adulto capaz que contrata o próprio cuidador) | nada do sistema | conforme capacidade/apoio | nada (ou é o empregador) | via responsável/autoridade; canal de alerta sem virar prontuário |
| Agência de gestão e colocação (autorizada SPE) | colocar e cobrar do empregador | cobrar tarifa do empregador; serviços básicos gratuitos ao trabalhador | autorização SPE vigente; não cobrar do trabalhador; não ser empregadora disfarçada; identificar quem envia | vaga/perfil com consentimento; só vínculos dela | pré-seleção; quem propõe como substituto | sua operação; recebe fora da plataforma | imputação sem evidência; exclusão do diretório |
| Empresa empregadora/contratista (aseo, salud en casa/IPS, EST, jardinería) | prestar serviço recorrente com margem; escala e substituição sem re-cadastro total | preço do serviço, autonomia técnica/diretiva; gerir suas pessoas nos engagements da empresa | é a empregadora do seu pessoal: contrato, segurança social, SST, habilitação se saúde (REPS/ReTHUS); substituição registrada e aprovada pelo residente | A+B dos seus engagements; presença do dia se contrato disser | escala/substituição proposta; destino de pagamento da empresa | sua folha; recebe do residente fora do app | glosa do serviço; registro |
| Marketplace classe residente (GestiaPH ou terceiro) | liquidez oferta×demanda na unidade | comissão transparente de quem a lei permitir, fora do valor do serviço doméstico | não virar agência de colocação sem autorização SPE; não fixar salário/diária nem disciplinar; reputação com contraditório | oferta/demanda consentida | regras da vitrine | sua operação | moderação |
| Portería/vigilância | entrada rápida e segura; decisão em segundos; não ser juíza de contrato nem cobradora | ver autorização vigente na entrada (sobre M3); escalar dúvida; socorrer sem cadastro | conferir e devolver documento (exibir ≠ reter), registrar entrada/saída e chave; sem reter documento além do permitido; não fotografar, cobrar ou sancionar | autorizações do turno: nome, unidade, função, horário, últimos 3 dígitos, placa, notas de portería — nunca foto, salário, contrato, pagamento ou outros vínculos | liberar/negar entrada pela credencial/regra objetiva | — | instrução contrária à credencial, via supervisor |
| Admin_ph | controle sem virar empregador do trabalhador; porta regulada; fila clara de exceções | agregado e revogação por regra do conjunto; política de passe; abrir cofre com finalidade; decidir exceção N1 de acesso | trabalhador da unidade não é staff do condomínio (≠M52); não ler classe B; não bloquear por informalidade; sigilo; prazos Ley 1581 e expurgo; contato com residente via SAC (D21) | classe A + agregado C; nome em caso fundamentado | política com consejo; exceção/contestação de acesso; handover sem herdar vínculo | — | apontar autorização indevida; instrução ilegal do consejo |
| Consejo/asamblea | governar sem virar inspetor laboral; regras claras | política de acesso no reglamento/manual; agregado C; N2 de contestação de acesso | devido processo; não pedir nome/salário nem legislar sobre relação trabalhista alheia | agregado C k≥5, sem lista nominal; nome só em caso N2 | política/tolerâncias via assembleia; exceção de acesso | — | como residente na sua unidade |
| Administradora (multi-conjunto) | padrão da carteira; mesmo processo em N conjuntos | agregado C comparável; operação delegada de passe | capacitar portería; isolamento entre tenants; traspaso sem derrubar nem herdar vínculo indevidamente; SAC como canal com o condomínio (D21) | agregado C dos conjuntos com link | política com consejo; operação delegada | assinatura (M60) | via SAC/contrato |
| Vizinho residente | sossego, segurança e regra igual, sem vigilância mútua | política vigente; PQRS com fato concreto | não vigiar rotina alheia nem exigir saber quem trabalha em cada casa | política + agregado C; nada identificável | via assembleia | sua cuota | omissão, por PQRS de fato concreto |
| Profissional classe R (contador/abogado do residente) e profissional regulado de apoio | fechar PILA/liquidação do cliente; prestar o serviço regulado que a plataforma não presta | ler classe B só com grant escopado e prazo, sem GUC de copropiedad; honorários e autonomia profissional | sigilo; não atravessar para outro cliente; assinar/responder pelo que faz | B do grant concedido, leitura auditada | classificação/orientação ao cliente | sua operação | ao empregador/cliente |
| Plataforma (GestiaPH) | autorização rastreável, eventos para M75 definidos antes do código, produto vendável sem virar parte laboral | operar SaaS; agregado anonimizado; recusar uso ilegal | sem retenção/comissão/garantia de pagamento (D20); slot próprio na fila, não reusar número dos drafts #247/#797; RLS regra C; Ley 1581 como encarregada; nunca sanção/pagamento automático; lembrete informativo com fonte | métricas de autorização e agregado anonimizado; classe B nem em suporte | desenho e limites do produto, nunca caso concreto | custo da operação | exigência de feature ilegal, via contrato |
| Autoridades (MinTrabajo/inspeção, UGPP, ICBF, Migración, polícia, SIC, juez) e sistema de seguridade social (EPS/pensão/ARL/caja) | formalização, proteção e cumprimento laboral/de dado; afiliação e cotização corretas | requerer pelo canal legal; inspecionar no lar com consentimento escrito ou ordem judicial, salvo perigo iminente; receber aportes via PILA | devido processo, proporcionalidade, intimidade do domicílio; cobertura conforme regime | só o requerido, entrega pontual e registrada; afiliação/aportes do empregador | sanção/cobertura fora do sistema | prestações do sistema (seguridade social) | recurso/juiz; via empregador/trabalhador |

## 4. Histórias e regras de negócio

### Catálogo de 24 tipos e regimes

Catálogo fechado `unit_worker_kind` (rótulos es-CO, migration de catálogo).
Natureza jurídica provável: **D** trabalho doméstico dependente (residente
empregador) · **E** empresa empregadora/contratista · **A**
autônomo/profissional independente · **R** regulado especial. A realidade
manda (primacía de la realidad, CST art. 23): o cadastro registra o arranjo
declarado e sinaliza incoerência óbvia só ao empregador (ex.: `independiente`
com agenda fixa 6 dias/semana há 12 meses), sem reclassificar nem emitir
juízo. **0 dos 24 pontuam** no M52 (regime D); empresa só tem score de
serviço agregado quando contrata com o condomínio; autônomo só reputação via
marketplace classe residente, com consentimento e contraditório; feedback do
residente é memória privada, nunca referência entre casas.

| # | `kind` | Tipo (es-CO) | Natureza/vínculo típico | Várias unidades | Pernoite |
|---|---|---|---|---|---|
| 1 | `empleada_domestica_interna` | Empleada doméstica interna | D direto/agência | não | sim, declarado |
| 2 | `empleada_domestica_externa` | Empleada doméstica externa tiempo completo | D direto/agência | raro | não |
| 3 | `trabajadora_por_dias` | Trabajadora por días / diarista | D direto/agência/marketplace R (vínculo continua laboral) | **sim, caso central** | não |
| 4 | `ninera` | Niñera / babá | D direto/agência | por horas, sim | às vezes |
| 5 | `cuidador_adulto_mayor` | Cuidador(a) de adulto mayor / persona con discapacidad | D direto/agência | turnos, sim | às vezes |
| 6 | `auxiliar_enfermeria_domiciliaria` | Auxiliar de enfermería domiciliaria | D ou E (IPS/salud en casa) | sim, turnos | às vezes |
| 7 | `profesional_salud_domicilio` | Enfermera profesional / profesional de salud a domicilio | A, D ou E | sim | às vezes |
| 8 | `cocinera_hogar` | Cocinera del hogar / chef a domicilio | D fixa ou A por evento | por evento, sim | raro |
| 9 | `conductor_familiar` | Conductor / chofer de servicio familiar | D direto | raro | não |
| 10 | `jardinero_unidad` | Jardinero de la unidad | D por dias, A ou E | sim | não |
| 11 | `piscinero_unidad` | Piscinero / técnico de piscina-jacuzzi privado | A/E | sim | não |
| 12 | `personal_trainer_domicilio` | Personal trainer / instructor a domicilio | A direto/marketplace R; E se academia | sim | não |
| 13 | `profesor_particular` | Profesor particular / tutor | A direto/marketplace R | sim | não |
| 14 | `terapeuta_bienestar_domicilio` | Terapeuta / profesional de bienestar a domicilio | A direto/marketplace R | sim | não |
| 15 | `tecnico_recurrente_hogar` | Técnico recurrente del hogar | A ou E contratista | sim | não |
| 16 | `aseo_profundo_lavanderia` | Personal de aseo profundo / lavandería y planchado por servicio | E empresa de aseo ou D por dias | sim, equipe rotativa | não |
| 17 | `paseador_mascotas` | Paseador / cuidador de mascotas | A direto/marketplace R; D se fixo | sim | não |
| 18 | `au_pair` | Au pair / intercambio de cuidado | zona cinzenta, sinalizada (G-M72-11) | não | co-residência temporária |
| 19 | `mayordomo_hogar` | Mayordomo / ama de llaves / administrador del hogar | D direto | não | às vezes |
| 20 | `escolta_seguridad_personal` | Escolta / seguridad personal del residente | R/E empresa de vigilância autorizada | não | não |
| 21 | `asistente_personal_hogar` | Asistente personal / secretaria del hogar / mensajero recurrente | D ou A | mensajero, sim | não |
| 22 | `profesional_clase_residente` | Profesional clase residente en la unidad | A direto/marketplace R | sim | não |
| 23 | `todero_obra_menor` | Todero / obrero de remodelación menor de la unidad | E/A contratista de obra; D se fixo subordinado | sim | não |
| 24 | `cuidador_temporal_vivienda` | Cuidador temporal de la vivienda (house sitter) | A ou confiança familiar | sim | episódico |

Fora do catálogo, de propósito: visitante social e hóspede, prestador do
**condomínio** em área comum (M24/M43/M52), domiciliário de entrega e corretor
em visita. Se a pessoa também faz um desses papéis, são vínculos separados,
sem fundir histórico. Residual `otro_servicio_hogar` exige descrição
obrigatória quando nenhum tipo descreve o arranjo recorrente.

**Regimes** (`regime`, quem emprega e como, declarado pelo empregador com
orientação na tela): `directo_interno` · `directo_externo` · `por_dias`
(diarista — afiliação/pagamento por dia é o caso colombiano clássico) ·
`independiente` (prestador recorrente sem subordinação declarada) · `empresa`
(empresa fornece a pessoa nomeada; vínculo é com a empresa). Agência de
colocação é canal de contratação, não empregadora: empregador continua o
residente.

**Estados do vínculo:** `borrador → pendiente_datos/pendiente_evidencia →
activo ⇄ activo_condicionado/pausado → terminado | vencido | revocado`, mais
`archivado_anonimizado` por retenção e marca de completude `provisional`
sobre `activo`. Transições append-only com ator/motivo; vencimento por prazo
é automático reversível; suspensão/encerramento por conflito é ato humano do
empregador. Níveis de completude: `borrador` (salvar/retomar/link) ·
`esencial_completa` (9 campos + consentimento registrado ou declarado com
ratificação pendente: emite QR/PIN/tag) · `provisional` (essencial sem foto
legível ou sem ratificação, com motivo, prazo e dono: entra com conferência
visual reforçada) · `completa` (essencial + condicionais resolvidos).
Sem `esencial_completa` ou `provisional` fundamentado, não nasce QR, PIN nem
chave; emergência de vida entra e cadastra depois.

### Histórias

- US-1: Como residente empregador, quero cadastrar quem trabalha na minha
  unidade em menos de 2 minutos (nome, documento com foto/OCR em cofre
  cifrado, função, dias e horários, unidade, vigência), para a portería
  autorizar sem telefonema e sem expor a vida laboral.
  **Aceite:** essencial de 9 campos emite QR/PIN/tag com p95 de sessão
  60–100 s manual (telemetria sem dado pessoal); `borrador` não emite
  credencial nem chave; prévia da tela da portería é fiel ao que ela verá.
- US-2: Como trabalhador, quero completar/corrigir meus dados e consentir
  por escopos separados sem criar conta, para não depender do residente nem
  entregar meu documento físico na portería.
  **Aceite:** link de finalidade única (token hash, escopo de 1 vínculo,
  expira em 7 dias ou primeira entrada +2 h, revogável) mostra só o próprio
  vínculo; recusa de foto/opt-in/reuso não gera sanção nem bloqueio em outra
  unidade; sem smartphone, o essencial do residente já basta para entrar.
- US-3: Como portería, quero validar PIN/QR/tag offline e ver só o mínimo
  classe A, para decidir em segundos sem julgar contrato.
  **Aceite:** tela mostra nome, unidade, função, janela de hoje, últimos 3
  dígitos, placa e notas de portería — nunca foto, número completo, salário,
  contrato, pagamento ou outros vínculos; cache offline de 72 h sem foto nem
  número completo; copy fixa de verificar e devolver o documento.
- US-4: Como residente, quero ser avisado de ingresso/saída e decidir
  chegada fora de horário, dia extra, acompanhante e substituto, para a
  exceção ter dono humano e não critério do porteiro.
  **Aceite:** fora da janela gera pedido de decisão com prazo da política;
  sem resposta, não entra na unidade, aguarda em área segura e digna, registro
  neutro sem sanção automática; substituto/acompanhante/dia extra têm
  credencial própria de validade única, nunca a do titular.
- US-5: Como residente e trabalhador, queremos o mesmo registro de
  frequência/presença para conferir, sem que vire folha nem ponto.
  **Aceite:** relatório semanal/mensal com dias, entrada/saída e horas de
  presença na copropiedad, exportável só pelo residente da unidade e visível
  ao trabalhador, com nota es-CO de que não é liquidação de nómina nem prova
  de horas dentro da unidade; sem registro de saída não inventa hora
  (`sin_salida_registrada`, retificação declarada marcada).
- US-6: Como residente, quero pausar/encerrar o acesso na hora, para
  ex-empregado não manter passe, chave nem PIN.
  **Aceite:** pausa/encerramento revoga QR/PIN/NFC, vence custódia de chave e
  abre checklist de devolução, enfileira rotação de PIN de fechadura e cancela
  agenda futura na mesma transação lógica; saída de quem está dentro sempre é
  registrada e permitida; chave não devolvida vira pendência nomeada sem
  reter pagamento/documento/bagagem.
- US-7: Como diarista em várias unidades, quero um vínculo isolado por casa,
  para nenhum residente descobrir os outros nem minha rotina vazar.
  **Aceite:** N unidades = N vínculos, agendas, credenciais/escopos revogáveis
  separadamente e históricos que não se somam em tela nenhuma da PH; reuso de
  identidade só com consentimento, dentro do mesmo conjunto, por referência
  cifrada com índice cego; cross-tenant é zero linhas.
- US-8: Como trabalhador, quero informar meus dados de pagamento (Nequi,
  Daviplata, Bre-B, conta, QR ou espécie) só para a casa que eu autorizar,
  para receber fora do app sem expor meu destino (D20).
  **Aceite:** destino versionado/cifrado/mascarado, QR validado antes de
  ativar, disclosure por vínculo; empregador sem disclosure não vê nem o
  mascarado; residente/admin/agente não escrevem destino do trabalhador;
  admin/consejo/portería têm 0 linhas.
- US-9: Como residente, quero revelar o destino do meu par sob auditoria,
  pagar por fora e registrar o comprovante, para ter prova sem o dinheiro
  passar pelo app (D20).
  **Aceite:** revelação com disclosure ativa, sem alerta de troca pendente,
  step-up, finalidade, `no-store` e auditoria M34 sem o valor revelado;
  registro com canal `external`/`cash`, snapshot da versão do destino e
  comprovante externo versionado (declaração para espécie); nenhuma rota de
  intenção de pagamento a terceiro existe.
- US-10: Como trabalhador, quero confirmar, contestar, marcar não recebido
  ou parcial sobre o comprovante exato, para o registro só valer com minha
  confirmação.
  **Aceite:** ack append-only amarrado a `receipt_id` + valor + versão do
  destino, por conta/link/PIN presencial; prazo decorrido nunca confirma;
  substituir comprovante invalida o ack vigente; contestação congela sem
  apagar; só trabalhador/representante da empresa insere ack.
- US-11: Como residente empregador, quero lembretes informativos de
  formalização e vencimentos e exportar para meu contador, para não
  descuidar da obrigação sem a plataforma virar folha.
  **Aceite:** checklist/calendário genérico com fonte oficial e data,
  opt-in, aviso privado só ao empregador; ausência de contrato/afiliação gera
  lembrete, nunca bloqueio de entrada nem selo de conformidade; export só dos
  dados que o residente cadastrou, a pedido dele.
- US-12: Como admin_ph/consejo/administradora, quero política de passe e
  agregado sem nome, para governar a porta sem virar inspetor laboral.
  **Aceite:** política versionada com `legal_basis_ref` para exigir/bloquear;
  sem base legal, registra e reporta; agregado classe C k≥5 sem valores;
  nenhuma lista nominal de trabalhadores por unidade para consejo/vizinho.
- US-13: Como residente com contador/abogado, quero conceder leitura
  escopada da classe B com prazo, para fechar PILA/liquidação sem abrir o
  tenant.
  **Aceite:** grant com escopo (`pagos`/`evidencia`/`cierre`/`lectura_total`/
  `datos_pago`/`comprobantes`) e vigência, sem GUC de copropiedad, revogável
  com efeito imediato; toda leitura via grant auditada em M34; expirado = 0
  linhas na hora.
- US-14: Como parte afetada, quero contestar dado, presença, pagamento/ack,
  encerramento e bloqueio de acesso com dono e prazo, para correção ser
  retificação auditada e não edição do passado.
  **Aceite:** N1 empregador↔trabalhador com registro (plataforma medeia o
  registro, não julga o contrato); N2 só para acesso/política de passe
  (admin/consejo); contato residente↔condomínio via SAC (D21) com ticket só
  classe A; mérito laboral é autoridade/contador/abogado das partes.

### Regras de negócio

- M72-R001 (RN-1): Empregador é residente ocupante responsável ou empresa nomeada;
  condomínio/administradora/plataforma nunca são empregador, coempregador,
  pagador ou intermediário. Preço/salário/diária é pactuado entre as partes
  fora do sistema; não existe campo de "diária oficial do conjunto".
- M72-R002 (RN-2): Acesso exige vínculo de identidade/acesso ativo **e** engagement
  ativo **e** dentro da janela de agenda ± tolerância da política. Fora da
  janela, a pessoa só entra como visitante se o ocupante autorizar na hora,
  com a qualidade real da passagem registrada.
- M72-R003 (RN-3): Cadastro essencial tem 9 campos (unidade, nome, tipo de documento,
  número, foto do documento em cofre, função, dias, horário habitual,
  vigência) e camada completa opcional de 12 (contato/opt-in, emergência,
  veículo/placa, modo de acesso e chave, agência/empresa, pode entrar sem o
  residente, zonas comuns, acompanhante habitual, apoio à chegada sem
  diagnóstico, notas para portería, notas privadas). Campo novo só entra com
  finalidade, validação, quem vê e retenção declarados. Salário, contrato,
  afiliação, avaliação, antecedentes, estado civil, endereço do trabalhador e
  selfie/biometria não são campos do cadastro de acesso.
- M72-R004 (RN-4): Documento com foto/OCR em cofre cifrado (`WORKER_DOC_MASTER_KEY`,
  seção 9): OCR propõe tipo/número/nome/vencimento e humano confirma; EXIF
  removido; código de barras da cédula nunca decodificado; portería nunca vê
  a foto e vê só últimos 3 dígitos; número completo só no cofre, residente
  mascarado, admin com finalidade + log. Documento se exibe, nunca se retém
  (Decreto 2150/1995 art. 18, Ley 962/2005 art. 23).
- M72-R005 (RN-5): Consentimento Ley 1581 em 4 escopos separados — (a) registro de
  acesso, (b) avisos WhatsApp/correo, (c) reuso de identidade em outra
  unidade do mesmo conjunto, (d) foto do documento no cofre — com texto es-CO
  versionado, coleta preferencial pelo link do trabalhador, declaração do
  residente com ratificação em 30 dias ou registro presencial assistido.
  `[PENDENTE-ASESOR]` G-M72-10 para base quando há recusa.
- M72-R006 (RN-6): Credencial é da pessoa no vínculo: PIN de 6 dígitos gerado pelo
  sistema (nunca documento/data/unidade, só hash), QR com payload mínimo
  assinado sem nome nem documento, tag NFC de id opaco lida pelo app da
  plataforma. Validação offline na portería; PIN nunca enviado por
  WhatsApp/email; rate-limit e bloqueio temporário por tentativas; PIN
  compartilhado detectado gera aviso ao residente e reemissão, não acusação.
- M72-R007 (RN-7): Entrada dentro da janela confirma em 1 toque e dispara aviso ao
  residente no nível que ele escolheu (cada evento, só exceções — padrão
  recomendado — ou resumo do dia). Saída sempre registrada e permitida, mesmo
  com vínculo pausado/encerrado, horário estourado ou chave pendente.
- M72-R008 (RN-8): Frequência é fato de portería, não folha nem relógio de ponto:
  sistema não calcula salário, hora extra nem desconto; ausência em dia
  esperado só avisa se o residente ativar e não gera falta, desconto nem
  aviso à agência por padrão. `[PENDENTE-ASESOR]` G-M72-13.
- M72-R009 (RN-9): Pausa/encerramento/vencimento revoga credenciais e vence custódia de
  chaves na mesma transação lógica; revogação offline vale na sincronização
  dentro da janela de cache declarada (risco declarado, mitigado por cache
  curto e aviso urgente à portería). Acesso sem vínculo ativo é impossível
  por construção, não por boa vontade da portería.
- M72-R010 (RN-10): Mesma pessoa em N unidades = N vínculos isolados; encerrar um não
  toca os outros; conflito de horário avisa o trabalhador e cada residente só
  sobre o próprio vínculo. Troca de ocupante não herda vínculo: credenciais
  pausam no handover e só reativam com cadastro/confirmação do novo ocupante
  e consentimento do trabalhador; frequência passada invisível ao novo
  ocupante. Substituição de empresa/agência exige aprovação do residente e
  credencial própria; nunca troca silenciosa de pessoa no mesmo vínculo.
- M72-R011 (RN-11): Acesso nunca condicionado a prova de PILA/contrato/afiliação, nem à
  mora do residente com a administração. Informalidade gera aviso privado ao
  empregador e, no máximo, agregado classe C — nunca bloqueio, denúncia
  automática ou sanção ao trabalhador. Exceção de outra fronteira:
  contratista de obra e fornecedor do condomínio em área comum seguem M24/M43.
- M72-R012 (RN-12): Pagamento de terceiro nunca pelo app (D20): sem modo habilitado,
  sem configuração por condomínio, sem intenção/trilho/custódia/comissão/
  retenção/garantia. Só campo de dados de pagamento do trabalhador
  (Nequi/Daviplata/Bre-B/conta/QR validado/espécie), residente paga fora,
  registra comprovante, trabalhador confirma. Ausência do caminho é
  invariante testável por varredura de schema/rotas/contratos/jobs.
- M72-R013 (RN-13): Destino de pagamento é do trabalhador (ou da empresa no regime
  `empresa`): versionado e imutável, cifrado, mascarado por padrão, QR
  validado (identificador divergente não ativa; titular divergente exige
  confirmação explícita registrada; QR dinâmico com valor recusado como
  destino reutilizável). Troca gera versão nova + alerta por par e bloqueia a
  revelação até o empregador reconhecer a troca. Disclosure é por vínculo.
- M72-R014 (RN-14): Registro de pagamento externo exige comprovante (foto/PDF) para
  canal `external` e declaração para `cash`; comprovante imutável, substituir
  supersede e invalida ack. Ack é ato exclusivo do trabalhador/representante,
  append-only; sem ack fica `sin_confirmar` visível às duas partes; prazo
  nunca confirma. Valor em inteiros de centavos de COP (`amount_minor`),
  `country_code=CO`, moeda COP nesta jurisdição.
- M72-R015 (RN-15): Novidades registram fato entre as partes sem nível, ponto ou
  processo da PH: falta, permiso, incapacidad só existência e dias
  (**diagnóstico nunca**), vacaciones, accidente como fato + evidência sem
  juízo, reconocimiento, hora extra/pernoite eventual. Nenhuma tabela guarda
  diagnóstico médico, dado biométrico, PIN em claro nem score/ponto.
- M72-R016 (RN-16): Lembrete ao empregador é informativo, genérico, opt-in, com fonte
  oficial e data de vigência (contrato escrito Ley 2466/2025 art. 33,
  Decreto 0993/2026, prima Ley 1788/2016, cotização por semanas do trabalho
  por dias, ARL desde o primeiro dia, calendário PILA/prima/cesantías/
  dotação). Parâmetro anual (SMLMV/auxilio) é dado versionado com fonte,
  nunca constante. Plataforma não liquida folha, não gera PILA, não afilia
  em nome do residente nem afirma que ele está "em dia". `[PENDENTE-ASESOR]`
  G-M72-02/G-M72-03/G-M72-04.
- M72-R017 (RN-17): Menor de 18 não é cadastrado como trabalhador da unidade neste
  desenho; quem vem trabalhar parecendo menor escala ao administrador e ao
  gate jurídico antes de qualquer credencial. Menor acompanhando entra como
  contagem sob adulto responsável nomeado, sem documento próprio nem foto;
  indício de risco aciona protocolo de proteção/autoridade. `[PENDENTE-ASESOR]`
  G-M72-07.
- M72-R018 (RN-18): Estrangeiro cadastra com CC, CE, PPT ou passaporte como tipo de
  documento de identidade para acesso, com validade declarada quando houver;
  plataforma não decide status migratório, não reporta a Migración e não
  bloqueia porta por nacionalidade. Documento vencido/ilegível/ausente vira
  `provisional` com prazo e conferência visual, sem negação automática.
  `[PENDENTE-ASESOR]` G-M72-08.
- M72-R019 (RN-19): Saúde domiciliar, escolta e conductor são regulados: app registra
  perfil declarado e documento de verificação exibido ao residente (tarjeta/
  ReTHUS, empresa de vigilância autorizada, licença vigente declarada); não
  guarda história clínica, diagnóstico nem prescrição; cuidador sem formação
  em saúde não faz ato clínico no desenho. `[PENDENTE-ASESOR]` gate da seção 2.
- M72-R020 (RN-20): Política de passe versionada declara exigência de registro,
  documento, zonas, horário geral, validade do passe, substituição e se exige
  evidência para o passe — esta última só com `legal_basis_ref` e gate; a
  consequência do não cumprimento é fluxo humano com o empregador, nunca
  bloqueio sumário do trabalhador presente. Sem política publicada, registra
  e reporta, não bloqueia nem exige.
- M72-R021 (RN-21): SAC é o canal único residente↔condomínio e condomínio↔administradora
  (D21): contato do residente sobre trabalhador (exceção, ocorrência,
  contestação de acesso, handover) abre/usa ticket SAC com metadado classe A;
  contato de saída do condomínio gera registro no SAC; voz transcrita com
  áudio vinculado no SAC, sem transcrever nem anexar dado classe B. Agente
  SAC/admin/consejo/portería nunca lê dado trabalhista ou de pagamento; se o
  residente colar dado classe B no ticket, ele é mascarado/redigido e o fato
  registrado, sem virar leitura autorizada.
- M72-R022 (RN-22): Contestação tem dono humano, prazo e desfecho; exceção (14 da
  tabela abaixo) é registro com tipo, dono nomeado, prazo e desfecho —
  portería executa e registra, quem decide exceção nunca é o porteiro sozinho
  nem o software. Zero sanção automática, zero documento retido, zero conta
  obrigatória do trabalhador, zero blacklist.

**Exceções com dono humano (14).**

| # | Exceção | Regra desenhada | Dono humano |
|---|---|---|---|
| X-01 | Trabalhador sem cadastro chega à portería | Registro presencial assistido mínimo, aciona residente (prazo padrão 15 min); confirma e completa essencial ⇒ credencial na hora. Sem confirmação: aguarda em área segura, sem entrar nem chave | Residente confirma; admin decide se ninguém confirma |
| X-02 | Documento vencido, ilegível ou ausente | Vencido aceita com alerta e nível honesto; ilegível pede nova foto; sem documento, residente confirma identidade declarada. `provisional` com prazo padrão 7 dias e conferência visual reforçada | Residente assume; admin avisado/decide sem confirmação |
| X-03 | Menor acompanhando / parece menor trabalhando | Menor acompanhante: contagem sob responsável, sem documento/foto. Menor trabalhando: não cadastra como adulto, escala admin + gate | Residente autoriza presença; admin decide desacompanhado/risco |
| X-04 | Troca de residente da unidade | Vínculo não herda; credenciais pausam no handover; novo ocupante cadastra/confirma com consentimento; frequência passada invisível | Admin executa handover; novo residente decide |
| X-05 | Proprietário × inquilino cadastrando | Cadastra o ocupante responsável; proprietário não residente não vê trabalhador do inquilino; vínculo do proprietário com ciência do ocupante | Ocupante cadastra; admin arbitra divergência |
| X-06 | Agência/empresa troca a pessoa enviada | Propõe substituto identificado; residente aprova antes da entrada; credencial própria; troca permanente = vínculo novo + encerramento do anterior | Residente aprova; agência/empresa responde |
| X-07 | Trabalhador recusa foto/consentimento | Sem foto: `provisional` visual. Sem consentimento de acesso: entrada só anunciada avulsa com autorização a cada vez. Recusa de opt-in/reuso não afeta acesso | Residente decide a relação; admin registra caminho alternativo |
| X-08 | Sem smartphone, PIN esquecido ou compartilhado | PIN é o padrão sem aparelho; esquecido: residente reemite ou autoriza o dia e registra; portería nunca "lembra" PIN. Compartilhado: aviso e reemissão | Residente reemite; admin esclarece uso indevido |
| X-09 | Residente inalcançável fora do horário | Aguarda em área segura até prazo da política; sem autorização não entra, registro neutro, aviso posterior. Emergência dentro da unidade segue protocolo de emergência/chave lacrada | Admin/supervisor decide emergência; residente responde pelo padrão |
| X-10 | Sistema offline / QR danificado / tag perdida | PIN/QR validam offline; tag perdida bloqueia e reemite; sem sistema, minuta em papel numerada transcrita depois; autorizado não é barrado porque a plataforma caiu | Portería opera fallback; admin dono da fila de conflitos |
| X-11 | Emergência médica / trabalhador dentro e acesso suspenso | Vida primeiro: socorro entra sem cadastro, registro mínimo depois, sem diagnóstico. Saída sempre registrada e permitida; ninguém é retirado por decisão de app | Portería/socorro no ato; admin no pós-evento |
| X-12 | Chave não devolvida / PIN vazado | Credencial morre na hora, pendência de chave com lembretes, troca de fechadura é decisão/custo do residente. PIN vazado: reemissão imediata e revisão de usos | Residente decide troca; admin acompanha pendência |
| X-13 | Identidade duplicada, homônimo ou conflito de horário | Índice cego casa duplicidade sem expor; fusão só com decisão registrada e consentimento. Conflito avisa trabalhador e cada residente só do próprio vínculo | Admin funde/esclarece; trabalhador resolve horários |
| X-14 | Ordem de autoridade / medida de proteção | Cumpre e registra quem ordenou, referência, acessos revogados/entregues, notificação salvo proibição. Entrega pontual e registrada, nunca base ampla; dado de pessoa protegida não vaza para parte afastada | Admin cumpre; autoridade decide fora do sistema |

## 5. Modelo de dados

Só nomes planejados — nenhuma tabela abaixo existe na `main` (seção 9).
Identificadores em inglês; textos ao usuário em es-CO. Convenções de todas as
tabelas do módulo:

- `coproperty_id uuid NOT NULL` é a chave de tenant; FK composta
  `(id, coproperty_id)` para toda referência intra-tenant; `country_code
  char(2) NOT NULL DEFAULT 'CO'` em toda entidade que carrega regra ou valor
  de jurisdição (engagement, evidência, pagamento, destino, política);
  `created_at/updated_at timestamptz NOT NULL`, instantes exibidos em
  `America/Bogota`.
- **RLS regra C, sem exceção:** `ENABLE + FORCE ROW LEVEL SECURITY` e toda
  policy **`TO gestiaph_app`** desde a primeira linha; policy sem o `TO`
  reprova no teste de regra C. Grants mínimos; teste de policy por tabela.
- GUCs transacionais: `app.coproperty_id`, `app.user_id`, `app.unit_id`
  (contexto unidade), `app.person_id` (o próprio trabalhador com conta),
  `app.role`. Trabalhador sem conta não tem GUC nem sessão: credencial é
  validada pela sessão da portería ou endpoint mínimo válido/inválido+janela;
  link sem conta é token escopado (engagement + finalidade), sem GUC de tenant.
- **Classe B tem policy mais estreita que o tenant:** leitura exige
  `unit_id = current_setting('app.unit_id')` e papel empregador daquela
  unidade, ou `worker_person_id = current_setting('app.person_id')`, ou grant
  classe R vigente cobrindo a tabela/escopo. `admin_ph`, `porteria`, consejo,
  administradora, agente SAC e plataforma **não têm policy de leitura** nas
  tabelas classe B: ausência de policy = 0 linhas, não filtro de aplicação,
  inclusive com `coproperty_id` correto e em sessão de suporte.
- Portería lê só a view mínima classe A `unit_worker_porteria_view`
  (`security_invoker`: nome, unidade, função, janela de hoje, últimos 3
  dígitos, tipo de documento, placa, notas de portería, chaves a
  entregar/receber); grant direto nas tabelas base é negado ao papel de
  portería. Agregado classe C só por view com k-anonimato (célula <5
  suprimida, sem total monetário). Destino mascarado do par só pela view
  `unit_worker_payout_destination_masked_view` (`security_invoker`, join com
  disclosure ativa).
- Append-only sem `UPDATE`/`DELETE` para `gestiaph_app` em eventos, ack,
  comprovante, validação de QR e consentimento; hash-chain ancorada em M34.
  Correção é retificação/versionamento, nunca edição do passado.
- Idempotência: escrita de pagamento externo, emissão de credencial e ack
  exigem `Idempotency-Key` (seção 6); unicidades abaixo são a segunda trava.

### Tabelas novas — núcleo e acesso

| Tabela | Classe | Colunas essenciais (nome, tipo, nulo, PII) | Índices, unicidade e invariantes |
|---|---|---|---|
| `unit_worker_kind` | catálogo global | `kind text PK` (24 tipos + residual, não PII), `label_es_co text NOT NULL`, `natureza text NOT NULL` (`D/E/A/R`), `allows_overnight boolean NOT NULL`, `suggested_evidence jsonb NOT NULL`, `country_code char(2) NOT NULL` | Catálogo fechado por migration; rótulo não é cargo laboral nem gera direitos no sistema |
| `unit_worker_engagement` | A núcleo + B detalhe¹ | `id uuid PK`, `coproperty_id uuid NOT NULL`, `unit_id uuid NOT NULL`, `worker_person_id uuid NOT NULL` (PII ref), `employer_bond_id uuid NOT NULL`, `occupancy_bond_id uuid NULL` (F2 quando M79 existir), `identity_ref_id uuid NULL` (fallback sem M79), `kind text NOT NULL FK`, `regime text NOT NULL`, `company_person_id uuid NULL`, `agency_name text NULL`, `status text NOT NULL` (9 estados), `completeness text NOT NULL` (`borrador/esencial_completa/provisional/completa`), `valid_from date NOT NULL`, `valid_to date NULL`, `overnight_declared boolean NOT NULL DEFAULT false`, `can_enter_without_resident boolean NOT NULL DEFAULT true`, `country_code char(2) NOT NULL`, `created_by uuid NOT NULL`, detalhe B: `employer_note_ciphertext bytea NULL` (PII), `regime_detail jsonb NULL` (PII) | Unique parcial: 1 engagement ativo por `(coproperty_id, unit_id, worker_person_id)`; par 1:1 com F2 enquanto ambos ativos; `regime='empresa'` exige `company_person_id`; pernoite só em tipo que permite; empregador é vínculo ativo da unidade; índice `(coproperty_id, unit_id, status)` |
| `unit_worker_schedule` | A | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `weekdays smallint[] NULL`, `on_call boolean NOT NULL DEFAULT false`, `specific_dates date[] NULL`, `window_start time NOT NULL`, `window_end time NOT NULL`, `tolerance_minutes int NOT NULL`, `zones text[] NOT NULL DEFAULT '{}'`, `effective_from date NOT NULL`, `effective_to date NULL` | `window_end > window_start`; ≥1 dia ou `on_call`; janela dentro do horário de portería ou exceção registrada; índice `(coproperty_id, engagement_id, effective_from)` |
| `unit_worker_authorization` | A | `id uuid PK`, `coproperty_id`, `engagement_id uuid NULL`, `unit_id uuid NOT NULL`, `authorization_kind text NOT NULL` (`extra_day/extension/companion/substitute/announced_entry`), `authorized_person_id uuid NOT NULL` (PII ref), `valid_from timestamptz NOT NULL`, `valid_to timestamptz NOT NULL`, `authorized_by uuid NOT NULL`, `channel text NOT NULL` (`app/phone_confirmed/porteria_assisted`), `status text NOT NULL` | Validade única; acompanhante/substituto com credencial própria, sem chave própria por padrão; índice `(coproperty_id, unit_id, valid_from)` |
| `unit_worker_event` | A + motivo B² | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `event_kind text NOT NULL`, `actor_kind text NOT NULL`, `actor_id uuid NULL`, `reason_category text NULL`, `reason_detail_ciphertext bytea NULL` (PII, classe B), `payload jsonb NOT NULL`, `prev_hash bytea NOT NULL`, `hash bytea NOT NULL`, `occurred_at timestamptz NOT NULL` | Append-only, hash-chain; transição de estado e encerramento que revoga nascem aqui; índice `(coproperty_id, engagement_id, occurred_at)` |
| `unit_worker_consent_record` | A controle | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `worker_person_id uuid NOT NULL`, `scope text NOT NULL` (`access_record/notices/identity_reuse/document_photo`), `text_version text NOT NULL`, `status text NOT NULL` (`granted/declared_by_resident/ratified/refused/revoked`), `granted_at timestamptz NULL`, `ratified_at timestamptz NULL`, `revoked_at timestamptz NULL`, `channel text NOT NULL` (`link/in_person/resident_declared`) | Append-only por escopo; revogar reuso/opt-in vale na hora para usos futuros e não apaga vínculos ativos; prova de consentimento retida seção 8 |
| `worker_completion_link` | A controle | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `purpose text NOT NULL` (`complete_data/payout_destination/payment_ack/contestation`), `token_hash bytea NOT NULL`, `expires_at timestamptz NOT NULL`, `max_uses int NOT NULL`, `uses int NOT NULL DEFAULT 0`, `revoked_at timestamptz NULL`, `created_by uuid NOT NULL` | Token só como hash, URL sem dado pessoal, `noindex`; reemitir mata o anterior; token de um par/finalidade não lê nem escreve em outro |
| `unit_worker_occurrence` | A existência + detalhe B² | `id uuid PK`, `coproperty_id`, `engagement_id uuid NULL`, `unit_id uuid NOT NULL`, `occurrence_kind text NOT NULL`, `opened_by_kind text NOT NULL`, `sac_ticket_id uuid NULL` (metadado D21), `detail_ciphertext bytea NULL` (PII), `status text NOT NULL`, `owner_user_id uuid NOT NULL`, `due_at timestamptz NOT NULL`, `resolution text NULL` | Dono humano nomeado e prazo obrigatórios; portería registra e não sanciona; índice `(coproperty_id, status, due_at)` |
| `unit_worker_policy` | A/C | `id uuid PK`, `coproperty_id`, `version int NOT NULL`, `requires_registration boolean NOT NULL`, `required_document text NULL`, `allowed_zones text[] NOT NULL`, `general_window jsonb NULL`, `pass_validity_days int NULL`, `requires_evidence_for_pass boolean NOT NULL DEFAULT false`, `legal_basis_ref text NULL`, `country_code char(2) NOT NULL`, `published_at timestamptz NOT NULL`, `published_by uuid NOT NULL` | Versões imutáveis; `requires_evidence_for_pass=true` exige `legal_basis_ref` não nulo (check); sem base legal não bloqueia nem exige |

¹ Tabela mista é o ponto de risco: colunas classe B do engagement ficam fora
da view classe A e de qualquer rota de admin/portería — leitura A usa
projeção explícita, nunca `SELECT *`; DTO de portería é tipo distinto do de
empregador (vazar B por reuso de DTO é erro de compilação).
² Existência/transição é A; motivo/detalhe é B em coluna cifrada separada,
mesma regra de projeção. Ticket SAC referencia só a existência classe A.

### Tabelas novas — classe B (laboral e pagamento D20)

| Tabela | Classe | Colunas essenciais (nome, tipo, nulo, PII) | Índices, unicidade e invariantes |
|---|---|---|---|
| `unit_worker_evidence` | B | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `evidence_kind text NOT NULL` (`contrato/afiliacion_eps/afiliacion_pension/arl/caja_compensacion/identidad/otro`), `vault_ref text NOT NULL` (cofre M16), `sha256 bytea NOT NULL`, `valid_from date NULL`, `valid_to date NULL`, `verification_status text NOT NULL` (declarado pelo empregador), `country_code char(2) NOT NULL` | Evidência só no cofre, metadado mascarado fora dele; ausência gera lembrete privado, nunca bloqueio de entrada; índice `(coproperty_id, engagement_id, evidence_kind)` |
| `unit_worker_absence` | B | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `absence_kind text NOT NULL` (`falta/permiso/incapacidad/vacaciones/accidente/reconocimiento/otro`), `starts_on date NOT NULL`, `ends_on date NOT NULL`, `days numeric NOT NULL`, `note_ciphertext bytea NULL` (PII) | Sem diagnóstico, sem nível, sem ponto; `ends_on >= starts_on` |
| `unit_worker_payment` | B | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `period_start date NOT NULL`, `period_end date NOT NULL`, `concept text NOT NULL` (`salario/diaria/prima/cesantias/vacaciones/dotacion/transporte/otro`), `amount_minor bigint NOT NULL` (centavos COP), `currency char(3) NOT NULL DEFAULT 'COP'`, `country_code char(2) NOT NULL`, `channel text NOT NULL` (`external/cash`), `destination_slot_id uuid NULL`, `destination_version_no int NULL`, `receipt_id uuid NULL`, `ack_status text NOT NULL DEFAULT 'sin_confirmar'` (projeção do último ack), `declared_paid_at timestamptz NOT NULL`, `idempotency_key text NOT NULL` | `channel` fora de {`external`,`cash`} rejeitado no banco; snapshot de destino imutável após criação (trigger); sem `payment_intent_id`, sem `rail`, sem saldo/retenção/comissão; unique `(coproperty_id, idempotency_key)` |
| `unit_worker_payout_destination` | B-PAY | `id uuid PK`, `coproperty_id`, `owner_person_id uuid NOT NULL`, `slot_id uuid NOT NULL`, `version_no int NOT NULL`, `kind text NOT NULL` (`nequi/daviplata/bre_b_key/bank_account/qr_code/cash`), `identifier_ciphertext bytea NULL` (PII), `holder_name_ciphertext bytea NULL` (PII), `identifier_masked text NULL`, `identifier_fingerprint bytea NULL` (HMAC), `bank_code text NULL`, `account_type text NULL`, `qr_payload_ciphertext bytea NULL` (PII), `qr_image_vault_ref text NULL`, `is_preferred boolean NOT NULL DEFAULT false`, `status text NOT NULL` (`active/superseded/revoked`), `created_via text NOT NULL` (`account/link/company_rep`), `key_version int NOT NULL`, `country_code char(2) NOT NULL` | Unique parcial: 1 versão `active` por `(coproperty_id, slot_id)`; 1 `is_preferred` ativo por dono; versão imutável, trocar = nova linha e anterior `superseded` na mesma transação; `cash` sem identificador/QR; claro nunca em log/evento/índice/template/erro |
| `unit_worker_payout_disclosure` | B controle | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `slot_id uuid NOT NULL`, `acknowledged_version_no int NULL`, `status text NOT NULL` (`active/pending_reconfirmation/revoked`), `consented_at timestamptz NOT NULL`, `acknowledged_at timestamptz NULL`, `revoked_at timestamptz NULL`, `revoked_by uuid NULL` | Unique parcial: 1 disclosure ativa por `(coproperty_id, engagement_id, slot_id)`; empregador sem disclosure não vê nem mascarado; encerrar engagement revoga disclosures na mesma transação |
| `unit_worker_payout_qr_validation` | B | `id uuid PK`, `coproperty_id`, `destination_slot_id uuid NOT NULL`, `version_no int NOT NULL`, `parsed_kind text NULL`, `parsed_identifier_masked text NULL`, `parsed_holder_masked text NULL`, `checksum_ok boolean NOT NULL`, `amount_present boolean NOT NULL`, `result text NOT NULL` (`valid/identifier_mismatch/holder_mismatch_warning/dynamic_amount_rejected/unparseable/expired`), `validator_version text NOT NULL`, `validated_at timestamptz NOT NULL` | Append-only; payload bruto não mora aqui; versão com QR só ativa com `valid` ou `holder_mismatch_warning` com confirmação explícita registrada |
| `unit_worker_payment_receipt` | B-PAY | `id uuid PK`, `coproperty_id`, `payment_id uuid NOT NULL`, `source text NOT NULL` (`external_upload/cash_declaration`), `vault_ref text NULL`, `sha256 bytea NULL`, `mime_type text NULL`, `size_bytes int NULL`, `declared_amount_minor bigint NOT NULL`, `declared_paid_at timestamptz NOT NULL`, `external_reference_masked text NULL`, `ocr_suggestion jsonb NULL`, `status text NOT NULL` (`active/superseded`), `supersedes_receipt_id uuid NULL`, `uploaded_by uuid NOT NULL` | Imutável; substituir = nova linha que supersede e invalida ack vigente; OCR é só sugestão, valor válido é o confirmado pelas partes; comprovante obrigatório para `external`, declaração para `cash` |
| `unit_worker_payment_ack_event` | B-PAY | `id uuid PK`, `coproperty_id`, `payment_id uuid NOT NULL`, `receipt_id uuid NOT NULL`, `ack_type text NOT NULL` (`confirmed/contested/not_received/partial`), `amount_acknowledged_minor bigint NULL`, `amount_hash bytea NOT NULL`, `destination_version_no int NULL`, `actor_person_id uuid NOT NULL`, `via text NOT NULL` (`account/link/pin_presencial`), `note_ciphertext bytea NULL` (PII), `prev_hash bytea NOT NULL`, `hash bytea NOT NULL`, `occurred_at timestamptz NOT NULL` | Append-only hash-chain; INSERT só para trabalhador/representante dono do engagement; ack referencia comprovante exato; contestação congela sem apagar |
| `unit_worker_payout_change_alert` | B-PAY | `id uuid PK`, `coproperty_id`, `disclosure_id uuid NOT NULL`, `engagement_id uuid NOT NULL`, `slot_id uuid NOT NULL`, `old_version_no int NOT NULL`, `new_version_no int NOT NULL`, `old_masked text NULL`, `new_masked text NULL`, `change_kind text NOT NULL` (`identifier/holder/qr_only/kind/revoked`), `status text NOT NULL` (`pending/acknowledged/expired_by_revocation`), `notified_at timestamptz NOT NULL`, `acknowledged_at timestamptz NULL`, `acknowledged_by uuid NULL` | Nova versão em slot com disclosures ativas gera 1 alerta `pending` por disclosure na mesma transação; enquanto pendente, revelação do novo identificador falha para esse par |
| `unit_worker_access_grant` | B controle | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `beneficiary_user_id uuid NOT NULL`, `scope text NOT NULL` (`pagos/evidencia/cierre/lectura_total/datos_pago/comprobantes`), `valid_from timestamptz NOT NULL`, `valid_to timestamptz NOT NULL`, `granted_by uuid NOT NULL`, `revoked_at timestamptz NULL` | Escopo e vigência obrigatórios; revogação com efeito imediato; não concede GUC de copropiedad nem leitura fora do engagement; leitura auditada M34. Ver que pagou (`pagos`) ≠ ver para onde (`datos_pago`) |
| `unit_worker_closure` | B | `id uuid PK`, `coproperty_id`, `engagement_id uuid NOT NULL`, `liquidation_registered boolean NOT NULL DEFAULT false`, `liquidation_ref text NULL`, `evidence_delivered boolean NOT NULL DEFAULT false`, `key_return_status text NOT NULL` (`devuelta/pendiente/sin_llave`), `pin_rotated boolean NOT NULL DEFAULT false`, `paz_y_salvo_ref text NULL`, `pending_items jsonb NOT NULL DEFAULT '[]'`, `closed_at timestamptz NULL` | Checklist de encerramento é registro, não cálculo de folha; pendência nomeada nunca vira retenção de pagamento/documento |

### Superfícies estendidas e invariantes de banco

Estendidas (donos vizinhos, sem duplicar inventário): `occupancy_bond` F2
ganha `unit_worker_engagement_id` (par 1:1 enquanto ativo; fallback sem M79
usa `identity_ref_id` cifrado com índice cego `HMAC(tenant+tipo+número)`);
`access_credential` ganha `unit_worker_engagement_id` e janela derivada da
agenda; `access_event` ganha `unit_worker_engagement_id` (assistência deriva
da minuta única); `key_loan` ganha justificativa `unit_worker_engagement_id`;
`person` só mascaramento de documento, sem campo laboral novo (dado laboral
mora no engagement, para N vínculos não se misturarem); cofre M16 ganha
classes de retenção de documento/evidência/comprovante/QR; templates/outbox
M74 ganham allowlist sem classe B.

Invariantes testáveis (resumo executável dos desenhos 03/04c/05c):

1. Engagement ativo exige identidade/acesso ativo na mesma unidade e pessoa;
   credencial só existe com engagement ativo e janela ⊆ agenda ± tolerância.
2. Encerramento/vencimento/revogação revoga credenciais, vence custódia de
   chave, revoga disclosures e cancela agenda na mesma transação lógica, com
   eventos registrados. Saída continua registrável.
3. Mesma pessoa em N unidades = N engagements; nenhuma policy, view ou rota
   soma/expõe os N para terceiro (só o próprio trabalhador com conta vê os seus).
4. Classe B/B-PAY sem policy para admin_ph/portería/consejo/administradora/
   agente SAC/plataforma = 0 linhas; cross-residente fecha no banco
   (`unit_id` do GUC), cross-tenant fecha por RLS regra C.
5. Portería só lê `unit_worker_porteria_view`; agregado só por view k≥5 sem
   valores; destino mascarado só com disclosure do par.
6. Pagamento sem ack nunca confirma por prazo; ack só do trabalhador/
   representante; comprovante substituído invalida ack; registro para versão
   de destino `superseded`/`revoked` é rejeitado no banco.
7. **Ausência do pagamento pelo app:** não existe tabela, rota, contrato,
   job, webhook nem adapter de intenção de pagamento a terceiro no M72, nem
   configuração de modo por copropiedad em tabela, flag ou tela — varredura
   automatizada de schema/rotas/contratos/jobs reprova reintrodução. O trilho
   da cuota da copropiedad é outro dinheiro e outro módulo, fora da varredura
   e não reusável para terceiro sem decisão nova do Julio.
8. Identificador completo de destino só sai pela função de revelação
   (security definer estreita, `search_path` fixo, disclosure + alerta +
   step-up dentro dela, auditoria M34); nenhum SELECT de aplicação lê
   ciphertext para montar resposta de empregador. Envelope encryption com
   DEK por tenant, AAD `coproperty_id+owner_person_id+slot_id+version_no`,
   `key_version` por linha; fingerprint é HMAC com chave de servidor.
9. Regime `empresa`: destino e ack são da empresa/representante; trabalhador
   nomeado não lê destino nem valores da empresa; substituição não transfere
   disclosure nem histórico.
10. Trabalhador também staff M52: engagements M72 e vínculo M52 coexistem sem
    FK entre si e sem leitura cruzada de agenda/pontos. Nenhum score, ponto,
    ranking ou blacklist de trabalhador existe em schema ou rota.
11. Política sem `legal_basis_ref` não bloqueia nem exige evidência. Grant
    classe R exige escopo/vigência, não concede GUC e leitura é auditada.
12. Eventos/ack/comprovante append-only com hash-chain; anonimização por
    retenção é transição registrada que mantém agregado C sem pessoa.
    Chave entregue exige `key_loan` ligado ao engagement; encerramento com
    chave fora abre pendência, nunca retenção.
13. Toda policy nova nasce `TO gestiaph_app` + `FORCE RLS` + FK composta;
    policy sem o `TO` reprova no teste de regra C.

Contratos Zod em `packages/contracts/src/trabajadores-unidad.ts` (planejado):
tipos/regimes/estados, cadastro em camadas, detalhe empregador (A+B) e
detalhe portería (só A) como tipos distintos, agenda, evidência, novidade,
pagamento externo, comprovante, ack, destino do dono e mascarado do par,
revelação, disclosure, validação de QR, alerta de troca, grant, closure,
política de passe, credencial, portería hoje, agregado C, meus vínculos,
contestação e link escopado. Erros tipados na seção 6.

## 6. API

Base planejada `/v1/coproperties/:copropertyId/trabajadores-unidad` (prefixo
confirmado na implementação contra o padrão vigente do repo). Escopo sempre
papel da seção 3 + RLS; rota classe B não existe para papel sem policy.
Escrita financeira/de pagamento (registro externo, comprovante, ack) e
emissão de credencial exigem `Idempotency-Key`; repetição com a mesma chave
devolve o mesmo recurso, chave reusada com corpo diferente é conflito.
Respostas de revelação e de link escopado levam `Cache-Control: no-store`.
Erros: `400 validation_error`, `401 unauthenticated`, `403 forbidden_scope`
(sem vazar existência de classe B de outro par — cross-residente/cross-tenant
é `404 not_found` ou lista vazia por RLS), `404 not_found`,
`409 engagement_not_active | outside_schedule_window | bond_missing_or_inactive
| grant_expired_or_out_of_scope | ack_required | key_not_returned |
policy_without_legal_basis | payout_destination_missing |
payout_change_unacknowledged | payout_destination_superseded |
qr_identifier_mismatch | qr_dynamic_amount | receipt_required_external |
link_scope_expired | idempotency_conflict`, `429 rate_limited`.

| Método e caminho | Papel | Entrada → resposta |
|---|---|---|
| `POST /vinculos-laborales` · `GET /vinculos-laborales?unitId&status&kind` · `GET /vinculos-laborales/:id` | Empregador (sua unidade); admin só projeção A | Cadastro essencial/completo → engagement com completude; lista/detalhe sem B para admin |
| `PATCH /vinculos-laborales/:id` · `POST /vinculos-laborales/:id/pausar` · `POST /vinculos-laborales/:id/terminar` | Empregador, com motivo | Edição/pausa/encerramento → estado + revogações + closure aberta ao terminar |
| `PUT /vinculos-laborales/:id/agenda` · `GET /vinculos-laborales/:id/agenda` | Empregador; trabalhador lê a sua | Dias/janela/tolerância/zonas → agenda vigente |
| `POST /vinculos-laborales/:id/autorizaciones` · `POST /autorizaciones/:id/cancelar` | Empregador | Dia extra/acompanhante/substituto com validade única → autorização + credencial efêmera |
| `POST /vinculos-laborales/:id/evidencia` · `GET /vinculos-laborales/:id/evidencia` | Classe B: empregador, trabalhador, grant | Metadados + ref cofre → evidências do par |
| `POST /vinculos-laborales/:id/novedades` · `GET /vinculos-laborales/:id/novedades` | Classe B: empregador/trabalhador | Falta/permiso/incapacidad sem diagnóstico/vacaciones/accidente → novidades |
| `GET /vinculos-laborales/:id/asistencia` | Classe B derivada de `access_event` | Período → presença registrada com nota de não-folha |
| `POST /vinculos-laborales/:id/credenciales` · `POST /credenciales/:id/revocar` | Empregador/admin emite; revogar também supervisor de portería | Tipo PIN/QR/NFC/anunciar → credencial (PIN só na entrega ao trabalhador, nunca por mensagem) |
| `GET /porteria/hoy` · `POST /porteria/validar` · `POST /porteria/registro-asistido` | Portería | Esperados hoje só A; validar credencial/janela; registro assistido X-01 com confirmação do residente |
| `POST /vinculos-laborales/:id/grants` · `POST /grants/:id/revocar` | Empregador | Escopo + vigência → grant classe R; revogação imediata |
| `GET /mis-vinculos` · `GET /mis-pagos` | Trabalhador com conta | Os seus N vínculos/pagamentos, só ele |
| `GET /politica-pase` · `POST /politica-pase/versiones` | Leitura ampla; escrita consejo/admin | Política versionada; exigir evidência sem `legal_basis_ref` → `409 policy_without_legal_basis` |
| `GET /agregado` · `GET /pagos-datos/agregado` | Consejo/admin/administradora | Classe C k≥5, contagens/taxas por estado/canal, sem valores |
| `POST /contestaciones` · `GET /contestaciones/:id` | Trabalhador/empregador; N2 só acesso | Dado/presença/pagamento/acesso/closure → contestação com dono/prazo; contato com condomínio referencia ticket SAC classe A (D21) |
| `POST /mis-datos-pago` · `GET /mis-datos-pago` · `POST /mis-datos-pago/:slotId/versiones` · `POST /mis-datos-pago/:slotId/revocar` · `PUT /mis-datos-pago/preferido` · `POST /mis-datos-pago/qr/validar` | Trabalhador dono (conta/link); empresa: representante | Destino Nequi/Daviplata/Bre-B/conta/QR/espécie → versão mascarada; QR validado antes de ativar |
| `POST /vinculos-laborales/:id/datos-pago/divulgacion` · `DELETE /vinculos-laborales/:id/datos-pago/divulgacion` | Trabalhador concede; qualquer lado do par revoga | Disclosure por vínculo → estado da disclosure |
| `GET /vinculos-laborales/:id/datos-pago` · `POST /vinculos-laborales/:id/datos-pago/revelar` | Empregador com disclosure | Mascarado do par; revelar com step-up/finalidade → identificador completo `no-store`, auditado, bloqueado com alerta pendente |
| `GET /alertas-cambio-datos-pago` · `POST /alertas-cambio-datos-pago/:id/reconocer` | Empregador | Alertas mascarados antigo/novo → reconhecimento libera revelação |
| `POST /vinculos-laborales/:id/pagos-externos` · `GET /vinculos-laborales/:id/pagos` | Empregador registra; par/grant lê | Valor, período, conceito, canal `external`/`cash`, versão do destino, comprovante → pagamento `sin_confirmar` |
| `POST /pagos/:id/comprobantes` · `POST /comprobantes/:id/reemplazar` · `GET /pagos/:id/comprobante` | Empregador sobe/substitui; par/grant `comprobantes` lê | Comprovante externo versionado; substituir invalida ack |
| `POST /pagos/:id/ack` | Só trabalhador/representante (conta/link/PIN presencial) | `confirmed/contested/not_received/partial` + valor parcial → evento de ack append-only |
| `POST /vinculos-laborales/:id/enlaces` · `POST /enlaces/canjear` | Empregador convida; trabalhador canjeia | Finalidade escopada → link sem conta; token → sessão escopada sem GUC de tenant |

Não existe rota de configuração de pagamento, de intenção de pagamento a
terceiro, de saldo/carteira do trabalhador, de score/blacklist nem de lista
nominal para consejo/vizinho/portería (invariante da seção 5).

## 7. Eventos

Publicação via **M73** com outbox transacional: evento nasce na mesma
transação do fato, entrega pelo menos uma vez, consumidor deduplica por
`event_id`. Nome em 4 segmentos + versão
(`unit_worker.<agregado>.<fato>.v1`), evolução só aditiva. Envelope mínimo:
`event_id · event_type · occurred_at (America/Bogota, com offset) ·
coproperty_id · unit_id · engagement_id · actor {kind, id mascarado quando
pessoa} · data_class (A|B|C) · country_code · schema_version`. Regras:
nunca nome completo + documento juntos fora da classe A mínima; nunca
salário/contrato/PILA/destino/valor/comprovante em evento classe A; evento
classe B só tem consumidor dentro do par empregador↔trabalhador (+ grant) e,
para M74, vira apenas gatilho de template genérico sem conteúdo B; nenhum
evento carrega diagnóstico, biometria, PIN em claro, foto/número completo,
score/ponto, lista de outras unidades da mesma pessoa ou motivo detalhado de
encerramento fora da classe B. Métricas do M75 consomem só agregado classe C
— contrato definido aqui antes do código, como o stub exigia.

| Evento | Classe | Produtor → consumidores | Payload mínimo além do envelope |
|---|---|---|---|
| `unit_worker.engagement.created.v1` | A | M72 → M79/F2, M3, M34, M74 | `kind, regime, valid_from, valid_to?, overnight_declared, completeness, employer_bond_id` |
| `unit_worker.engagement.activated.v1` | A | M72 → M3, chaves, M74, agregado C | `credential_kinds, schedule_summary, zones[]` |
| `unit_worker.schedule.changed.v1` | A | M72 → M3, M74, M7 se zona comum | `change_kind, effective_from, schedule_summary, authorization_id?` |
| `unit_worker.access.checked_in.v1` | A | M3/M72 → M72 presença, M74, agregado C | `checked_in_at, method, within_window, porteria_point_id` |
| `unit_worker.access.checked_out.v1` | A | M3/M72 → M72 presença, M74, chaves | `checked_out_at, method, presence_minutes_registered, missing_checkout` |
| `unit_worker.access.authorization_requested.v1` | A | M72 → M74/M15/M65, M3, M33 se recorrente | `reason, requested_at, decision_deadline, waiting_point` |
| `unit_worker.engagement.paused.v1` | A | M72 → M3, M74, chaves | `paused_at, reason_category, credential_revoked, resume_requires_reconfirm` |
| `unit_worker.engagement.terminated.v1` | A (motivo B separado) | M72 → M3/M12, chaves, M79/F2, M74, M16 retenção, M34 | `terminated_at, reason_category, credentials_revoked[], key_return_status, closure_checklist_id` |
| `unit_worker.credential.issued.v1` / `unit_worker.credential.revoked.v1` | A | M72 → M3, M53 | `credential_kind, valid_from, valid_to?` / `revoked_at, reason_category` |
| `unit_worker.consent.changed.v1` | A | M72 → M74, M34 | `scope, status, text_version` |
| `unit_worker.substitute.proposed.v1` | A | Empresa/agência via M72 → M74 residente | `proposed_for_date, schedule_summary` (sem documento) |
| `unit_worker.key.return_overdue.v1` | A | M72 → chaves, M74 residente | `overdue_since, key_return_status` |
| `unit_worker.contestation.opened.v1` | A existência + detalhe B | M72 → M33 fila, M74 outra parte, M34; M25/M21 só fato de convivência/segurança | `contestation_id, subject, opened_by, level` |
| `unit_worker.payment.recorded.v1` | **B** | M72 → só empregador, trabalhador, grant classe R; M74 só gatilho genérico sem valor | `payment_id, period, concept, amount_minor, channel, ack_status` |
| `unit_worker.payment.status_changed.v1` | **B** | M72 → par + grant | `payment_id, ack_type, receipt_id` (valor só dentro do par) |
| `unit_worker.absence.recorded.v1` | **B** | M72 → par + grant | `absence_kind, starts_on, ends_on, days` (sem diagnóstico) |
| `unit_worker.evidence.expiring.v1` | **B** | M72 → só empregador via M74 | `evidence_kind, valid_to` |
| `unit_worker.payout_destination.version_created.v1` / `.revoked.v1` | B metadado | M72 → par afetado via alerta, M34 | IDs de slot/versão, estado, timestamps — nunca identificador, nem mascarado, titular ou fingerprint |
| `unit_worker.payout_disclosure.granted.v1` / `.revoked.v1` | B metadado | M72 → par, M34 | IDs de engagement/slot, estado, timestamps |
| `unit_worker.payout_change_alert.raised.v1` / `.acknowledged.v1` | B metadado | M72 → empregador do par via M74 genérico, M34 | IDs de alerta/engagement/slot, estado, timestamps |
| `unit_worker.external_payment.registered.v1` | B metadado | M72 → trabalhador via M74 genérico, M34 | IDs de pagamento/engagement, canal `external`/`cash`, timestamps — sem valor |
| `unit_worker.payment_receipt.replaced.v1` | B metadado | M72 → trabalhador via M74 genérico, M34 | IDs de pagamento/comprovante, timestamps — sem hash de comprovante |
| `unit_worker.payment_ack.recorded.v1` | B metadado | M72 → empregador via M74 genérico, M34 | IDs de pagamento, `ack_type`, timestamps — sem valor |

Templates es-CO via M74 (opt-in por parte e finalidade; WhatsApp Baileys com
número da administradora, ritmo conservador, fallback app/email, `SALIR`
revoga — D6): 11 de acesso (ingresso, saída, fora de horário pedindo
decisão, não chegou se ativado, autorização avulsa, pausado/encerrado, chave
não devolvida, ocorrência/contestação, link ao trabalhador, mudança de
horário, substituição proposta) + 8 de pagamento D20 (dados solicitados,
dados registrados, alerta de troca sem dado, troca reconhecida, pagamento
externo registrado, confirmado, contestado, comprovante substituído).
Nenhum template carrega PIN, documento completo, identificador de destino ou
valor; sem opt-in do trabalhador, nenhum envio direto a ele — vai pelo
residente. Cobrança não usa estes templates (Ley 2300).

**Integrações 78/78 (resumo do mapa; detalhe no desenho 04a).** Forte (16):
M1, M2, M3, M16, M18, M21, M24, M25, M27, M34, M52
(anti-integração testável), M72, M73, M74, M77, M79 proposto. M33 SAC entra
como canal D21 do contato residente↔condomínio, só com metadado classe A.
Fraco (37):
referência, leitura agregada, evento sem escrita de volta, exceção ou
fronteira anti-integração (encomenda M4, citofonía M15, zonas M7/M67, vídeo
de incidente M71 sem reconhecimento facial, dashboards M14/M75 só agregado
C, agente M42/M64 sem classe B). Não por desenho (25): dinheiro/fiscal/
receita e módulos sem relação — M8, M9, M13, M17, M20, M28, M29, M32, M35,
M38, M40, M45, M47, M49, M50, M51, M54, M55 para terceiro, M57, M58, M60,
M61, M66, M68, M70. Nenhuma integração move classe B para fora do par
empregador↔trabalhador (+ grant). Funcionalidades do delta de integrações
(limpeza entre estadias disparada por check-out, chave/PIN temporário por
turno, lembretes PILA/prima, substituição via marketplace/agência, avaliação
privada sem score público, seguro/acidente, compras/reembolsos da unidade com
teto registrado fora do app, agenda da casa/checklist, autorização para
encomendas, zonas comuns acompanhando criança/idoso, emergência/contato,
histórico/carta exportável pelo trabalhador e contratar pelo marketplace
classe residente com acesso pronto) entram no backlog da seção 15 sob as
mesmas invariantes; pagamento da diária pelo app do delta original foi
supersedido pela D20 e não entra.

## 8. Requisitos não funcionais

- **Retenção e expurgo** (padrões configuráveis dentro do gate G-M72-10;
  expurgo é job auditado com relatório, legal hold suspende só aquele
  registro com motivo, dono e revisão): foto do documento vínculo ativo +
  90 dias após encerrar, revisão anual enquanto ativo; número completo
  anonimizado 12 meses após encerrar; entradas/saídas vínculo + 12 meses,
  depois agregado sem pessoa; contato/emergência/placa/notas encerrar +
  30 dias; apoio à chegada encerrar + 30 dias e suprimível a pedido imediato;
  PIN/QR/tag revogado na pausa/encerramento e hash expurga com o vínculo;
  prova de consentimento vida do tratamento + 12 meses; log de acesso ao
  cofre 12 meses; cache offline da portería 72 h sem foto nem número
  completo; destino/comprovante/ack alinhados ao engagement com legal hold
  em contestação. Direitos do titular Ley 1581 (conhecer, atualizar,
  retificar, suprimir, prova de autorização, reclamar à SIC) pelo link ou
  administração, sem conta e sem exigir mais documento para apagar documento;
  prazos parametrizados com alerta (consulta 10+5, reclamo 15+8 dias hábeis).
  `[PENDENTE-ASESOR]` G-M72-10.
- **Auditoria:** M34 para transição de estado, abertura de cofre com
  finalidade, revelação de destino (quem, quando, engagement, slot/versão —
  nunca o valor), leitura via grant, entrega a autoridade, expurgo e
  contestação. Eventos/ack com hash-chain; log nunca contém claro de
  documento, destino, PIN ou valor fora da classe B autorizada.
- **Fuso, locale, moeda:** `America/Bogota` na Colômbia (por país no
  futuro); textos ao usuário `es-CO` com seletor `Español · English ·
  Português` no link do trabalhador; moeda COP, valores em centavos
  (`amount_minor`), formatos fiscais por jurisdição via `country_code`.
- **Segurança e privacidade:** cofre cifrado de documento/evidência/
  comprovante/QR; envelope encryption de destino; índice cego HMAC para
  reuso de identidade; mascaramento por padrão; DTOs distintos por papel;
  rate-limit em link escopado, PIN, revelação e validação de QR; resposta
  genérica para token inválido; alvos ≥44 px e fluxo em navegador modesto/
  conexão ruim para o link; erro inline específico e recuperável, microcopy
  dizendo por que cada campo existe.
- **Disponibilidade/offline:** validação PIN/QR/tag offline na portería com
  janela/cache declarados; revogação offline vale na sincronização; sem
  sistema, minuta em papel numerada transcrita depois não barra trabalhador
  autorizado. Sem M74 completo, aviso degrada para in-app/email; sem M65,
  exceção degrada para citofonía/telefone/app.
- **Limites:** nenhuma API pública aberta; link escopado é a única superfície
  sem conta, com token hash, expiração, uso limitado e rate-limit. Exportação
  de frequência/dados só do par autorizado, sem exportação em massa de
  destino nem lista com claro.

## 9. Estado real no repo

Estado honesto, auditado em 2026-12-12: **zero código do M72 na `main`** —
`spec-only`, completude 5% (nomeado no catálogo, desenho publicado, sem
tabela, rota, tela, contrato ou seed). Evidência conferida nesta cópia:

| Medida | Valor | Evidência |
|---|---|---|
| Ocorrências de `unit_worker`/`trabajadores-unidad`/`trabajador_unidad` em `apps/` e `packages/` (`*.ts`/`*.tsx`) | **0** | grep nesta cópia, 2026-12-12 |
| Único código que antecipa o M72 | Chave de cifra de documento `WORKER_DOC_MASTER_KEY` prevista no env, sem uso de domínio | `apps/api/src/env.ts:25` (comentário F2 M3/M72), `apps/api/src/env.ts:222`, `apps/api/src/env.ts:388` |
| Vínculo pessoa↔unidade hoje | Só papéis de residente/copropietario; papel `unit_worker` previsto no desenho, sem implementação | auditoria de módulos 2026-12-12 |
| Drafts de domínio | **#247** e **#797** (domínio de autorização, empilhados na frente F2, migration provisória fora da fila) — não são código na `main`, não reusar número provisório; slot próprio na fila viva | stub anterior + registro da coordenação, 2026-12-12 |
| Eventos assumidos por vizinhos | Métricas do M75 já assumem eventos M72 que não existem — contrato da seção 7 definido antes do código | auditoria de módulos 2026-12-12 |
| Desenho fonte | 24 tipos, cadastro em camadas, spec executável, integrações 78/78, pagamento fora do app D20 | [funcionarios](../../desenhos/2026-12/funcionarios/README.md) |

Nenhuma tabela, rota, contrato, tela ou seed citados nas seções 5–8 e 10
existe ainda: são nomes planejados. Desenvolver só a partir desta spec com
os gates da seção 2 resolvidos para o recorte liberado e slot da fila viva.

## 10. Testes

Cada teste mapeia para US/RN e falha com defeito plausível de consumidor
(isolamento de tenant/residente, permissão, idempotência, valor monetário,
limite legal). Suíte planejada consolida os testes nomeados dos desenhos
(base, integrações e pagamento D20) sem renumerar a fonte: aqui, `T-M72-<n>`.

**Matriz de partes e permissão (T-M72-1..12).** T-M72-1 empregador opera só
sua unidade (US-1/RN-1) · T-M72-2 trabalhador vê o próprio e contesta
(US-2/US-14) · T-M72-3 ocupante não empregador vê A, nunca B · T-M72-4
empresa gere só seus engagements e substituição exige aprovação do residente
com credencial própria (X-06) · T-M72-5 portería vê mínimo A, zero B, online
e offline (US-3/RN-4) · T-M72-6 admin_ph sem leitura B: 0 linhas, não 403 com
dado · T-M72-7 consejo só agregado C k≥5 · T-M72-8 administradora sem link
negada e sem nominal · T-M72-9 vizinho sem trabalhador identificável de outra
unidade · T-M72-10 classe R só com grant, escopo e prazo, leitura auditada
(US-13) · T-M72-11 plataforma sem B nem em sessão de suporte, suporte não
revela destino · T-M72-12 entrega a autoridade pontual e registrada (X-14).

**Isolamento cross-tenant/cross-residente (T-M72-13..22).** T-M72-13
engagement de outro tenant invisível (RLS regra C) · T-M72-14 empregador
troca `unit_id` (IDOR intra-tenant) → 0 linhas · T-M72-15 diarista em 3
unidades: empregador A não descobre B/C, agenda, destino nem preferência
(US-7) · T-M72-16 portería não enumera unidades da diarista · T-M72-17 grant
de um engagement não abre outro do mesmo empregador · T-M72-18 mesmo
profissional em classes distintas sem vazamento entre engagements ·
T-M72-19 trabalhador com conta vê os seus N; outro trabalhador não ·
T-M72-20 policy nova sem `TO gestiaph_app` reprova (regra C) · T-M72-21 DTO
de portería/admin não contém campo B (contrato) · T-M72-22 agregado com
célula <5 suprimido e sem total monetário.

**Cadastro, portería e encerramento (T-M72-23..38).** T-M72-23 essencial
<2 min emite PIN/QR e `borrador` não emite credencial nem chave (US-1) ·
T-M72-24 OCR propõe e humano confirma, sem gravar dado fora da lista branca
nem decodificar código de barras (RN-4) · T-M72-25 credencial sem engagement
ativo não emite; autorização vencida/revogada nega entrada na portería ·
T-M72-26 fora da janela não valida como trabalhador, pede decisão ao
residente e sem resposta não entra nem sanciona; visita registrada com
qualidade real (US-4/RN-2) · T-M72-27 dia extra/acompanhante/substituto com
credencial própria e validade única · T-M72-28 saída registra mesmo com
vínculo pausado/encerrado (RN-7) · T-M72-29 encerramento revoga QR/PIN/NFC,
vence chave, revoga disclosure e enfileira rotação de PIN na mesma transação
(US-6/RN-9) · T-M72-30 revogação offline vale na sincronização dentro da
janela de cache declarada; minuta em papel transcrita não barra autorizado
(X-10) · T-M72-31 PIN rate-limit/bloqueio, PIN nunca em claro nem igual a
dígitos do documento · T-M72-32 troca de arrendatario/ocupante não transfere
engagement nem expõe frequência passada (X-04) · T-M72-33 proprietário não
residente não vê trabalhador do inquilino (X-05) · T-M72-34 pernoite só em
tipo permitido e conta no censo de emergência, não no de ocupação ·
T-M72-35 política sem `legal_basis_ref` não bloqueia nem exige (RN-20) ·
T-M72-36 informalidade/mora do residente gera aviso privado ao empregador e
não bloqueia `checked_in` (RN-11) · T-M72-37 trabalhador também staff M52 sem
FK nem leitura cruzada de agenda/pontos · T-M72-38 sem cadastro na portería:
assistido com confirmação entra, sem confirmação não entra (X-01); documento
vencido/ilegível vira `provisional` com prazo, sem negação automática (X-02);
menor acompanhante é contagem + responsável, sem documento (X-03).

**Privacidade, consentimento e SAC D21 (T-M72-39..46).** T-M72-39
consentimento por escopos: recusa de foto/opt-in/reuso não afeta acesso além
do caminho desenhado (X-07/RN-5) · T-M72-40 reuso de identidade só com
consentimento, dentro do conjunto, sem revelar unidade/função/horário ·
T-M72-41 incapacidad sem diagnóstico em nenhuma tabela, rota, evento ou
template (RN-15) · T-M72-42 evidência/documento só no cofre, metadado
mascarado fora dele, abertura com finalidade + log · T-M72-43 lembrete de
pagamento/afiliação só ao empregador, opt-in M74; sem opt-in, nenhum envio
ao trabalhador por número raspado; template nunca contém PIN, documento
completo ou valor · T-M72-44 retenção/expurgo nos prazos da seção 8, legal
hold só daquele registro, anonimização mantém agregado C · T-M72-45 direitos
Ley 1581 do trabalhador sem conta via link/administração com verificação
proporcional · T-M72-46 contato residente↔condomínio sobre trabalhador gera
ticket SAC só classe A; dado classe B colado no ticket é mascarado e agente
SAC/admin/consejo/portería continua com 0 linhas de B (RN-21/D21).

**Pagamento fora do app D20 (T-M72-47..60).** T-M72-47 varredura de
schema/rotas/contratos/jobs: nenhuma tabela/rota de intenção de pagamento a
terceiro, nenhum `payment_intent_id`/`rail`, nenhuma configuração de modo
por copropiedad, nenhum saldo/retenção/comissão/custódia (RN-12) ·
T-M72-48 `channel` fora de {`external`,`cash`} e snapshot de destino alterado
são rejeitados no banco · T-M72-49 cadastrar Nequi/Daviplata/Bre-B/conta:
banco guarda só ciphertext + mascarado + fingerprint, log/evento sem claro ·
T-M72-50 dado de pagamento visível só a quem o trabalhador autorizou
(disclosure do par); sem disclosure, 0 linhas nem mascarado (US-8) ·
T-M72-51 revelar com step-up audita em M34, responde `no-store` e não vaza
valor na auditoria (US-9) · T-M72-52 trocar destino gera versão nova + alerta
por par, versão antiga `superseded` intacta; com alerta pendente, revelação
falha até o empregador reconhecer (RN-13) · T-M72-53 registrar pagamento para
versão superseded/revoked é rejeitado; residente/admin/agente não escrevem
destino do trabalhador · T-M72-54 QR válido ativa e casa com identificador;
QR trocado não ativa; titular divergente exige confirmação explícita; QR
dinâmico com valor recusado; trocar só o QR gera versão + alerta; espécie sem
identificador funciona; revogar mata revelação nova e preserva histórico ·
T-M72-55 comprovante obrigatório para `external`, declaração para `cash`;
substituir comprovante invalida ack vigente (RN-14) · T-M72-56 comprovante
registrado pelo residente só vira confirmado com confirmação do trabalhador;
prazo decorrido nunca confirma (US-10) · T-M72-57 ack só do
trabalhador/representante; contestado/não recebido/parcial congela sem
apagar; resolução é novo evento/comprovante · T-M72-58 idempotência: repetir
registro/ack com a mesma `Idempotency-Key` não duplica; mesma chave com corpo
diferente conflita · T-M72-59 regime `empresa`: destino/ack da empresa,
trabalhador nomeado não lê destino nem valores · T-M72-60 evento/template/
agregado de pagamento sem valor, identificador, titular, fingerprint ou hash
de comprovante; evento classe B sem consumidor PH/L0/analytics.

**Integrações e fronteiras (T-M72-61..66).** T-M72-61 nenhuma rota/evento
cria pagamento via M9, cuota em M8, lançamento fiscal/contábil ou cobrança a
partir de engagement M72 · T-M72-62 zero ponto/score/falta disciplinar/
blacklist em schema e rotas (M52/M53) · T-M72-63 handover de unidade (M18) e
traspaso de administradora (M31) não herdam nem derrubam engagement
indevidamente · T-M72-64 frequência exportada só pelo residente da unidade e
pelo próprio trabalhador, com nota de não-folha e sem inventar saída
(US-5/RN-8) · T-M72-65 hash-chain de eventos/ack íntegra, sem UPDATE/DELETE
para `gestiaph_app` · T-M72-66 contestação N1 empregador↔trabalhador
registrada com retificação append-only visível aos dois lados; N2 só acesso;
agente não encerra vínculo, não sanciona, não dá ack.

### Seed es-CO

Seed demo planejado no módulo de seed do repo (dados es-CO, IDs estáveis,
idempotente, sem credencial real), conjunto demo "Conjunto Mirador del
Parque", cobrindo no mínimo: 1) empleada interna com pernoite declarado,
contrato e afiliações vigentes; 2) empleada externa mensalista seg–sáb,
pagamento externo com ack confirmado; 3) diarista por dias em 3 unidades do
mesmo conjunto (3 engagements isolados, agendas e disclosures distintas);
4) diarista por chamada com datas avulsas e PIN, sem smartphone; 5) niñera
com agenda por horas e novidade de permiso; 6) cuidador de adulto mayor em
turnos noturnos; 7) empresa de aseo com pessoa nomeada e substituição
registrada aprovada; 8) conductor com disponibilidade e hora extra como
novidade; 9) vínculo encerrado com credencial revogada, chave devolvida e
checklist completo; 10) encerramento com chave não devolvida (pendência
nomeada, sem retenção); 11) trabalhadora autorizada e trabalhadora revogada
(caso do stub); 12) pagamento `sin_confirmar`, outro `contestado` e outro
parcial; 13) destino Nequi com disclosure ativa, destino Bre-B com alerta de
troca pendente e QR validado; 14) grant vigente ao contador do residente +
grant expirado (0 linhas); 15) agregado C com célula suprimida por k<5;
16) autorização avulsa de dia extra/acompanhante e chegada fora de horário
aguardando decisão. Seed não contém documento, destino nem comprovante reais.

## 11. Debate e decisões

Debate resumido da equipe completa sobre os desenhos fonte (01–05c) e esta
spec. Debate simulado não é decisão do CEO; decisão do Julio registrada é
D6/D20/D21 e o princípio de ecossistema/matriz de partes.

| Papel | Posição | Objeção/condição |
|---|---|---|
| CEO | Materializar M72 existente, sem módulo novo; D20/D21 mandam | Par M79+M72 e política de passe do piloto são decisão dele (seção 12) |
| CTO | Identidade F2 + vínculo M72 + credencial M3, sem duplicar porta | Fallback sem M79 custa identidade própria e dívida de fusão nomeada |
| SD (System Designer) | Cadastro em camadas <2 min, prévia da portería, exceções com dono humano | Essencial não pode crescer: campo novo exige finalidade/quem vê/retenção |
| SA (Solutions Architect) | Classes A/B/C e fronteiras 78/78; M72 estreito e profundo | Nenhuma integração move classe B para fora do par (+ grant) |
| DP (Design Patterns) | Engagement como agregado, eventos append-only, ack como evento, destino versionado | Tabela mista A/B exige projeção explícita e DTOs distintos por papel |
| CPO | Dor diária é diarista como visitante eterno e ex-empregado com passe | Conta do trabalhador opcional; sem smartphone entra igual |
| CFO | Sem custódia, comissão, retenção ou garantia de pagamento de terceiro (D20) | Agregado sem valores: total monetário em conjunto pequeno é nominal disfarçado |
| COO | Portería decide em segundos com view mínima offline; exceção tem dono | Cache offline e revogação têm janela declarada, risco não escondido |
| CMO | Formalidade como argumento sem prometer conformidade | Copy de lembrete/modelo/calculadora só após gate jurídico |
| CHRO | Condomínio nunca empregador; trabalhador da unidade não pontua (≠M52) | Zero score/blacklist/referência oculta; disciplina é do empregador, fora |
| CCO | SAC canal único residente↔condomínio (D21), ticket só classe A | Dado trabalhista/pagamento nunca vaza para SAC/admin/consejo/portería |
| CCS | Contestação dos dois lados, frequência visível às duas partes | Mérito laboral não é julgado na plataforma; N2 só acesso |
| CSO | Documento em cofre, destino cifrado/mascarado, revelação auditada, alerta de troca | Troca de destino é vetor de fraude: bloqueia revelação até ciência do empregador |
| Legal | Fronteiras CO desenhadas com fontes; gate G-M72-01..13 antes de vender efeito jurídico | Sem parecer: perguntas exatas ao asesor, `[PENDENTE-ASESOR]` onde manda |
| Crítico | Ver objeções C-1..C-5 abaixo | Nenhuma objeção vira recorte silencioso: ou invariante/teste, ou decisão pendente nomeada |

| Decisão | Fonte | Estado |
|---|---|---|
| D6 — WhatsApp só via Baileys não oficial, opt-in, número da administradora, fallback | Julio, 2026-12-12 | aceita |
| D20 — só pagamentos do condomínio no app; terceiro nunca pelo app, só dados de pagamento + comprovante + confirmação | Julio, 2026-12-12 | aceita |
| D21 — SAC canal único residente↔condomínio e condomínio↔administradora; saída registrada; voz transcrita com áudio vinculado | Julio, 2026-12-12 | aceita |
| D-M72-1 — materializar M72 existente em vez de módulo novo/fatia de M52/M3/M79 | desenho 03, catálogo | aceita (desenho) |
| D-M72-2 — par M79 (ocupação/F2) + M72 (vínculo laboral) | desenho 03/04a | pendente CEO |
| D-M72-3 — política padrão de passe: registro simples × exigir evidência | desenho 01/03 | pendente CEO |
| D-M72-4 — marketplace classe residente com diarista na vitrine | desenho 01/04a | pendente asesor (G-M72-06) |
| D-M72-5 — calculadora, modelo de contrato e lembrete com efeito jurídico | desenho 01 | pendente asesor (G-M72-03..05) |
| D-M72-6 — cadastro de menor de 18 como trabalhador | desenho 01/02 | pendente asesor (G-M72-07); desenho atual não cadastra |
| D-O1 — Brasil fora do sistema | programa | aceita |

Objeções do Crítico: **C-1** "Classe B isolada é promessa de tela" — resposta:
sem policy de leitura no banco (0 linhas), DTO distinto, evento/template/
agregado sem B, testes T-M72-6/21/46/60. **C-2** "Frequência vira ponto e
desconto" — resposta: nota de não-folha, sem cálculo de salário/extra/
desconto, ausência não gera falta (RN-8, T-M72-64). **C-3** "Destino de
pagamento vira pagamento pelo app por atalho" — resposta: ausência testável
por varredura, sem intenção/trilho/modo (RN-12, T-M72-47). **C-4** "Agregado
identifica a diarista do conjunto pequeno" — resposta: k≥5, sem valores, sem
unidade (T-M72-22). **C-5** "Lembrete de formalização vira assessoria/folha"
— resposta: genérico com fonte, opt-in, export ao contador externo, gate
antes de vender efeito (RN-16, G-M72-03).

## 12. Perguntas abertas

| Pergunta exata | Dono | Prazo |
|---|---|---|
| Aprovar o par M79 + M72 nesta fronteira, ou recusar M79 assumindo fallback de identidade própria no M72? | CEO | antes de liberar M72-2 |
| Política padrão de passe no piloto: registro simples ou exigir evidência de afiliação para o passe? | CEO | antes de publicar política padrão; exigir só com G-M72-01/G-M72-09 |
| Respostas aos gates G-M72-01..13 (seção 2), cada um travando só o efeito nomeado? | asesor trabalhista CO | antes de vender validade, cálculo, modelo, marketplace com diarista ou lembrete com efeito |
| Janela de tolerância padrão de horário e prazo de decisão fora de horário na política de passe? | operação + consejo de cada copropiedad | na publicação da política de cada conjunto |
| Prefixo real de rotas e nome final do arquivo de contratos conferem com o padrão vigente do repo na implementação? | engenharia | no PR de M72-2, sem mudar contrato da seção 6 |
| Slot de cada fatia de migration na fila viva, sem reusar número dos drafts #247/#797? | engenharia/coordenação | um turno por fatia, seção 15 |

## 13. Riscos e dependências

1. **Virar coempregador/intermediário por desenho ou operação** (selecionar,
   fixar diária, pagar, sancionar, exigir PILA na porta) — mitigado por
   RN-1/RN-11/RN-12, invariantes e gate G-M72-01/G-M72-06; depende de
   capacitação de portería/administração.
2. **Vazamento de classe B** (rotina da diarista, salário, destino de
   pagamento) para admin/consejo/portería/vizinho/SAC — mitigado por policy
   mais estreita que o tenant, view mínima, DTO distinto, evento/template sem
   B e testes de isolamento; depende de M2/M16/M34 corretos.
3. **Fraude por troca de destino de pagamento** — mitigado por versionamento,
   QR validado, alerta por par e revelação bloqueada até ciência do
   empregador; depende de o empregador reconhecer alerta antes de pagar.
4. **Dependência de M79/M3/M74/M16**: sem F2, identidade própria custa mais;
   sem portería offline, credencial degrada; sem M74, aviso degrada para
   in-app/email; sem cofre M16, evidência/comprovante não liberam.
5. **Regra CO muda ou gate responde diferente** (Decreto 0993/2026, registro,
   retenção Ley 1581) — mitigado por `country_code`, parâmetro versionado com
   fonte e copy sem promessa de conformidade até o gate.

## 14. Fora de escopo

Sem recorte de fase: cada item cita decisão com dono e estado. Reabrir exige
decisão nova registrada e, quando tocar fronteira legal, gate jurídico.

| Fora | Decisão |
|---|---|
| Pagar serviço de terceiro pelo app, em qualquer modo ou configuração por condomínio; intenção/trilho/custódia/comissão/retenção/garantia sobre diária/salário | D20, Julio, aceita |
| Folha própria, liquidação de nómina, gerar/pagar PILA, afiliar em nome do residente, afirmar conformidade laboral | ADR-007 folha externa por integração/export; G-M72-03 pendente asesor para efeito jurídico |
| Score/pontuação/ranking/blacklist/referência oculta de trabalhador da unidade; catálogo de faltas e processo disciplinar da PH sobre ele | Fronteira M52 regime D, desenho aceito; reabrir só com decisão Julio + gate |
| Agência de colocação própria da GestiaPH e marketplace de diarista com diária fixada/pagamento pelo app | G-M72-06 pendente asesor (SPE/CST art. 35); parceria com agência autorizada é o caminho desenhado |
| Cadastrar menor de 18 como trabalhador da unidade | D-M72-6 pendente asesor (G-M72-07); fluxo manual fora do produto até o gate |
| Biometria/reconhecimento facial como condição de entrada, reter documento físico, vigiar jornada dentro da unidade | RN-4/RN-8, desenho aceito |
| Modelo de contrato gerado e calculadora de prima/cotização como valor a pagar | D-M72-5 pendente asesor (G-M72-04/G-M72-05) |
| Regra, campo fiscal, moeda ou documento brasileiro; expansão para país novo sem ADR e gates do país | D-O1 aceita; jurisdição CO nesta spec |

## 15. Backlog

IDs `M72-<n>`, épica B2.7, dependência de gate/fila por item. Estimativas do
desenho em sem-equipe (time completo da disciplina dona, com testes/seed/
docs): base E-FUN-01..05 = 11,0; delta de integrações E-FUN-06..10 ajustado
sem pagamento pelo app = 14,5; delta D20 E-FUN-11..12 = 3,5; total desenhado
29,0. Ordem é por dependência, não recorte de escopo: o sistema completo é
os 12 épicos. Migration em fatias na fila viva, um turno por fatia, snapshot
regenerado a partir da segunda, policies `TO gestiaph_app` desde a primeira
linha, feature flag por copropiedad desligada por padrão e ligar exige
política de passe publicada. Backfill: nenhum vínculo inventado — trabalhador
existente entra por cadastro do empregador ou carga assistida com confirmação
dele; visitante recorrente pode ser sugerido para conversão, nunca convertido
sozinho. PR que cria/altera tabela, tela ou fluxo atualiza seed es-CO do
módulo no mesmo PR.

| ID | Entrega | Épica/dependência |
|---|---|---|
| M72-1 | Esta spec completa (15 seções) a partir dos desenhos e dos drafts #247/#797 revisados | B2.7; sem gate |
| M72-2 | Vínculo laboral + agenda + isolamento A/B: catálogo de 24 tipos, engagement, schedule, event, consentimento, link, view de portería, cadastro <2 min, contratos/rotas de vínculo/agenda/portería hoje | E-FUN-01; depende de identidade F2 (M79) ou fallback +1,5 sem-equipe; slot próprio na fila |
| M72-3 | Credencial QR/PIN/NFC offline, autorização avulsa, chave e encerramento que revoga (checklist, rotação de PIN) | E-FUN-02; depende de M72-2, M3 e custódia de chaves |
| M72-4 | Classe B: evidência em cofre, novidades, frequência/assistência, lembretes informativos e export ao contador externo | E-FUN-03; depende de M16/M74; copy com efeito só após G-M72-02/G-M72-03 |
| M72-5 | Pagamento fora do app D20 completo: destino versionado/cifrado/mascarado, QR validado, disclosure, alerta de troca, revelação auditada, comprovante externo, ack append-only, agregado sem valores, varredura de ausência | E-FUN-11..12; depende de M72-4 e M16; sem gate para o fluxo, gate para copy jurídica |
| M72-6 | Grant classe R + conta opcional do trabalhador (meus vínculos/pagamentos/dados de pago) | E-FUN-04; depende de M72-4/M72-5 |
| M72-7 | Política de passe, agregado C k≥5, retenção/anonimização, contestação N1/N2 com ticket SAC classe A (D21), exceções X-01..X-14 com dono | E-FUN-05; depende de M33/M34; política exigente só com `legal_basis_ref` + gate |
| M72-8 | Delta de integrações: limpeza entre estadias, chave/PIN temporário por turno, substituição via marketplace/agência, avaliação privada, seguro/acidente, compras/reembolsos registrados fora do app, agenda da casa/checklist, encomendas autorizadas, zonas comuns acompanhando, emergência/contato, carta exportável pelo trabalhador | E-FUN-06..10 ajustado; marketplace com diarista só após G-M72-06 |
| M72-9 | Seed es-CO completo (seção 10), testes T-M72-1..66 no CI, templates es-CO M74 e eventos M73 consumidos por M74/M75 só na classe declarada | transversal; acompanha cada fatia |
