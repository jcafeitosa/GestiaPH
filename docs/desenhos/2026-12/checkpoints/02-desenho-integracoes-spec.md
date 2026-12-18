# GestiaPH — Check-points QR/NFC e rondas: desenho + integrações + spec executável (frente 2/3)

> **AUDITORIA-C (2026-12-12):** D21 (SAC canal único) não estava aplicada neste documento: todo contato residente↔condomínio e condomínio↔administradora passa pelo SAC no app; todo contato de saída do condomínio gera registro no SAC antes/junto do envio (M74 transporta, SAC registra); voz 100% transcrita com áudio vinculado. Avisos/escalonamentos/chat descritos aqui devem nascer como registro SAC, não como canal paralelo.


**Data:** 2026-12-12 · **Coordenação:** Lume (centro) · **Assinam:** Arquiteto de Soluções C + Banco de Dados C + Segurança C + Integrações/API C (carta `gestiaph-time-papeis.md`, autonomia total)
**Módulo dono:** **M21 Seguridad del conjunto** (35%, W2) expandido — motor único de check-points/rondas consumido por M52 (equipe/escalas), M11 (inspeção/rotina), M24/M43 (fornecedor vigilância/aseo) e M3 (portería). **Não criar M79.**
**Fontes:** catálogo 77 módulos (`../blueprint/01`, B2.12 em `06`, D6 em `07`), relatório-mestre de módulos, manutenção preventiva (`../manutencao/01–02` — ativo com QR já desenhado, reusado), dashboards 7 contextos, serviços das administradoras (88), clone `GestiaPH` em `106d24a6`, journal até `0105`.
**Regras inegociáveis:** RLS regra C — policy nova `TO gestiaph_app` + `FORCE` + FK composta com tenant, nunca helper `copropertyIsolation` (ainda emite `TO public`); D6 — WhatsApp via Baileys (não oficial, número da administradora/condomínio, opt-in, ritmo conservador, fallback email/push, abstração de canal no M74); fila de migrations um turno por vez, **sem slot prometido**; seed demo es-CO idempotente; documento pt-BR, código/identificadores em inglês, produto es-CO; backlog não é editado aqui — o centro integra os épicos do §7.

## 0. Números crus e tese

```
Catálogo            77 módulos (M1–M78 sem M41) · próximo livre M79 — NÃO usar
Dono já decidido    M21 rondas/checkpoints (spec 410 linhas) · blueprint B2.12
                    "rondas QR/NFC" (paridade) · P1 auditoria "M21 pânico/rondas"
Código hoje         rondas/checkpoint/QR de campo: ZERO (grep §1.2) · 1 seed
                    "Ronda nocturna torre B" como work_task manual
Conjunto-tipo seed  2 torres × 10 pisos + sótano + áreas: ~64 pontos, 4 rotas,
                    ~38 leituras/turno de vigilância, ~22 de aseo (estimativa §6)
Desenho alvo        10 tabelas · ~30 rotas · 12 contratos Zod · 18 integrações
                    · 7 contextos · 8 épicos (~17 sem-equipe; corte vendável 7)
```

**Tese:** a ronda de papel (minuta + relógio de vigia + "sin novedad" copiado) não prova presença nem gera ação. O GestiaPH troca o papel por **ponto físico assinado + rota com janela + leitura offline idempotente + ocorrência que vira trabalho** (OT/PQRS/alerta), com prova **proporcional**: o sistema prova que alguém autorizado esteve no ponto na janela — não rastreia a pessoa entre pontos. Quem compra é a administradora/empresa de vigilância: cumprimento de ronda auditável por conjunto e multi-conjunto (L1), com glosa de contrato sustentada em evidência revisável por humano, nunca sanção automática.

**Fronteiras (o que isto não é):** não é controle de jornada (M39 — leitura de ponto de ronda ≠ marcação de entrada/saída), não é folha/escala (M52 dono de equipe/turno; aqui consome), não é manutenção (M11 dono de plano/OT; aqui origina inspeção/achado), não é inventário (M23 dono do ativo; o QR do ativo é o mesmo registro físico quando o ponto é o ativo, §2.4), não é CCTV (M21/M71 referência e verificação cruzada, sem streaming próprio), não é canal (M74 envia; aqui emite evento M73), não executa vigilância/aseo (D10: orquestrar + marketplace verificado; licença SuperVigilancia e folha são do prestador).

---

## 1. Enquadramento e estado atual no código

### 1.1 Decisão: estender M21, não criar módulo

| Peça | Módulo dono | Estado | Relação com check-points |
|---|---|---|---|
| Ronda, check-point, incidente, pânico | **M21** Seguridad (35%, W2) | spec 410 linhas; incidente parcial no código | **dono do motor** (`checkpoint_*`, `patrol_run`) |
| Equipe, cargos, escala/turno, posto | **M52** Equipo operativo (30%, W2) | `staff_*` real; sem escala de turno completa | consome: quem está de turno, posto, supervisor |
| Assistência/jornada | **M39** (12%, #514 na fila 0106) | domínio `attendance/rules.ts`, sem tabela | fronteira dura: ronda ≠ jornada (§3.4) |
| Ativo/equipo + QR do ativo | **M23** (0%) + **M11** (45%) | desenho em `../manutencao/02` (`qr_token`, ficha, OT) | ponto pode apontar para ativo; leitura pode abrir inspeção/OT |
| Fornecedor/contrato vigilância/aseo | **M24** (20% spec) + **M43** licitação (70%) | M43 real; M24 sem tabela própria | SLA/glosa consomem cumprimento daqui |
| Portería/minuta | **M3** (20%, W1) | `visitor_log`/`parcel` mínimos | ronda começa/termina no posto; novedad cai na minuta |
| Espaço (torre/piso/zona) | **M67** espacial (35%) | `space_node` real | provisionamento nasce da árvore espacial |
| Notificação / eventos / audit | **M74** (25%, gargalo) · **M73** · **M34** | M74 sem WhatsApp/push | escalonamento e prova dependem deles |

**Justificativa:** (1) a spec do M21 já nomeia `patrol_plans`/`patrol_runs`/`checkpoints`, RN-08 (ronda não cumprida alerta supervisor, janela America/Bogota), rota `POST /v1/security/patrol-runs/:id/checkpoints` com cola offline idempotente e épico M21-6 — criar módulo novo duplicaria dono, spec e épico B2.12; (2) aseo/inspeção reusam o **mesmo motor** com `purpose` distinto (`vigilancia|aseo|inspeccion|mantenimiento`), sem virar "segurança" no produto: a tela de aseo é de operação (M52/M11), o motor e a prova são do M21; (3) M79 livre não é motivo (mesmo critério da manutenção).

**Nomenclatura:** a spec M21 chama a leitura de `checkpoints` (tabela de scans) — colide com o ponto físico. Este desenho renomeia sem quebrar a spec: **ponto** = `checkpoint_point`, **leitura** = `checkpoint_scan`, **rota** = `checkpoint_route` (supersede `patrol_plans`), **execução** = `patrol_run` (mantém o nome da spec). Atualizar a spec M21 no PR da fatia 1.

### 1.2 Evidência no código (clone `106d24a6`, journal 0105)

Método AGENTS.md: `brain/index.md` e `.graphify/out/` **não existem** neste clone (conferido, como na frente de manutenção) — exploração dirigida por grep; nada commitado.

| Camada | Evidência | Estado |
|---|---|---|
| Rondas/check-points | grep `ronda\|checkpoint\|patrol` em `apps/`+`packages/`: só seed `task-002 "Ronda nocturna torre B"` (`operations/store.ts:911`, `work_task` manual) e texto de teste `"Ronda sin novedades"` | **zero** tabela/rota/tela |
| QR/NFC | única dependência `qrcode ^1.5.4` no web, usada em `cuenta/SeguridadPage.tsx` (2FA); nenhum leitor de QR de campo, nenhum NFC | gerar QR existe; ler, não |
| Incidente M21 | `security_incident` (kind `novedad\|incidente\|hallazgo\|entrega_turno`) + `GET/POST /v1/security/incidents`; `security_alert` (pânico M65) + `POST /v1/security/alerts` | parcial; sem pânico M21, sem ronda |
| Workforce M52 | `staff_teams`, `staff_role_catalog`, `staff_members`, `staff_assignments` (supervisor, vigência) + rotas `/v1/workforce/teams|staff|assignments`; catálogo com `portero, aseadora, mantenimiento, jardinero, piscinero, jefe_mantenimiento` — **sem `vigilante`** | real, incompleto p/ vigilância |
| Tarefa/OT-lite M11 | `work_task` + `work_task_event` (0105), `source_type ∈ manual\|pqrs\|mqtt\|inspection\|preventive_plan`, rotas `GET/PATCH /v1/workforce/tasks`, `POST /v1/pqrs/:id/work-task` | destino pronto p/ achado (`inspection` sem produtor, igual a `preventive_plan`) |
| Espaço M67 | `space_node` (kind `etapa\|agrupacion\|torre\|bloque\|manzana\|sector\|piso\|nivel\|zona`, árvore, FK composta) + rotas spatial + seed `seed/modules/spatial.ts` | base do provisionamento |
| Áreas/câmeras | `common_area`+`reservation`; `edge_device`+`camera` (purpose `porteria\|entrada\|area_comun\|perimetro\|otro`, `zone_key`) | verificação cruzada possível (§4) |
| Papéis | 18 em `auth/roles.ts`: há `porteria`, `supervisor_seguridad`, `staff`; **não há** `vigilancia` (D-3 da spec M21) nem profissional logado (só token M43) | bloqueio de desenho §3.5 |
| Seed | `seed/modules/` tem tenants/users/memberships/residents/spatial/workforce/intranet; operações é fixture em `store.ts` | módulo novo nasce com seed próprio (§6) |

**Completude honesta:** check-points/rondas **≈5%** (spec + 1 fixture); o que existe ao redor (espaço, equipe, tarefa, incidente, câmera) é a fundação que torna a fatia 1 barata. Risco de domínio órfão é o padrão da auditoria — gate: nenhuma fatia mergeia só com domínio (tabela+rota+tela+seed+testes+consumidor M74 no mesmo PR).

---

## 2. Provisionamento: da estrutura do conjunto ao ponto instalado

### 2.1 Geração sugerida (nunca automática sem aprovação humana)

Entrada: árvore `space_node` (torres/pisos/zonas), `common_area`, ativos M23/M11 quando existirem (antes disso, lista manual/importada), template por tipo de conjunto (mesma família da manutenção: `residencial-vertical|horizontal|mixto-comercial|pequeno|con-piscina`). Saída: **proposta** de pontos com justificativa por regra, revisada ponto a ponto (aceitar/mover/descartar) pelo administrador com o supervisor — o sistema sugere, quem conhece o conjunto decide.

Regras de sugestão (defaults editáveis por template, validados pelo FDE em campo):

| Origem na estrutura | Ponto sugerido | Purpose / criticidade default |
|---|---|---|
| Cada `torre/bloque` × cada `piso` | hall de ascensores / punto fijo por piso (1 por piso; 2 se piso > limiar de unidades) | vigilancia · media |
| Sótano/parqueadero (cada nivel) | entrada vehicular, cuarto de bombas, depósito, bicicletero | vigilancia · alta |
| Portería / entrada peatonal e vehicular | posto (início/fim de ronda) | vigilancia · alta |
| Áreas comuns (piscina, gimnasio, salón, cancha, parque infantil, BBQ) | entrada da área (+ shut, cuarto de aseo) | aseo · media; piscina alta |
| Ativos críticos M11 (planta, motobombas, RCI, tanque, subestación, portón, CCTV) | o próprio ativo (§2.4) | inspeccion · critica/alta |
| Perímetro/cerramiento, terrazas/cubiertas, cuartos técnicos | extremos do perímetro, acesso a cubierta | vigilancia · alta |
| Shut de basuras por torre, cuartos de aseo por piso/torre | ponto de aseo | aseo · media |

Deduplicação: ponto sugerido a < X m (ou mesmo `space_node`+tipo) de ponto existente vira "já coberto", não duplicado. Conjunto sem árvore espacial: wizard mínimo (torres × pisos × áreas) cria `space_node` e pontos no mesmo fluxo — provisionamento não pode exigir M67 completo antes (piloto real chega sem cadastro).

### 2.2 Etiqueta QR imprimível

- **Payload opaco e assinado, zero dado sensível:** `gph://cp/v1/<kid>.<token>.<sig>` — `token` = 128 bits aleatórios (base64url), `sig` = HMAC-SHA256 truncado com chave por tenant versionada (`kid`); **sem** nome do conjunto, endereço, torre/piso, id sequencial ou tenant legível. Quem fotografa a etiqueta não aprende nada do conjunto; o servidor guarda só `sha256(token)` (token em claro nunca persiste, nunca vai a log).
- **Lote PDF imprimível:** folha A4/Letter com grade de etiquetas (código humano curto `CP-014` + nome do ponto em es-CO + QR + instrução "Escanee con la app GestiaPH"), marcas de corte, página de conferência (lista ponto×código para instalação) e reimpressão individual. Tamanhos: **50×50 mm** padrão interior, **80×80 mm** exterior/baixa luz, **30×30 mm** ativo pequeno. Material recomendado no PDF/guia: vinil adesivo fosco com laminação UV (exterior), PVC rígido 1 mm com fita dupla-face ou parafuso (perímetro/sótano), placa de alumínio gravada só onde vandalismo é recorrente — custo/material é orientação FDE, não venda de hardware (programa parceiro B2.12 é Onda 2/3).
- **Reposição/rotação:** etiqueta danificada, arrancada ou fotografada em contexto suspeito → **revogar credencial e emitir nova** (mesmo ponto, token novo); leitura de token revogado gera alerta de segurança, não erro silencioso. Histórico de credenciais por ponto (emitida/revogada/motivo/quem). Estoque de etiquetas em branco pré-impressas é proibido pelo desenho: etiqueta só nasce vinculada a ponto aprovado.
- **Acessibilidade/legibilidade:** contraste alto, quiet zone respeitada, código humano legível para digitação assistida quando a câmera falha (digitar código **não** conta como leitura — exige foto do ponto + aprovação do supervisor, §3.3).

### 2.3 NFC como alternativa (mesma credencial, outro suporte)

Tag NTAG213/215 gravada com o **mesmo payload assinado** em NDEF (URI), travada contra regravação; UID da tag registrado como atributo, **nunca como segredo** (UID é clonável). Vantagem: leitura sem câmera/luz, mais rápida no posto; custo por ponto maior e exige celular com NFC. Desenho: QR e NFC são **credenciais irmãs do mesmo ponto** (`checkpoint_credential.kind`), revogáveis em conjunto ou separadas; rota aceita qualquer uma. Sem hardware proprietário, sem leitor dedicado — celular do posto/equipe (PWA Web NFC onde suportado; fallback QR sempre presente na mesma placa).

### 2.4 Ponto × ativo (reuso do QR de manutenção)

Quando o ponto é um equipo (planta, motobomba, extintor), **uma placa só**: o QR do ativo desenhado na manutenção (`maintenance_asset.qr_token`) e o check-point são o mesmo suporte físico com dois usos — leitura em ronda registra presença/inspeção rápida; leitura fora de ronda abre a ficha/OT do ativo. Modelo: `checkpoint_point.asset_id` opcional (FK quando M23/M11 existirem; até lá, referência textual provisória **não** — ponto sem ativo, vínculo nasce com a fatia de manutenção). Token único por placa, escopo decidido pelo contexto da sessão (ronda ativa × avulso), nunca dois QRs colados um ao lado do outro.

### 2.5 Ativação por leitura de instalação + mapa/planta

Ponto nasce `propuesto → aprobado → impreso → instalado → activo` (e `suspendido|retirado`). **Ativação exige leitura de instalação**: quem instala escaneia a etiqueta no local, tira **foto do ponto instalado** (placa + entorno), confirma `space_node`/descrição; supervisor aprova a foto (ou rejeita: placa no lugar errado é o erro clássico). Só ponto `activo` entra em rota e conta cumprimento. **Mapa/planta:** cada ponto tem posição opcional (`plan_document_id` M16 + `plan_x/plan_y` normalizados 0–1 sobre a planta do piso/zona, ou lat/lng só para perímetro externo de conjunto horizontal); telas de supervisão mostram planta com pontos e estado da última ronda; sem planta, lista por torre/piso ordenada pela rota já opera (planta é acelerador, não pré-requisito). Foto de instalação vira referência para foto condicional anti-fraude (§3.3) e para reposição.

---

## 3. Rondas e rotinas

### 3.1 Rota, janela, tolerância

**Rota** (`checkpoint_route`): conjunto ordenado de pontos (sequência sugerida, desvios permitidos com registro), `purpose`, equipe/cargo responsável (`role_code` M52 ou fornecedor M24), duração estimada, tempo mínimo entre pontos derivado da distância/ordem (§3.3). **Programação** (`checkpoint_route_schedule`): dias da semana, janelas por turno (ex.: vigilância noturna 22:00–06:00 com rondas a cada 2 h ±30 min; aseo zonas comuns 06:00–10:00 e 14:00–16:00), tolerância de início/fim, pontos obrigatórios × opcionais por janela, fuso **America/Bogota** sempre (armazenamento UTC). Janela é **faixa**, não horário exato publicado ao residente — previsibilidade exata de ronda é risco de segurança; o sistema sorteia/rotaciona ordem e instante-alvo dentro da janela quando o supervisor ativa `randomize_within_window`.

**Execução** (`patrol_run`): gerada pela programação (ou manual pelo supervisor), atribuída a pessoa de turno (M52) ou posto; estados `programada → en_curso → completada | incompleta | no_realizada | cancelada` (com motivo). Leitura fora de janela conta como registro, marcada `fuera_de_ventana`, não maquia cumprimento. Ponto obrigatório não lido ao fim da tolerância = `missed` derivado (nunca digitado), com justificativa posterior do supervisor (`sin_acceso|emergencia|puesto_cubierto|otro`) que **não apaga** o missed — anota.

### 3.2 Leitura offline com sincronização

PWA de campo offline-first (mesmo padrão portería/OT): ao iniciar turno, baixa **manifesto da rota** (pontos, hashes de token para validação local, checklist por ponto, janela) com validade curta; leitura valida assinatura localmente, grava em fila local cifrada com `idempotency_key` (UUID do dispositivo), sequência monotônica por run, `scanned_at` do dispositivo + relógio monotônico; sincroniza quando há rede (lote, resumível, foto em upload separado com hash). Servidor deduplica por `(coproperty_id, idempotency_key)`, confere assinatura/hash, janela e sequência, e classifica cada leitura: `valida|duplicada|fuera_de_ventana|sospechosa` (com motivo) — **suspeita não é rejeição**: entra, marca, supervisor revisa. Divergência de relógio do dispositivo > limiar é registrada e corrigida por offset estimado, sem reescrever o original. Sem rede por > turno: run fecha local e sincroniza depois; escalonamento (§3.6) considera "sem sincronizar" ≠ "não fez" antes de escalar para fora do conjunto.

### 3.3 Prova de presença anti-fraude proporcional

Ameaça realista: foto do QR lida do sofá, colega lê pelo outro, leitura em bloco no fim do turno, placa movida. Defesa em camadas, **nível por criticidade do ponto/rota**, sem vigilância contínua:

| Camada | Como | Nível |
|---|---|---|
| QR/NFC assinado e revogável | token opaco §2.2; foto do QR só vale até revogar | todos |
| Sessão pessoal de turno | leitura vinculada a pessoa autenticada (PIN staff sem email, padrão FDE) + dispositivo do posto registrado; compartilhar PIN é falta registrada, não falha do sistema | todos |
| Sequência + tempo mínimo entre pontos | leitura fora de ordem ou rápida demais p/ distância = `sospechosa` p/ revisão | todos |
| Janela + rotação | instante-alvo e ordem rotacionados dentro da janela | vigilância |
| Checklist curto por ponto | 1–3 itens (ex.: "puerta cerrada", "sin novedad") — presença com observação, não só scan | alta/crítica |
| Foto condicional | foto do entorno exigida em amostra aleatória (ex.: 10–20% das leituras, sorteio no dispositivo) e em ponto crítico; comparada visualmente pelo supervisor com a foto de instalação (sem reconhecimento facial, sem biometria) | alta/crítica, amostral |
| Geolocalização pontual | **só** onde faz sentido: perímetro de conjunto horizontal grande, ponto externo sem referência; captura no instante da leitura, nunca trilha contínua; desligada por padrão em vertical | exceção configurada |
| Verificação cruzada | câmera do ponto (M71) / abertura de porta (M12) no mesmo minuto reforça ou contradiz (§4) | onde houver hardware |

**Proporcionalidade e direito (CO):** finalidade declarada e limitada (provar cumprimento de ronda/rotina contratada e segurança do conjunto), aviso prévio ao trabalhador/prestador em linguagem clara, dados mínimos, retenção definida (§5.1), acesso restrito por papel, direitos Ley 1581 (conhecer, corrigir, reclamar — via M77/RNBD), **nenhuma sanção, desconto ou glosa automática** a partir de leitura suspeita/missed: sempre revisão humana com contraditório (o registro é evidência, não sentença). Sem geovalla contínua, sem métrica de "produtividade" individual fora da finalidade, sem biometria (RN-12 da spec M21: desligada por padrão). Validação jurídica/trabalhista (CST, regulamento interno, contrato com empresa de vigilância/aseo, SuperVigilancia) é gate de GA registrado — desenho não finge parecer.

### 3.4 Quem lê: pessoa, posto, fornecedor — e a fronteira com jornada

Leitura é de **pessoa em turno** (`staff_member` M52, incl. terceirizado quando M52/M24 modelarem) ou, no mínimo viável, de **posto com PIN pessoal**. Empresa de vigilância/aseo: funcionários do prestador leem com identidade própria escopada ao engagement (profissional classe condomínio), nunca conta compartilhada "vigilancia123". **Ronda ≠ jornada:** leitura de check-point não marca entrada/saída, não calcula horas, não alimenta folha; M39 consome, se um dia, só o fato "turno coberto" agregado — fronteira escrita para não virar relógio de ponto disfarçado.

### 3.5 Papéis que faltam (bloqueio nomeado)

Hoje não há `vigilancia` em `roles.ts` (D-3 M21) nem `vigilante` no catálogo M52, e `supervisor_seguridad` existe mas com defeitos de membership registrados nos dashboards. Fatia 1 exige: papel `vigilancia` (ou decisão registrada de usar `staff`+`role_code=vigilante` com matriz própria), `role_code` novos `vigilante`/`supervisor_vigilancia` no catálogo workforce, e matriz cross-papel testada — papel novo só entra com escopo+matriz+policy+teste no mesmo PR (regra do blueprint).

### 3.6 Ocorrência vira trabalho; ponto não visitado escala

Na leitura, checklist com achado ou botão "reportar novedad" cria **ocorrência** (`checkpoint_finding`) classificada na hora:

| Achado | Vira | Dono / prazo |
|---|---|---|
| Dano/falha de equipo ou zona (luminária, puerta, fuga) | OT corretiva (`work_task.source_type='inspection'`, `source_id`=finding; evolui p/ `work_order` M11) com foto | M11, SLA por severidade |
| Risco de segurança (puerta abierta, intrusión, persona sospechosa) | incidente M21 (`security_incident`, severidade) + aviso supervisor imediato | M21 |
| Convivência/residente (ruido, mascota, parqueo) | PQRS M5 ou registro p/ administración, sem expor quem reportou | M5 |
| Aseo/insumo (shut lleno, sin insumos, baño) | tarefa de rotina M52/M11 `routine_log` | M52 |
| Placa danificada/ausente | tarefa de reposição de etiqueta (§2.2) | admin/supervisor |

**Escalonamento de ponto não visitado / ronda incompleta** (relógio em America/Bogota, cada degrau é evento M73→M74 com ack registrado; ack para o relógio, não apaga o fato):

```
fim da tolerância ─▶ supervisor de turno (push/WhatsApp Baileys) ── sem ack 30 min ─▶
administrador do conjunto ── ronda crítica ou reincidência no dia ─▶
administradora L1 (director) + registro p/ consejo no informe (agregado)
```

Ponto crítico isolado (planta, RCI, portón) escala direto ao administrador. Reincidência (≥3 missed/semana na mesma rota/fornecedor) gera relatório de descumprimento para SLA/glosa (§4) — decisão humana, com o histórico completo anexado.

---

## 4. Integrações módulo a módulo

Direção: `→` check-points emite · `←` consome · `↔` bidirecional. Transporte: evento de domínio M73 via outbox na mesma transação; notificação sempre via M74; leitura síncrona só por API interna tipada (Zod §5.2). Evento sem consumidor declarado é defeito.

| # | Módulo | Evento / dado | Dir. | Detalhe executável |
|---|---|---|---|---|
| 1 | M11 Manutenção preventiva/OT + M23 ativos | achado→OT, ponto=ativo, inspeção programada | ↔ | finding cria OT `inspection` com foto/ponto; plano preventivo pode exigir leitura no ativo como evidência de visita; ativo fora de serviço suspende ponto de inspeção com aviso |
| 2 | Certificações M44 (extintor, RCI, portón) | leitura de inspeção mensal | → | ronda que passa no extintor registra inspeção visual; **não** substitui certificação/recarga — alimenta ocorrência M11, vencimento continua M44 |
| 3 | M52 workforce/escalas + M39 assistência | turno, posto, supervisor, cobertura | ← | rota atribui a quem está de turno; buraco de escala = ronda sem responsável alertada antes da janela; jornada não é derivada (§3.4) |
| 4 | M24 fornecedores + M43 licitação + contrato | cumprimento, SLA, glosa | ↔ | contrato de vigilância/aseo define rotas/janelas/meta (ex.: ≥98% pontos obrigatórios); relatório mensal de cumprimento sustenta glosa/penalidade **decidida por humano** e avaliação p/ renovação/licitação M43; credencial do prestador (licença, PILA, curso vigilante) vencida suspende atribuição |
| 5 | M74 notificações (Baileys D6 + push/email) | missed, escalonamento, novedad crítica, resumo de turno | → | supervisor/admin/L1 por papel; WhatsApp número da administradora, opt-in, ritmo conservador, fallback; **nunca** dado de residente nem localização contínua no WhatsApp; residente só recebe aviso que o afeta (ex.: área interditada), sem detalhe de ronda |
| 6 | M3 portería + M21 incidente/pânico | início/fim no posto, novedad, desvio p/ pânico | ↔ | minuta digital recebe resumo da ronda (completada/incompleta/novedades); pânico ativo desvia vigilante ao check-point mais próximo (RN-27 M52) e pausa relógio da ronda com motivo |
| 7 | M76 SG-SST | risco no ponto, EPP, incidente de trabalho | ↔ | ponto em área de risco (cubierta, cuarto eléctrico, sótano) exige verificação SST/EPP do executor; achado de condição insegura vira registro M76; acidente durante ronda é incidente SST, não só missed |
| 8 | M26 seguros | evidência de ronda p/ sinistro/póliza | → | histórico de rondas exportável (com hash) p/ seguradora em sinistro (roubo/dano): prova de diligência; exigência da póliza (ronda mínima) vira programação |
| 9 | Conselho/governo (M36/M32) | informe mensal agregado | → | cumprimento %, missed por rota, achados e OT geradas, sem texto livre sobre pessoas nem ranking individual (RN-09 M21); glosa/aprovação de contrato passa por M36 |
| 10 | L1 administradora multi-conjunto | cumprimento comparado, exceções | → | semáforo por conjunto (rondas de hoje, missed críticos, fornecedor), drill-down com troca de contexto auditada; benchmark anonimizado entre conjuntos; nunca cruzar `coproperty_id` sob o RLS |
| 11 | Plataforma L0 | templates de rota/pontos, adoção, health | ↔ | catálogo de templates por tipo de conjunto publicado pela plataforma e copiado ao tenant; agregados de produto; conjunto individual só support session auditada |
| 12 | IoT/câmeras M12/M68/M71 | verificação cruzada | ← | câmera `zone_key` do ponto + evento de porta/sensor no minuto da leitura reforçam prova; divergência (leitura sem movimento onde há câmera) marca `sospechosa` p/ revisão — vídeo continua no edge, aqui só referência e log de visualização (RN-10) |
| 13 | M34 audit hash-chain | toda mutação e leitura | → | criar/revogar credencial, ativar ponto, leitura, missed justificado, escalonamento, glosa: append-only encadeado (quem/quando/hash de foto); adulterar leitura quebra a cadeia |
| 14 | M5 PQRS | achado de convivência; queixa sobre ronda/aseo | ↔ | finding vira PQRS sem expor autor; PQRS "no hacen ronda/aseo" consulta cumprimento real antes de responder |
| 15 | M7 reservas/zonas + M67 espacial | área interditada, estrutura | ↔ | interdição de zona suspende pontos de aseo da área no período; árvore espacial é a fonte do provisionamento (§2.1) |
| 16 | M16 documentos | planta, foto de instalação, contrato, relatório | ↔ | planta/foto/relatório versionados com hash em M16; aqui só `document_id` |
| 17 | M77 cumplimiento/Ley 1581 | finalidade, retenção, direitos do titular | ↔ | registro de tratamento (finalidade ronda), prazos de retenção e atendimento a direitos do trabalhador/prestador; exportação p/ autoridade com trilha |
| 18 | M14/M75 KPI/analytics | cumprimento, tempo de ronda, achados | → | KPIs agregados por rota/fornecedor/conjunto; **sem** ranking individual público nem métrica fora da finalidade |

**Eventos M73 publicados:** `checkpoint.point.activated|credential_revoked`, `checkpoint.route.scheduled`, `patrol.run.started|completed|incomplete|missed`, `checkpoint.scan.recorded|suspicious`, `checkpoint.finding.created`, `checkpoint.escalation.raised|acknowledged`. Consumidores: M74 (aviso/escalonamento), M11 (finding→OT), M21 (incidente), M5 (PQRS), L1/M14 (KPI), M34 (audit), M24 (cumprimento de contrato).

---

## 5. Spec executável

### 5.1 Modelo de dados, RLS, retenção

Convenção da casa: `id uuid PK`, `coproperty_id uuid NOT NULL` em **toda** tabela, `created_at/updated_at timestamptz`, ator onde relevante; FK composta `(coproperty_id, x_id) → x(coproperty_id, id)`. Migration só no turno confirmado da fila viva (head 0105; 0106 #514 → 0107 #659 → 0108 #634; este módulo entra **sem slot**, atrás deles).

| Tabela | Colunas-chave | Índices / constraints |
|---|---|---|
| `checkpoint_point` | `code (CP-014), name_es, purpose(vigilancia\|aseo\|inspeccion\|mantenimiento), criticality, space_node_id?, common_area_id?, asset_id? (M23, quando existir), location_text, plan_document_id?, plan_x/y numeric?, geo_lat/lng? (só perímetro), status(propuesto\|aprobado\|impreso\|instalado\|activo\|suspendido\|retirado), install_photo_document_id?, installed_by/at, activated_by/at` | `unique(coproperty_id, code)`; `idx(coproperty_id, status, purpose)`; `idx(coproperty_id, space_node_id)` |
| `checkpoint_credential` | `point_id, kind(qr\|nfc), kid, token_hash (sha256, único), nfc_uid?, status(activa\|revocada), issued_by/at, revoked_by/at, revoke_reason?` | `unique(token_hash)` global (lookup sem tenant, §5.1 RLS); `idx(coproperty_id, point_id, status)`; 1 ativa por (ponto,kind) — índice parcial |
| `checkpoint_label_batch` | `requested_by, format(a4\|letter), label_size_mm, point_ids uuid[], pdf_document_id→M16, status` | `idx(coproperty_id, created_at desc)` |
| `checkpoint_route` | `name_es, purpose, role_code? (M52), supplier_id? (M24, quando existir), estimated_minutes, randomize_within_window bool, active` | `unique(coproperty_id, name_es)` parcial ativo |
| `checkpoint_route_point` | `route_id, point_id, sequence, required bool, min_seconds_from_previous?, checklist_template_id?` | PK `(route_id, point_id)`; `unique(coproperty_id, route_id, sequence)` |
| `checkpoint_route_schedule` | `route_id, weekdays int[], window_start/end time (Bogota), interval_minutes? (rondas repetidas), tolerance_minutes, shift_label_es, active` | `idx(coproperty_id, route_id, active)` |
| `patrol_run` | `route_id, schedule_id?, assigned_staff_id? (M52), assigned_user_id?, post_label?, window_start_at, window_end_at, started_at?, finished_at?, status(programada\|en_curso\|completada\|incompleta\|no_realizada\|cancelada), cancel_reason?, device_id?` | `idx(coproperty_id, window_start_at, status)`; `idx(coproperty_id, assigned_staff_id, window_start_at)` |
| `checkpoint_scan` (append-only) | `run_id?, point_id, credential_id, scanned_by_staff_id?, scanned_by_user_id, scanned_at_device, received_at_server, clock_offset_seconds?, device_seq, idempotency_key, classification(valida\|duplicada\|fuera_de_ventana\|sospechosa), suspicion_reasons text[], photo_document_id?, photo_sha256?, geo_lat/lng? (só ponto configurado), checklist_answers jsonb?` | `unique(coproperty_id, idempotency_key)`; `idx(coproperty_id, run_id, scanned_at_device)`; `idx(coproperty_id, point_id, scanned_at_device desc)`; sem UPDATE/DELETE |
| `checkpoint_finding` | `scan_id?, point_id, run_id?, kind(dano\|seguridad\|convivencia\|aseo\|placa\|otro), severity, summary_es, photo_document_id?, status(abierto\|derivado\|cerrado), work_task_id?/work_order_id?, incident_id?, pqrs_id?` | `idx(coproperty_id, status, severity, created_at)` |
| `checkpoint_escalation` (append-only) | `run_id, point_id?, level(supervisor\|administrador\|administradora_l1), raised_at, notified_via, acknowledged_by/at?, resolution_note?` | `idx(coproperty_id, run_id, level)` |
| `checkpoint_compliance_snapshot` | `route_id?/supplier_id?, period_month, scheduled_points, valid_scans, missed, suspicious, findings, pct_compliance` (materializado p/ contrato/L1/consejo) | `unique(coproperty_id, route_id, period_month)` |

**RLS (regra C, sem exceção):** `ENABLE`+`FORCE`; policies `SELECT/INSERT/UPDATE … TO gestiaph_app USING (coproperty_id = current_setting('app.coproperty_id')::uuid)` com `WITH CHECK` idêntico; nenhuma `TO public`; `checkpoint_scan`/`checkpoint_escalation` sem policy de UPDATE/DELETE (append-only, trigger anti-mutação como `work_task_event` 0105). **Lookup de token:** leitura chega sem saber o tenant — resolver `token_hash → ponto` por função `SECURITY DEFINER` estreita (retorna só `coproperty_id, point_id, status`, `TO gestiaph_owner` com justificativa no PR, exceção prevista no AGENTS.md), nunca policy ampla de SELECT na credencial; em seguida a transação fixa o GUC e todo o resto roda sob RLS. Job de geração/escalonamento roda com GUC por tenant, um tenant por transação. L1/plataforma: agregados por views KPI estreitas `security_invoker` + drill-down auditado.

**Retenção (default editável, validar com asesor/M77):** scans e fotos 12 meses online, depois agregado mensal (`snapshot`) e expurgo de foto/geo; finding/incidente segue retenção do módulo dono; credencial revogada guarda hash e motivo (prova), nunca o token.

### 5.2 Contratos Zod (`packages/contracts/src/checkpoints.ts`, parse runtime)

- `CheckpointPointCreate/Update/Response` — purpose/criticality enums; refine: geo só se `perimeter=true`; `plan_x/y` juntos ou nenhum.
- `CheckpointProposalGenerate` (template + escopo espacial) / `CheckpointProposalReview` (aceitar/mover/descartar em lote).
- `LabelBatchCreate` (pontos, tamanho, formato) → PDF; `CredentialRevoke` (motivo obrigatório).
- `PointInstallActivate` — token lido + `photo_document_id`; servidor confere credencial ativa do ponto.
- `RouteCreate/Update` (pontos ordenados, required, checklist), `RouteScheduleCreate` (janela/tolerância/intervalo; refine `window_end > window_start` ou cruza meia-noite explícito).
- `PatrolRunManifestResponse` — manifesto offline assinado (pontos, hashes, janela, validade) p/ PWA.
- `ScanBatchSync` — lote de leituras offline (idempotency_key, device_seq, scanned_at, token, foto hash); resposta por item com classificação (nunca falha o lote inteiro por 1 item).
- `FindingCreate` (kind/severity/foto) → resposta com destino derivado (OT/incidente/PQRS).
- `ComplianceReportResponse` — período, rota/fornecedor, %, missed, suspeitas revisadas, achados (é o que contrato/consejo/L1 consomem).
- Eventos M73 `checkpoint.*.v1` / `patrol.*.v1` com ids mínimos, sem nome de pessoa nem geo.

### 5.3 Rotas API (papéis: ADM admin conjunto · DIR director L1 · SUP supervisor_seguridad · VIG vigilancia/staff de turno · POR portería · CON consejo · PRO-C prestador classe condomínio · RES residente · PLT plataforma)

| Método | Path | Papel |
|---|---|---|
| POST | `/v1/checkpoints/proposals/generate` · POST `/v1/checkpoints/proposals/review` | ADM, SUP |
| GET/POST | `/v1/checkpoints/points` · GET/PATCH `/v1/checkpoints/points/:id` | ADM/SUP escrita; CON leitura agregada; PRO-C leitura do engagement |
| POST | `/v1/checkpoints/points/:id/labels` (lote PDF) · POST `/v1/checkpoints/credentials/:id/revoke` | ADM, SUP |
| POST | `/v1/checkpoints/points/:id/activate` (leitura de instalação + foto) | SUP, ADM (instala) → SUP aprova |
| GET/POST | `/v1/checkpoints/routes` · PATCH `.../:id` · POST/GET `/v1/checkpoints/routes/:id/schedules` | ADM, SUP |
| GET | `/v1/checkpoints/runs/today` · GET `/v1/checkpoints/runs/:id` | ADM, SUP, POR (posto), VIG (próprias) |
| POST | `/v1/checkpoints/runs/:id/start` · `/finish` · `/cancel` (motivo) | VIG atribuído; SUP cancela |
| GET | `/v1/checkpoints/runs/:id/manifest` (offline) | VIG atribuído, PRO-C do engagement |
| POST | `/v1/checkpoints/scans/sync` (lote offline idempotente) | VIG, PRO-C (só runs próprios) |
| POST | `/v1/checkpoints/findings` · GET `/v1/checkpoints/findings?status&severity` | VIG cria; ADM/SUP gerem; CON agregado |
| POST | `/v1/checkpoints/escalations/:id/ack` | SUP → ADM → DIR conforme nível |
| GET | `/v1/checkpoints/compliance?period&route_id&supplier_id` · `/v1/admin/checkpoints/semaforo` (L1) | ADM, CON, DIR / DIR |
| GET | `/v1/checkpoints/points/map?space_node_id` (planta + estado) | ADM, SUP, DIR (contexto) |
| — | residente: **nenhuma rota** de ronda (só aviso M74 do que o afeta) | RES — |

### 5.4 Telas por contexto (7) — quem lê, supervisiona, vê relatório

| Contexto | Telas | Vê / não vê |
|---|---|---|
| **Plataforma** | templates de pontos/rotas por tipo de conjunto; adoção e cumprimento médio agregado; health de jobs (geração/escalonamento) | agregados; conjunto só support session auditada; nunca leitura individual |
| **Administradora L1** | semáforo multi-conjunto (rondas de hoje, missed crítico, fornecedor); cumprimento por contrato p/ glosa; exceções sem ack | agregados + drill-down auditado; sem cruzar tenant sob RLS |
| **Condomínio (ADM/SUP/VIG/POR)** | provisionamento (proposta→aprovar→imprimir→ativar c/ foto); mapa/planta; rotas/janelas; **PWA de campo** (minha ronda, ler QR/NFC, checklist, novedad c/ foto, offline); supervisão ao vivo (run em curso, missed, suspeitas p/ revisar); achados→OT | ADM/SUP tudo do conjunto; VIG só runs próprios; POR resumo do posto/minuta |
| **Governo/consejo** | informe mensal agregado (cumprimento, achados, OT geradas); aprovação de glosa/contrato (M36) | sem ranking individual, sem texto livre sobre pessoas, sem geo |
| **Residente** | — (aviso pontual via M74 se área interditada/novedad o afeta) | não vê rota, horário, ponto nem quem lê — previsibilidade é risco |
| **Profissional-condomínio** (empresa vigilância/aseo e seu pessoal) | minhas rotas/runs, ler pontos, achados; cumprimento do meu contrato e relatório p/ glosa com contraditório | só engagement próprio; sem outro conjunto; sem dado de residente |
| **Profissional-residente** | — sem acesso | mesma pessoa nas duas classes entra pelo contexto condomínio; dados não atravessam |

---

## 6. Seed demo es-CO idempotente (conjunto-tipo)

Seed em `apps/api/src/db/seed/modules/checkpoints.ts`, registrado em `seed/index.ts`, upsert por `unique(coproperty_id, code)`, IDs estáveis, rodar 2× = mesmo estado, datas relativas a hoje (America/Bogota) com histórico gerado, não digitado. Conjunto-tipo alinhado ao seed espacial/workforce existente:

```
Estructura   2 torres (A/B) × 10 pisos + sótano 1 parqueadero + portería + áreas
Puntos       ~64 activos: 20 halles de piso (vigilancia) · 6 sótano/parqueadero ·
             2 portería/entradas · 8 áreas comunes (aseo: piscina, gimnasio, salón,
             cancha, parque infantil, BBQ, shut, cuarto de aseo) · 10 shut/aseo
             por torre · 12 activos críticos (planta, motobombas, RCI, tanque,
             portón, talanqueras, CCTV, subestación) · 6 perímetro/terrazas
Rutas        Ronda nocturna vigilancia (cada 2 h, 22:00–06:00, 38 puntos obligatorios)
             Ronda diurna vigilancia (3×/día) · Aseo zonas comunes (2 ventanas, 22 puntos)
             Inspección de activos críticos (semanal, 12 puntos, foto condicional)
Personas     admin_ph, supervisor_seguridad, 2 vigilantes (turno día/noche),
             2 aseadoras, portería, consejo, director L1, empresa de vigilancia demo
Histórico    14 días de runs generados: ~96% cumplimiento, 1 ronda incompleta
             justificada, 1 lectura sospechosa revisada, 3 findings (1→OT luminaria,
             1→incidente puerta sótano, 1→aseo shut), 1 escalación con ack
```

Credenciais do seed: tokens gerados deterministicamente só no seed demo (hash gravado; token em claro só no fixture de teste, nunca em produção) para E2E ler QR de verdade. Contagens assertadas em teste de seed.

---

## 7. Testes, aceite e épicos

**Cross-tenant:** (1) usuário do conjunto A não lê/edita ponto/rota/run/scan do B por id direto (404); (2) FK composta rejeita rota de A com ponto de B; (3) token de B lido em sessão de A não cria scan em A (resolve tenant pelo token e exige run daquele tenant/pessoa); (4) job de geração/escalonamento com GUC de A não toca B; (5) L1 agregado não expõe conjunto fora do vínculo; (6) nenhuma policy `TO public` nas tabelas novas (teste em `pg_policies`), função de lookup só retorna o trio mínimo; (7) PRO-C de A não sincroniza scan em B nem com token conhecido.

**Cross-role:** residente sem nenhuma rota de ronda; vigilante só runs próprios e não aprova a própria suspeita/missed; supervisor revisa mas não edita scan (append-only); consejo só agregado (payload sem nome/geo/foto individual); portería só resumo do posto; executor não fecha o próprio finding crítico; plataforma sem support session não lê conjunto; glosa exige aprovação humana M36 (teste: snapshot sozinho não gera desconto).

**Domínio/anti-fraude:** token revogado gera alerta e não conta; assinatura inválida rejeita; sync duplicado (mesma idempotency_key) = 1 scan; lote offline fora de ordem classifica sem perder; tempo mínimo/sequência marca suspeita sem rejeitar; foto condicional sorteada é exigida e hash confere; relógio desviado é registrado; ronda cruzando meia-noite Bogota gera missed no instante certo; escalonamento sobe supervisor→admin→L1 com ack parando o relógio; finding de dano cria OT `inspection` uma única vez; seed 2× = mesmo estado; adulterar scan quebra verificação hash-chain M34; aviso Baileys respeita opt-in/janela com fallback registrado (mock M74).

**Aceite verificável (frente pronta quando):**
1. Conjunto demo provisionado da estrutura: proposta gerada, aprovada, lote PDF de etiquetas legível, pontos ativados com foto, mapa/planta renderiza estado.
2. E2E de campo: vigilante baixa manifesto, lê rota completa **offline**, sincroniza, cumprimento calculado; achado vira OT; missed escala e recebe ack — tudo auditável.
3. Relatório mensal de cumprimento por fornecedor gerado do seed, pronto p/ decisão de glosa humana (M36), sem sanção automática.
4. Suítes cross-tenant/cross-role/domínio verdes; zero policy `TO public` nova; checks do repo verdes.

**Épicos por onda** (semanas-equipe 1 B + 1 Worker + revisão C, sem espera de fila; centro integra ao backlog — B2.12 é a casa, corte vendável pode antecipar p/ Onda 1 junto de portería B1.8 se o piloto pedir):

| # | Épico | Onda | Dono C | Est. | Depende de |
|---|---|---|---|---|---|
| E-CP-1 | Motor: ponto/credencial assinada/rota/run/scan append-only, RLS regra C, papel `vigilancia`+catálogo, seed §6 | W1–W2 | Segurança (+DB) | 3 sem | slot migration (sem número); B0.3 helper |
| E-CP-2 | Provisionamento: proposta da estrutura, lote PDF etiquetas, ativação c/ foto, mapa/planta | W1–W2 | Arquiteto (+FDE campo) | 2 sem | E-CP-1; M67 espacial |
| E-CP-3 | PWA de campo offline: manifesto, leitura QR, checklist, novedad c/ foto, sync idempotente | W1–W2 | Integrações/API | 2 sem | E-CP-1 |
| E-CP-4 | Supervisão + escalonamento M74/Baileys + finding→OT/incidente/PQRS + minuta portería | W2 | Integrações/API | 2 sem | E-CP-3; núcleo M74; M11/M3 |
| E-CP-5 | Anti-fraude proporcional: sequência/tempo mínimo, foto condicional amostral, revisão de suspeitas, verificação cruzada câmera/IoT | W2 | Segurança | 2 sem | E-CP-3; M71 onde houver |
| E-CP-6 | Contrato/SLA/glosa: meta por contrato, snapshot mensal, relatório c/ contraditório, L1 semáforo, informe consejo | W2 | Arquiteto (+DB) | 2 sem | E-CP-4; M24/M36 |
| E-CP-7 | NFC (mesma credencial), reposição/rotação assistida, templates plataforma por tipo de conjunto | W2–W3 | Integrações/API | 2 sem | E-CP-2 |
| E-CP-8 | Aseo/inspeção completos (rotinas M52/M11), SG-SST M76, seguros/exportação evidência, retenção/Ley 1581 M77 | W2–W3 | Banco de Dados (+FDE) | 2 sem | E-CP-4; M76/M77 |

Total: **8 épicos, ~17 semanas-equipe**; corte vendável mínimo = E-CP-1+2+3 (**7 semanas**) — ponto instalado, ronda lida offline, cumprimento provado. **Fatiamento de migration:** fatia 1 = E-CP-1 (tabelas do motor + papel); fatia 2 = finding/escalonamento/snapshot (E-CP-4/6); cada fatia um turno na fila viva, mergeável e operável sozinha, seed+testes no mesmo PR.

**Riscos/decisões registradas (sem travar o corte vendável):** papel `vigilancia` × `staff`+role_code decide Segurança C na fatia 1 com matriz testada; validação trabalhista/Ley 1581/SuperVigilancia é gate de GA (desenho já nasce proporcional, §3.3); Baileys pode cair/ser banido (D6 — fallback é requisito do E-CP-4); celular do posto/equipe sem NFC ou câmera ruim degrada para QR + código assistido com aprovação, nunca para papel sem registro; frequências/janelas default são template editável validado pelo FDE por conjunto, não verdade embutida.

**Assinatura:** Arquiteto de Soluções C (enquadramento, provisionamento, épicos) · Banco de Dados C (modelo, RLS, fila, seed) · Segurança C (credencial assinada, anti-fraude proporcional, papéis) · Integrações/API C (offline/sync, eventos, M74/Baileys, contratos/rotas) — via coordenação Lume.
