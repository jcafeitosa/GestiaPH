---
title: ADR-031 — Vídeo de segurança: Frigate NVR na borda e MediaMTX para visualização sob demanda
status: accepted
decision_date: 2026-12-10
decided_by: CEO (coordenador), por instrução de Julio Cezar (decisão executada por System Designer GestiaPH per regra Julio 16/12; Crítico reavalia em PR). Revogável por Julio.
locale: pt-BR
---

# ADR-031: Frigate NVR na borda e MediaMTX para vídeo sob demanda

## Contexto

- Julio decidiu (2026-12-10) que o módulo de segurança usa **Frigate NVR** rodando na portaria de cada copropiedad (borda) e **MediaMTX** para distribuir vídeo sob demanda via WebRTC.
- Enviar streams contínuos de todas as câmeras para a nuvem custa banda e armazenamento sem valor para o produto. A nuvem recebe **eventos, snapshots e clipes curtos**, nunca vídeo contínuo.
- Condomínios na Colômbia costumam estar atrás de CGNAT. Não há IP fixo nem redirecionamento de portas confiável.
- Já existe em `main` (ADR-028, M65) o LiveKit self-hosted para intercom, walkie, gravação e assembleia. Também já existem regras de câmera para LiveKit Ingress (`apps/api/src/cctv/camera-rules.ts`, PR #174: `rtsp`, `rtmp`, `whip`).
- Restrições do projeto: isolamento entre tenants inegociável (ADR-001, RLS por `coproperty_id`); auditoria append-only (ADR-024); dados de placas e imagens de pessoas são dados pessoais (Ley 1581 de 2012); agentes só operam dentro da mesma organização (decisão M64).

### Licenças verificadas (2026-12-10, fonte oficial)

- **Frigate NVR:** MIT License (`LICENSE` do repositório `blakeblackshear/frigate`, copyright Frigate, Inc.). Permite uso comercial e integração em SaaS sem abrir o código da plataforma.
- **MediaMTX:** MIT License (`LICENSE` do repositório `bluenviron/mediamtx`). Mesma conclusão.
- Verificação de compatibilidade com a licença de LiveKit (Apache 2.0, ADR-028): não há conflito de distribuição com as duas MIT.

## Decisão

1. **Frigate NVR roda na borda, um appliance por copropiedad.** Hardware de referência: mini PC com Intel N100 ou servidor Linux com Docker, com a aceleração de detecção que o fabricante documentar para essa plataforma (OpenVINO em iGPU ou Coral TPU). **Os requisitos de hardware (modelo de detector, FPS e número de câmeras por nó) ficam `[A VERIFICAR NA DOCUMENTAÇÃO OFICIAL E NO LAB H1]` antes de qualquer compra.**
2. **O que sai da borda para a nuvem:** somente (a) eventos de detecção em JSON (câmera, tipo de objeto, zona, timestamp, score), (b) snapshot leve (alguns KB) e (c) opcionalmente clipe curto de até 10 s sob pedido de incidente. Nenhum stream contínuo. Nenhuma gravação em nuvem.
3. **MediaMTX roda na borda ao lado do Frigate** e converte RTSP para WebRTC **somente quando há sessão ativa**. A sessão é aberta pela API com token de curta duração (TTL ≤ 5 min), assinado pela API, com a câmera e a copropiedad no claim. Sem sessão, nenhum stream sai da borda.
4. **TURN/STUN:** pode compartilhar a infraestrutura de TURN do LiveKit (ADR-028). Decisão de implementação na spec M71, não aqui.
5. **Conectividade borda ↔ nuvem:** nenhuma porta aberta no roteador do cliente. A borda abre conexão de saída com **WireGuard** (default, rede privada por copropiedad) ou **Cloudflare Tunnel** (alternativa). Ambas sem IP fixo. A comunicação de eventos segue por MQTT TLS (mTLS) ou webhook HTTPS assinado.
6. **Identidade do dispositivo ligada à copropiedad.** Cada nó tem `device_id` e certificado de cliente emitido no enrolamento, com `coproperty_id` no subject. O broker MQTT (Mosquitto, ACL por tenant, gate G-TENANT) só aceita o nó nos tópicos do seu `coproperty_id`. A API rejeita qualquer evento cujo `coproperty_id` não corresponda ao certificado.
7. **Agente de borda** (serviço próprio no compose do appliance) faz: enrolamento, rotação de certificado, heartbeat com saúde (Frigate, MediaMTX, disco, temperatura, versão), canal de atualização (OTA) assinado, e relatório de falha. O agente não guarda credenciais de câmera fora de arquivo com permissão restrita.
8. **Credenciais de câmera (RTSP com usuário e senha)** ficam só na borda, cifradas em repouso. A nuvem recebe apenas o nome lógico da câmera e a URL pública do MediaMTX via sessão. Isto corrige o ponto deixado em PR #174: a URL RTSP com credenciais **não** é guardada no banco da nuvem.
9. **Relação com LiveKit (decisão deste ADR):**
   - **MediaMTX** é o caminho de **vídeo de câmera** (visualização ao vivo de portaria, câmeras de áreas comuns, câmera da entrada no intercom).
   - **LiveKit** continua para **chamadas** (intercom, walkie, vídeo entre pessoas, assembleia, gravação de assembleia). O LiveKit não ingere câmeras de segurança contínuas.
   - **LiveKit Ingress** (PR #174, `rtsp`/`rtmp`/`whip`): **não** será usado para câmeras de segurança do edge. As regras de `camera-rules.ts` ficam como estão para o caso de câmera de terceiros não gerenciada pelo Frigate, até decisão própria. A tabela `camera` do migration 0045 passa a ser do módulo de segurança (ver M71), e a thread do LiveKit deve ajustar o schema, não duplicar.
10. **Governança de dados pessoais:** placas, rostos e imagens de pessoas são dado pessoal. Retenção, finalidade e acesso de moradores a câmeras de áreas comuns (piscina, gimnasio) dependem de reglamento ou decisão de asamblea. `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`. Fontes: Decreto 1377 de 2013, Ley 1581 de 2012, Concepto SIC 23-281341 sobre videovigilância em propiedades horizontales e Concepto SIC 2026 N0584456. Pendência jurídica registrada.
11. **Escopo completo, sem MVP (decisão de Julio, 2026-12-10).** Todas as funções da spec M71 entram; a entrega é em sequência de PRs pequenos.
12. **Abertura de cancela (LPR) é fail-safe e depende só de cadastro ativo, nunca de adimplência** (decisão do CEO, 2026-12-10; `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`): qualquer falha (sem resposta, token inválido, placa não cadastrada, nó offline) mantém a cancela fechada e registra evento. Toda abertura, manual ou automática, grava registro de auditoria append-only com ator, motivo, placa mascarada no log e resultado.

## Consequências

- Nova unidade de implantação por copropiedad (appliance). Custo de hardware e de operação passa a ser do conjunto, com plano de suporte.
- O produto depende de um agente de borda com OTA assinado e de monitoramento de heartbeat.
- Pontos que não podem ser afirmados sem teste em lab: latência WebRTC real na rede do condomínio, número de câmeras por nó, consumo de disco de gravação. Ficam para o lab H1.

## Alternativas consideradas

- **Shinobi:** licença AGPL. Descartado para o núcleo (obriga a abrir a plataforma se for modificado e distribuído).
- **ZoneMinder / OpenNVR:** AGPL ou modelo que não cabe no appliance. Descartados.
- **Stream contínuo para a nuvem:** descartado por custo de banda e armazenamento e por risco de privacidade.
- **Usar LiveKit Ingress para todas as câmeras:** descartado para câmeras de segurança. LiveKit não faz detecção de eventos nem gravação de NVR; duplicaria o Frigate.
- **Vendor NVR fechado (cloud):** descartado. Dados de vídeo fora do controle do conjunto.

## Referências

- [Frigate NVR](https://frigate.video/), licença MIT (verificada em 2026-12-10).
- [MediaMTX](https://github.com/bluenviron/mediamtx), licença MIT (verificada em 2026-12-10).
- ADR-001, ADR-024, ADR-028, ADR-030.
- Spec: [M71 — Seguridad por vídeo y control de acceso en el edge](../../specs/propostas/M71-seguridad-video-frigate-mediamtx.md).
