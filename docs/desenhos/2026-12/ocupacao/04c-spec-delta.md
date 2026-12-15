# GestiaPH — Ocupação e vínculos · 04c Spec delta: fluxo Airbnb autorizado + controle de chaves

**Time:** System Designer / Architect / Database / Design Patterns / Security / FDE (C assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Pedido (Julio, 2026-12-12 14:40 -05):** o condomínio autoriza Airbnb, proprietários cadastram inquilinos temporários, o sistema notifica check-in/check-out. **Acrescentado (Julio, 2026-12-12 14:42 -05):** entra no módulo o **controle de chaves** — inventário, custódia na portería, entrega/devolução por vínculo, emergência lacrada, cópia, perda/roubo/troca de fechadura, não devolvida no check-out, auditoria.
**Base (não duplicada):** `03-desenho-matriz-spec.md` — módulo M79, `occupancy_bond` com ramos Proprietários/Inquilinos, subdivisões I7 `huesped_temporal` e I8 `anfitrion_operador_corta`, `occupancy_policy` versionada com `legal_basis_ref`, `access_credential` QR/PIN offline, `access_event`, `occupancy_flag`, contestação em 2 níveis, M74/Baileys com opt-in (decisão D6), RLS regra C `TO gestiaph_app`, épicos E-OCU 15,5 sem-equipe, corte vendável 6,0. E `gestiaph-ocupacao-vinculos-relatorio.md` (linha <30 dias = vivienda turística; ≥30 dias = Ley 820; silêncio do regulamento é estado próprio).
**Natureza deste arquivo:** delta executável. Só especifica o que a spec 03 não tem: a **estadia** como entidade, o **hóspede da estadia**, a **autorização por unidade**, o **check-in/out como ciclo de vida notificável**, a **notificação com leitura** ligada ao M74, a **ocorrência da estadia** e o **controle de chaves**. Onde a 03 já resolve (vínculo, credencial, política genérica, flag, contestação, privacidade Ley 1581), este delta **referencia e estende**, não redefine.

---

## 0. O que é delta e o que é reuso

| Necessidade do fluxo Airbnb | Já existe na spec 03 (reuso) | Delta deste arquivo |
|---|---|---|
| Quem é proprietário/inquilino temporário | `occupancy_bond` I7/I8, autorizante rastreável | Estadia agrupa hóspedes sob um anfitrião autorizado (§2) |
| Condomínio autoriza ou não | `occupancy_policy.short_stay_mode` + `legal_basis_ref` | Campos de curta na política + autorização **por unidade** com RNT (§3.1–3.2) |
| Entrar pela portería sem conta | `access_credential` `qr_temporal`/`pin`, offline, janela | Credencial ligada a estadia/hóspede, escopo e usos por estadia (§3.2) |
| Fato de entrada/saída | `access_event` append-only (minuta) | `short_stay_event`: check-in/out como transição da estadia que dispara notificação (§3.1) |
| Avisar check-in/check-out | M74 + Baileys com opt-in (transporte) | Intenção de notificação, template, dedupe, leitura/ack (§3.1, §7) |
| Problema durante a estadia | `occupancy_flag` (sinalização) + M25 convivencia | `short_stay_incident`: ocorrência ligada à estadia, sem sanção automática (§3.1) |
| Chaves da unidade/zonas comuns | **Nada** (só "chaves revogadas" no handover) | Inventário, custódia, entrega/devolução, emergência lacrada, cópia, perda, auditoria (§3.1, §8) |
| Taxa de uso | Política §2.7 da 03 + desenho de cobrança | Lançamento por estadia com natureza declarada (§2.1) |

**Fora deste delta (não reabrir):** integração com Airbnb/Booking via iCal/API (expansão B15 da 03 — o campo `external_ref` já deixa o encaixe), registro TRA/SIRE automático (B16, depende do gate §12), score de anfitrião/hóspede (B17), preço da diária e pagamento ao anfitrião (fora do sistema, como o arriendo), reconhecimento facial e scraping (recusados B21/B22).

---

## 1. Fluxo ponta a ponta (autorizado)

```
1. Consejo/assembleia aprova → gestor publica versão de occupancy_policy
   (short_stay_mode + tetos + taxa + legal_basis_ref)          [§3.2]
2. Proprietário (ou arrendatario autorizado) pede autorização da unidade
   → unit_short_stay_authorization (RNT, capacidade, validade)  [§3.1]
   → gestor valida evidência → autorizada (ou rejeitada com motivo)
3. Anfitrião cadastra a estadia + hóspedes (short_stay + short_stay_guest)
   → validações: política, autorização vigente, <30 dias, capacidade,
     teto de noites, sobreposição na unidade                    [§2]
   → confirmada (registro com validação posterior) ou
     pendiente_aprobacion (se a política exigir aprovação por estadia)
4. Sistema emite credencial temporária QR/PIN por hóspede principal
   (janela = estadia ± tolerância) + reserva chaves a entregar  [§3.2, §8]
5. Check-in na portería: valida QR/PIN (offline ok) → short_stay_event
   check_in → estadia en_curso → entrega de chaves registrada (key_event)
   → notificações ao anfitrião/proprietário/gestor              [§7]
6. Durante: entradas/saídas = access_event; problema = short_stay_incident;
   vizinho relata fato via PQRS ligado à estadia (sem ver hóspede)
7. Check-out na portería (ou vencimento da janela): short_stay_event
   check_out → credencial expira/revoga → devolução de chaves conferida
   → notificações → taxa de uso lançada na unidade (se política) [§2.1]
   → chave não devolvida = fluxo §8.6 (lembrete → ocorrência → decisão humana)
8. Pós: retenção/anonimização do hóspede (03 §2.9), noites contam para o teto,
   contestação disponível para anfitrião/proprietário/hóspede via anfitrião
```

Regras do fluxo que não são negociáveis: **sem política publicada com `legal_basis_ref`, não há bloqueio nem taxa** (registra e reporta — 03 §2.7); **sem autorização da unidade vigente, a estadia não confirma** quando o modo é `permitida_con_autorizacion`; **hóspede nunca ganha conta nem tela** (QR/PIN + regras); **nenhuma etapa aplica sanção, multa ou bloqueio de saída automaticamente** — agente sinaliza/prepara, humano decide (03 §2.10).

### 1.1 Estados da estadia (`short_stay.status`, 10)

```
borrador → pendiente_validacion → confirmada → en_curso → completada
                │                      │           │
                └→ rechazada           ├→ cancelada ├→ checkout_pendiente → completada
                                       └→ no_show   └→ en_disputa → (completada | cancelada)
```

| Estado | Significado | Credencial | Chaves |
|---|---|---|---|
| `borrador` | Anfitrião montando | Não emite | Não reserva |
| `pendiente_validacion` | Falta evidência/aprovação exigida pela política | Futura, inativa | Reservável |
| `confirmada` | Válida; check-in futuro | Futura (válida na janela) | Reservada |
| `en_curso` | Check-in registrado | Ativa | Entregues (custódia do hóspede) |
| `checkout_pendiente` | Janela venceu sem check-out registrado | Expirada | Não devolvida até prova contrária → §8.6 |
| `completada` | Check-out registrado (ou fechamento humano fundamentado) | Revogada/expirada | Devolvidas ou ocorrência aberta |
| `cancelada` / `no_show` | Cancelada antes / não compareceu (não consome noite — 03 §2.7) | Revogada | Liberadas |
| `rechazada` | Validação negou, com motivo contestável | Nunca ativou | — |
| `en_disputa` | Contestação/ocorrência grave aberta sobre a estadia | Mantém o anterior | Mantém registro; nada se apaga |

Transições são eventos append-only em `short_stay_event` com ator e motivo — nunca `UPDATE` silencioso de estado. Vencimento de janela e expiração de credencial são transições automáticas reversíveis e verificáveis (faixa A de autonomia); cancelar estadia confirmada de terceiro, reter chave/depósito ou cobrar por chave perdida é decisão humana (faixa C).

### 1.2 Hóspede da estadia vs. vínculo I7

O **hóspede principal** (quem responde pela estadia) ganha vínculo `occupancy_bond` I7 `huesped_temporal` com `authorized_by_bond_id` = vínculo do anfitrião (I8 ou proprietário/arrendatario), vigência = estadia — é ele que a portería identifica e que recebe a credencial. **Acompanhantes** são linhas `short_stay_guest` sem vínculo próprio (contagem de capacidade + nome quando fornecido; menor = só contagem + responsável, 03 §2.9), para o censo não explodir com vínculo por acompanhante. Acompanhante que precisa entrar sozinho recebe credencial própria ligada à sua linha de hóspede — credencial não exige vínculo, exige estadia confirmada e janela.

---

## 2. Matriz delta por parte (11)

Só o que muda em relação à matriz de 16 partes da 03 §3. "Destino" = permissão/tela/teste deste delta.

| # | Parte | Vê · Decide · Paga · Arrisca · Contesta (delta Airbnb/chaves) | Destino |
|---|---|---|---|
| 1 | **Proprietário anfitrião** | Vê suas estadias, hóspedes, chaves da unidade · Decide cadastrar/cancelar estadia, pedir cópia de chave · Paga taxa de uso (se política) e cópia/perda conforme decisão · Arrisca sanção por hóspede e desgaste · Contesta rejeição, teto, taxa, cobrança de chave | P-AIR-01, T-AIR-RES-01..04, AIR-T01 |
| 2 | **Proprietário não anfitrião** (arrendatario opera) | Vê que há operação autorizada e check-in/out da sua unidade (sem documento do hóspede) · Decide autorizar/revogar a operação do arrendatario · Paga solidariamente a cuota · Arrisca uso indevido da unidade · Contesta autorização e taxa | P-AIR-02, T-AIR-RES-02, AIR-T02 |
| 3 | **Arrendatario anfitrião** | Igual ao 1, dentro do que contrato + proprietário + política permitem · Decide estadias no teto · Paga o que assumiu · Arrisca rescisão (fora do sistema) · Contesta idem 1 | P-AIR-03, T-AIR-RES-01..04, AIR-T03 |
| 4 | **Hóspede temporário** | Vê só regras da casa + sua credencial (0 telas) · Decide nada na PH · Paga ao anfitrião (fora) · Arrisca perder acesso/chave cobrada via anfitrião · Contesta dado e bloqueio via anfitrião/gestor | P-AIR-04, AIR-T04 |
| 5 | **Gestor / administrador da PH** (`admin_ph`) | Vê estadias, autorizações, ocorrências, inventário de chaves do tenant · Decide validar autorização/estadia, abrir ocorrência, autorizar cópia, fechar checkout pendente · Paga nada · Arrisca erro de validação auditado · Contesta decisão do consejo internamente | P-AIR-05, T-AIR-CON-01..04, AIR-T05 |
| 6 | **Portería / vigilância** | Vê chegadas/saídas de hoje, nome+unidade+janela, chaves a entregar/receber · Decide entrada pela credencial e registra entrega/devolução · Paga nada · Arrisca erro de custódia — desenho tira dela o julgamento · Contesta instrução contrária à credencial | P-AIR-06, T-AIR-POR-01..03, AIR-T06 |
| 7 | **Administradora** (empresa multi-conjunto) | Vê estadias/chaves só dos conjuntos com link ativo, comparável agregado · Decide operação delegada · Paga nada da unidade · Arrisca misturar tenants (RLS impede) · Contesta via contrato | P-AIR-07, T-AIR-ADM-01..02, AIR-T07 |
| 8 | **Consejo** | Vê política, agregados de noites/ocorrências, inventário de chaves de zonas comuns (sem nome de hóspede) · Decide propor política à assembleia, exceção, N2 · Paga nada · Arrisca decidir sem processo · Contesta como proprietário | P-AIR-08, T-AIR-GOB-01..02, AIR-T08 |
| 9 | **Vizinho residente** | Vê política vigente e agregados; relata fato por PQRS · Decide via assembleia · Paga cuota · Arrisca rotatividade/ruído · Contesta omissão da administração | P-AIR-09, AIR-T09 |
| 10 | **Contador / revisor fiscal** | Vê taxa de uso por estadia, cobranças de chave/cópia e natureza contábil (sem documento de hóspede) · Decide classificação · Paga nada · Arrisca fecho errado · Contesta lançamento | P-AIR-10, AIR-T10 |
| 11 | **Plataforma GestiaPH** | Vê agregado anonimizado de adoção; dado de tenant só em support session auditada · Decide produto, não casos · Paga infra · Arrisca vazamento Ley 1581 · Contesta via contrato | P-AIR-11, AIR-T11 |

Permissões `P-AIR-*` são refinamento das `P-*` da 03 §4.2 (mesmos GUCs: `app.coproperty_id`, `app.user_id`, `app.unit_id`, `app.role`); hóspede continua sem GUC nem sessão.

### 2.1 Taxa de uso por estadia (delta sobre 03 §2.7)

Lançamento nasce **na unidade**, ligado a `short_stay_id`, com natureza declarada na política (uso de zonas comuns / cuota extraordinaria / outra conforme gate §12 Q4), pagador conforme `bond_financial_responsibility`, fatura/IVA conforme natureza (M13). Sem `legal_basis_ref` na versão da política, **o campo de taxa nem aparece** na tela do anfitrião. Taxa contestada não vira mora nem bloqueia estadia futura enquanto N1/N2 pendente (03 §2.10). Cobrança de cópia/perda/troca de fechadura segue a mesma regra: só com base registrada (política/regulamento/contrato) e decisão humana — nunca débito automático no check-out.

---

## 3. Tabelas: 11 novas, 4 estendidas, RLS regra C e invariantes

**Regra geral (vale para todas):** `coproperty_id` obrigatório, `ENABLE + FORCE ROW LEVEL SECURITY`, toda policy **`TO gestiaph_app`** (regra C, sem exceção), FK composta `(id, coproperty_id)` no padrão do schema atual, grants mínimos por tabela, teste de policy por tabela (reuso OCU-T22). Leitura de residente exige escopo de unidade (`unit_id = current_setting('app.unit_id')` quando `app.role` é de unidade — 03 invariante 8). Portería lê por **view mínima** `security_invoker` (nome, unidade, janela, últimos 3 dígitos, chaves a entregar) — nunca a tabela crua. Tabelas append-only (`short_stay_event`, `key_event`, `stay_notification_receipt`) sem `UPDATE`/`DELETE` para `gestiaph_app`, com hash-chain ancorada em M34 `audit_log`.

### 3.1 Novas (11)

| # | Tabela | Conteúdo essencial |
|---|---|---|
| 1 | `unit_short_stay_authorization` | Autorização da unidade para curta: `unit_id`, `host_bond_id` (I8/proprietário/arrendatario), `policy_version_id`, `rnt_number` + `rnt_valid_to` (evidência em `bond_evidence`), `max_guests` da unidade, `status` (`pendiente/autorizada/suspendida/revocada/vencida`), `valid_from/valid_to`, `approved_by`, motivo de rejeição/suspensão |
| 2 | `short_stay` | Estadia: `unit_id`, `authorization_id`, `host_bond_id`, `principal_guest_bond_id` (I7), `check_in_at/check_out_at` previstos (timestamptz, fuso `America/Bogota`), `actual_check_in_at/actual_check_out_at`, `guests_count`, `status` (10, §1.1), `channel` (`directa/airbnb/booking/otra` — só registro, não integração), `external_ref` (código da reserva, encaixe B15), `policy_version_id` (versão que valeu), `fee_charge_ref` (lançamento M8, quando houver), `created_by` |
| 3 | `short_stay_guest` | Hóspede da estadia: `short_stay_id`, `person_id` (opcional p/ acompanhante sem cadastro), `is_principal`, `full_name`, `document_type` + documento **mascarado/hash** (inteiro só no cofre M16 quando exigido), `is_minor` (só contagem), `responsible_guest_id` (menor/acompanhante), `credential_id` (quando entra sozinho) |
| 4 | `short_stay_event` | Append-only: `short_stay_id`, `kind` (`creada/validada/rechazada/confirmada/check_in/check_out/no_show/cancelada/checkout_pendiente/cerrada_manual/disputa_abierta/disputa_cerrada`), ator (`user_id` ou `porteria`), `access_event_id` (fato de portería, quando houver), motivo, `idempotency_key`, hash-chain |
| 5 | `stay_notification` | Intenção/outbox ligada ao M74 (transporte é do M74, não duplicar): `short_stay_id` (ou `key_asset_id`/`incident_id`), `template_code` (§7), `recipient_person_id`/`recipient_bond_id`, `channel` (`whatsapp_baileys/push/email/in_app/oficial_m6`), `trigger_kind`, `dedupe_key` única, `scheduled_for` (janela Ley 2300/quiet hours), `status` (`pendiente/enviada/fallida/suprimida_sin_optin/suprimida_horario/cancelada`), `m74_message_id`, variáveis renderizadas (snapshot) |
| 6 | `stay_notification_receipt` | Append-only: `stay_notification_id`, `kind` (`entregada/leida/confirmada_ack/fallida`), `source` (`m74/webhook_baileys/app/email`), `occurred_at`, payload mínimo. Leitura ≠ ack: ack é ação explícita (botão/resposta), leitura é sinal do canal e pode não vir |
| 7 | `short_stay_incident` | Ocorrência da estadia: `short_stay_id`, `kind` (`ruido/dano_zona_comun/dano_unidad/capacidad_excedida/llave_no_devuelta/llave_perdida/acceso_no_autorizado/otro`), `reported_by` (papel, não exposição ao vizinho), descrição, evidência ref M16, `status` (`abierta/en_revision/resuelta/archivada/caso_m25`), decisão humana + `contestation_id` quando houver, custo estimado/real (só vira cobrança por decisão, §2.1) |
| 8 | `key_asset` | Inventário de chaves: `unit_id` (nulo p/ zona comum/sala técnica), `kind` (`llave_fisica/tarjeta_tag_nfc/pin_digital/control_garaje/llave_zona_comun/llave_sala_tecnica/llave_buzon/llave_deposito/otra`), `label` es-CO ("Puerta principal 301"), `serial_code` (código gravado/etiqueta, único por copropiedad), `lock_ref` (fechadura que abre), `is_copy` + `copied_from_key_id`, `is_emergency_sealed` + `seal_number` (lacre), `status` (`activa/en_custodia_porteria/entregada/perdida/robada/danada/retirada/reemplazada`), `home_location` (`porteria/administracion/unidad/zona_comun`), notas |
| 9 | `key_custody` | Custódia atual (projeção, 1 linha vigente por chave): `key_asset_id`, `holder_kind` (`porteria/administracion/huesped/residente/trabajador/proveedor/consejo/emergencia_sellada`), `holder_bond_id`/`holder_person_id`/`short_stay_id`, `since_at`, `expected_return_at`, `handover_event_id` (último `key_event`). Histórico completo é o `key_event`; esta tabela é só "onde está agora" |
| 10 | `key_event` | Append-only, auditoria de chaves: `key_asset_id`, `kind` (`registrada/entregada/devuelta/transferida_custodia/conteo_turno/sello_roto_emergencia/copia_solicitada/copia_autorizada/copia_creada/perdida_reportada/robada_reportada/danada/cerradura_cambiada/retirada/no_devuelta_checkout`), de/para (papel+bond/estadia), ator, testemunha (emergência/conteo), `seal_number_before/after`, evidência ref (foto/assinatura, opcional), `short_stay_id` quando ligada a estadia, `idempotency_key` (offline), hash-chain |
| 11 | `key_copy_authorization` | Pedido/aprovação de cópia: `key_asset_id`, `requested_by_bond_id`, motivo, `status` (`pendiente/autorizada/rechazada/creada/cancelada`), `approved_by` (gestor/proprietário conforme §8.4), custo e pagador declarados, `new_key_asset_id` (a cópia criada), validade da autorização |

### 3.2 Estendidas (4)

| Tabela (03) | Delta |
|---|---|
| `occupancy_policy` | Campos de curta na versão: `short_stay_mode` (já previsto), `max_guests_per_night`, `max_nights_per_month`, `max_nights_per_year`, `max_consecutive_nights` (≤29), `check_in_window`/`check_out_deadline` (horários locais), `credential_tolerance_before/after` (ex.: −2h/+4h), `guest_fee_amount` + `guest_fee_nature` + `guest_fee_per` (`noche/estadia/huesped`), `common_areas_for_guests`, `requires_rnt`, `requires_guest_document`, `approval_mode` (`registro/previa_por_estadia`), `key_deposit_mode` (`sin_deposito/deposito_registrado` — registro, nunca custódia de dinheiro), `notification_quiet_hours`. Sem `legal_basis_ref`, teto/taxa não bloqueiam nem cobram (03 §2.7) |
| `access_credential` | + `short_stay_id`, `short_stay_guest_id`, `scope_areas`, `max_uses`/`uses_count`; janela derivada da estadia ± tolerância da política; revogação automática no check-out/cancelamento |
| `access_event` | + `short_stay_id`, `short_stay_guest_id`, `check_kind` (`check_in/check_out/entrada/salida`) — a minuta continua única |
| `visitor_log` | + `short_stay_id` (minuta única: hóspede não vira visitante duplicado) |

Reuso sem alteração: `occupancy_bond` (I7/I8), `bond_evidence` (RNT, documento), `bond_financial_responsibility`, `occupancy_flag`, M74 (transporte/opt-in), M25 (caso), M16 (cofre), M8 (lançamento da taxa).

### 3.3 Invariantes (banco, não só código) — 24

1. Estadia só confirma com `unit_short_stay_authorization` **autorizada e vigente** cobrindo toda a janela, quando `short_stay_mode = permitida_con_autorizacion`; em `permitida_con_registro`, autorização pode ser só registro, mas a estadia fica ligada a uma.
2. `short_stay_mode = prohibida`: cadastro de estadia é rejeitado com explicação e caminho de contestação — nunca aceito "por fora" (a detecção de não autorizada continua sendo o `occupancy_flag` da 03 §2.8).
3. `sin_regla_en_reglamento`: estadia registra, teto não bloqueia, taxa não emite (03 §2.7.1).
4. Duração < 30 dias: `check_out_at - check_in_at < 30 dias` e noites ≤ `max_consecutive_nights` da política (padrão 29). Estadia ≥30 dias não é curta: o sistema orienta cadastrar vínculo I1 (Ley 820), não aceita disfarce.
5. Capacidade: `guests_count` ≤ menor entre `max_guests_per_night` (política) e `max_guests` (autorização da unidade); menor conta para capacidade.
6. Teto de noites: soma de noites **pernoitadas** (check-in real, no-show fora) da unidade no mês/ano + esta estadia ≤ teto, quando houver base legal; estouro bloqueia confirmação, nunca expulsa hóspede presente.
7. Sobreposição: no máximo 1 estadia `confirmada/en_curso` por unidade em janelas sobrepostas (`EXCLUDE USING gist` sobre `tstzrange`), salvo política de "quarto em unidade ocupada" com `room_ref` distinto.
8. Anfitrião arrendatario exige autorização do proprietário registrada (vínculo/autorização) além da política; proprietário não residente é notificado de toda estadia da sua unidade.
9. RNT: se `requires_rnt`, autorização exige `rnt_number` com `rnt_valid_to` ≥ fim da estadia; RNT vencendo no meio bloqueia confirmação nova, não interrompe estadia em curso.
10. Credencial de hóspede só existe para estadia `confirmada/en_curso`, janela ⊆ estadia ± tolerância, e morre no check-out/cancelamento/no-show (trigger + evento).
11. PIN: só hash, 6 dígitos, rate-limit e bloqueio por tentativas (03 §2.6); QR sem dado pessoal, assinado, validável offline.
12. Check-in exige estadia `confirmada` e janela aberta (com tolerância); check-in fora da janela é registro presencial fundamentado do porteiro, sinalizado ao gestor — não é negado com hóspede na porta por regra de software.
13. Check-out fecha credencial e dispara conferência de chaves; estadia não fecha `completada` com chave entregue sem devolução **nem** ocorrência aberta nomeando a chave.
14. `checkout_pendiente` automático após `check_out_deadline` + tolerância; fechamento manual exige humano com motivo (faixa B/C).
15. Notificação: `dedupe_key` única por (estadia, template, destinatário, gatilho) — reenvio não duplica; sem opt-in do canal, `suprimida_sin_optin` registrada, nunca envio silencioso por outro número.
16. Horário: notificação de cobrança/lembrete financeiro respeita janela Ley 2300 configurada (§7.2); transacional de check-in/out respeita quiet hours, salvo ocorrência de segurança.
17. Ocorrência nunca gera multa, bloqueio ou cobrança sozinha; custo só vira lançamento com decisão humana e base registrada (§2.1).
18. Chave: 1 custódia vigente por `key_asset` (unique parcial); entrega exige `key_event` + atualização de `key_custody` na mesma transação (offline: evento local idempotente sincroniza depois).
19. Chave de emergência lacrada (`is_emergency_sealed`) não entra em entrega normal; romper lacre exige evento `sello_roto_emergencia` com testemunha e notificação imediata (§8.3).
20. Cópia só nasce de `key_copy_authorization` autorizada; cópia é novo `key_asset` com `copied_from_key_id` — cópia sem registro é ocorrência, não atalho.
21. Perda/roubo reportado muda status, revoga credencial digital associada (tag/PIN/controle quando revogável) e abre avaliação de troca de fechadura por humano; chave física perdida não "revoga" — o risco é declarado e a decisão é registrada.
22. Troca de fechadura aposenta as chaves antigas (`retirada/reemplazada`) e exige inventário novo das cópias; chave antiga entregue e não devolvida continua rastreável.
23. Nenhuma tabela deste delta guarda preço de diária, dado biométrico, documento de hóspede em claro fora do cofre, ou segredo de PIN/QR em claro.
24. Retenção: documento de hóspede anonimiza 12 meses após check-out (03 §2.9); eventos de estadia/chave mantêm agregados (noites, ocorrências, custódia) sem pessoa após anonimização.

---

## 4. Contratos Zod (24) — `packages/contracts/src/ocupacion-corta.ts`

Reusa `BondBranch/BondSubdivision/errors.ts` da 03 §4.4. Erros tipados novos: `short_stay_prohibited`, `authorization_missing/expired`, `rnt_expired`, `stay_too_long`, `nights_cap_exceeded`, `stay_overlap`, `key_not_returned`, `key_sealed_emergency`, `copy_not_authorized`, `notification_no_optin`.

1. `ShortStayMode` · 2. `ShortStayPolicyDelta` (campos §3.2) · 3. `PublishShortStayPolicy` (exige `legal_basis_ref`) · 4. `UnitAuthorizationCreate` · 5. `UnitAuthorizationDetail` · 6. `HostEligibility` (pode operar? por quê não) · 7. `ShortStayCreate` · 8. `ShortStayUpdate` (só antes do check-in) · 9. `ShortStayDetail` · 10. `ShortStayListItem` · 11. `ShortStayGuestCreate` · 12. `ShortStayGuestDetail` (documento mascarado) · 13. `StayCredentialIssue` · 14. `StayCredentialRevoke` · 15. `CheckInRequest` · 16. `CheckOutRequest` (inclui conferência de chaves) · 17. `StayEventSync` (lote offline idempotente) · 18. `StayNotificationTemplateCode` (18 códigos §7) · 19. `NotificationAck` · 20. `ShortStayIncidentCreate` · 21. `ShortStayIncidentResolve` · 22. `KeyAssetCreate` · 23. `KeyAssetDetail` · 24. `KeyHandover` (entrega/devolução/transferência, com `KeyCopyRequest` e `KeyLossReport` como variantes discriminadas do mesmo contrato de evento de chave).

## 5. Rotas (34)

Base `/v1/coproperties/:copropertyId/ocupacion` (mesma da 03 §4.5; confirmar prefixo real na implementação). Escopo sempre por `P-AIR-*` + RLS.

| # | Rota | Quem |
|---|---|---|
| 1 | `GET /corta/politica` · 2 `POST /corta/politica/versiones` | Leitura ampla no tenant; escrita consejo/gestor com `legal_basis_ref` |
| 3 | `POST /corta/autorizaciones` · 4 `GET /corta/autorizaciones?unitId&status` | Anfitrião pede; gestor/proprietário lê |
| 5 | `POST /corta/autorizaciones/:id/aprobar` · 6 `POST /corta/autorizaciones/:id/rechazar` · 7 `POST /corta/autorizaciones/:id/suspender` | Gestor, segregação (quem pede não aprova) |
| 8 | `POST /corta/estadias` · 9 `GET /corta/estadias?unitId&status&desde&hasta` · 10 `GET /corta/estadias/:id` | Anfitrião (sua unidade), gestor, proprietário da unidade |
| 11 | `PATCH /corta/estadias/:id` · 12 `POST /corta/estadias/:id/cancelar` | Anfitrião/gestor, antes do check-in (depois: ocorrência) |
| 13 | `POST /corta/estadias/:id/huespedes` · 14 `DELETE /corta/estadias/:id/huespedes/:guestId` | Anfitrião/gestor, antes do check-in |
| 15 | `POST /corta/estadias/:id/credenciales` · 16 `POST /corta/credenciales/:id/revocar` | Anfitrião/gestor; revogar também portería supervisor |
| 17 | `POST /porteria/corta/check-in` · 18 `POST /porteria/corta/check-out` | Portería (QR/PIN/documento manual; check-out confere chaves) |
| 19 | `POST /porteria/corta/sincronizar` (lote offline: check-in/out + eventos de chave) | Portería |
| 20 | `GET /porteria/corta/hoy` (chegadas/saídas/chaves de hoje, leitura mínima) | Portería |
| 21 | `GET /corta/estadias/:id/notificaciones` · 22 `POST /notificaciones/:id/ack` | Destinatário/gestor; ack só o destinatário |
| 23 | `POST /corta/estadias/:id/ocurrencias` · 24 `GET /corta/ocurrencias?status&unitId` · 25 `POST /corta/ocurrencias/:id/resolver` | Quem relata fato; gestor/consejo resolve |
| 26 | `POST /llaves` · 27 `GET /llaves?unitId&kind&status&custodia` · 28 `GET /llaves/:id` (com histórico) | Gestor cadastra; leitura por escopo (portería: só custódia operacional) |
| 29 | `POST /llaves/:id/entregar` · 30 `POST /llaves/:id/devolver` | Portería/gestor, ligado a vínculo ou estadia |
| 31 | `POST /llaves/:id/copias` (pedir) · 32 `POST /llaves/copias/:id/aprobar` | Anfitrião/proprietário pede; gestor/proprietário aprova (§8.4) |
| 33 | `POST /llaves/:id/perdida` (perda/roubo/dano) · 34 `POST /llaves/:id/cerradura-cambiada` | Quem detém/gestor reporta; gestor registra troca |

Relatórios (noites por unidade, ocupação agregada, chaves vencidas) são leitura derivada das rotas 9/24/27 com agregação — sem rota nova, para não criar superfície de dado identificável.

## 6. Telas por contexto (15 novas/estendidas; hóspede 0)

Navegação segue a 03 §4.6 (ramo primeiro): estadia aparece dentro de **Inquilinos → `huesped_temporal`**, anfitrião em I8; chaves aparecem na unidade e na portería, não como módulo solto.

| Contexto | Telas |
|---|---|
| Proprietário / arrendatario anfitrião (4) | T-AIR-RES-01 minhas autorizações e RNT · T-AIR-RES-02 minhas estadias (cadastrar hóspedes, cancelar, ver check-in/out e notificações) · T-AIR-RES-03 credenciais e chaves da minha unidade (emitir/revogar, pedir cópia, reportar perda) · T-AIR-RES-04 taxa, ocorrências e contestar |
| Gestor / administrador da PH (4) | T-AIR-CON-01 fila de autorizações e estadias pendentes · T-AIR-CON-02 calendário de estadias e tetos por unidade · T-AIR-CON-03 inventário e custódia de chaves (incl. lacradas, vencidas, cópias) · T-AIR-CON-04 ocorrências, checkout pendente e notificações falhadas |
| Portería (3, estende T-POR-*) | T-AIR-POR-01 check-in/out de hóspede (QR/PIN/manual, offline) · T-AIR-POR-02 chegadas/saídas de hoje + chaves a entregar/receber · T-AIR-POR-03 custódia do turno: contagem, emergência lacrada, sincronização |
| Administradora multi-conjunto (2) | T-AIR-ADM-01 estadias/autorizações por conjunto (só link ativo) · T-AIR-ADM-02 agregado comparável (noites, ocorrências, chaves vencidas) sem nome de hóspede |
| Consejo / governo (2) | T-AIR-GOB-01 política de curta, lacunas do regulamento e tetos · T-AIR-GOB-02 agregados, ocorrências N2 e chaves de zonas comuns/salas técnicas |
| **Hóspede (0)** | Zero telas: QR/PIN + regras da casa (impresso/QR informativo do anfitrião). É decisão de desenho, não esquecimento (03 §4.6) |

---

## 7. Notificações: templates es-CO catalogados (18), canal e gatilho

### 7.1 Regras de canal (antes do catálogo)

- **Transporte é o M74**; este delta só cria a intenção (`stay_notification`), o template e a leitura/ack. Sem M74 operante, degrada para canal oficial M6/in-app — nunca para número pessoal de funcionário.
- **WhatsApp via Baileys (decisão D6):** número da administradora/conjunto, **opt-in por pessoa e finalidade** registrado no M74, opt-out respeitado na hora, ritmo conservador, fallback in-app/email. Sem opt-in: `suprimida_sin_optin` + aviso no in-app do anfitrião — o sistema **não** compra lista nem usa o WhatsApp do porteiro.
- **Hóspede** só recebe direto se ele mesmo deu contato + opt-in para a estadia (ex.: link do anfitrião); caso contrário, credencial e regras chegam **pelo anfitrião**. A plataforma não escreve para hóspede a partir de dado raspado da reserva.
- **Variáveis** entre chaves; texto curto, sem documento, sem valor de diária, sem nome de vizinho. Idioma es-CO; nome do conjunto e unidade sempre presentes para a pessoa saber de onde veio.

### 7.2 Horário: Ley 2300 e quiet hours

Notificação com conteúdo de **cobrança/lembrete financeiro** (taxa, chave perdida/cópia a pagar) respeita a janela de contato da Ley 2300 de 2023 configurada por tenant — padrão conservador: seg–sex 07:00–19:00, sáb 08:00–15:00, nunca domingos/festivos (`America/Bogota`), frequência máxima configurável; fora da janela, `scheduled_for` empurra para a próxima janela e o estado fica visível. **Transacional operacional** (check-in/out, chave não devolvida no ato, emergência) não é cobrança: vai na hora, respeitando quiet hours configuráveis (padrão 22:00–06:00 só para não urgente). Ocorrência de segurança/emergência lacrada rompe quiet hours. O alcance exato da Ley 2300 sobre cada template entra no gate jurídico (§12 Q7); o padrão acima é o comportamento seguro até lá.

### 7.3 Catálogo (18)

| Código | Gatilho | Destinatário | Canal (ordem) | Texto es-CO (base) |
|---|---|---|---|---|
| N-AIR-01 | Autorização da unidade aprovada | Anfitrião | in-app + WhatsApp opt-in | "Su unidad {unidad} quedó autorizada para estadías cortas en {conjunto} hasta el {fecha}. Ya puede registrar huéspedes." |
| N-AIR-02 | Autorização rejeitada/suspensa | Anfitrião (+ proprietário se arrendatario opera) | in-app + WhatsApp opt-in | "La autorización de estadías cortas de la unidad {unidad} fue {estado}. Motivo: {motivo}. Puede contestar desde la app." |
| N-AIR-03 | RNT vencendo em 30/7 dias | Anfitrião | in-app + WhatsApp opt-in | "El RNT de su unidad {unidad} vence el {fecha}. Actualícelo para seguir registrando estadías." |
| N-AIR-04 | Estadia confirmada | Anfitrião; proprietário não anfitrião | in-app + WhatsApp opt-in | "Estadía confirmada en {unidad}: {huesped} ({cantidad} personas), del {checkin} al {checkout}." |
| N-AIR-05 | Estadia rejeitada / teto atingido | Anfitrião | in-app + WhatsApp opt-in | "No se pudo confirmar la estadía en {unidad}: {motivo}. Revise la política vigente o conteste desde la app." |
| N-AIR-06 | Lembrete véspera do check-in | Anfitrião; portería (interno) | in-app; WhatsApp opt-in p/ anfitrião | "Mañana llega su huésped a {unidad} ({cantidad} personas). Verifique credenciales y llaves en portería." |
| N-AIR-07 | **Check-in registrado** | Anfitrião; proprietário não anfitrião; gestor (resumo) | WhatsApp opt-in + in-app | "Check-in registrado: {huesped} ingresó a {unidad} hoy a las {hora}. Llaves entregadas: {llaves}." |
| N-AIR-08 | Check-in fora da janela / manual | Gestor; anfitrião | in-app + WhatsApp opt-in | "Check-in manual fuera de ventana en {unidad} a las {hora}. Quedó registrado para revisión." |
| N-AIR-09 | **Check-out registrado** | Anfitrião; proprietário não anfitrião | WhatsApp opt-in + in-app | "Check-out registrado: {huesped} salió de {unidad} hoy a las {hora}. Llaves devueltas: {llaves}." |
| N-AIR-10 | Checkout pendente (janela venceu) | Anfitrião; gestor | WhatsApp opt-in + in-app | "La estadía en {unidad} venció a las {hora} y no hay check-out registrado. Confirme la salida de su huésped." |
| N-AIR-11 | No-show / cancelamento | Anfitrião; gestor | in-app | "La estadía en {unidad} quedó como {estado}. No se consumieron noches del cupo." |
| N-AIR-12 | Ocorrência aberta na estadia | Anfitrião; gestor | in-app + WhatsApp opt-in | "Se registró una ocurrencia en la estadía de {unidad}: {tipo}. La administración la revisará; puede responder desde la app." |
| N-AIR-13 | Ocorrência resolvida / caso M25 | Anfitrião; parte afetada | in-app + WhatsApp opt-in | "La ocurrencia de la estadía en {unidad} fue {estado}. {resumen} Puede contestar en los plazos del reglamento." |
| N-AIR-14 | Taxa de uso lançada | Pagador designado | in-app + email; WhatsApp opt-in **na janela Ley 2300** | "Se cargó la tasa de uso de estadía corta de {unidad} por {valor} ({noches} noches). Detalle y contestación en la app." |
| N-AIR-15 | Chave entregue/devolvida (recibo) | Anfitrião ou detentor | in-app; WhatsApp opt-in | "Llave {llave} de {unidad} {accion} en portería hoy a las {hora}." |
| N-AIR-16 | **Chave não devolvida no check-out** | Anfitrião; gestor | WhatsApp opt-in + in-app (operacional, na hora) | "La llave {llave} de {unidad} no fue devuelta en el check-out. Coordine la devolución hoy con portería." |
| N-AIR-17 | Chave perdida/roubada; lacre de emergência rompido | Gestor; proprietário; consejo (emergência) | in-app + WhatsApp opt-in (emergência rompe quiet hours) | "Alerta de llaves en {conjunto}: {detalle} en {unidad_zona}, hoy a las {hora}. Quedó registrado con testigo." |
| N-AIR-18 | Cópia de chave aprovada/pronta ou negada | Solicitante | in-app + WhatsApp opt-in | "La copia de la llave {llave} de {unidad} fue {estado}. {detalle_costo} Retírela en portería con identificación." |

Leitura/ack: N-AIR-07/09/10/16 pedem **ack** do anfitrião (botão no in-app ou resposta registrada); sem ack em prazo configurável, escala para gestor (in-app), nunca repete WhatsApp fora da janela/ritmo. `leida` do Baileys é sinal opcional — ausência de leitura não prova não recebimento nem gera sanção.

---

## 8. Controle de chaves (delta Julio 14:42)

### 8.1 Inventário

Tudo que abre algo é `key_asset` com etiqueta/código único por copropiedad: chave física (principal, quarto, depósito, buzón), cartão/tag NFC, PIN digital (o segredo é credencial §3.2 — o inventário guarda **que existe** e quem detém, nunca o PIN em claro), controle de garagem, chave de zonas comuns (salão, piscina, ginásio) e de salas técnicas (bombas, elétrico, telecom). Cada chave aponta para a fechadura (`lock_ref`) e tem local de repouso (`home_location`). Cópia é chave nova ligada à origem — inventário que não sabe quantas cópias existem não é inventário. Cadastro inicial é implantação FDE com contagem física na portería; chave sem etiqueta ganha etiqueta no cadastro.

### 8.2 Custódia na portería e contagem de turno

Custódia vigente é uma só por chave (`key_custody`); portería é o local padrão das chaves de unidade em operação de curta e das zonas comuns. **Contagem de turno** (`key_event.kind = conteo_turno`): porteiro que sai e que entra conferem a lista de custódia da portería (app, offline ok, divergência vira ocorrência na hora, não no mês seguinte). Chave de sala técnica só sai para trabalhador/proveedor com vínculo/engagement ativo e horário; devolução vencida alerta gestor. Portería **nunca** entrega chave de unidade a quem não tem vínculo/estadia/credencial vigente — nem "é o dono, eu conheço": dono sem credencial registra entrada manual fundamentada e a entrega vira evento com testemunha.

### 8.3 Emergência lacrada

Chave de emergência da unidade (quando o proprietário a deposita) fica em envelope lacrado com `seal_number` registrado, `is_emergency_sealed = true`, fora do fluxo normal. Romper o lacre exige: emergência nomeada (incêndio, inundação, risco a pessoa — não "hóspede esqueceu a chave", que é fluxo do anfitrião), **testemunha** (segundo funcionário/consejero/vizinho identificado), evento `sello_roto_emergencia` com lacre antes/depois e N-AIR-17 imediata a gestor/proprietário/consejo. Depois do uso, chave volta a novo lacre com número novo e o proprietário é chamado a conferir/trocar a fechadura se quiser. Lacre rompido sem evento é ocorrência grave de custódia.

### 8.4 Entrega/devolução por vínculo e cópia

Entrega sempre ligada a **vínculo ou estadia**: hóspede recebe no check-in as chaves da estadia (lista pré-definida na autorização da unidade), arrendatario/familiar no início do vínculo, trabalhador no horário, proveedor no engagement. Devolução esperada (`expected_return_at`) nasce da vigência: fim da estadia, fim do vínculo, fim do turno. Cópia: proprietário/anfitrião pede (`key_copy_authorization`), gestor aprova (chave de zona comum/sala técnica: só consejo/gestor, nunca anfitrião), custo e pagador declarados **antes** de criar, cópia entra no inventário etiquetada. Cópia de chave de unidade feita por fora e descoberta depois é ocorrência + registro retroativo fundamentado, não punição automática.

### 8.5 Perda, roubo, dano e troca de fechadura

Quem detém reporta (rota 33) ou a portería constata na devolução. Efeitos imediatos e automáticos (reversíveis): status `perdida/robada/danada`, revogação do que é revogável (tag NFC, PIN, controle de garagem quando o sistema o permite), N-AIR-17, ocorrência ligada à estadia/vínculo. Decisão humana registrada: trocar ou não a fechadura (risco × custo), quem paga (política/contrato/culpa apurada — nunca débito automático), prazo. Troca registrada (rota 34) aposenta chaves antigas e gera inventário novo; chave antiga que reaparece é recolhida e aposentada, não volta a circular.

### 8.6 Não devolvida no check-out

Sequência desenhada para não virar refém nem prejuízo silencioso: (1) check-out confere chaves na tela da portería — faltou, estadia vai a `checkout_pendiente` quanto às chaves e N-AIR-16 sai na hora ao anfitrião/gestor; (2) prazo de cortesia configurável (padrão 24h) para devolução sem custo; (3) vencido, vira `short_stay_incident` `llave_no_devuelta` e o gestor decide: aguardar, cobrar cópia/troca com base registrada, ou acionar o proprietário; (4) **nunca** reter documento, bagagem ou a saída do hóspede por chave — portería registra e notifica, não coage; (5) depósito de chave, se a política o prevê (`key_deposit_mode`), é registro de quem deve o quê — a plataforma não custodia o dinheiro (03 §2.5.6). Chave devolvida depois fecha a ocorrência com evento, sem apagar o histórico.

### 8.7 Auditoria

`key_event` append-only com hash-chain (M34), ator, testemunha quando exigida, origem online/offline com idempotência. Relatórios de auditoria: chaves fora há mais de X, lacres rompidos, cópias criadas, divergências de contagem, chaves de salas técnicas por pessoa/hora. Consejo vê auditoria de zonas comuns/salas técnicas; chave de unidade, só proprietário/gestor daquela unidade. Nenhum relatório expõe PIN nem código que permita copiar a chave (serial é etiqueta interna, não segredo de corte — gate §12 Q9 confirma o que pode constar).

---

## 9. Seed es-CO (14 cenários, um conjunto demo "Conjunto Mirador del Parque")

1. Política `permitida_con_autorizacion` com teto 10 noites/mês, capacidade 4, taxa por noite com `legal_basis_ref` de ata. 2. Proprietário anfitrião autorizado com RNT vigente, estadia confirmada futura. 3. Estadia em curso: check-in feito, QR do hóspede principal, 2 chaves entregues. 4. Check-out completo com chaves devolvidas e taxa lançada. 5. Checkout pendente com chave não devolvida e N-AIR-16 sem ack. 6. Arrendatario anfitrião autorizado pelo proprietário, proprietário notificado. 7. Unidade sem autorização tentando cadastrar estadia (rejeição explicada). 8. Conjunto vizinho demo com política `prohibida` (cadastro rejeitado, flag da 03 para o não autorizado). 9. Conjunto `sin_regla_en_reglamento` (registra, sem teto/taxa). 10. Hóspede estrangeiro com pasaporte mascarado + acompanhante menor só contagem. 11. Hóspede sem smartphone com PIN, check-in offline sincronizado. 12. Ocorrência de ruído com PQRS de vizinho e resolução N1. 13. Inventário de chaves completo: física, tag NFC, controle de garagem, zona comum, sala técnica e emergência lacrada. 14. Cópia de chave aprovada com custo do anfitrião + chave perdida com troca de fechadura decidida.

## 10. Testes (60)

**Por parte (12):** AIR-T01 anfitrião cadastra/cancela só na sua unidade · T02 proprietário não anfitrião notificado sem ver documento do hóspede · T03 arrendatario anfitrião sem autorização do proprietário não confirma · T04 hóspede sem conta entra com QR/PIN e expira · T05 gestor valida com segregação (quem pede não aprova) · T06 portería vê mínimo, zero financeiro/documento · T07 administradora sem link ativo negada · T08 consejo agregado sem nome de hóspede · T09 vizinho relata fato sem ver quem é o hóspede · T10 contador vê taxa sem documento · T11 plataforma sem leitura fora de support session · T12 vizinho/proprietário de outra unidade não lê estadia alheia (IDOR intra-tenant → 0 linhas).
**Política/autorização/domínio (12):** T13 `prohibida` rejeita cadastro com motivo contestável · T14 `sin_regla` registra sem teto/taxa · T15 sem `legal_basis_ref` taxa não emite e teto não bloqueia · T16 estadia ≥30 dias orienta I1 e não confirma como curta · T17 capacidade excedida bloqueia confirmação · T18 teto de noites bloqueia antes, não expulsa presente · T19 no-show/cancelada não consome noite · T20 sobreposição na unidade rejeitada por constraint · T21 RNT vencido/vencendo no meio bloqueia confirmação nova · T22 autorização suspensa não derruba estadia em curso · T23 taxa nasce na unidade com natureza declarada, contestada sem mora · T24 mudança de política não retroage sobre estadia confirmada.
**Credencial, expiração e offline (10):** T25 QR válido na janela, inválido antes/depois da tolerância · T26 check-out revoga credencial na hora · T27 cancelamento/no-show revoga credencial futura · T28 PIN rate-limit e bloqueio por tentativas · T29 check-in offline sincroniza idempotente (reenvio não duplica evento/notificação) · T30 revogação online com portería offline vale na sincronização, janela curta mitiga · T31 acompanhante com credencial própria entra, sem credencial não · T32 QR de outra unidade/estadia negado · T33 check-in fora da janela vira manual fundamentado + N-AIR-08 · T34 `checkout_pendiente` automático e fechamento manual só humano com motivo.
**Notificação, Ley 2300 e opt-in Baileys (10):** T35 check-in dispara N-AIR-07 ao anfitrião e proprietário, uma vez (dedupe) · T36 check-out dispara N-AIR-09 com chaves devolvidas · T37 sem opt-in WhatsApp: suprimida registrada + in-app, nenhum envio · T38 opt-out no meio da estadia para os próximos envios · T39 taxa N-AIR-14 fora da janela Ley 2300 agenda para a próxima janela · T40 domingo/festivo não recebe cobrança; transacional de check-in vai · T41 quiet hours segura não urgente, emergência lacrada rompe · T42 ack do anfitrião registra; sem ack escala ao gestor sem repetir WhatsApp · T43 leitura Baileys ausente não gera reenvio nem sanção · T44 hóspede sem opt-in próprio não recebe direto da plataforma.
**Chaves (12):** T45 inventário: serial único, cópia ligada à origem · T46 entrega no check-in e devolução no check-out fecham custódia · T47 custódia única por chave (dupla entrega rejeitada) · T48 contagem de turno divergente abre ocorrência · T49 emergência lacrada não entrega no fluxo normal; romper exige testemunha + N-AIR-17 · T50 cópia sem autorização não nasce; com autorização entra etiquetada · T51 cópia de sala técnica negada a anfitrião · T52 perda revoga tag/PIN/controle e abre avaliação humana de troca · T53 troca de fechadura aposenta chaves antigas · T54 chave não devolvida: N-AIR-16, cortesia, ocorrência, sem reter saída/documento · T55 chave de sala técnica vencida alerta gestor · T56 evento de chave offline sincroniza idempotente e hash-chain íntegra, sem UPDATE/DELETE.
**Cross-tenant, privacidade e ocorrência (4):** T57 estadia/chave de outro tenant invisível (RLS) e policy nova sem `TO gestiaph_app` falha no teste de regra C · T58 documento de hóspede mascarado na portería e anonimizado na retenção mantendo agregados · T59 ocorrência não gera multa/cobrança/bloqueio automáticos · T60 menor só contagem, sem documento nem credencial própria.

## 11. Épicos E-AIR, estimativa e corte vendável

Estimativa em **sem-equipe** (semana de time completo C+B+A+Worker da disciplina dona, com testes/seed/docs), **incremental sobre E-OCU-01/02** da 03 (fundação do vínculo + portería/credencial). Sem E-OCU-01/02, este delta não se sustenta sozinho — não vender Airbnb antes de identificar proprietário/inquilino.

| Épico | Conteúdo | Dono C | Sem-equipe |
|---|---|---|---|
| E-AIR-01 Política de curta + autorização da unidade | Campos §3.2, tabela 1, rotas 1–7, T-AIR-RES-01/CON-01/GOB-01, seed 1/7/8/9 | System Designer (+DB) | 1,5 |
| E-AIR-02 Estadia + hóspede + credencial | Tabelas 2–4, extensões credencial/minuta, rotas 8–16, T-AIR-RES-02/03, seed 2/10 | Database (+SD) | 2,0 |
| E-AIR-03 Check-in/out portería + notificações | Rotas 17–22, tabelas 5–6, 18 templates, M74/Baileys opt-in, Ley 2300, T-AIR-POR-01/02, seed 3/4/11 | FDE (+SEG) | 2,0 |
| E-AIR-04 Controle de chaves | Tabelas 8–11, rotas 26–34, custódia/contagem/lacre/cópia/perda, T-AIR-CON-03/POR-03, seed 13/14 | Security (+FDE) | 2,0 |
| E-AIR-05 Ocorrência, taxa e contestação | Tabela 7, rotas 23–25, taxa §2.1, integração M25/M8, T-AIR-RES-04/CON-04/GOB-02, seed 5/12 | Architect (+DP) | 1,5 |
| E-AIR-06 Administradora, relatórios e endurecimento | T-AIR-ADM-01/02, agregados, retenção, seed completo 14, testes cross-tenant | Design Patterns (+DB) | 1,5 |
| **Total delta** | | | **10,5** |

**Corte vendável do delta = 6,5 sem-equipe**: E-AIR-01 + E-AIR-02 + E-AIR-03 + metade básica de E-AIR-04 (inventário, custódia, entrega/devolução ligada à estadia e não devolvida — sem cópia/lacre/contagem avançados). É o fluxo que o Julio descreveu: conjunto autoriza, proprietário cadastra, sistema notifica check-in/out, chave entregue e conferida. Somado ao corte vendável da 03 (6,0), o caminho completo "identificar + Airbnb autorizado" é 12,5 sem-equipe — número para planejar, não promessa de calendário.

## 12. Migration em fatias na fila viva (sem slot prometido) e gate jurídico

### 12.1 Fatias (cada uma um turno da fila viva; snapshot regenerado a partir da segunda; migration fora do journal até seu turno)

1. **F-AIR-1** Campos de curta em `occupancy_policy` + `unit_short_stay_authorization` + RLS regra C. Depende de F4 da 03 (política).
2. **F-AIR-2** `short_stay` + `short_stay_guest` + `short_stay_event` + extensões de `access_credential`/`access_event`/`visitor_log`. Depende de F1/F3 da 03 (vínculo/credencial).
3. **F-AIR-3** `stay_notification` + `stay_notification_receipt` + catálogo de templates (seed de templates, não de tenant). Depende de M74 para envio; sem M74, in-app/M6.
4. **F-AIR-4** `key_asset` + `key_custody` + `key_event` + `key_copy_authorization`. Independente de F-AIR-2/3; pode ir antes se a portería pedir chaves primeiro.
5. **F-AIR-5** `short_stay_incident` + índices de relatório/teto + retenção/anonimização de hóspede.

Feature flag por copropiedad, **desligada por padrão**: só liga com política de curta publicada (mesmo que `sin_regla_en_reglamento` declarada). Nenhuma fatia promete slot; ordem interna F-AIR-1→2→3 e F-AIR-4 livre, F-AIR-5 por último. Backfill: nenhum (estadia passada não se inventa; chave existente entra por contagem física FDE, não por SQL).

### 12.2 Gate jurídico CO (12 perguntas — antes de prometer ao cliente)

Desenho de produto, **não assessoria jurídica**. Complementa o gate de 10 perguntas da 03 §4.11 sem repetir.

| # | Pergunta | Se a resposta for X, muda |
|---|---|---|
| Q1 | RNT: sujeito obrigado e a PH pode exigir/exibir o número? Renovação 1 jan–31 mar afeta autorização? | `requires_rnt` e validade da autorização |
| Q2 | TRA/registro de hóspedes e SIRE (estrangeiro): obrigação de quem, dados e prazo? | B16 sai de expansão; campos do hóspede e retenção |
| Q3 | Regulamento: proibir/limitar curta exige reforma com 70% dos coeficientes (Ley 675 art. 46)? Ata/circular basta para quê? | Texto de orientação e `legal_basis_ref` aceita |
| Q4 | Taxa de uso por estadia/noite: natureza válida, teto, IVA? | `guest_fee_nature` e lançamento M8/M13 |
| Q5 | Parafiscal Fontur e tributos da curta: quem recolhe, a PH tem papel? | Avisos ao anfitrião; nada de recolher pela PH sem base |
| Q6 | Depósito por chave/estadia: a PH pode exigir, quem custodia, como devolve? | `key_deposit_mode` (hoje: só registro) |
| Q7 | Ley 2300: quais templates são "cobrança" e qual janela/frequência exata? Transacional escapa? | §7.2 e `scheduled_for` |
| Q8 | Baileys/WhatsApp não oficial: risco contratual e de dado pessoal assumido na D6 cobre notificação de estadia? | Canal padrão e texto de opt-in |
| Q9 | Chave de emergência depositada: responsabilidade da PH por guarda/uso, o que pode constar no inventário? | §8.3 e campos de `key_asset` |
| Q10 | Cobrança de cópia/perda/troca de fechadura ao hóspede/anfitrião: base e limites? | §8.5/§8.6 e ocorrência→lançamento |
| Q11 | Menor desacompanhado e hóspede estrangeiro: alguma exigência de registro/verificação da PH? | Campos do hóspede e check-in manual |
| Q12 | Dado de estadia (quem dormiu onde e quando): prazo de retenção e quem pode requerer (autoridade)? | Retenção (invariante 24) e entrega registrada P-16 |

### 12.3 Decisões do Julio (nenhuma trava o corte vendável)

1. Aprovação por estadia vs. registro com validação posterior (recomendado: registro, 03 §4.12.2) — aqui vira `approval_mode` por conjunto.
2. Chaves entram no corte vendável básico (recomendado, §11) ou logo depois dele.
3. Integração Airbnb/iCal (B15) continua expansão: confirmar que cadastro manual assistido basta no piloto.

---

## Números crus

| Item | Número |
|---|---|
| Tabelas novas / estendidas | 11 novas · 4 estendidas |
| Invariantes de banco | 24 |
| Estados da estadia | 10 |
| Partes na matriz delta | 11 |
| Contratos Zod | 24 |
| Rotas | 34 |
| Telas por contexto | 15 (proprietário/anfitrião 4 · gestor 4 · portería 3 · administradora 2 · consejo 2 · hóspede 0) |
| Templates de notificação es-CO | 18 |
| Cenários de seed es-CO | 14 |
| Testes | 60 (12 por parte · 12 política/domínio · 10 credencial/offline · 10 notificação/Ley 2300/Baileys · 12 chaves · 4 cross-tenant/privacidade) |
| Épicos E-AIR | 6 · 10,5 sem-equipe incremental sobre E-OCU-01/02 |
| Corte vendável do delta | 6,5 sem-equipe (12,5 com o corte da spec 03) |
| Fatias de migration | 5, na fila viva, sem slot prometido |
| Perguntas do gate jurídico | 12 |
| Sanções automáticas | 0 |

*Fim da entrega 04c. Nenhum outro arquivo foi alterado.*
