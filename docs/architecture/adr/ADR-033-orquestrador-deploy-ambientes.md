---
title: ADR-033 — Orquestrador, deploy e ambientes (fecha a parte de hospedagem do ADR-029)
status: proposed
decision_date: 2026-12-10
decided_by: Líder de infraestrutura e SRE (proposta), com decisões de produto do CEO. Revogável por Julio. O provedor de nuvem exige as mãos de Julio (conta, cobrança).
locale: pt-BR
---

# ADR-033: Orquestrador, deploy e ambientes

## Estado das decisões

| Ponto | Estado | Fonte |
| --- | --- | --- |
| Staging | **Adiado: só local no dev** (`compose.yaml`/OrbStack). Nenhum ambiente de staging é provisionado agora; a seção 3 fica como desenho de referência. | Julio, 2026-12-15, comunicado por Carlos |
| Orquestrador, GitOps e produção | `proposed`, como nesta ADR | ADR-033 §Decisão |

O go-live (I4) e o gate G-STAGING continuam abertos: sem staging provisionado não há promoção por digest nem restore testado fora do dev.

## Contexto

A revisão SRE de 2026-12-10 (`docs/revisao/2026-12-10-sre.md`, PR #204) mostrou que não existem staging, produção, IaC nem fluxo de deploy (P0-5), e que o ADR-029 define hosts e DNS, mas deixa a hospedagem em aberto. O ADR-032 (OpenBot) soma três exigências: instância sob demanda por organização com hibernação e volume próprio, NATS com account por organização, e um runtime que exige seccomp relaxado e Computer Use. O compose atual é de desenvolvimento (OrbStack) e continua assim.

Restrições que guiam a escolha:
1. Isolamento entre tenants inegociável (G-TENANT): Postgres com FORCE RLS, papel não superusuário, sem `BYPASSRLS`.
2. Operação por equipe pequena: o que for gerenciado pelo provedor é preferível ao que precisa de plantão técnico próprio.
3. Cargas diferentes no mesmo produto: API e web (stateless), Postgres (estado crítico), LiveKit (UDP e IP público), MQTT (TLS 8883, ACL), NATS (account por organização, JetStream), instâncias de agentes (estado em volume, sandbox forte, sob demanda).
4. Padrão de bigtech: IaC, GitOps, imagens por digest e assinadas, ambientes espelho, restore testado.

## Alternativas

| Opção | A favor | Contra |
| --- | --- | --- |
| **A. Kubernetes gerenciado + GitOps** (pools de nós separados, sandbox no pool de agentes) | Cobre todas as cargas; instância por organização como Pod com PVC e escala 0↔1; NetworkPolicy default-deny; ecossistema (cert-manager, external-secrets, Argo, KEDA, charts oficiais do LiveKit e NATS) | Curva e custo fixo do plano de controle; exige disciplina de IaC |
| B. Nomad + VMs | Mais simples que K8s; driver de microVM; `host networking` fácil para LiveKit | Ecossistema menor, mais operação própria (Consul, Vault, upgrades), menos profissionais disponíveis |
| C. PaaS de microVMs (ex.: Fly Machines) | Máquina por organização com volume e hibernação, quase pronta | Postgres gerenciado com PITR fraco, dependência de fornecedor, controle de rede e de isolamento do DB menor, residência de dados a conferir |
| D. Compose em VMs / Swarm | Reaproveita o compose | Não faz instância sob demanda por organização, sem rollout nem autoscaling; não passa no padrão de bigtech |

## Decisão (proposta)

### 1. Orquestrador: Kubernetes gerenciado (opção A), com três pools de nós
- **`platform`**: api, web, site, workers, relay do outbox. Stateless, autoscaling.
- **`realtime`**: LiveKit (UDP, IP público, `hostNetwork` por orientação do chart oficial) e MQTT. Isolado dos demais para não misturar exposição pública de UDP com a plataforma.
- **`agents`**: instâncias do agent-runtime (ADR-032). Runtime sandboxed (gVisor ou Kata/microVM), sem socket do Docker, egress default-deny por proxy com allowlist, nenhum acesso de rede ao Postgres, ao Redis nem à API interna além do endpoint público autenticado. Esse pool pode ficar a zero nós quando não houver organização ativa.
- **Dados fora do cluster:** Postgres gerenciado com PITR (não dentro do cluster). Redis gerenciado ou StatefulSet com senha e rede privada, conforme custo. NATS em StatefulSet de 3 nós (modo operator/JWT, JetStream com snapshots) no pool `platform` ou em pool próprio.
- **Instância por organização:** um controlador (em `apps/api`, módulo de agentes) cria `StatefulSet` de 1 réplica com PVC por organização, escala a 0 na ociosidade (volume persiste) e a 1 sob demanda; quotas de CPU, memória e PVC por instância; teto de custo de LLM medido pela plataforma. Nunca apagar um PVC sem aprovação explícita de Julio; exclusão por Ley 1581 segue runbook próprio.

### 2. Provedor e região (decisão provisória de Julio, 2026-12-11)
- **Provedor principal: DigitalOcean.** Kubernetes gerenciado (DOKS) para `platform` e `realtime`; Managed PostgreSQL para o banco da plataforma; VPC por ambiente; Spaces (S3 compatível) para estado de IaC e backups fora do cluster. Julio decidiu rodar tudo local no OrbStack por enquanto e levar para DigitalOcean (DOKS ou Droplets) quando a produção começar.
- **Cloudflare para borda, DNS e túnel:** DNS das zonas, proxy e WAF para HTTP/WS, e Cloudflare Tunnel para serviços que não devem ter IP público. LiveKit (UDP de mídia) fica no pool `realtime` com IP público do DigitalOcean, porque o proxy da Cloudflare não transporta RTP.
- **Pool `agents` (sandbox forte):** pendência aberta. DOKS não oferece gVisor gerenciado como o GKE Sandbox. As opções são Droplets dedicados com runtime de microVM (Kata ou Firecracker) fora do DOKS, ou um pool com runtime sandboxed autogerenciado. A escolha depende da validação de isolamento do ADR-032 e fica para um ADR curto antes da primeira instância de agente.
- **Ainda a verificar antes de contratar (não bloqueia o IaC):** região mais próxima da Colômbia disponível no DigitalOcean e transferência internacional de dados pessoais (Ley 1581): **[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]**; recurso de PITR do Managed PostgreSQL com a retenção que o RPO/RTO do plano de backup exige; preço real no calculador.
- **Versões de IaC:** provider `digitalocean/digitalocean` 2.111.0 e `cloudflare/cloudflare` 5.30.0, as últimas estáveis no registro do OpenTofu em 2026-12-11. Verificar de novo no adoption.
- A conta, a cobrança e o orçamento continuam com Julio. Nenhum recurso é criado antes disso.

### 3. Ambientes
| Ambiente | Onde | Dados | Observação |
| --- | --- | --- | --- |
| dev | OrbStack, `compose.yaml` com perfis (`livekit`, `edge`, `wifi-lab`, `agents`) | sintéticos locais | Sem mudança de papel; perfis e redes separadas entram no PR de compose |
| staging | cluster próprio (ou projeto separado), espelho em escala reduzida, banco e segredos próprios | **só sintéticos** | Pré-requisito de qualquer deploy (G-STAGING); testa migrações, restore e o pipeline de release |
| produção | cluster próprio, projeto separado | reais | Acesso por mudança aprovada; nada manual fora do GitOps |

### 4. Entrega
- **IaC:** OpenTofu para rede, clusters, bancos, DNS e IAM; estado remoto criptografado e com lock.
- **GitOps:** Argo CD sincroniza manifests (Kustomize ou Helm) de `infra/deploy/`. Promoção staging → produção **por digest** da imagem, sem rebuild.
- **Cadeia de suprimentos:** só imagens publicadas pelo pipeline do #213 (provenance, SBOM, Trivy, cosign). Política de admissão (Kyverno ou policy-controller) exige assinatura e digest; `latest` não é implantável.
- **Segredos:** External Secrets + gerenciador de segredos do provedor; nada de segredo em manifesto ou em `.env` de produção; rotação documentada. O cofre é pré-requisito da S1b do ADR-032.
- **Migrações:** Job de pré-deploy executado uma vez por release (hook do Argo), política expand/contract, rollback por versão anterior compatível; `migrate` roda como `gestiaph_owner` e a API em papel de runtime sem DDL.
- **Rollout:** API com canário (Argo Rollouts) e abort por SLO; `/livez` e `/readyz` separados (achado P1 da revisão), graceful shutdown (#212) e `terminationGracePeriodSeconds` ≥ `stop_grace_period`.
- **Instâncias de agentes:** versão por instância, canário por organização e rollback; migrações do banco do fork uma vez por instância.

### 4b. Fecha pendências do ADR-029
- Os hosts do ADR-029 passam a mapear para Ingress/LB no cluster, com `cert-manager`, CAA, HSTS e redirecionamento HTTPS; `livekit.` e `mqtt.:8883` no pool `realtime`.
- Novos hosts: `nats.gestiaph.co` (TLS, só para desktop/leaf, credenciais com escopo mínimo) e `agents.gestiaph.co` (iframe, ADR-032). Staging usa `*.staging.gestiaph.co`. **Nenhum registro DNS é criado antes de existir o serviço** (risco de takeover do ADR-029).
- `status.gestiaph.co`: provedor externo de status e sondas externas, independente do cluster.
- Borda: WAF e proteção de DDoS do provedor ou Cloudflare, `limit_req` e IP real do cliente confiável apenas vindo do balanceador (corrige a falsificação de `X-Forwarded-For` apontada na revisão).

### 5. Backup, DR e observabilidade
- Postgres: PITR gerenciado (meta RPO ≤ 5 min, a rever contra o NFR de 24 h), cópia entre regiões, **restore testado em staging a cada trimestre**, registrado em `docs/ops/`. RTO de 4 h mantido como meta até medir.
- Volumes por organização: snapshot diário com retenção definida, chave por organização; JetStream com snapshots e plano de restore.
- Observabilidade: coletor OpenTelemetry (ADR-027) para logs, métricas e traces, com labels `org_id` apenas onde a cardinalidade permitir; SLOs de disponibilidade e latência com alertas de burn rate e plantão técnico definido.

## Consequências
- Boa: um desenho único cobre plataforma, tempo real e agentes com isolamento por pool; staging e restore passam a ser requisitos verificáveis; promoção por digest elimina "funciona em staging" por reconstrução.
- Custo: plano de controle e pools têm custo fixo; exige IaC e disciplina de GitOps; Kubernetes aumenta a superfície a operar.
- Reversível: nada aqui toca dados existentes; o compose local continua sendo o ambiente de desenvolvimento.

## Fatias de implementação
- **I0** OpenTofu base, projeto/conta e rede, cofre de segredos (S1b do ADR-032).
- **I1** staging com api, web, site, Postgres PITR e Argo CD; deploy por digest.
- **I2** backup, restore testado e runbooks em `docs/ops/`.
- **I3** observabilidade (OTel, SLOs, alertas) e status externo.
- **I4** produção (go-live depende de G-STAGING, G-DOM-PROD e PR #63).
- **I5** pool `realtime` (LiveKit, MQTT) e pool `agents` com NATS (ADR-032, S4 em diante).

## Decisões que exigem Julio
Conta e cobrança do provedor, orçamento mensal máximo, acesso ao registrador de domínio para os registros DNS e aceite da revisão jurídica sobre transferência internacional de dados.

## Anexo A: comparação de provedores (2026-12-10)

Fatos verificados em páginas oficiais na data; **custos são estimativas de ordem de grandeza** a validar nas calculadoras dos provedores antes de decidir.

### Região e residência
| Provedor | Mais perto da Colômbia | Observação |
| --- | --- | --- |
| GCP | Não há região na Colômbia. Santiago (`southamerica-west1`) e São Paulo (`southamerica-east1`) | Dados fora da Colômbia: transferência internacional (Ley 1581), **[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]** |
| AWS | Existe **Local Zone em Bogotá**, mas ligada à região N. Virginia e com serviços limitados (EC2, EBS, ELB, VPC, ECS/EKS; sem banco gerenciado listado). Região completa mais próxima: São Paulo | Local Zone serve latência de borda, não residência nem Postgres gerenciado |
| Azure | Chile Central (GA) e Brazil South | Sem região colombiana |
| Oracle (OCI) | Região em Bogotá (parceria com Claro, anunciada em 2023) | Única opção com região colombiana; ecossistema Kubernetes (OKE) e serviços gerenciados menores. Vale uma avaliação se a residência na Colômbia virar exigência |

### Kubernetes gerenciado: tarifas públicas
| Item | GKE | EKS | AKS |
| --- | --- | --- | --- |
| Plano de controle | US$ 0,10/cluster-hora; crédito grátis de US$ 74,40/mês por conta cobre um cluster zonal ou Autopilot | US$ 0,10/cluster-hora (suporte padrão); US$ 0,60 em suporte estendido | Camada Free sem custo de plano de controle (sem SLA); Standard e Premium com preço por cluster, não confirmado |
| Nós com sandbox forte | GKE Sandbox (gVisor) nativo | Sem gVisor nativo; exigiria Kata/Firecracker próprio ou Fargate | Pod Sandboxing (Kata) disponível, a confirmar |
| Autopilot / serverless | Autopilot: US$ 0,0445/vCPU-h e US$ 0,0049225/GiB-h (tabela da página, região de referência não rotulada; regiões sul-americanas costumam custar mais) | Fargate / Auto Mode, tarifas na página própria | Sem equivalente direto |
| Postgres gerenciado com PITR | Cloud SQL | RDS/Aurora | Azure Database for PostgreSQL |

### Estimativa mensal (ordem de grandeza, preço de lista, sem descontos)
Premissas: preços de tabela do Autopilot acima; sem tráfego pesado; Cloud SQL, balanceador, logs e saída de rede estimados por faixa, não verificados.

| Cenário | Premissa | GKE estimado |
| --- | --- | --- |
| Staging | ~6 vCPU e 24 GiB sempre ligados, 1 Postgres pequeno, sem HA | ~US$ 400 a 500 |
| 50 copropiedades | plataforma ~12 vCPU/48 GiB, 2 nós de tempo real, Postgres com HA, NATS e Redis, ~10 instâncias de agente ativas ~8 h/dia, observabilidade | ~US$ 1.500 a 2.000 |

EKS e AKS ficam na mesma faixa para compute equivalente; a diferença relevante está no plano de controle (EKS cobra US$ 74/mês por cluster, AKS Free não cobra, GKE tem o primeiro cluster coberto pelo crédito), no sandbox e nas regiões, não no preço de compute.

### Recomendação
**Atualizado 2026-12-11:** a decisão provisória de Julio é DigitalOcean (DOKS, Managed PostgreSQL) com Cloudflare para borda, DNS e túnel. O texto abaixo, com GKE, fica como registro da comparação feita em 2026-12-10 e não é mais a recomendação vigente.

**GKE em São Paulo ou Santiago** continua a opção provisória: sandbox nativo para o pool de agentes, Autopilot para o pool `platform` (menos operação), Cloud SQL com PITR e primeiro plano de controle grátis. Condição: validar a transferência internacional e o preço real da região escolhida no calculador. Se a residência na Colômbia for obrigatória, a alternativa é OCI Bogotá, com custo de operação e de ecossistema maior.

### Pedidos a Julio (para a lista consolidada pelo CFO)
1. Criar a conta de cobrança do provedor escolhido e definir o **orçamento mensal máximo** (sugestão de teto inicial: US$ 600 para staging e I0 a I2).
2. Dar acesso ao **registrador do domínio** `gestiaph.co` (ou delegar o DNS à zona gerenciada) e confirmar os aliases `gestiaph.com` e `gestiaph.com.co`.
3. Autorizar a decisão de região e a revisão da transferência internacional de dados (Ley 1581), hoje provisória.
