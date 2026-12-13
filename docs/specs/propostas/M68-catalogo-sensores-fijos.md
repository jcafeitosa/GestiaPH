---
modulo: M68
estado: planejado
completude: 5
dono: ARQ
prioridade: P3
---

# M68 Catálogo de sensores fixos e integração com os módulos: spec técnica (rascunho)

> **Estado auditado (2026-12-12):** `planejado` · 5% · P3 · dono ARQ — [índice único de módulos](../../modulos/README.md). Zero código/driver; depende M67/M12/M73/M74. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparação: `documentado` (rascunho). Não é `pronto`: debate de 15 papéis pendente e decisões `D-n` pendentes.
Estado de evidência: `spec-only` (sem código). Não existe `apps/` de telemetria nem driver de sensor no repo.
Estende: M12 (IoT/MQTT, ADR-004), M66 (sensores do celular e elevadores, regras de privacidade), M67 (árvore espacial, `space_node`, ADR-029 em PR de proposta).
Consumidores: M3, M4, M5, M8, M9, M11, M13, M14, M15/M65, M19, M21, M64 (agentes).
Decisões de origem: pedido de Julio Cezar (2026-12-10), via coordenador. **Todas as decisões deste documento são revogáveis por Julio.**

Dependências de ordem:
- M67 (árvore espacial e `space_node`) ainda está em PR de proposta. Este spec assume que `space_node` existe, com `coproperty_id` e `node_id`. Se o M67 mudar, este spec muda junto.
- G-TENANT (`en progreso`) precisa fechar antes de qualquer tópico MQTT em produção.

Gates:
- G-MQTT-DISPOSITIVOS (cluster plataforma): broker com TLS e ACL por tenant. Bloqueante.
- G-HW-OEM (`abierto`): fabricante e homologação. Bloqueante para compra em escala.
- G-TENANT (`en progreso`): RLS e teste cross-tenant para telemetria.
- G-DPA-SENSORES (proposto em M66): consentimento, minimização e anonimização para dados de sensores que possam afetar residentes.
- **G-SAFETY-LOCAL (novo, proposto):** sensores de vida e segurança (gás, fumaça, calor, alarme de bomba) nunca dependem da nuvem para disparar alarme local. Bloqueante para qualquer sensor de gás ou fumaça.
- **G-DPA-MEDIDORES (novo, proposto):** leitura individual de água e energia por unidade é dado de cobrança. Precisa de base contratual e aviso `[PENDENTE-ASESOR]`.

Premissas e limites:
- Sensor fixo é a fonte confiável do edifício. O celular (M66) é complemento de evidência.
- Câmeras e reconhecimento de placas (ANPR) **não entram** neste spec. Exigem módulo próprio e gate de biometria/vídeo (G-DPA-BIO).
- Sensores que medem pessoas são só contadores agregados (feixe, ultrassom de contagem), nunca identificação.
- Preços são faixas indicativas, não cotação. Validar com fornecedores antes de decisão.

---

## 1. Escopo

Entra:
- Catálogo de locais possíveis de sensores em uma copropiedad, por tipologia (M67), com tipos de sensor e o que cada um detecta.
- Modelo de cadastro (registro de dispositivos), provisionamento por copropiedad, tópicos MQTT por tenant sobre TLS, saúde dos dispositivos e atualização de firmware.
- Mapa de consumo de cada módulo do sistema: o que lê, o que gera e em qual gate.
- Regras de privacidade (consistentes com M66), retenção e base legal provisória.
- Fases de implantação e faixas de custo de hardware.

Não entra:
- Câmeras, vídeo e ANPR (ver premissas).
- Sensores de saúde de pessoas.
- Controlador de equipamento (o sensor observa; atuação em bomba ou portão fica para M11 e M3 com aprovação humana).
- Certificações de instalação elétrica e de gás (dependem de técnico habilitado e norma aplicável, ver seção 5).

Público: admin PH, consejo, mantenimiento, portería, administradora (agregado com mandato), residente (só alertas da própria zona), plataforma (só operação, sem dados de tenant).

Jurisdição: `CO`.

---

## 2. Catálogo de sensores por local

Legenda de custo (faixa indicativa por ponto instalado, sem cotação): **A** abaixo de COP 150 mil; **B** entre COP 150 mil e 600 mil; **C** acima de COP 600 mil. `[estimativa, validar]`.

| Local | Sensores | O que detecta | Módulo que consome | Custo | Fase |
| --- | --- | --- | --- | --- | --- |
| **Tanques de água** | Nível ultrassônico; vazão na entrada e na saída; sensor de transbordo | Nível, consumo, transbordo, perda por vazamento (vazão noturna) | M11 (preventivo), M14, M9/M13 (custo) | A/B | 1 |
| **Bombas e cisternas** | Corrente elétrica no motor; pressão; vibração; temperatura do rolamento; contato de falha | Funcionamento em seco, ciclos anormais, desgaste, falha | M11 (ordem preventiva), M21 (alerta) | B | 1 |
| **Vazamento (geral)** | Detector de água em piso e subsolo; sensor de umidade | Água fora do lugar, vazamento em shaft | M11, M21 | A | 1 |
| **Medidores de água e energia por unidade** | Medidor inteligente com leitura remota (pulso ou protocolo do fabricante) | Consumo individual e de áreas comuns | M9, M8, M13 (rateio por coeficiente) | B/C | 2 |
| **Sala elétrica e transformadores** | Temperatura; umidade; corrente de quadro; detector de fumaça e calor (em paralelo ao sistema certificado) | Superaquecimento, sobrecarga, arco | M11, M21 | B | 2 |
| **Gás (casa de máquinas, cocina comunal, depósito de gás)** | Detector de gás (metano ou GLP) e CO, com alarme local | Vazamento de gás | M21, M11 (ordem urgente). **Alarme local obrigatório** | B | 2 (G-SAFETY-LOCAL) |
| **Casa de máquinas de elevador** | Vibração, temperatura, corrente, ruído agregado (ver M66 fase futura) | Desgaste, superaquecimento, ruído anormal | M11, M21 | B/C | Futura (M66) |
| **Parqueadero** | Contadores de vaga por feixe ou sensor magnético de vaga; contador de entrada e saída | Ocupação agregada por piso e por horário. **Sem placa** | M3 (vagas), M56 (tarifado), M14 | A/B | 3 |
| **Piscina** | Temperatura da água; nível; sensor de pH e cloro (com calibração); sensor de fechamento de portão | Qualidade da água, nível, acesso fora do horário | M7 (reservas), M11, M21 | B/C | 4 |
| **Gimnasio e salón social** | Contador de ocupação por feixe; CO2; ruído agregado (M66); temperatura | Lotação, qualidade do ar, reservas reais vs. declaradas | M7, M14, M15/M65 (aviso) | A/B | 4 |
| **Portería e pontos de acesso** | Contato de porta e portão; sensor de porta aberta por tempo; CO2 na cabine (opcional) | Porta forçada, porta aberta, ocupação | M3 (já existe via eventos), M21 (alerta de intrusão) | A/B | 2 |
| **Perímetro** | Sensor de vibração em cerca; barreira de feixe; contato de portão | Tentativa de intrusão, escalada, portão aberto | M21, M3 | B | 3 |
| **Telhados e cobertura** | Detector de chuva e vento; sensor de infiltração; sensor de pressão de vento (opcional) | Infiltração, vento forte, evento climático | M11, M21 | A/B | 3 |
| **Escadas e corredores comuns** | Luz (lux) em circuito; contador de passagem de movimento (sem imagem); porta corta-fogo (contato) | Falha de iluminação; ocupação agregada; porta fora de posição | M11 (lâmpada), M21 | A | 3 |
| **Lixeiras e cuarto de basura** | Nível de enchimento ultrassônico; temperatura; gás (metano, opcional) | Lixo cheio, odor, risco de incêndio | M11 (coleta), M5 (PQRS de odor) | A/B | 4 |
| **Jardins e irrigação** | Umidade do solo; pluviômetro; medidor de vazão da irrigação | Irrigação desnecessária ou falha, vazamento | M11, M9/M13 (custo de água) | A | 4 |
| **Corredores de parqueadero, rampas** | Luz (lux); detector de água | Falha de iluminação, alagamento | M11, M21 | A | 3 |
| **Áreas de sismo (todas)** | Não usar sensor de celular como fonte. Usar feed do SGC e, opcional, acelerômetro fixo em casa de máquinas | Sismo | M21 (protocolo) | B | 2 |
| **Qualidade do ar em áreas comuns** | CO2, PM2.5, COV; temperatura e umidade | Conforto, ventilação, risco de saúde | M14, M11 | B | 4 |

Notas por tipologia (M67):
- **Torre única:** portería, escaleras, elevador, tanques, bomba, sala elétrica, gás, perímetro, telhado.
- **Conjunto de casas:** perímetro, portería, tanques, lixo, jardins, medidores por casa, iluminação de vias internas.
- **Multi-torre e etapas:** tudo por torre e etapa, com `space_node` de torre e etapa como destino.
- **Comercial e oficinas:** contadores de ocupação, ar, parqueadero tarifado, gás de cocina.
- **Parqueadero (tipo) e club:** ocupação, piscina, gimnasio, controle de acesso.
- **Campestre e parques industriais:** perímetro, tanques e vazão, poços, gás, irrigação.

---

## 3. Cadastro e provisionamento

Registro de dispositivo (`iot_device`):
- `device_id` (UUID), `coproperty_id`, `node_id` (de `space_node`, M67), `kind` (do catálogo), `model`, `firmware_version`, `status` (`provisioned`, `active`, `degraded`, `retired`), `installed_at`, `installed_by`, `safety_critical` (bool), `local_alarm` (bool).

Fluxo de provisionamento:
1. Admin cria o ponto no `space_node` e escolhe o tipo de sensor.
2. O dispositivo sai de fábrica com chave de identidade (certificado de cliente). A plataforma emite credencial por dispositivo, com `device_id` e `coproperty_id` ligados no servidor.
3. A credencial liga o dispositivo ao tenant. O tópico do payload **não decide** o tenant; o broker e o bridge validam a identidade.
4. Ao primeiro contato, o dispositivo recebe firmware assinado e configuração do nó.
5. Heartbeat e last will por dispositivo.

Tópicos MQTT (com TLS obrigatório e ACL por identidade):
- Publicação: `gp/{coproperty_id}/{device_id}/telemetry`, `gp/{coproperty_id}/{device_id}/health`, `gp/{coproperty_id}/{device_id}/alarm`.
- Assinatura: só comandos do próprio dispositivo, em `gp/{coproperty_id}/{device_id}/cmd`.
- Nenhum dispositivo publica em outro `coproperty_id`. ACL deny-by-default (ADR-004).

Saúde:
- Heartbeat a cada `N` minutos (proposta: 5 min para segurança, 60 min para tanques). Ausência de heartbeat por `2N` gera alerta `device_offline`.
- Sensor com leitura travada ou fora de faixa gera `device_fault`.
- Relógio: timestamp do dispositivo e recebido. Divergência acima de limite gera alerta.

Atualização de firmware: assinada, em janela de manutenção, com rollback. Nenhum firmware sem assinatura é aceito.

Desativação: `retired` remove a credencial e mantém o histórico agregado. Dado bruto segue a retenção da seção 6.

Quando o dispositivo sai do condomínio, a credencial é revogada e o registro vai para `retired`.

---

## 4. Consumo pelos módulos

| Módulo | Entrada de sensor | Saída | Gate |
| --- | --- | --- | --- |
| **M11 Mantenimiento** | Saúde de bomba, vazamento, tanque, luz, lixo, sala elétrica | Ordem de trabalho preventiva, com regra de limiar e ticket | G-OPS |
| **M21 Seguridad del conjunto** | Porta forçada, perímetro, gás, fumaça, vazamento, sismo | Alerta, protocolo de resposta e registro de evento | G-SAFETY-LOCAL, G-OPS |
| **M3 Portería** | Contato de porta, ocupação de vagas | Painel de portaria, alerta de porta aberta | G-OPS |
| **M5 PQRS** | Odor de lixo, ruído (M66), iluminação | Evidência anexada à PQRS, só com consentimento do reportante | G-LEGAL-PQRS |
| **M8 Cartera / M9 Pagos / M13 Fiscal** | Medidores de água e energia por unidade; consumo de áreas comuns | Rateio por coeficiente (M67) e cobrança de consumo | G-DPA-MEDIDORES, G-FISC |
| **M14 Dashboards** | Todas as métricas agregadas | Painéis do consejo e da administradora (dashboard-01) | G-OBS-DASHBOARD |
| **M15 / M65 LiveKit** | Alertas críticos de gás, fumaça e porta | Aviso à portaria e ao admin em tempo real | G-TENANT |
| **M19 IA** | Séries históricas | Sugestão de manutenção, explicada com fatores (padrão M58) | G-IA |
| **M4 App de residentes** | Alertas da própria zona; consumo individual do residente | Notificação e extrato de consumo | G-MOBILE-STORE |
| **M64 Agentes** | Consulta aos agregados e alertas, dentro do tenant | Resumo e ação sugerida, sempre com aprovação humana para atuação | G-AGENT-OPS |
| **M7 Reservas** | Ocupação de salón, piscina, gimnasio | Disponibilidade real | G-COMMS-PLATFORM |

Regras de integração:
- Consumidores leem só agregados ou alertas, nunca o fluxo bruto, exceto o módulo de mantenimiento que lê saúde do equipamento.
- Toda regra de alarme tem limiar versionado, aprovado pelo admin e registrado.
- Atuação física (desligar bomba, abrir portão) não é automática. Exige confirmação humana e registro.
- Alarme de vida e segurança (gás, fumaça) dispara localmente antes de qualquer nuvem.

---

## 5. Privacidade, segurança e normas

Regras de privacidade (consistentes com M66):
- Sensor fixo não identifica pessoa. Contagem por feixe e ocupação por vaga não guardam identidade.
- Leitura individual de medidor (água e energia) é dado de cobrança. Fica restrita à unidade, à administradora com mandato e ao consejo em agregado. `[PENDENTE-ASESOR]`.
- Nenhum sensor de área comum vira instrumento de vigilância individual. Nenhum dado é usado para sanção sem processo (M25).
- Consentimento: sensores de uso coletivo se instalam por decisão da asamblea ou do consejo, conforme reglamento (Ley 675/2001). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`.
- Aviso aos residentes em áreas comuns, em pontos visíveis (placa informativa).

Segurança:
- TLS obrigatório no broker. mTLS para dispositivo `[validar com G-MQTT-DISPOSITIVOS]`.
- ACL por identidade. Teste de cross-tenant para cada tópico novo.
- Firmware assinado. Sem credencial compartilhada entre dispositivos.
- Logs sem valores de sensor em texto livre.

Normas (não são parecer; cada uma exige verificação):
- Gás: normas de instalação e de detecção aplicáveis (ver RETIE e NTC de gás) `[verificar]`.
- Elétrica: RETIE e NTC 2050 para sala elétrica `[verificar]`.
- Incêndio: detector de fumaça e calor é complemento ao sistema certificado, não substitui `[verificar]`.
- Piscina: normas sanitárias para cloro e pH `[verificar]`.
- Elevador: ver M66, seção de elevadores.

---

## 6. Dados e retenção

| Dado | Retenção proposta | Observação |
| --- | --- | --- |
| Telemetria bruta de sensor | 30 dias | Particionada por dia. |
| Agregados por hora | 2 anos | Base de painéis e de manutenção preditiva. |
| Eventos de alarme | 5 anos | Prova de atuação e de resposta. `[PENDENTE-ASESOR]` |
| Leitura individual de medidor | Duração do contrato + prazo fiscal | Base de cobrança. `[PENDENTE-ASESOR]` |
| Registro de dispositivo | Enquanto ativo + 2 anos após retirada | Auditoria. |

Armazenamento: Postgres particionado por dia (mesma decisão da M66, D-M66-11). Revisitar série temporal dedicada só com volume medido.

RLS: todas as tabelas com `coproperty_id` com `FORCE ROW LEVEL SECURITY` (G-TENANT).

---

## 7. Modelo de dados (planejado)

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `iot_device` | device_id, coproperty_id, node_id, kind, model, firmware_version, status, safety_critical, local_alarm | sim | não | Registro. |
| `iot_device_credential` | device_id, coproperty_id, cert_fingerprint, issued_at, revoked_at | sim | não | Credencial por dispositivo. |
| `iot_reading_hourly` | coproperty_id, device_id, hour, metric, avg, min, max, n | sim | não direta | Agregado. |
| `iot_alarm` | id, coproperty_id, device_id, rule_version, severity, opened_at, closed_at, acked_by | sim | não | Evento de alarme. |
| `iot_alarm_rule` | coproperty_id, kind, threshold, version, approved_by | sim | não | Limiar versionado. |
| `utility_meter_reading` | coproperty_id, unit_id, meter_id, read_at, value, source | sim | sim (indireta) | Só cobrança. Gate G-DPA-MEDIDORES. |

---

## 8. API e ingestão (planejada)

| Método | Caminho | Papel | Resposta / erros |
| --- | --- | --- | --- |
| POST | `/v1/iot/devices` | admin | 201; 409 se o ponto já tem dispositivo ativo |
| POST | `/v1/iot/devices/:id/provision` | admin, técnico habilitado | 202 com credencial de uso único |
| PATCH | `/v1/iot/devices/:id` | admin | 200; troca de nó gera registro |
| POST | `/v1/iot/devices/:id/retire` | admin | 200; revoga credencial |
| GET | `/v1/iot/nodes/:node_id/health` | admin, mantenimiento | 200 agregado |
| GET | `/v1/iot/alarms?coproperty_id=` | admin, portería (própria), consejo | 200 paginado |
| PUT | `/v1/iot/alarm-rules/:kind` | admin (aprovação do consejo) | 200 com versão |

Ingestão: bridge MQTT → fila por tenant → gravação em lote. Idempotência por `(device_id, ts, metric)`. Rejeição de payload fora de schema.

---

## 9. Requisitos não funcionais

- Latência de alarme de gás e fumaça: local em menos de 1 s; alerta na nuvem em menos de 5 s `[validar]`.
- Disponibilidade do broker: 99,9% `[proposta]`.
- Capacidade: 10 mil dispositivos por tenant `[validar em staging]`.
- Bateria de sensores sem fio: mínimo de 2 anos `[validar com fornecedor]`.
- Acessibilidade e tema: dark, light e system. Painéis em shadcn dashboard-01.
- Idiomas: UI em es-CO; código em inglês.

---

## 10. Testes (planejados)

- Cross-tenant: credencial de tenant A não publica nem assina em tenant B. Obrigatório por tópico.
- Provisionamento: credencial de uso único; reuso falha.
- Saúde: ausência de heartbeat gera `device_offline` dentro do prazo.
- Alarme local: gás simulado dispara sirene local sem rede.
- Privacidade: payload com campo de identidade é rejeitado.
- Rateio: soma dos rateios bate com o total do medidor da área comum.

---

## 11. Debate e decisões

Debate de 15 papéis: **não realizado**.

| ID | Decisão | Motivo |
| --- | --- | --- |
| D-M68-1 | Catálogo por local e por tipologia (seção 2), com sensor de celular excluído da fonte primária. | Sensor fixo é confiável. |
| D-M68-2 | Câmeras e ANPR fora deste spec. | Vídeo e placas são outro risco de privacidade. |
| D-M68-3 | Sensores de contagem sem identidade. | Minimização. |
| D-M68-4 | Credencial por dispositivo, tópico com `coproperty_id` validado pela identidade, nunca pelo payload. | Isolamento por tenant (ADR-004). |
| D-M68-5 | Alarme de gás e fumaça com disparo local obrigatório (G-SAFETY-LOCAL). | Vida acima de conveniência de nuvem. |
| D-M68-6 | Atuação física sempre com confirmação humana. | Risco operacional. |
| D-M68-7 | Medidor individual é dado de cobrança, com gate próprio. | Dado pessoal e financeiro. |
| D-M68-8 | Firmware assinado; sem credencial compartilhada. | Segurança de dispositivo. |
| D-M68-9 | Postgres particionado por dia antes de série temporal dedicada. | Mesma decisão de M66. |
| D-M68-10 | Faixas de custo A/B/C como estimativas, validadas com fornecedores antes de decisão. | Preço não cotado. |
| D-M68-11 | Ordem de implantação: fase 1 (água, bomba, vazamento), fase 2 (gás, sala elétrica, medidores, portería), fase 3 (parqueadero, perímetro, telhado, iluminação), fase 4 (piscina, lixo, jardins, ar). | Valor alto e risco baixo primeiro. |

---

## 12. Perguntas abertas

- **P1 (técnica):** escolha de protocolo do dispositivo (MQTT nativo, LoRaWAN ou gateway local). Responsável: CTO, fase 0.
- **P2 (técnica):** mTLS por dispositivo no broker atual (G-MQTT-DISPOSITIVOS). Responsável: CTO.
- **P3 (técnica):** fornecedor e homologação (G-HW-OEM). Responsável: CTO e Integrações.
- **P4 (jurídica):** base legal para medidor individual e rateio por coeficiente. `[PENDENTE-ASESOR]`.
- **P5 (jurídica):** normas de gás, elétrica e piscina aplicáveis a cada tipo de sensor. `[PENDENTE-ASESOR]`.
- **P6 (produto):** quais locais o consejo prioriza. Responsável: CPO, fase 0.

---

## 13. Riscos e dependências

- **Falso sentido de segurança:** sensor não substitui sistema certificado de incêndio ou de gás. Mitigação: texto de produto e D-M68-5.
- **Custo de manutenção:** baterias e calibração de sensores de pH e cloro. Mitigação: plano de manutenção preventiva no M11.
- **Ruído de alarme:** muitos alertas geram fadiga. Mitigação: limiares versionados e agregação.
- **Dependência do M67:** `space_node` ainda em PR. Mitigação: esperar o merge.
- **Dependência do G-TENANT e G-MQTT-DISPOSITIVOS:** sem eles, nada vai a produção.

---

## 14. Fora de escopo

- Câmeras, vídeo, ANPR e reconhecimento facial (G-DPA-BIO).
- Atuação automática sobre equipamento.
- Sensores de saúde de pessoas.
- Substituição de sistema certificado de incêndio ou de gás.
- Sensores de celular (coberto por M66).

---

## 15. Backlog (proposto)

**Fase 0 (sem código):** validar catálogo com 3 consejos e 1 administradora; escolher protocolo (P1); pedir parecer sobre medidor individual e normas (P4, P5); cotar 3 fornecedores.

**Fase 1 (água, bomba e piscina, com protótipo GP-Node-A e GP-Node-B):** tanque, bomba, vazamento; regras de limiar; ordem preventiva no M11; teste cross-tenant por tópico.

**Fase 2 (segurança e medição):** gás e sala elétrica com alarme local; portería; medidores individuais após G-DPA-MEDIDORES.

**Fase 3 (ocupação e perímetro):** parqueadero (sem placa), perímetro, telhado, iluminação.

**Fase 4 (conforto e serviços):** piscina, salón e gimnasio, lixo, jardins, qualidade do ar.

**Futuro:** elevadores (M66) e integração com agentes (M64) depois de dados medidos.

## 16. Áreas comuns prioritárias, hardware próprio e integração de terceiros (adendo 2026-12-10)

Pedido de Julio: aprofundar piscina e demais amenidades, reservatório de água, elevadores, acesso restrito, com hardware próprio em ESP32 e Arduino e integração com hardware proprietário de fornecedores.

### 16.1 Áreas comuns prioritárias (detalhe)

| Área | Sensores e atuadores de leitura | O que detecta | Alertas | Consumidores | Gate |
| --- | --- | --- | --- | --- | --- |
| **Piscina** | Temperatura da água; nível (ultrassônico ou pressão); pH; ORP ou cloro livre (com calibração); turbidez (opcional); fluxo e estado da bomba de filtragem; contato do portão; contador de ocupação por feixe | Qualidade da água fora de faixa; nível baixo (bomba seca); uso fora de horário; falha de filtragem | pH ou cloro fora de faixa; nível baixo; acesso fora de horário; bomba parada | M7 (reserva e horário real), M11, M21, M14 | G-SAFETY-LOCAL para bomba seca; normas sanitárias `[verificar]` |
| **Reservatório de água** | Nível ultrassônico ou por pressão; vazão de entrada e de saída; cloro residual (opcional); turbidez (opcional); contato de tampa; bóia de transbordo; temperatura | Nível crítico; transbordo; perda por balanço de vazão (entrada menos saída, com janela noturna); tampa aberta | Nível crítico; transbordo; perda acima de limite; tampa aberta | M11 (preventiva e limpeza), M21, M13 (custo de água) | G-SAFETY-LOCAL para transbordo; qualidade da água para consumo `[verificar, Res. 2115/2007]` |
| **Elevadores** (complementa M66) | Casa de máquinas: vibração, temperatura, corrente; cabina: contador de viagens agregado; ruído agregado (M66); estado de porta por contato (somente leitura) | Desgaste, superaquecimento, paradas anormais | Vibração ou corrente fora de faixa; falha de porta; parada presa | M11 (preventiva), M21 | Sensor **somente leitura**. Não toca a cadeia de segurança do elevador. Norma de ascensores `[verificar]` |
| **Acesso restrito** (sala de máquinas, sala de bombas, cuarto eléctrico, depósito de gás, azotea, cuarto de basura, sala técnica) | Contato de porta com tempo de porta aberta; sensor de vibração contra arrombamento; leitura de evento de acesso do M3 (cartão ou teclado); gás e CO onde aplicável | Porta aberta por tempo excessivo; arrombamento; acesso sem registro; gás | Porta aberta; arrombamento; acesso fora de horário; gás | M3 (log), M21 (protocolo), M11 | G-SAFETY-LOCAL para gás. Identidade do acesso é dado já coberto por M3 (G-DPA-BIO para biometria) |
| **Gimnasio e salón social** | Contador de ocupação; CO2; temperatura; ruído agregado (M66) | Lotação; ventilação; ruído | CO2 alto; lotação acima de limite | M7, M14, M15/M65 | G-DPA-SENSORES para ruído |

Regras comuns das áreas comuns:
- Sensor de amenidade nunca identifica quem usa. Ocupação é contagem por feixe ou por vaga.
- Acesso fora de horário gera alerta, não sanção. Qualquer sanção passa por M25 com processo.
- Atuação (bombear, fechar válvula, desligar bomba) não é automática. Fica para M11 com confirmação humana (D-M68-6).

### 16.2 Hardware próprio (referências)

Regra de arquitetura: **só ESP32 e outros microcontroladores com pilha TLS fazem nó de rede.** Arduino clássico baseado em AVR (Uno, Nano clássico, Mega) não tem TLS nem memória para isso. Serve somente como MCU de sensor atrás de um nó ESP32, via I2C, UART ou SPI. Arduino com ESP32 embutido (família Nano ESP32, ou equivalente) pode ser nó direto.

| Referência | Base | Interfaces | Uso | Observações |
| --- | --- | --- | --- | --- |
| **GP-Node-A** | ESP32-S3 | Wi-Fi, BLE, 1-Wire, ADC, entradas digitais isoladas | Temperatura, nível simples, contato de porta, ambiente | Caixa IP54; alimentação 12 ou 24 V com regulador |
| **GP-Node-B** | ESP32-S3 | RS-485 (Modbus RTU), transformadores de corrente, entradas isoladas, saída de relé para sinalização | Bombas, casa de máquinas, quadros elétricos | Trilho DIN; isolamento galvânico |
| **GP-Node-C** | Arduino com ESP32 embutido ou ESP32-C3 | I2C para sensores, entradas de pulso | Contadores de vaga, feixes, medidores de pulso | Pequeno e barato |
| **GP-Sensor-Mcu** | Arduino clássico (AVR) | I2C ou UART para ESP32 | Só leitura de sensor atrás de nó ESP32 | Nunca conecta à rede |
| **GP-Gas-Gateway** | ESP32-S3 + relé + sirene local + bateria | Entrada do detector certificado, sirene, relé | Gás e CO com **detector certificado** | O detector é certificado; nosso nó só transmite e aciona sirene local `[verificar norma]` |

Firmware de referência (ESP-IDF, com equivalente em Arduino para GP-Node-C):
- Cliente MQTT com TLS (esp-mqtt sobre mbedTLS), reconexão com backoff e buffer local com limite de tamanho.
- Credencial por dispositivo: chave privada gerada no dispositivo ou em elemento seguro dedicado (ex.: ATECC608 ou equivalente) `[verificar escolha, P8]`. A chave nunca sai do dispositivo.
- Boot seguro (secure boot) e criptografia de flash habilitados por eFuse na produção. Versão e procedimento de eFuse `[verificar com a documentação do fabricante]`.
- OTA com imagem assinada, partições A e B e rollback automático se o heartbeat falhar após atualização.
- Watchdog, last will, heartbeat, telemetria em lote, carimbo de tempo por NTP ou sincronização via broker.
- Log local sem dado pessoal; logs de erro enviados no heartbeat.

### 16.3 Contrato de dispositivo (SDK e protocolo v1)

Mensagem de telemetria (JSON ou CBOR, schema versionado):
- `schema_version`, `seq` (contador monotônico por dispositivo), `ts` (UTC), `metric` (do catálogo), `value`, `unit`, `quality` (`good`, `uncertain`, `bad`).
- Identidade vem da credencial, não do payload. Payload com campo de tenant ou de device é rejeitado.

Tópicos (v1): `gp/{coproperty_id}/{device_id}/telemetry`, `/health`, `/alarm`, `/cmd` (assinado, somente leitura para o dispositivo), `/ota/manifest`.

SDK de referência:
- Componente ESP-IDF em C com as funções `gp_init`, `gp_publish_telemetry`, `gp_publish_alarm`, `gp_on_command` (comandos permitidos por lista branca), `gp_ota_check`.
- Biblioteca Arduino-compatível para GP-Node-C com a mesma API.
- Especificação de protocolo publicada como documento de contrato. Fornecedor terceiro pode implementar sem nosso SDK.

### 16.4 Integração com hardware de terceiros

Quatro padrões de integração, escolhidos por fornecedor:

1. **MQTT nativo.** Dispositivo do fornecedor publica no broker com credencial emitida por nós. Preferido. Exige cumprir o contrato v1.
2. **Webhook do fornecedor.** Nuvem do fornecedor envia eventos para nosso endpoint de ingestão. Assinatura HMAC por fornecedor. O tenant sai do registro de `vendor_device_id` → `device_id`, nunca do corpo.
3. **Adaptador de API (pull).** Serviço próprio por fornecedor que consulta a API do fornecedor, com credenciais em cofre de segredos, rate limit e reconciliação. Cada adaptador é auditado.
4. **Gateway de protocolo industrial.** Modbus TCP ou RTU, e BACnet/IP, por gateway de borda (nosso GP-Node-B ou caixa do fornecedor). O gateway traduz para MQTT com escopo de tenant. **Escrita via gateway desligada por padrão.** BACnet somente leitura até parecer de segurança.

Cada adaptador declara capacidades: `read`, `write` (padrão desligado), classes de dado e retenção. Sem declaração, não entra.

Checklist de fornecedor (pré-requisito de homologação):
- TLS 1.2 ou superior; certificado por dispositivo ou por gateway; atualização de firmware assinada.
- Política de retenção, lista de subprocessadores e local do armazenamento (transferência internacional, Ley 1581 `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]`).
- Homologação de rádio no país (Wi-Fi, BLE, LoRa) `[verificar com MinTIC/CRC]`.
- Acordo de nível de serviço para disponibilidade e suporte.

### 16.5 BOM e custos indicativos por kit

Faixas em COP, sem cotação. Não incluem instalação, mão de obra, cabos longos e frete. Validar com 3 fornecedores antes de decidir. `[estimativa, validar]`.

| Kit | Conteúdo principal | Faixa indicativa | Notas |
| --- | --- | --- | --- |
| Kit ponto de agua (GP-Node-A) | Nó ESP32-S3, sensor ultrassônico, sonda de temperatura, fonte, caixa IP54 | COP 250 mil a 450 mil | Ponto simples |
| Kit bomba (GP-Node-B) | Nó com RS-485, 2 transformadores de corrente, entradas isoladas, DIN | COP 500 mil a 900 mil | Por bomba |
| Kit reservatório | Ultrassônico, 2 sensores de vazão, pressão, bóia de transbordo, contato de tampa, cloro residual opcional | COP 1,5 milhão a 3 milhões | Cloro residual é o item mais caro |
| Kit piscina | Sondas de pH e ORP ou cloro com amplificador, temperatura, nível, contato de portão, contador por feixe, kit de calibração | COP 1,2 milhão a 2,5 milhões | Calibração recorrente é custo de operação |
| Kit acesso restrito | 2 contatos de porta, tamper, nó GP-Node-A, leitor do fornecedor (opcional) | COP 300 mil a 600 mil | Leitor é do M3 |
| Kit gás | Detector certificado, sirene local, relé, GP-Gas-Gateway, bateria | COP 600 mil a 1,2 milhão | Detector certificado domina o custo |
| Kit elevador (leitura) | Nó GP-Node-B, vibração, temperatura, corrente, contato de porta | COP 700 mil a 1,5 milhão por cabina | Só leitura |
| Vaga de parqueadero | Sensor magnético ou ultrassônico por vaga, GP-Node-C por grupo | COP 80 mil a 200 mil por vaga | Sem placa |

### 16.6 Decisões (adendo)

| ID | Decisão | Motivo |
| --- | --- | --- |
| D-M68-12 | Arduino AVR nunca é nó de rede; só MCU de sensor atrás de ESP32 ou ESP32 com Arduino embutido. | Sem TLS no AVR. |
| D-M68-13 | Gás usa detector certificado; nosso nó só transmite e aciona sirene local. | Segurança e normas. |
| D-M68-14 | Elevadores: sensor somente leitura; nunca toca a cadeia de segurança. | Segurança de pessoas. |
| D-M68-15 | Escrita via gateway desligada por padrão; BACnet somente leitura até parecer. | Risco operacional. |
| D-M68-16 | Integração de terceiros em quatro padrões, com capacidades declaradas. | Escalar sem abrir o sistema. |
| D-M68-17 | Chave privada do dispositivo nunca sai do dispositivo; elemento seguro preferido. | Identidade por tenant. |
| D-M68-18 | Custos da seção 16.5 são faixas indicativas, não cotação. | Sem fornecedor ainda. |

### 16.7 Perguntas abertas (adendo)

- **P7 (técnica):** cloro residual e pH em piscina e reservatório exigem calibração frequente. Quem opera a calibração? Responsável: CTO e Operação, fase 1.
- **P8 (técnica):** elemento seguro (ATECC608 ou equivalente) ou chave em flash cifrada para o GP-Node. Responsável: CTO, antes do protótipo.
- **P9 (jurídica/normativa):** homologação de rádio, normas de gás, de piscina e de qualidade de água para consumo. `[PENDENTE-ASESOR]`.

Estado: `documentado`. Não entra em desenvolvimento por agentes até o debate de 15 papéis e os pareceres.

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | segurança e medição justa | aviso de sensor, leitura própria quando for cobrança | — | próprio consumo/avisos | — | cota/consumo (D20) | PQRS/SAC |
| Admin_ph/mantenimiento | sensor provisionado e mantido | catálogo por local, provisionamento, alertas M11/M21 | alarme de vida nunca depende da nuvem (G-SAFETY-LOCAL) | sensores do conjunto | provisionar | — | via administradora |
| Consejo | compra homologada e privacidade | aprovar catálogo e retenção | fabricante/homologação G-HW-OEM | agregado | aprovar compra | orçamento do conjunto | apontar sensor invasivo |
| Fabricante/instalador terceiro | instalar e manter | acesso ao sensor contratado | ACL MQTT por tenant, TLS | só o sensor contratado | — | recebe fora da retenção de cota (D20) | via contrato/SAC |
| Plataforma (GestiaPH) | telemetria isolada por tenant | — | G-TENANT antes de tópico MQTT em produção; minimização G-DPA-SENSORES/MEDIDORES | métricas de sensor | — | custo da operação | — |

### Aceite e testes numerados

US-M68-1 admin provisiona sensor do catálogo num local. **Aceite:** sensor de gás/fumaça dispara alarme local sem nuvem; leitura individual só com base contratual e aviso.

- T-M68-1 cross-tenant MQTT/RLS: telemetria não cruza conjunto.
- T-M68-2 alarme local de gás/fumaça sem rede (G-SAFETY-LOCAL).
- T-M68-3 provisionamento sem homologação G-HW-OEM bloqueado p/ escala.
- T-M68-4 retenção/minimização de leitura individual.
- T-M68-5 seed es-CO: sensor demo de bomba/ascensor sem dado real.
