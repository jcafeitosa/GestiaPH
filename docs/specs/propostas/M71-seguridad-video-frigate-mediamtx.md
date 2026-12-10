# M71 Seguridad por vídeo y control de acceso en el edge (proposta)

Estado de preparação: `documentado` (proposta). Não é `pronto`: debate de 15 papéis pendente, decisões `D-n` pendentes e pareceres jurídicos marcados.
Estado de evidência: `spec-only`. Já existe em `main`: regras de câmera para LiveKit Ingress (`apps/api/src/cctv/camera-rules.ts`, PR #174) e tabela de incidentes M21 (`security_incident`, RLS por `coproperty_id`).
Decisão de origem: Julio Cezar (2026-12-10), via coordenador como CEO delegado. **Todas as decisões são revogáveis por Julio.**
ADR de base: [ADR-031](../../architecture/adr/ADR-031-video-seguridad-frigate-mediamtx.md).
Estende: M21 (seguridad del conjunto: incidentes), M12 (IoT MQTT), M65 (intercom e LiveKit), M3 (portería), M7 e M52 (áreas comunes), M2 (roles).
Gates: **G-TENANT** (bloqueante: MQTT ACL por tenant e teste cross-tenant), **G-DPA-VIDEO** (novo: privacidade e retenção de vídeo e de placas, Ley 1581), **G-LPR-LEGAL** (novo: uso de placas em abertura de cancela), **G-HW-OEM** (hardware de borda), **G-SAFETY-LOCAL** (fail-safe de relé), **G-OPS** (runbook de instalação).

## 1. Escopo

Módulo que conecta câmeras de cada copropiedad a um appliance de borda (Frigate + MediaMTX) e à nuvem GestiaPH por eventos, snapshots e sessões de visualização.

Entra no MVP, na ordem de decisão do CEO:

1. **Slice 1 — Enrolamento de borda e ingestão de eventos.** Registro de dispositivo de borda ligado à copropiedad; recepção de eventos do Frigate (MQTT ou webhook) que viram **incidentes** com snapshot na M21.
2. **Slice 2 — Visualização sob demanda na portaria** e câmera da entrada no intercom (M65), via MediaMTX WebRTC com token de curta duração.
3. **Slice 3 — Abertura de cancela por placa (LPR).**
4. **Slice 4 — Visualização de áreas comuns pelo residente** (depende de reglamento ou asamblea; ver seção 9).

Fora do MVP: gravação contínua em nuvem; reconhecimento facial (exige G-DPA-BIO); despacho automático a autoridades (M21 §1); streaming de câmera de terceiros sem appliance.

## 2. Atores e permissões

| Papel | Ver câmeras ao vivo | Ver eventos e snapshots | Registrar dispositivo | Abrir cancela | Ver auditoria de cancela |
| --- | --- | --- | --- | --- | --- |
| `porteria` | Câmeras da portaria e entrada | Do turno | Não | Sim, com motivo | Não |
| `staff` | Conforme configuração | Do turno | Não | Não | Não |
| `vigilancia` (M21) | Sim, câmeras de segurança | Sim | Não | Não | Não |
| `admin_ph` | Sim | Sim | Sim (enrolamento) | Configura regras | Sim |
| `residente` | Só câmeras liberadas por reglamento (slice 4) | Não | Não | Não | Não |
| `platform_operator` | Não | Não | Não | Não | Não (sem acesso a dado de copropiedad) |

Observação: o código atual usa `staff` e `admin_ph` para câmeras (`CAMERA_MANAGER_ROLES`). O papel `vigilancia` é do M21 e ainda não existe no código; até existir, o mapeamento segue a regra do M21 §3.

## 3. Arquitetura

```
Câmara RTSP ──► Frigate (borda) ──► MQTT (TLS, mTLS por nó) ──► API GestiaPH ──► incidente M21
                    │                                          ▲
                    └─► MediaMTX (borda) ◄── sessão WebRTC ◄── Web / app (token da API)
                              ▲
Agente de borda ── WireGuard ou Cloudflare Tunnel (saída, sem IP fixo) ──► nuvem
Relé de cancela/portão ◄── ESP32 ou controladora IP ◄── comando da API (fail-safe fechado)
```

- **Borda:** `docker compose` com `frigate`, `mediamtx`, `edge-agent`, cliente de túnel, e broker local opcional. Credenciais RTSP só na borda.
- **Nuvem:** API Elysia com novas rotas sob `/api/seguridad/video/*` e consumidor de eventos MQTT/webhook. Tabelas no schema de segurança com RLS por `coproperty_id`.
- **Sessão de vídeo:** a API valida membresía e papel sob RLS, emite JWT de MediaMTX com `coproperty_id`, `camera_id` e expiração ≤ 5 min, e registra em `event_store` (ADR-024).

## 4. Isolamento por tenant (inegociável)

- Cada nó tem `device_id` e certificado de cliente emitido no enrolamento com `coproperty_id` no subject.
- Broker MQTT: ACL por nó. Um nó só publica e assina em `gp/<coproperty_id>/edge/<device_id>/#`. Teste cross-tenant ao vivo (como o job `mqtt-tenant` do G-TENANT): nó A não publica nem recebe em B.
- API: `coproperty_id` do evento deve bater com o do certificado. Divergência → rejeitar, registrar alarme técnico, não persistir.
- Tabelas de câmera, evento e cancela: RLS FORCE por `coproperty_id`; teste A→B em `WITH CHECK`.
- Nenhum tópico ou token usa `coproperty_id` vindo do cliente sem validação contra o certificado ou a sessão.

## 5. Contratos de evento

### 5.1 Evento de detecção (borda → nuvem)

Tópico: `gp/<coproperty_id>/edge/<device_id>/event`

```json
{
  "schema": "gp.edge.event.v1",
  "event_id": "uuid",
  "device_id": "uuid",
  "coproperty_id": "uuid",
  "camera_key": "string (nome lógico, sem credenciais)",
  "zone_key": "string | null",
  "kind": "person | vehicle | lpr | perimeter | other",
  "label": "string",
  "score": 0.0,
  "plate_hash": "string | null (HMAC da placa, ver §7)",
  "snapshot_ref": "string | null (URL assinada de corta vida ou upload)",
  "clip_ref": "string | null",
  "occurred_at": "RFC 3339, UTC",
  "sent_at": "RFC 3339, UTC"
}
```

- Idempotência por `event_id` (tabela `processed_event`, ADR-020).
- Snapshot máximo de 256 KB; clipe só sob pedido de incidente e máximo de 10 s.
- Placa em claro **não** trafega no evento de detecção. A borda envia `plate_hash`; a comparação com unidades cadastradas usa o HMAC com chave por copropiedad. Placa em claro só é enviada na abertura (§6) quando indispensável e não é logada.

### 5.2 Heartbeat

Tópico: `gp/<coproperty_id>/edge/<device_id>/health`, a cada 60 s: versão do agente, Frigate, MediaMTX, disco livre, temperatura, câmeras online/offline. Sem heartbeat por 3 min → incidente técnico e alerta ao admin_ph.

### 5.3 Comando de cancela (nuvem → borda)

Tópico: `gp/<coproperty_id>/edge/<device_id>/command`, com `command_id`, `action: "open_gate"`, `gate_key`, `requested_by`, `reason`, `expires_at` (≤ 15 s). A borda rejeita comando expirado ou duplicado. Resposta em `…/ack`.

### 5.4 Endpoints da API (slice 1 e 2)

| Método | Rota | Papel | Função |
| --- | --- | --- | --- |
| POST | `/api/seguridad/video/devices` | admin_ph | Cria dispositivo de borda pendente e devolve código de enrolamento de uso único |
| POST | `/api/seguridad/video/devices/enroll` | agente (código) | Troca código por certificado de cliente |
| GET | `/api/seguridad/video/devices` | admin_ph, vigilancia | Lista e saúde |
| POST | `/api/seguridad/video/events` | nó (mTLS) | Ingestão de evento em lote (alternativa webhook HTTPS assinado) |
| POST | `/api/seguridad/video/sessions` | porteria, vigilancia, admin_ph | Abre sessão de visualização (slice 2) |
| POST | `/api/seguridad/video/gates/:gateKey/open` | porteria (com motivo) | Comando de cancela (slice 3) |

Erro de isolamento responde 403 sem revelar a existência do recurso em outra copropiedad (404 para leitura de recurso alheio).

## 6. Abertura de cancela (LPR) — fail-safe

- Padrão **fechado**: sem resposta, sem regra, placa não cadastrada, unidade inadimplente sem regra de visitante, nó offline ou comando expirado → cancela fechada.
- Regras de autorização: placa cadastrada em unidade ativa, ou visitante com janela de validade criada pela portaria. A regra de adimplência depende de decisão do CEO e de G-LEGAL-COMMS-HORARIO; não bloqueia o slice 3 se a regra for "somente cadastro ativo".
- Toda tentativa gera registro append-only em `gate_open_log`: ator (sistema ou usuário), motivo, `gate_key`, `device_id`, resultado, `plate_hash`, `occurred_at`. Sem placa em claro no log.
- Abertura manual pela portaria exige motivo e fica no mesmo log.
- Testes obrigatórios: placa de outra copropiedad não abre; token ou certificado trocado não abre; comando expirado não abre; falha de relé deixa fechado e alerta.

## 7. Privacidade e retenção

- Placas e imagens de pessoas são dados pessoais (Ley 1581 de 2012). Finalidade declarada: controle de acesso da copropiedad. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- Retenção default proposta: eventos e snapshots 30 dias; clipes de incidente 90 dias ou até o fechamento do incidente, o que for menor; logs de abertura de cancela pelo prazo de auditoria do produto. **Prazos `[PENDENTE-ASESOR]`** até fonte oficial revisada.
- Câmeras de áreas comuns (piscina, gimnasio) podem ser vistas por moradores somente com base em reglamento ou decisão de asamblea registrada (slice 4). Sem essa base, a visualização fica restrita à administração e à segurança. `[PENDENTE-ASESOR]`.
- Aviso visível de videovigilância nas áreas monitoradas (texto a validar com legal).
- Sem reconhecimento facial. Sem biometria (G-DPA-BIO).
- Diretrizes de videovigilância da SIC e Ley 1581 são as fontes a serem citadas na revisão jurídica. Esta spec não afirma conformidade.

## 8. Hardware e operação (a verificar)

- Mini PC Intel N100 como referência de borda. Aceleração de detecção: OpenVINO ou Coral TPU, conforme documentação oficial do Frigate no momento da compra. `[A VERIFICAR NA DOCUMENTAÇÃO OFICIAL E NO LAB H1]`.
- Número de câmeras por nó, FPS de detecção e disco de gravação: medir no lab H1, não estimar.
- Instalação: técnico treinado, checklist de enrolamento, teste de cancela com relé real, runbook (G-OPS).
- Atualização: canal OTA assinado, rollback para a versão anterior, janela de manutenção definida pela copropiedad.

## 9. Riscos

- Vazamento de RTSP com credenciais: mitigado por credenciais só na borda e URL nunca persistida na nuvem.
- Nó comprometido publicando em outro tenant: mitigado por certificado e ACL por tenant (§4), com teste cross-tenant.
- Falso positivo de placa abrindo cancela: mitigado por fail-safe e por confirmação de regra; cancela nunca abre só por detecção sem regra.
- Dependência de WAN: borda grava e detecta offline; eventos são enviados ao reconectar (fila local com limite).

## 10. Decisões pendentes

- D-1 (CEO): aceitar a ordem de slices da seção 1.
- D-2 (CEO): mapeamento de `vigilancia` (M21) para o código atual.
- D-3 (asesor): base legal de visualização de áreas comuns por moradores; retenção.
- D-4 (CEO): regra de cancela por adimplência (bloquear ou só cadastro ativo).
- D-5 (CEO): tabela `camera` do migration 0045 passa ao módulo M71; LiveKit thread ajusta.

## 11. Entregas da fase de proposta

- ADR-031 (esta fase).
- Esta spec.
- Pendente de implementação: slice 1, depois de merge da proposta e de gate G-TENANT verde para MQTT.
