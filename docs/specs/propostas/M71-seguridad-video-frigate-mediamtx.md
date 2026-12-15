---
modulo: M71
estado: parcial
completude: 35
dono: ARQ
prioridade: P2
---

# M71 Seguridad por vídeo y control de acceso en el edge (proposta)

> **Estado auditado (2026-12-12):** `parcial` · 35% · P2 · dono ARQ — [índice único de módulos](../../modulos/README.md). Pairing/ingest edge + tabelas (0051/0087); sem UI de câmeras, clipes, LPR ou runbook de instalação. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> **Estado honesto:** código mergeado sem debate/`pronto`; continua proposta até o debate. Alertas dependem do M74.

Estado de preparação: `documentado` (proposta). Não é `pronto`: debate de 15 papéis pendente, decisões `D-n` pendentes e pareceres jurídicos marcados.
Estado de evidência: `spec-only`. Já existe em `main`: regras de câmera para LiveKit Ingress (`apps/api/src/cctv/camera-rules.ts`, PR #174), tabela de incidentes M21 (`security_incident`, RLS por `coproperty_id`) e o pareamento de borda em `apps/api/src/edge/`: `edge_announce` (0087) agora com RLS FORCE e policy `TO gestiaph_app` (migration 0129, QA F-10: acesso por tenant vinculado ou por hash de código/token de poll, sem listagem).
Decisão de origem: Julio Cezar (2026-12-10), via coordenador como CEO delegado. **Todas as decisões são revogáveis por Julio.**
ADR de base: [ADR-031](../../architecture/adr/ADR-031-video-seguridad-frigate-mediamtx.md).
Estende: M21 (seguridad del conjunto: incidentes), M12 (IoT MQTT), M65 (intercom e LiveKit), M3 (portería), M7 e M52 (áreas comunes), M2 (roles).
Gates: **G-TENANT** (bloqueante: MQTT ACL por tenant e teste cross-tenant), **G-DPA-VIDEO** (novo: privacidade e retenção de vídeo e de placas, Ley 1581), **G-LPR-LEGAL** (novo: uso de placas em abertura de cancela), **G-HW-OEM** (hardware de borda), **G-SAFETY-LOCAL** (fail-safe de relé), **G-OPS** (runbook de instalação).

## 1. Escopo

Sistema completo de vídeo de segurança por copropiedad: appliance de borda (Frigate + MediaMTX) conectado à nuvem GestiaPH por eventos, snapshots, clipes sob demanda e sessões de visualização, com interface de administração. **Decisão de Julio (2026-12-10): sem MVP. Todas as funções abaixo entram no escopo completo.** A ordem abaixo é a sequência de entrega em PRs pequenos e revisáveis, não um corte de escopo. Nenhuma função fica adiada sem data.

Funções:

1. **Enrolamento de borda e ingestão de eventos.** Registro de dispositivo ligado à copropiedad (código de uso único, certificado de cliente, rotação), recepção de eventos Frigate (MQTT ou webhook) que viram incidentes com snapshot na M21.
2. **Vídeo ao vivo sob demanda na portaria e câmera da entrada no intercom (M65).** MediaMTX WebRTC com token de curta duração emitido pela API; a câmera da entrada aparece na chamada de intercom sincronizada com o áudio.
3. **Abertura de cancela por placa (LPR).** Regras de placa por unidade e visitante, relé via ESP32 ou controladora IP, fail-safe fechado, auditoria de cada abertura (seção 6).
4. **Vídeo de áreas comuns para residentes** (piscina, gimnasio, quadra). Liberação por câmera conforme reglamento ou decisão de asamblea (seção 7).
5. **Alertas de intrusão perimetral.** Detecção fora de horário configurado cria incidente M21 com clipe de 10 s anexado, sob pedido de incidente.
6. **Retenção e privacidade.** Prazos configuráveis por copropiedad dentro de limites do produto, exclusão, aviso de videovigilância, registro de acesso a vídeo (seção 7).
7. **Interface de administração.** Painel de dispositivos e saúde, câmeras, zonas, regras de cancela, retenção e registro de acesso, no shell shadcn dashboard-01 (tema claro e escuro).

Fora do escopo: gravação contínua em nuvem; reconhecimento facial (exige G-DPA-BIO); despacho automático a autoridades (M21 §1); streaming de câmera de terceiros sem appliance.

### 1.1 Sequência de entrega (PRs)

| PR | Conteúdo | Depende de |
| --- | --- | --- |
| P0 | Esta proposta (ADR-031 e M71) | — |
| P1 | Migração 0048: dispositivo de borda, tabela de câmeras, eventos; RLS FORCE; contrato gp.edge.event.v1; enrolamento zero-touch (1.2); testes cross-tenant | G-TENANT |
| P2 | Descoberta ONVIF e configuração automática do Frigate e MediaMTX (1.2) | P1, P4 |
| P3 | API de enrolamento e ingestão de eventos → incidente M21 com snapshot | P1 |
| P4 | Stack de teste no compose do OrbStack: Frigate, MediaMTX, agente de borda, câmera RTSP falsa, mesmo projeto, sem duplicação | — |
| P5 | Sessões de vídeo (MediaMTX, JWT de curta duração) e visualização na portaria | P2, P4 |
| P6 | Câmera da entrada no intercom (M65) | P5 |
| P7 | Regras LPR, comando de cancela, fail-safe e auditoria `gate_open_log` | P3 |
| P8 | Intrusão perimetral e clipe de 10 s | P3, P5 |
| P9 | Vídeo de áreas comuns para residentes com regra de liberação | P5 |
| P10 | Retenção, exclusão, aviso e registro de acesso a vídeo | P3 |
| P11 | UI de administração (dispositivos, câmeras, cancela, retenção, auditoria) | P3, P7, P10 |
| P12 | Agente de borda: OTA assinado, heartbeat, rollback (cada um com seu PR) | P1 |

Cada PR passa por typecheck, testes, `docs:check`, `db:check-journal` e scanners (CodeQL/Semgrep) antes do merge.

### 1.2 Enrolamento automático (zero-touch) e ambiente de teste

Requisito de Julio (2026-12-10): a plataforma deve detectar o servidor de borda na rede e configurar-se sozinha. O servidor de borda é uma máquina local com contêineres Docker.

Fluxo de enrolamento:

1. **Anúncio.** Ao subir, o agente de borda anuncia-se na LAN por mDNS/Bonjour (para a UI de portaria) e faz chamada de saída à nuvem com o `device_id` e a versão. A chamada de saída segue pelo túnel da seção 3.
2. **Pareamento.** A borda mostra um código de pareamento e um QR. Um usuário `admin_ph` ou `porteria` confirma na plataforma; a confirmação vincula o dispositivo à copropiedad. Sem confirmação, o dispositivo fica `pending` e não recebe nada.
3. **Credenciais.** Após confirmação, a nuvem emite o certificado de cliente mTLS (com `coproperty_id` no subject) e as credenciais MQTT por tópico. A chave privada é gerada na borda e nunca sai dela.
4. **Descoberta de câmeras.** O agente faz descoberta ONVIF (WS-Discovery) na LAN e propõe câmeras. A confirmação de cada câmera é feita pelo `admin_ph`. A credencial RTSP fica só na borda.
5. **Configuração automática.** Com câmeras confirmadas, o agente gera a configuração do Frigate e do MediaMTX e reinicia os serviços afetados.
6. **Saúde.** Heartbeat (seção 5.2) e painel de dispositivo (P11).

Ambiente de teste (P4 e fluxo ponta a ponta):

- Stack completa no `docker compose` do projeto (nome de projeto `gestiaph`, sem contêineres duplicados): `frigate`, `mediamtx`, `edge-agent`, uma câmera RTSP falsa com stream de exemplo, broker MQTT e a API.
- Execução local no OrbStack, no Mac de Julio. Acesso ao dispositivo pela mesma abordagem da thread do LiveKit/OrbStack, ou por `connect_device` quando for preciso.
- Critério de aceite: do boot da stack até a primeira câmera visível no painel e o primeiro evento virando incidente, sem edição manual de arquivo.

## 2. Atores e permissões

| Papel | Ver câmeras ao vivo | Ver eventos e snapshots | Registrar dispositivo | Abrir cancela | Ver auditoria de cancela |
| --- | --- | --- | --- | --- | --- |
| `porteria` | Câmeras da portaria e entrada | Do turno | Não | Sim, com motivo | Não |
| `staff` | Conforme configuração | Do turno | Não | Não | Não |
| `vigilancia` (M21) | Sim, câmeras de segurança | Sim | Não | Não | Não |
| `admin_ph` | Sim | Sim | Sim (enrolamento) | Configura regras | Sim |
| `residente` | Só câmeras liberadas por reglamento (P9) | Não | Não | Não | Não |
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
- Broker MQTT: ACL por nó, no prefixo comum `gestiaph/<coproperty_id>/` (alinhado com a M12, 2026-12-10). O nó de borda escreve `event`, `health` e `ack` e lê só `command`, sempre do próprio `device_id`: `gestiaph/<coproperty_id>/{event,health,ack,command}/edge/<device_id>`. O agente da nuvem escreve `command` e lê `event`, `health` e `ack`. Teste cross-tenant ao vivo (como o job `mqtt-tenant` do G-TENANT): nó A não publica nem recebe em B, e o nó A1 não lê o `command` do nó A2 do mesmo tenant.
- API: `coproperty_id` do evento deve bater com o do certificado. Divergência → rejeitar, registrar alarme técnico, não persistir.
- Tabelas de câmera, evento e cancela: RLS FORCE por `coproperty_id`; teste A→B em `WITH CHECK`.
- Nenhum tópico ou token usa `coproperty_id` vindo do cliente sem validação contra o certificado ou a sessão.

## 5. Contratos de evento

### 5.1 Evento de detecção (borda → nuvem)

Tópico: `gestiaph/<coproperty_id>/event/edge/<device_id>`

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

Tópico: `gestiaph/<coproperty_id>/health/edge/<device_id>`, a cada 60 s: versão do agente, Frigate, MediaMTX, disco livre, temperatura, câmeras online/offline. Sem heartbeat por 3 min → incidente técnico e alerta ao admin_ph.

### 5.3 Comando de cancela (nuvem → borda)

Tópico: `gestiaph/<coproperty_id>/command/edge/<device_id>`, com `command_id`, `action: "open_gate"`, `gate_key`, `requested_by`, `reason`, `expires_at` (≤ 15 s). A borda rejeita comando expirado ou duplicado. Resposta em `gestiaph/<coproperty_id>/ack/edge/<device_id>`.

### 5.4 Endpoints da API (P3 e P5)

| Método | Rota | Papel | Função |
| --- | --- | --- | --- |
| POST | `/api/seguridad/video/devices` | admin_ph | Cria dispositivo de borda pendente e devolve código de enrolamento de uso único |
| POST | `/api/seguridad/video/devices/enroll` | agente (código) | Troca código por certificado de cliente |
| GET | `/api/seguridad/video/devices` | admin_ph, vigilancia | Lista e saúde |
| POST | `/api/seguridad/video/events` | nó (mTLS) | Ingestão de evento em lote (alternativa webhook HTTPS assinado) |
| POST | `/api/seguridad/video/sessions` | porteria, vigilancia, admin_ph | Abre sessão de visualização (P5) |
| POST | `/api/seguridad/video/gates/:gateKey/open` | porteria (com motivo) | Comando de cancela (P7) |

Erro de isolamento responde 403 sem revelar a existência do recurso em outra copropiedad (404 para leitura de recurso alheio).

## 6. Abertura de cancela (LPR) — fail-safe

- Padrão **fechado**: sem resposta, sem regra, placa não cadastrada, unidade inadimplente sem regra de visitante, nó offline ou comando expirado → cancela fechada.
- Regras de autorização: placa cadastrada em unidade ativa, ou visitante com janela de validade criada pela portaria. **A abertura depende somente de cadastro ativo, nunca de adimplência** (decisão do CEO, 2026-12-10). Jurisprudência colombiana restringe cortar acesso ou serviços a residentes por cotas em atraso. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- Toda tentativa gera registro append-only em `gate_open_log`: ator (sistema ou usuário), motivo, `gate_key`, `device_id`, resultado, `plate_hash`, `occurred_at`. Sem placa em claro no log.
- Abertura manual pela portaria exige motivo e fica no mesmo log.
- Testes obrigatórios: placa de outra copropiedad não abre; token ou certificado trocado não abre; comando expirado não abre; falha de relé deixa fechado e alerta.

## 7. Privacidade e retenção

- Placas e imagens de pessoas são dados pessoais (Ley 1581 de 2012, regulada pelo Decreto 1377 de 2013). Finalidade declarada: controle de acesso da copropiedad. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Fontes: Decreto 1377 de 2013 e Concepto SIC 23-281341 sobre videovigilância em propiedades horizontales; a SIC também publicou concepto em 2026 (N0584456). Estas fontes foram lidas em resumo de pesquisa e devem ser lidas em texto integral na revisão jurídica.
- Retenção default proposta: eventos e snapshots 30 dias; clipes de incidente 90 dias ou até o fechamento do incidente, o que for menor; logs de abertura de cancela pelo prazo de auditoria do produto. Prazos e base na SIC e no Decreto 1377 `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. *(RF-179 #451, migration 0146: a purga de mídia de `edge_event` está implementada — `edge_event_media_purge_expired` limpa `snapshot_ref` e `plate_hash` após a retenção (default 30 dias, faixa 7–365), com trigger guard contra escrita fora da purga. A linha do evento permanece como telemetria operacional. O `plate_hash` chega como HMAC calculado no appliance (a senha em claro nunca entra na API); chave por tenant e rotação são provisionamento do appliance, fora do servidor. A unicidade do fingerprint de certificado do dispositivo passou a ser por copropiedad, nunca global.)*
- Câmeras de áreas comuns (piscina, gimnasio) podem ser vistas por moradores somente com base em reglamento ou decisão de asamblea registrada (P9). Sem essa base, a visualização fica restrita à administração e à segurança. Base em Ley 675 de 2001 (propiedad horizontal) e Decreto 1377 `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- Aviso visível de videovigilância nas áreas monitoradas (texto a validar com legal).
- Sem reconhecimento facial. Sem biometria (G-DPA-BIO).
- Fontes: Decreto 1377 de 2013, Ley 1581 de 2012, Concepto SIC 23-281341 e Concepto SIC 2026 N0584456. Esta spec não afirma conformidade; a revisão jurídica fica pendente.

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

- D-1 (CEO): aceitar a sequência de PRs da seção 1.1.
- D-2 (CEO): mapeamento de `vigilancia` (M21) para o código atual.
- D-3 (CEO): base legal de visualização de áreas comuns e retenção, marcadas RESOLVIDO-PROVISÓRIO (decisão de 2026-12-10).
- D-4 (CEO): regra de cancela por cadastro ativo, sem adimplência (decidido em 2026-12-10).
- D-6 (CEO): o papel `vigilancia` do M21 passa a ser criado para ler câmeras de segurança (P5).
- D-7 (CEO): migração 0048 agrupa tabela de câmeras e registro de borda; 0045 fica sem uso; uma migração extra, se houver, usa 0050 (realocação de 2026-12-10).
- D-5 (CEO): tabela `camera` do migration 0045 passa ao módulo M71; LiveKit thread ajusta.

## 11. Entregas da fase de proposta

- ADR-031 (esta fase).
- Esta spec.
- Pendente de implementação: sequência P1–P12 (seção 1.1), depois do merge desta proposta e de G-TENANT verde para MQTT.

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | segurança sem vigilância excessiva | vídeo de área comum só se reglamento/assembleia liberar; habeas data de placa/vídeo | — | câmeras liberadas | assembleia libera câmera | cota (D20) | PQRS/SAC |
| Portería/vigilancia | ver entrada e incidente com snapshot | live sob demanda com token curto, incidente M21 | sem streaming/VOD próprio fora da regra; retenção definida | câmeras do turno | ver/escalar | — | via supervisor |
| Admin_ph/consejo | edge enrolado e cancela fail-safe | enrolamento zero-touch, regra LPR por unidade/visitante, auditoria de abertura | fail-safe fechado; G-DPA-VIDEO/G-LPR-LEGAL antes de GA | tudo do conjunto | configurar regra | orçamento do conjunto | apontar abertura indevida |
| Visitante com placa | entrar sem fricção indevida | regra temporária de placa | placa só p/ abertura autorizada | próprio acesso | — | — | via portería/SAC |
| Instalador/hardware terceiro | instalar appliance de borda | acesso ao equipamento contratado | certificado de cliente e rotação; runbook G-OPS | só o equipamento | — | recebe fora da retenção de cota (D20) | via contrato |
| Plataforma (GestiaPH) | evento de borda isolado por tenant | — | MQTT ACL por tenant; alerta depende M74; break-glass leitura (D16) | métricas de edge | — | custo da operação | — |

### Aceite e testes numerados

US-M71-1 portería recebe incidente com snapshot e vê a entrada ao vivo. **Aceite:** abertura LPR só com regra vigente e auditoria; sem rede, cancela fica fechada (fail-safe); vídeo de residente só com liberação registrada.

- T-M71-1 cross-tenant: evento/câmera de um conjunto invisível a outro (MQTT ACL+RLS).
- T-M71-2 LPR sem regra vigente não abre; abertura gera auditoria.
- T-M71-3 fail-safe: queda de rede/relé mantém cancela fechada.
- T-M71-4 token de live expira e não serve p/ outra câmera.
- T-M71-5 retenção de clipe/placa expira no prazo (Ley 1581).
- T-M71-6 seed es-CO: câmera demo de entrada sem vídeo real.
