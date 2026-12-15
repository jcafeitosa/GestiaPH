# Decisão #456 — Reavaliar LiveKit self-hosted vs Cloud (ADR-028)

Issue: [#456 Reavaliar LiveKit self-hosted vs Cloud](https://github.com/jcafeitosa/GestiaPH/issues/456).
Este documento só prepara a decisão do dono; não aprova orçamento de infra.

## 1. Pergunta de decisão

O LiveKit continua self-hosted como padrão (ADR-028), passa a LiveKit Cloud como padrão, ou vira híbrido por tipo de sala — mantendo a residência de dados das gravações de assembleia?

## 2. Contexto e evidência

- A issue #456 (origem CFO-P2-4) pede «reavaliar custo mantendo residência de dados» e o critério de aceite é «ADR atualizado» (corpo da issue #456).
- O ADR-028 vigente fixa LiveKit como «único motor de medios en tiempo real» e «despliegue self-hosted como default», com Cloud só como contingência; a licença do servidor é Apache-2.0 e a imagem `livekit/livekit-server:v1.13.11` deve ser reverificada antes de subir — [ADR-028-livekit-comunicacion-tiempo-real.md:20-22](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md).
- Os motivos registrados do self-hosted são: «residencia de datos y control de grabaciones de asambleas (Ley 1581, Ley 675); costo previsible por minuto de conexión en escala de conjuntos; sin dependencia de un proveedor SaaS para el intercom de seguridad», aceitando «un nodo con TLS, TURN y backups» — [ADR-028-livekit-comunicacion-tiempo-real.md:22](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md).
- Cloud como padrão foi descartado no ADR-028 porque «los datos de voz y grabaciones salen del control del conjunto y el costo escala con el uso» — [ADR-028-livekit-comunicacion-tiempo-real.md:37](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md). O custo operacional do self-hosted é a consequência negativa registrada: UDP, TURN, certificados e webhooks bem provados — [ADR-028-livekit-comunicacion-tiempo-real.md:45](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md).
- A revisão CFO-P2-4 reabre o tema com dado de escala: «ADR-028 justifica LiveKit self-hosted por custo previsível, mas na escala atual o Cloud tende a ser mais barato; o argumento de residência de dados (Ley 1581) segue válido. Reavaliar» — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:48](../archive/2026-12/revisao/2026-12-10-cfo.md). Na mesma revisão, «IA e LiveKit pesam pouco» no custo total, dominado por fixos de compute/WhatsApp/suporte — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:63](../archive/2026-12/revisao/2026-12-10-cfo.md), o que enfraquece o argumento de custo dos dois lados.
- O addendum do ADR-028 já dimensiona peças do self-hosted: Redis compartilhado, egress com «ao menos 4 CPU e 4 GB», SeaweedFS no lugar do MinIO descontinuado, e o provedor de armazenamento de produção como decisão do ADR de infra — [ADR-028-livekit-comunicacion-tiempo-real.md:48-53](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md).
- A região de produção é provisória (sa-east-1 ou provedor com região em Bogotá) e o ADR de infra ainda decide provedor/região definitiva e o provedor SIP — [ADR-028-livekit-comunicacion-tiempo-real.md:56-64](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md).
- O token continua emitido pela API com RLS e TTL curto nos dois modelos — nenhum cliente conecta com credencial do servidor — [ADR-028-livekit-comunicacion-tiempo-real.md:23-28](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md). As versões em uso estão catalogadas em [stack-catalog.md:105-106](../engineering/stack-catalog.md).

Dados faltantes: preço do LiveKit Cloud por minuto × minutos projetados do piloto — fornece SRE/CFO com cotação oficial; custo mensal do nó self-hosted + egress + armazenamento no provedor do ADR de infra — fornece SRE; região/DPA do Cloud frente à Lei 1581 — fornece asesor + SRE; forecast de minutos (intercom, assembleias, agentes) — fornece CPO/CFO a partir do piloto. Preços atuais de Cloud: **dado faltante** (a revisão CFO consultou preços mas os lista sem valor por minuto em [docs/archive/2026-12/revisao/2026-12-10-cfo.md:73](../archive/2026-12/revisao/2026-12-10-cfo.md)).

Partes afetadas: copropiedad/consejo (gravações e atas), residente (fala pelo intercom), administradora/portaria (tempo real de segurança), GestiaPH/SRE (opera ou assina), asesor (Ley 1581/DPA).

## 3. Opções

### A. Manter self-hosted como padrão (ADR-028 atual)

- Prós: gravações de assembleia e intercom ficam sob controle total (Ley 1581/675); custo por minuto previsível em escala; sem dependência de SaaS no canal de segurança.
- Contras: operação permanente de UDP/TURN/TLS/backups e egress (mín. 4 CPU/4 GB por instância) — [ADR-028-livekit-comunicacion-tiempo-real.md:45](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md) e [ADR-028-livekit-comunicacion-tiempo-real.md:52](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md); na escala atual, tende a custar mais que o Cloud (CFO-P2-4).
- Custo: nó + egress + TURN + armazenamento S3-compatível/mês — **dado faltante**, fornece SRE no ADR de infra; o dono aprova o orçamento.

### B. LiveKit Cloud como padrão

- Prós: operação zero e elasticidade; na escala atual tende a ser mais barato (CFO-P2-4); tokens/webhooks do ADR-028 continuam valendo.
- Contras: voz e gravações saem do controle do conjunto ([ADR-028-livekit-comunicacion-tiempo-real.md:37](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md)); custo cresce por minuto; exige DPA/região compatível com Ley 1581 antes de gravar assembleia.
- Custo: assinatura + minutos + egress/ingress — **dado faltante**, fornece SRE/CFO com a tabela oficial; o dono aprova o orçamento.

### C. Híbrido por tipo de sala

- Prós: gravação de assembleia e intercom de segurança ficam self-hosted (residência onde ela decide); salas sem gravação (suporte, agentes de voz efêmeros) podem ir ao Cloud e capturar a economia de escala atual citada pelo CFO.
- Contras: duas configurações (tokens, webhooks, regiões) para testar e operar; o egress de gravação continua exigindo armazenamento próprio nas salas self-hosted.
- Custo: soma dos custos de A (parcial) + B (parcial) — ambos **dado faltante** até as cotações de SRE/CFO.

## 4. Recomendação

**Recomendação:** reavaliar com cotação antes de trocar o padrão — e, com os dois preços na mesa, preferir a opção **C** (self-hosted para assembleia gravada/intercom; Cloud avaliado só para salas sem gravação e com DPA conferido). Razão: o divisor atual não é o custo (LiveKit «pesa pouco» no custo total), e sim a residência das gravações (Ley 1581/675), que o próprio CFO-P2-4 mantém válida ao pedir a reavaliação — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:48](../archive/2026-12/revisao/2026-12-10-cfo.md). Se a cotação mostrar Cloud materialmente mais barato também nas salas gravadas com DPA aceito pelo asesor, a opção B volta à mesa por decisão do dono em §6. Esta recomendação **não** aprova orçamento.

## 5. O que muda no sistema conforme a resposta

- Se A: ADR-028 fica como está (só se atualiza a imagem/versão reverificada em [ADR-028-livekit-comunicacion-tiempo-real.md:21](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md)); M15/M10/M65 seguem no desenho self-hosted e o ADR de infra precisa fechar provedor/região.
- Se B: ADR-028 é substituído (Cloud como padrão, self-hosted como contingência), o egress passa ao destino do Cloud, o addendum Redis/SeaweedFS vira contingência de saída, e a residência/DPA entra como requisito de aceite com o asesor; o stack-catalog ([stack-catalog.md:106](../engineering/stack-catalog.md)) registra o preço/contrato do Cloud.
- Se C: ADR-028 ganha a regra por tipo de sala (`assembly` gravada e `intercom` self-hosted; demais avaliadas para Cloud); tokens/webhooks não mudam ([ADR-028-livekit-comunicacion-tiempo-real.md:23-30](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md)), mas testes e runbooks dobram de superfície.
- Em qualquer resposta: a retention/validade probatória da gravação continua `[RESOLVIDO-PROVISÓRIO]` ([ADR-028-livekit-comunicacion-tiempo-real.md:29](../architecture/adr/ADR-028-livekit-comunicacion-tiempo-real.md)); a issue #456 fecha com «ADR atualizado».

## 6. Resposta do dono

**DECIDIDO-DONO (2026-12-14):** LiveKit self-hosted como padrão (ADR-028). Razão determinante: residência de dados — gravações de assembleia e intercom de segurança permanecem sob controle do conjunto (Ley 1581 de 2012, Ley 675 de 2001). LiveKit Cloud permanece apenas como contingência, não como default. Registrado como decisão do dono; não aprova orçamento de infra.

**Análise de custo mantida (sem alteração):** na escala atual o Cloud tende a ser mais barato, mas o divisor não é o custo (LiveKit "pesa pouco" no custo total — [docs/archive/2026-12/revisao/2026-12-10-cfo.md:63](../archive/2026-12/revisao/2026-12-10-cfo.md)), e sim a residência de dados (CFO-P2-4, mesma revisão:48). Preço do Cloud por minuto e custo mensal do nó self-hosted + egress + armazenamento seguem como dado faltante, a fornecer por SRE/CFO (opções A–C, §3).
