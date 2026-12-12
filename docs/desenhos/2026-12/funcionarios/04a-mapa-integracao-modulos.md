# GestiaPH — Funcionários e diaristas dos residentes · 04a Mapa de integração módulo a módulo (M72)

> **Time:** Integrations/API C + Architect C · **Coordenação:** Lume (centro, hierarquia circular) · **Data:** 2026-12-12
> **Objeto:** módulo de funcionários e diaristas dos residentes = **M72 "Trabajadores por unidad" materializado** (sem módulo novo), com **M79 ocupação proposto** como camada de identidade/acesso (vínculo F2 `trabajador_unidad`).
> **Base lida:** `gestiaph-funcionarios-diaristas-relatorio.md` · `01` (catálogo 24 tipos + fronteiras legais CO, invariantes I1–I10) · `02` (cadastro em camadas, portería, 11 templates, 14 exceções) · `03` (spec executável: 10 tabelas novas + 5 estendidas, classes de dado A/B/C, 20 invariantes de banco) · `../blueprint/01-visao-papeis-modulos.md` §2.4 (catálogo final) · `gestiaph-modulos-relatorio.md` (auditoria).
> **Natureza:** desenho/documentação pronto para desenvolvimento, **não implementação**. Produto es-CO; código/identificadores em inglês; conversa pt-BR.

---

## 0. Números crus e como ler

```text
Catálogo mapeado        ████████████████████  78/78 linhas (77 módulos M1–M78 sem M41 + M79 proposto)
Integra forte           ████░░░░░░░░░░░░░░░░  16/78 (21%)
Integra fraco           █████████░░░░░░░░░░░  37/78 (47%)
Não integra (por desenho)██████░░░░░░░░░░░░░  25/78 (32%)
Eventos de domínio centrais do M72           10 (§9)
Módulo novo criado                            0 (M72 materializado; M79 é camada, não dono do vínculo laboral)
```

**Universo:** os 77 módulos do catálogo final do blueprint (M1–M78, sem M41 — lacuna permanente, nunca reusar; linha M41 incluída na tabela só para registrar a lacuna, fora da contagem) **+ M79 ocupação proposto** = **78 linhas mapeadas, nenhuma só nomeada**. O próprio M72 tem linha (integração consigo mesmo = contrato interno entre vínculo laboral, agenda, credencial e encerramento).

**Classificação (critério único, aplicado a todas as linhas):**

| Classe | Critério |
|---|---|
| **Forte** | Dependência dura ou contrato bidirecional: sem o outro módulo o M72 não opera, ou o outro módulo muda de comportamento por fato do M72. Exige evento/contrato versionado, teste cross-módulo e dono dos dois lados. |
| **Fraco** | Referência, leitura agregada, evento consumido sem escrita de volta, uso só em exceção, ou **fronteira anti-integração testável** (o valor está em provar que o dado *não* atravessa — ex.: M39/M52). Contrato leve: projeção, agregado classe C ou sinal de processo. |
| **Não** | Sem integração, justificado em uma linha. Na maioria dos casos é **recusa desenhada**, não lacuna: integrar criaria coemprego, folha, score ou exposição do trabalhador. Reabrir exige fato novo + decisão registrada (e, quando tocar fronteira legal, gate jurídico do 01 §6). |

**Colunas das tabelas:** `Direção` = sentido do dado (`→M72` o módulo alimenta o M72; `M72→` o M72 alimenta o módulo; `⇄` bidirecional; `⊘` anti-integração testável). `Ganho R/T/P/A` = o que **R**esidente empregador, **T**rabalhador, **P**ortería e **A**dministração/consejo ganham (— = nada, de propósito). `Contrato/evento` = evento de domínio (M73), projeção ou rota proposta; em linha "Não", é a justificativa em uma linha.

**Classes de dado (03 §2.3) mandam em toda integração:** **A** acesso/identidade mínima (nome, função, unidade, janela de hoje, últimos 3 dígitos) · **B** laboral privado (contrato, salário/diária, PILA/afiliações, pagamento, faltas, avaliação — só empregador, trabalhador e grant classe R; administração/consejo/portería/vizinho/plataforma **sem policy de leitura**, 0 linhas) · **C** agregado PH k≥5 sem nome nem unidade. **Nenhuma integração deste mapa move classe B para fora do par empregador↔trabalhador (+ grant)** — se uma linha parecer fazê-lo, a linha está errada.

## 1. Fronteiras invioláveis (valem para as 78 linhas)

1. **Condomínio nunca empregador nem coempregador** (01 §4, I1–I10): empregador é o residente ou a empresa nomeada. Nenhum módulo pode criar vínculo, ordem, horário, pagamento ou sanção em nome da copropiedad/administradora/plataforma sobre o trabalhador da unidade.
2. **Sem score, sem lista negra, sem referência oculta:** 0 dos 24 tipos pontua no M52 (regime D); feedback do residente é memória privada; ocorrência encerrada não persegue o trabalhador para outro vínculo/conjunto.
3. **Privacidade do trabalhador:** portería vê **nome, função, horário/janela, unidade e últimos 3 dígitos** do documento — nunca foto do documento, salário, contrato, avaliação ou outros vínculos da mesma pessoa. Documento se exibe, não se retém. Trabalhador sem smartphone/email/conta entra igual (PIN/QR/tag offline).
4. **Acesso não é pedágio laboral:** entrada nunca condicionada a prova de PILA/contrato/afiliação, nem à mora do residente com a administração. Informalidade gera aviso privado ao empregador, nunca bloqueio/sanção ao trabalhador. Saída sempre permitida.
5. **Dinheiro não transita:** salário/diária/prima nunca passam por cuota, administradora, gateway ou plataforma; pagamento no M72 é **registro com ack do trabalhador** (classe B), não liquidação nem folha/PILA (ADR-007: folha externa por export).
6. **Frequência é fato de portería, não ponto:** entrada/saída geram relatório de presença para as duas partes conferirem, com nota explícita de que não é folha nem prova de jornada dentro da unidade.
7. **Matriz de partes:** cada integração foi conferida contra as matrizes do 01 §1 (16 partes), 02 §6 (9) e 03 §2.6 (12). Resumo operacional: residente decide quem entra na sua unidade; trabalhador consente por escopos e contesta; portería executa a regra e registra; administração aplica política geral de acesso e vê só classe A + agregado C; consejo decide política e vê só C; vizinho vê nada identificável; empresa/agência responde pela pessoa que envia; profissional classe R lê B só com grant escopado e prazo, sem GUC de copropiedad; plataforma é encarregada do dado, nunca parte laboral.

## 2. Grupo A — Identidade, acesso e portería (o núcleo que faz a porta funcionar)

| Módulo | Integra | Direção | Evento disparador | Ganho R/T/P/A | Contrato/evento proposto |
|---|---|---|---|---|---|
| **M72 Trabajadores por unidad** (o próprio) | Forte | ⇄ interno | Cadastro, agenda, passagem, pausa, encerramento | R: vínculo+agenda+frequência da sua unidade · T: registro próprio e ack · P: decisão em segundos · A: só A+C | Contrato interno: `unit_worker_engagement` 1:1 com F2 enquanto ativo; credencial só com engagement ativo + janela; encerramento revoga credencial/chave/PIN na mesma transação (03 §2.4). Eventos §9. |
| **M79 Ocupação** (proposto) | Forte | ⇄ | Residente cadastra trabalhador; troca de ocupante; pernoite declarado | R: identidade reusável sem recadastrar documento · T: 1 identidade, N vínculos isolados · P: vínculo F2 da passagem · A: censo de acesso sem dado laboral | M79 é dono da identidade/acesso (F2 `trabajador_unidad`, autorizante, vigência); M72 é dono do vínculo laboral. Acesso exige os dois ativos. Fallback sem M79: +1,5 sem-equipe e dívida de fusão nomeada (03 §1.3). |
| **M1 Directorio y onboarding** | Forte | →M72 | Unidade/responsável criado ou alterado; empregador deixa de ser ocupante | R: cadastro pré-preenchido com sua unidade · T: — · P: unidade de destino confiável · A: diretório sem duplicar pessoa | M72 consome `person`/`unit`/vínculo do responsável (`employer_bond_id`); nunca cria pessoa/unidade paralela. Troca de responsável dispara revisão do engagement (não herda — X-04). |
| **M2 Acceso y roles** | Forte | ⇄ | Concessão/revogação de papel; sessão de portería/empregador | R: só sua unidade (IDOR fecha no banco) · T: papel `unit_worker` sem virar morador · P: view mínima por papel · A: política de passe sem ler B | Papel `unit_worker` já previsto; GUCs `app.coproperty_id/unit_id/person_id/role`; policies `TO gestiaph_app` (regra C) e classe B sem policy para admin/portería/consejo. Teste cross-papel por rota. |
| **M3 Portería y acceso** | Forte | ⇄ | Chegada/saída com PIN/QR/tag; fora de janela; sem cadastro | R: aviso de chegada/exceção e decisão remota · T: entra sem smartphone/documento retido · P: tela mínima offline <60s · A: minuta única auditável | M3 valida credencial contra projeção classe A (`unit_worker_porteria_view`) e emite `access_event` com `unit_worker_engagement_id`; M72 publica janela/revogação (cache offline 72h, sem foto/número completo). Portería nunca lê o vínculo laboral. |
| **M4 Paquetería** | Fraco | M72→ | Encomenda entregue a trabalhador autorizado presente | R: encomenda recebida por quem ele autorizou · T: não vira responsável por pacote alheio · P: registro de quem recebeu · A: — | Só referência: `package.received_by` pode apontar para a passagem M72 quando o residente pré-autorizou; sem autorização, portería guarda como sempre. Nenhum dado laboral atravessa. |
| **M15 Citofonía y VoIP** | Fraco | M72→ | Chegada fora de horário/sem cadastro pede decisão | R: é chamado e decide · T: aguarda em área digna, não na rua · P: canal de escalação · A: — | M72 pede chamada/anúncio ao residente (citofonía ou app); autorização por telefone vira registro `autorizacion_telefonica` confirmado depois no app (02 §3.5). Trabalhador não ganha extensão nem ramal. |
| **M18 Mudanzas, censos y obras en unidades** | Forte | ⇄ | Handover de unidade; interna com pernoite; obra menor na unidade (todero) | R: novo ocupante cadastra quem ele emprega · T: vínculo não é herdado nem exposto ao novo morador · P: credenciais do ocupante anterior pausam · A: censo de emergência conta interna sem virá-la inquilina | Handover pausa engagements da unidade até re-contratação registrada; pernoite declarado alimenta só censo de emergência; janela de obra/todero reusa agenda M72 + regra de obra do M18. Frequência passada invisível ao novo ocupante. |
| **M21 Seguridad del conjunto** | Forte | ⇄ | Ocorrência na portería/área comum; escolta do residente; emergência | R: fato registrado com evidência · T: contestação e devido processo, sem lista negra · P: protocolo claro, não julga vínculo · A: agregado de ocorrências | Ocorrência M72 (tipo fechado) referencia caso M21/M25 quando é fato de segurança/convivência; escolta só via empresa autorizada (fronteira M21). Sem reconhecimento facial, sem bloqueio compartilhado entre conjuntos. |
| **M65 LiveKit tiempo real** | Fraco | M72→ | Portería precisa falar/ver o residente na exceção | R: decide por vídeo/áudio · T: — · P: escalação sem sair do posto · A: — | Canal tempo real da exceção (chegada fora de janela); sem gravação de rotina do trabalhador nem presença contínua. Sem M65, degrada para citofonía/telefone/app. |
| **M67 Tipologias / modelo espacial** | Fraco | →M72 | Unidade/zonas configuradas; porta de serviço definida | R: zonas permitidas coerentes · T: sabe por onde entra · P: destino e zonas na tela · A: mapa de acessos | M72 consome unidade/zonas acessíveis do modelo espacial para escopo da credencial (C-08); nunca rastreia posição dentro da unidade. |
| **M71 Vídeo edge (Frigate/MediaMTX)** | Fraco | M72→ | Incidente na portería com necessidade de evidência | R: evidência do fato · T: não é vigiado na rotina · P: prova proporcional · A: retenção governada | Só referência a clipe de incidente com retenção curta e acesso registrado; proibido reconhecimento facial de trabalhador e uso como controle de jornada/frequência. |
| **M12 IoT/MQTT** | Fraco | ⇄ | Fechadura inteligente da unidade; encerramento pede rotação de PIN | R: PIN próprio do trabalhador, rotado ao encerrar · T: entra sem chave física se o residente quiser · P: — · A: — | M72 emite/revoga credencial lógica; dispositivo executa. Encerramento enfileira rotação de PIN para confirmação do empregador (03 §2.4). Sensor de porta não vira relógio de ponto. |

## 3. Grupo B — Vida do conjunto, convivência e comunicação com o residente

| Módulo | Integra | Direção | Evento disparador | Ganho R/T/P/A | Contrato/evento proposto |
|---|---|---|---|---|---|
| **M5 PQRS** | Fraco | M72→ | Fato concreto (ruído, dano) vira queixa formal | R: canal com prazo · T: não é denunciado nominalmente a vizinhos · P: registra fato · A: fila com dono | PQRS referencia unidade/fato, nunca expõe nome/agenda do trabalhador ao vizinho; contestação do trabalhador segue fluxo M72 (N1/N2 de acesso), não PQRS. |
| **M6 Comunicaciones** | Fraco | →M72 | Política de passe publicada/alterada | R: aviso oficial da regra nova · T: — (não é morador) · P: regra vigente conhecida · A: comunicação oficial rastreável | M6 comunica a política geral aos residentes; avisos do vínculo (chegada, exceção) são templates M72 via M74, não comunicado oficial. Trabalhador não entra na lista de moradores. |
| **M7 Reservas** | Fraco | ⇄ | Personal trainer/professor usa zona comum com o residente | R: reserva em seu nome cobre o acompanhante nomeado · T: entra na zona reservada sem conta · P: confere reserva+credencial · A: uso de zona comum governado | Reserva é do residente; M72 só declara acompanhante/profissional da janela. Trabalhador não reserva, não paga taxa, não ganha zona por omissão. |
| **M17 Encuestas** | Não | — | — | — | Pesquisa do conjunto não mapeia quem emprega quem; satisfação com o M72 é telemetria de produto, não encuesta do tenant. |
| **M20 Medios indoor** | Não | — | — | — | Tela de área comum nunca expõe trabalhador, agenda ou unidade empregadora. |
| **M25 Convivencia y sanciones** | Forte | ⇄ | Ruído/dano/conflito envolvendo trabalhador | R: responde pela sua unidade com defesa · T: nunca sancionado pela PH · P: registra e escala · A: devido processo sem virar juiz laboral | Caso M25 é contra a **unidade responsável** (Ley 675), com contestação; M72 fornece fato de acesso (classe A) e nada de classe B. Nenhum botão "multar/suspender trabalhadora" (I5). |
| **M69 Intranet residente** | Fraco | →M72 | Residente lê política/avisos do conjunto | R: regra de acesso visível onde ele já está · T: — (não é membro) · P: — · A: — | Intranet hospeda política de passe e atalho para "Personas que trabajan en mi unidad"; trabalhador não tem perfil, feed nem visibilidade entre vizinhos. |
| **M78 Gestión ambiental** | Fraco | M72→ | Jardineiro/piscineiro/aseo profundo com químicos ou resíduo | R: orientação de descarte da sua unidade · T: EPP/orientação sem obrigação da PH sobre o lar · P: — · A: agregado ambiental sem nome | Só orientação/referência operacional (químico, shut, resíduo de obra menor); M78 não fiscaliza o interior da unidade nem o vínculo. |

## 4. Grupo C — Dinheiro, fiscal e cobrança (a recusa desenhada)

> Este grupo é majoritariamente **Não** de propósito: é a fronteira que impede condomínio/plataforma de virarem empregador, folha ou intermediário (01 §4.4). Pagamento registrado + ack vive dentro do M72 (classe B); export para contador/operador PILA do residente é do M72/M30, não da contabilidade da PH.

| Módulo | Integra | Direção | Evento disparador | Ganho R/T/P/A | Contrato/evento proposto |
|---|---|---|---|---|---|
| **M8 Cartera** | Não | ⊘ | — | R/T protegidos | Salário/diária nunca viram cuota/cartera; mora do residente nunca bloqueia a entrada do trabalhador (I4/I6). |
| **M9 Pagos en línea** | Não | ⊘ | — | R/T protegidos | Pagamento ao trabalhador nunca transita por gateway/cuota/plataforma; registro+ack é classe B sem movimentação de dinheiro. |
| **M13 Fiscal/contabilidad/DIAN** | Não | ⊘ | — | — | Contabilidade da PH não recebe folha/PILA da unidade (ADR-007: externo); export ao contador do residente sai do M72 com grant, fora do M13. |
| **M32 Rendición y licitaciones** | Não | — | — | — | Rendição da PH não inclui custo laboral das unidades; licitação de fornecedor da PH é M24/M43, não o vínculo da unidade. |
| **M35 Finanzas y conciliación** | Não | ⊘ | — | — | Sem dinheiro transitando, não há o que conciliar; conciliação da PH nunca enxerga pagamento classe B. |
| **M45 Presupuesto, tesorería y fondos** | Não | — | — | — | Orçamento/fundos da copropiedad não financiam nem garantem salário, prima ou cesantías de trabalhador de unidade. |
| **M47 ERP Siigo/Helisa** | Não | ⊘ | — | — | ERP da PH não recebe novidade de folha da unidade; quem fecha PILA do residente é o contador dele via export M72, não o ERP do conjunto. |
| **M54 Cobranza Ley 2300** | Não | ⊘ | — | T protegido | Lembrete ao empregador não é cobrança; contato do trabalhador nunca é usado para cobrar dívida do residente nem do próprio trabalhador. |
| **M55 Pagos Bre-B** | Não | ⊘ | — | R/T protegidos | Mesmo trilho rápido não muda a fronteira: salário não transita pela plataforma (reabrir só com gate jurídico G6 + decisão Julio). |
| **M58 Score de morosidad** | Não | ⊘ | — | T protegido | Score/mora do residente nunca cruza para acesso, credencial ou avaliação do trabalhador. |
| **M60 Billing SaaS L0** | Não | ⊘ | — | R/T protegidos | SaaS não cobra por trabalhador cadastrado (preço per capita incentivaria subregistro e informalidade); entitlement é por copropiedad (M59). |

## 5. Grupo D — Governo, documentos, compliance e jurídico

| Módulo | Integra | Direção | Evento disparador | Ganho R/T/P/A | Contrato/evento proposto |
|---|---|---|---|---|---|
| **M10 Asambleas** | Fraco | →M72 | Assembleia aprova/alterar reglamento com política de acesso | R: regra legítima e conhecida · T: não vota nem conta quórum · P: regra vigente · A: política com base assembleia | Só a política geral de acesso desce da assembleia para `unit_worker_policy`; trabalhador nunca é copropietário, poder ou voto, nem interna vira moradora votante. |
| **M16 Documentos y contratos** | Forte | ⇄ | Foto de documento, contrato/evidência anexados; retenção vence | R: cofre da evidência da sua unidade · T: documento cifrado, acesso registrado · P: nunca vê foto · A: abre cofre só com finalidade+log | Cofre M16 guarda classe B e foto de documento com policy mais estreita que o tenant; OCR lista branca; expurgo programado (foto vínculo+90d etc., 02 §1.5). Support session não abre classe B. |
| **M22 Gestión jurídica** | Fraco | M72→ | Ordem de autoridade; disputa que sai da plataforma | R: entrega registrada e pontual · T: dado entregue só o requerido · P: cumpre e registra · A: trilha da entrega | M72 registra entrega a autoridade (quem, referência, o quê) e referencia caso M22 da PH quando houver; mérito laboral é do empregador/trabalhador com seus advogados (classe R), nunca do jurídico da PH. |
| **M31 Cambio de administradora** | Fraco | →M72 | Traspaso de administradora | R: vínculo não cai · T: credencial continua · P: operação continua · A: recebe só A+C, nunca B | Traspaso não move dado nem derruba engagement; nova administradora herda política/agregado, classe B permanece sem policy para ela. Teste de traspaso sem perda de acesso. |
| **M34 Compliance y auditoría** | Forte | M72→ | Toda transição, acesso a cofre/grant, entrega a autoridade | R: prova do que foi registrado · T: sabe quem abriu seu documento · P: ato registrado protege o turno · A: auditoria sem ler B | `unit_worker_event` append-only com hash-chain ancorada em M34; leitura via grant e abertura de cofre auditadas com engagement/escopo. Sem `audit_log` persistido, classe B não liga. |
| **M36 Aprobaciones y firma** | Fraco | →M72 | Consejo aprova política de passe; declaração do residente | R: declaração registrada · T: — · P: — · A: segregação quem propõe/aprova política | Aprovação é da política geral, nunca da contratação individual; assinatura/declaração do residente no cadastro reusa M36 quando existir, sem virar validação laboral. |
| **M44 Calendario de obligaciones** | Fraco | ⇄ | Vencimento de política/passe; calendário genérico do empregador | R: lembrete privado (prima, PILA, dotação) com fonte · T: — · P: — · A: vencimentos da PH separados | Dois calendários que não se misturam: obrigação da PH (M44) × lembrete informativo ao empregador-residente (M72, opt-in, genérico, com fonte — I10). Lembrete nunca afirma "em dia/irregular". |
| **M46 Secretaría de asamblea** | Fraco | →M72 | Acta registra política de acesso aprovada | R: regra consultável · T: — · P: — · A: acta como fonte da política | Acta é a fonte documental da versão de `unit_worker_policy` (`legal_basis_ref`); nenhum nome de trabalhador entra em acta. |
| **M57 Actas asistidas por IA** | Não | — | — | — | IA de acta não resume nem processa caso, nome ou dado de trabalhador de unidade. |
| **M77 Cumplimiento registral y corporativo PH** | Forte | ⇄ | Direito do titular exercido; retenção/expurgo; registro de base de dados | R: responsável claro pelo dado da sua unidade · T: conhecer/corrigir/suprimir sem conta · P: — · A: RNBD/Ley 1581 operáveis | M77 dá o trilho Ley 1581 (responsável/encarregado por classe, prazos, prova de consentimento, legal hold); M72 executa expurgo/anonimização mantendo agregado C. Gate G10 fixa prazos. |
| ~~M41~~ (lacuna permanente) | Não | — | — | — | ID nunca reusado (blueprint §2.4); fora da contagem de 78. |

## 6. Grupo E — Operação, ativos, fornecedores e trabalho da própria PH (fronteiras de confusão)

| Módulo | Integra | Direção | Evento disparador | Ganho R/T/P/A | Contrato/evento proposto |
|---|---|---|---|---|---|
| **M11 Mantenimiento** | Fraco | ⇄ | Técnico recorrente/todero da unidade; dano em área comum | R: OT da unidade separada da OT comum · T: entra na janela da obra · P: sabe que é obra da unidade · A: OT comum não absorve custo da unidade | Referência cruzada por unidade/fato; manutenção preventiva de ativo comum continua do condomínio (M11/M23), serviço dentro da unidade é do residente. Sem OT automática contra o trabalhador. |
| **M23 Patrimonio y activos** | Fraco | ⇄ | Chave/tag entregue; equipamento comum usado por jardineiro da unidade | R: chave inventariada e devolução cobrada · T: custódia registrada protege os dois · P: entrega/devolução no turno · A: inventário de chaves/tags | `key_loan` (04d) ligado ao engagement; encerramento vence custódia e abre pendência nomeada, sem reter documento/pagamento. Ativo da unidade não vira patrimônio da PH. |
| **M24 Proveedores** | Forte | ⇄ | Regime `empresa` (aseo/cuidado); mesma empresa também fornece à PH | R: empresa nomeada, substituição aprovada · T: credencial própria, nunca "a empresa entra" · P: pessoa nomeada · A: score de serviço só do contrato com a PH | Fronteira testável: fornecedor da PH (área comum, SS exigida, score B agregado) × empresa contratada pela unidade (sem score da PH, sem nota individual). Substituição gera novo par F2+engagement com aprovação do residente (X-06). |
| **M26 Seguros y riesgos** | Fraco | M72→ | Acidente do trabalhador; dano a terceiro/área comum | R: fato e evidência para sua seguradora · T: acidente registrado sem juízo · P: socorro e registro · A: sinistro da PH separado | Só registro de fato/evidência e referência a póliza quando existir; plataforma não contrata seguro do trabalhador nem promete cobertura. Empresa de aseo/saúde responde pela sua gente. |
| **M39 Control de asistencia** | Fraco | ⊘ | Mesma pessoa é staff da PH e diarista de unidade | R: agenda da unidade intacta · T: dois vínculos sem mistura · P: — · A: assistência de staff sem fato da unidade | Anti-integração: assistência M39 (staff) e presença M72 (unidade) não se somam, não se leem, sem FK; conflito de horário avisa só o trabalhador e cada empregador do próprio vínculo. |
| **M43 Portal proveedor** | Fraco | ⇄ | Empresa do regime `empresa` também é provedora da PH | R: — · T: — · P: — · A: proposta/licitação da PH sem dado da unidade | Portal serve ao contrato com a PH; engagement de unidade não entra em licitação, proposta selada nem scorecard. Mesma empresa, dois universos, sem leitura cruzada. |
| **M52 Equipo operativo** (workforce/pontuação/faltas) | Forte | ⊘ | Trabalhador da unidade × staff; mesma pessoa nos dois | R: empregado dele não é gerido pela PH · T: zero ponto, zero falta disciplinar da PH · P: — · A: equipe da PH sem contaminar unidade | Anti-modelo explícito: regime D — 0/24 tipos pontuam nos 1000, sem catálogo de faltas, sem processo art. 115 da PH, sem FK entre engagement M72 e vínculo M52 (invariante 19 do 03). Integração forte = teste que prova a separação. |
| **M56 Parqueadero tarifado** | Fraco | ⇄ | Trabalhador traz veículo (placa declarada) | R: veículo autorizado na janela · T: entra a pé mesmo sem vaga · P: placa confere · A: vaga/tarifa governada | Placa é classe A da passagem; tarifa, se houver, é decisão do residente/política — nunca cobrança automática ao trabalhador nem desconto em salário. |
| **M76 SG-SST y seguridad laboral** | Fraco | ⊘/→ | Acidente/EPP no lar; contratista de obra em área comum | R: orientação e registro de novidade · T: risco registrado sem virar SST da PH · P: — · A: SST da PH empregadora intacto | SG-SST é da copropiedad empregadora (staff/contratistas dela); risco do lar é do empregador-residente — M72 registra acidente/EPP como novidade classe B e orienta, não assume o SG-SST da unidade. Obra em área comum segue exigência M76/M24. |

## 7. Grupo F — Marketplace, parceiros e receita do bem comum

| Módulo | Integra | Direção | Evento disparador | Ganho R/T/P/A | Contrato/evento proposto |
|---|---|---|---|---|---|
| **M27 Vitrine de profissionais** (marketplace classe R) | Forte | ⇄ | Autônomo recorrente vira vínculo; residente busca técnico/trainer/tutor | R: contrata e, se recorrente, cadastra no M72 · T: reputação classe R com contraditório · P: credencial da janela · A: — (não avalia) | Engagement classe R pode gerar engagement M72 quando recorrente/subordinado de fato; diarista não é captada como "autônoma" nem com diária fixada/pagamento pelo app sem gate G6/SPE. Reputação nunca alimentada por portería/consejo/vizinho. |
| **M28 Administradoras licenciadas** | Não | — | — | — | Diretório/licença de administradoras não trata trabalhador de unidade; operação da administradora entra via M31/agregado C. |
| **M29 Publicidad** | Não | ⊘ | — | T/R protegidos | Rotina, função e presença de trabalhador nunca viram segmentação, anúncio ou receita. |
| **M30 Catálogo de parceiros** | Fraco | M72→ | Residente precisa de agência SPE, contador ou operador PILA externo | R: parceiro regulado indicado sem intermediação · T: agência não cobra dele · P: — · A: — | Vitrine de parceiro autorizado (agência SPE, contador, operador PILA) com export do dado que o residente cadastrou; GestiaPH não vira agência, não fixa diária, não repassa pagamento. |
| **M49 Concesiones y autoservicio** | Não | — | — | — | Concessão/autosserviço do bem comum não envolve vínculo laboral da unidade. |
| **M50 Infraestructura, energía y telecom** | Não | — | — | — | Energia/telecom do bem comum não mede nem cobra trabalho dentro da unidade (fechadura é M12). |
| **M51 Locación de espacios ociosos** | Não | — | — | — | House sitter/cuidador da vivienda não é locação de espaço nem hóspede comercial; vínculo é M72/F2, sem receita de locação. |

## 8. Grupo G — Plataforma L0, IA, eventos, notificações e dados

| Módulo | Integra | Direção | Evento disparador | Ganho R/T/P/A | Contrato/evento proposto |
|---|---|---|---|---|---|
| **M14 Dashboards ejecutivos** | Fraco | M72→ | KPI operativo do conjunto atualizado | R: — · T: não aparece nominal · P: carga de portería visível · A: passagens/dia e credenciais vencidas em agregado | Só classe C k≥5 (ativos por tipo/regime, passagens/dia, chaves fora do prazo); célula <5 suprimida. Sem lista nominal para consejo/administradora. |
| **M19 IA y canales** | Fraco | ⇄ | Residente pergunta como cadastrar/encerrar | R: ajuda guiada · T: IA nunca decide sobre ele · P: — · A: — | Concierge explica fluxo e prepara rascunho com escopo do mandante; nunca decide acesso, sanção, pagamento ou encerramento, e classe B não entra em prompt de canal compartilhado. |
| **M33 SAC multinivel** | Fraco | ⇄ | Contestação de dado/registro; suporte ao residente | R: caso com dono e prazo · T: contesta sem conta · P: escala sem sancionar · A: N1 de acesso/dado | SAC recebe e roteia; mérito laboral não é julgado no SAC. Suporte nunca abre classe B (nem support session). |
| **M37 Observabilidad** | Fraco | M72→ | Sync offline, latência de validação, erro de credencial | R: — · T: log sem PII dele · P: falha visível antes do turno · A: saúde do serviço | Métrica/log técnico sem nome, documento, salário ou agenda identificável; alerta operacional, não vigilância de pessoa. |
| **M38 Google Workspace** | Não | ⊘ | — | T/R protegidos | Documento/evidência classe B não vai para Drive/Workspace da PH; trabalhador não precisa de email/conta Google para entrar. |
| **M40 Cliente de escritorio** ❄ | Não | — | — | — | Congelado (PWA primeiro); nenhum fluxo M72 depende de desktop. |
| **M42 Agent OS** | Fraco | ⇄ | Lembrete, checklist de encerramento, dossiê de exceção | R: preparo automático, decisão dele · T: agente nunca sanciona/encerra · P: — · A: trilha do agente | Faixa A/B do agente (vencer credencial, lembrar, preparar); faixa C proibida: encerrar vínculo, declarar falta grave, calcular liquidação como ato, sancionar, pagar. Escopo ⊆ mandante, auditado em M34. |
| **M48 OCR facturas** | Fraco | →M72 | Foto de documento/comprovante enviada | R: cadastro <2 min sem digitar · T: OCR lista branca, resto descartado · P: — · A: — | Reusa motor OCR com lista branca do 05b (nome/tipo/número/vencimento); código de barras da cédula nunca decodificado. Comprovante de pagamento é classe B do empregador, não fatura da PH. |
| **M53 Anti-fraude** | Fraco | M72→ | PIN compartilhado/clonado, uso em horários impossíveis | R: aviso privado e reemissão · T: sinal de processo, não acusação nem score · P: fato registrado · A: padrão agregado | Sinal gera esclarecimento humano e reemissão de credencial; proibido score de pessoa, lista negra e bloqueio automático entre unidades/conjuntos. |
| **M59 Clientes L0** | Fraco | →M72 | Copropiedad habilita o M72 (feature flag) | R: módulo ligado com política publicada · T: — · P: — · A: adoção por conjunto | Entitlement/flag por copropiedad, desligada por padrão; ligar exige política de passe publicada (mesmo permissiva declarada). Sem dado de pessoa no L0. |
| **M61 CRM ventas L0** | Não | ⊘ | — | T/R protegidos | Trabalhador, agenda e rotina nunca viram lead, segmentação ou argumento de venda nominal. |
| **M62 Onboarding cliente L0** | Fraco | →M72 | Migração/carga inicial do conjunto | R: carga assistida com confirmação dele · T: consentimento não é presumido na carga · P: — · A: virada sem visitante eterno | Visitante recorrente pode ser **sugerido** para conversão, nunca convertido sozinho; nenhum vínculo inventado sem confirmação do empregador (03 §3.9). |
| **M63 Operaciones L0** | Fraco | ⇄ | Incidente de plataforma, support session | R: suporte sem expor sua unidade · T: classe B fechada ao suporte · P: fallback papel numerado · A: operação auditada | Support/break-glass com motivo/prazo/trilha e **sem leitura de classe B**; offline da portería degrada para minuta em papel transcrita, trabalhador autorizado não é barrado porque a GestiaPH caiu. |
| **M64 Barramento de agentes** | Fraco | M72→ | Evento M72 publicado para agente autorizado | R: automação no escopo dele · T: sem classe B no barramento · P: — · A: — | Agente consome só evento classe A/C com escopo do mandante; evento classe B não trafega para agente de terceiro nem vira memória compartilhada. |
| **M66 Sensores celular** ❄ | Não | ⊘ | — | T protegido | Localização do trabalhador pelo celular é vigilância encoberta; presença é fato de portería, não rastreio. |
| **M68 Sensores fixos** | Não | ⊘ | — | T protegido | Sensor de área comum não identifica trabalhador nem mede jornada; segurança de perímetro é M21 agregado, sem pessoa. |
| **M70 Wi-Fi áreas comuns** | Não | — | — | — | Credencial de acesso físico não concede rede; trabalhador não ganha Wi-Fi pelo vínculo (compartilhar é decisão do residente fora do sistema). |
| **M73 Eventos de dominio** | Forte | M72→ | Todo fato central do M72 (§9) | R/T/P/A: cada um só recebe o que sua classe permite | M72 publica os 10 eventos centrais com envelope, classe de dado e consumidores declarados; evento sem consumidor é defeito (blueprint princípio 4). Outbox transacional + idempotência por `event_id`. |
| **M74 Notificaciones** | Forte | ⇄ | Chegada, exceção, pausa/encerramento, lembrete, contestação | R: aviso por app/WhatsApp opt-in/email, nível configurável · T: aviso direto só com opt-in dele · P: decisão do residente chega no app · A: templates governados | 11 templates es-CO (02 §4) via Baileys com opt-in (decisão D6: número da administradora, ritmo conservador, fallback app/email, `SALIR` revoga). Template nunca carrega PIN, documento completo ou classe B. Sem M74, degrada para in-app sem bloquear o corte vendável. |
| **M75 Analytics visión 360** | Fraco | M72→ | Tendência de adoção/uso do módulo | R: — · T: nunca benchmark nominal · P: — · A: tendência agregada k≥5 | Só classe C anonimizada; proibido ranking de trabalhador, de unidade empregadora ou de rotina. Benchmark entre tenants só agregado com k-mínimo e gate Ley 1581. |

**Conferência de cobertura:** Grupo A 13 + B 8 + C 11 + D 10 (+M41 fora da conta) + E 9 + F 7 + G 20 = **78 linhas** (M1–M78 sem M41 = 77, + M79). Nenhum módulo só nomeado; toda linha "Não" tem justificativa de uma linha; toda linha que integra declara direção, disparador, ganho por parte e contrato/evento.


## 9. Os 10 eventos de domínio centrais do M72

Namespace `worker.*` (código em inglês; produto es-CO). Publicação via **M73** com outbox transacional: o evento nasce na mesma transação do fato, `event_id` é chave de idempotência do consumidor, e entrega é pelo menos uma vez — consumidor deduplica. **Envelope mínimo comum** (todos os 10): `event_id · event_type · occurred_at (America/Bogota, com offset) · coproperty_id · unit_id · engagement_id · actor {kind: resident|worker|porteria|system|company, id mascarado quando pessoa} · data_class (A|B|C) · schema_version`. Regras do envelope: **nunca** nome completo + documento juntos fora da classe A mínima; **nunca** salário/contrato/PILA em evento classe A; evento classe B só tem consumidor dentro do par empregador↔trabalhador (+ grant) e, para M74, vira apenas gatilho de template genérico sem conteúdo B. Payload abaixo é o **mínimo** — campo novo exige finalidade, classe e consumidor declarados.

| # | Evento | Classe | Disparador | Payload mínimo (além do envelope) | Consumidores declarados |
|---|---|---|---|---|---|
| 1 | `worker.engagement_created` | A (núcleo) | Residente/empresa cadastra vínculo (essencial completa ou provisional) | `kind, regime, valid_from, valid_to?, overnight_declared, completeness (esencial_completa\|provisional), employer_bond_id` | M79 (cria/confirma par F2) · M3 (pré-carga de janela) · M34 (auditoria) · M74 (link ao trabalhador, só com opt-in ou via residente) |
| 2 | `worker.engagement_activated` | A | F2 + engagement ativos e credencial emitível | `credential_kinds (pin\|qr\|nfc\|announce), schedule_summary (dias+faixa), zones[]` | M3 (credencial vale na janela) · M23 (chave pode ser entregue) · M74 (acesso listo ao residente) · M14/M75 (agregado C) |
| 3 | `worker.schedule_changed` | A | Residente altera dias/horário/tolerância ou autoriza dia extra | `change_kind (habitual\|extra_day\|extension), effective_from, schedule_summary, authorization_id?` | M3 (janela/cache offline) · M74 (aviso ao trabalhador só com opt-in; confirmação ao residente) · M7 (zona comum da janela, se houver) |
| 4 | `worker.checked_in` | A | Portería confirma ingresso dentro da janela (ou autorização avulsa) | `checked_in_at, method (pin\|qr\|nfc\|announce\|paper), within_window (bool), porteria_point_id` | M72 (presença/frequência das partes) · M74 (aviso ao residente conforme nível dele) · M21 (só se virar ocorrência) · M14 (passagens/dia, agregado) |
| 5 | `worker.checked_out` | A | Saída registrada (sempre permitida, mesmo pausado/fora de horário) | `checked_out_at, method, presence_minutes_registered, missing_checkout (bool)` | M72 (fecha presença do dia; `sin_salida_registrada` nunca inventa hora) · M74 (resumo ao residente) · M23 (chave devolvida ou pendente) |
| 6 | `worker.access_authorization_requested` | A | Chegada fora de janela, sem cadastro, acompanhante/substituto não autorizado | `reason (outside_window\|unregistered\|companion\|substitute), requested_at, decision_deadline, waiting_point` | M74/M15/M65 (decisão do residente: autorizar hoje / atualizar horário / não autorizar) · M3 (tela âmbar da portería) · M33 (se residente inalcançável recorrente virar caso de processo) |
| 7 | `worker.engagement_paused` | A | Residente pausa (férias/viagem) ou sistema vence vigência reversível | `paused_at, reason_category (pausa\|vencimiento\|otro), credential_revoked (bool), resume_requires_reconfirm (bool)` | M3 (credencial não valida; offline vale na sincronização) · M74 (confirmação ao residente; ao trabalhador só com opt-in) · M23 (custódia de chave revisada) |
| 8 | `worker.engagement_terminated` | A + motivo B separado | Encerramento/vencimento definitivo/revogação pelo empregador | `terminated_at, reason_category, credentials_revoked[], key_return_status (devuelta\|pendiente\|sin_llave), closure_checklist_id` — motivo detalhado é classe B e **não** vai neste payload A | M3/M12 (revoga QR/PIN/NFC e enfileira rotação de PIN de fechadura) · M23 (pendência de chave) · M79 (encerra par F2) · M74 (confirmação; resumo ao trabalhador do que há registrado) · M16/M77 (inicia retenção/expurgo programado) · M34 |
| 9 | `worker.payment_recorded` | **B** | Empregador registra pagamento (salário/diária/prima/etc.) | `payment_id, period, concept, amount, method, ack_status (sin_confirmar)` | Só: empregador, trabalhador (ack pelo app/PIN/link), grant classe R (contador). **Nenhum** consumidor PH/L0/analytics; M74 só gatilho genérico "tienes un registro por confirmar" com opt-in, sem valor. |
| 10 | `worker.contestation_opened` | A (existência) + detalhe B | Trabalhador ou empregador contesta dado, presença, pagamento/ack ou acesso | `contestation_id, subject (data\|presence\|payment\|access\|closure), opened_by (worker\|resident), level (N1\|N2_acceso)` | M33 (fila com dono/prazo) · M74 (aviso à outra parte) · M34 (trilha) · M25/M21 só quando o fato contestado é convivência/segurança da unidade. Mérito laboral não é julgado na plataforma. |

**Eventos secundários** (existem, não são centrais; mesmo envelope e regra de classe): `worker.credential_issued` / `worker.credential_revoked` (A; M3/M53), `worker.payment_status_changed` (B; ack confirmado/contestado — ack nunca por decurso de prazo), `worker.absence_recorded` (B; falta/permiso/incapacidad sem diagnóstico, vacaciones, accidente), `worker.evidence_expiring` (B; lembrete só ao empregador), `worker.key_return_overdue` (A; M23/M74), `worker.consent_changed` (A; opt-in/reuso revogado vale na hora para usos futuros), `worker.substitute_proposed` (A; agência propõe, residente aprova — X-06).

**O que nenhum evento carrega:** salário em evento A, diagnóstico médico, dado biométrico, PIN em claro, foto/número completo de documento, score/ponto, lista de outras unidades da mesma pessoa, motivo detalhado de encerramento fora da classe B.

## 10. Contagem final e leitura honesta

| Classe | n | % de 78 | Módulos |
|---|---|---|---|
| **Forte** | **16** | 21% | M1, M2, M3, M16, M18, M21, M24, M25, M27, M34, M52 (anti), M72, M73, M74, M77, M79 |
| **Fraco** | **37** | 47% | M4, M5, M6, M7, M10, M11, M12, M14, M15, M19, M22, M23, M26, M30, M31, M33, M36, M37, M39 (anti), M42, M43, M44, M46, M48, M53, M56, M59, M62, M63, M64, M65, M67, M69, M71, M75, M76 (anti), M78 |
| **Não** | **25** | 32% | M8, M9, M13, M17, M20, M28, M29, M32, M35, M38, M40, M45, M47, M49, M50, M51, M54, M55, M57, M58, M60, M61, M66, M68, M70 |
| **Total** | **78** | 100% | 77 do catálogo (M1–M78 sem M41) + M79 proposto; M41 fora da conta |

Leitura: o M72 é **estreito e profundo** — integra forte com identidade/acesso/documentos/compliance/notificações (o que faz a porta funcionar sem expor a pessoa) e **recusa** dinheiro/fiscal/receita (o que o transformaria em empregador/folha/intermediário). Fraco é a maioria porque a vida do conjunto encosta no trabalhador em muitos fatos (encomenda, reserva, obra, veículo), mas quase sempre como referência ou agregado, nunca como dono do dado. Se um desenho futuro mover linha de "Não" para "Fraco/Forte" no Grupo C, ele está reabrindo a fronteira legal — exige gate G1–G12 e decisão do Julio, não só um PR.

## 11. Ordem de implementação das integrações (dependências, sem slot prometido)

Respeita a fila viva de migrations (um turno por vez) e os épicos E-FUN-01..05 do 03 §4 (11,0 sem-equipe; corte vendável 5,0 = E-FUN-01+02):

1. **Corte vendável:** M79/F2 + M1 + M2 (identidade/papel/RLS classe A/B) → M3 (credencial/janela/offline) → M73 (eventos 1–8) → M74 mínimo (templates de exceção) → M34 (auditoria) → M23 básico (chave). Sem M74 completo, degrada para in-app; sem M79, fallback +1,5 sem.
2. **Classe B completa:** M16 cofre (evidência/pagamento+ack/novidades) → eventos 9–10 → grant classe R → M77 (direitos do titular/expurgo).
3. **Governança:** política de passe (M10/M36/M46 como fonte) → agregado C (M14/M75) → M31 traspaso testado → M25/M21 ocorrência completa.
4. **Expansões:** M27 marketplace gerando engagement, M30 parceiros/export PILA, M12 fechadura, M65 vídeo de exceção — cada uma com seu gate (G6 para marketplace/pagamento).
5. **Anti-integrações testáveis desde o dia 1** (não são fase posterior): M8/M9/M52/M39/M54/M58/M60 — teste prova que dado não atravessa, mora não bloqueia, ponto não existe.

## 12. Testes de integração nomeados (aceite deste mapa)

Além dos 48 testes FUN-T do 03 §3.8, cada linha forte/fraca deste mapa exige o teste do seu contrato. Mínimo nomeado:

- **INT-FUN-01** Portería (M3) valida só com F2+engagement ativos na janela; fora da janela gera `worker.access_authorization_requested`, nunca entrada silenciosa.
- **INT-FUN-02** Encerramento revoga QR/PIN/NFC, vence chave (M23) e enfileira rotação de PIN (M12) na mesma transação lógica; saída de quem está dentro continua registrável.
- **INT-FUN-03** Classe B retorna 0 linhas para admin_ph, portería, consejo, administradora e support session (M2/M16/M63), inclusive via evento, dashboard (M14/M75) e agente (M42/M64).
- **INT-FUN-04** Mora do residente (M8/M58) e falta de evidência de PILA não bloqueiam `worker.checked_in`; geram, no máximo, aviso privado ao empregador.
- **INT-FUN-05** Nenhuma rota/evento cria pagamento via M9/M55, cuota em M8, lançamento em M13/M35/M45/M47 ou cobrança M54 a partir de engagement M72.
- **INT-FUN-06** Zero ponto/score/falta disciplinar: schema e rotas não têm score de trabalhador (M52/M53); mesma pessoa staff+diarista sem FK nem leitura cruzada (M39/M52).
- **INT-FUN-07** Diarista em 3 unidades: nenhum residente, portería ou dashboard enumera os outros vínculos; agregado C suprime célula k<5.
- **INT-FUN-08** Template M74 nunca contém PIN, documento completo ou valor de pagamento; sem opt-in do trabalhador, nenhum envio direto a ele.
- **INT-FUN-09** Handover de unidade (M18) e traspaso de administradora (M31) não herdam nem derrubam engagement indevidamente; frequência passada invisível ao novo ocupante.
- **INT-FUN-10** Empresa regime `empresa` (M24/M43): substituição exige aprovação do residente e credencial própria; score da PH não recebe fato da unidade.
- **INT-FUN-11** Evento classe B (`worker.payment_recorded`) não tem consumidor PH/L0/analytics; leitura via grant classe R auditada em M34 com escopo/prazo.
- **INT-FUN-12** Offline: credencial revogada vale na sincronização dentro da janela de cache declarada; minuta em papel transcrita não barra trabalhador autorizado (M3/M63).

## 13. Decisões que são do Julio (nenhuma trava o corte vendável)

1. Par **M79 + M72** nesta fronteira (recomendação: sim; fallback +1,5 sem-equipe nomeado).
2. Antecipar o corte de **5,0 sem-equipe** para o fim da Onda 1 junto à portería.
3. Política padrão de passe no piloto: registro simples (recomendado) × exigir evidência para o passe (só com `legal_basis_ref` + gate jurídico).
4. Pagamento registrado + ack já no corte (sobe para 7,5) ou como primeiro incremento (recomendado).
5. Marketplace classe R com diarista na vitrine e/ou pagamento pelo app: **não** sem gate G6/SPE — este mapa assume a recusa.

---

*Assinado: **Integrations/API C + Architect C** · Coordenação Lume (centro do círculo) · 2026-12-12. Nenhum outro arquivo foi alterado; backlog apenas referenciado, não editado.*
