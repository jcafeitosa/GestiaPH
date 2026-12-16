---
modulo: M66
estado: planejado
completude: 5
dono: ARQ
prioridade: P3
---

# M66 Señales del entorno desde la app de residentes: spec técnica (rascunho)

> **Estado auditado (2026-12-12):** `planejado` · 5% · P3 · dono ARQ — [índice único de módulos](../../modulos/README.md). Zero código; depende de app nativa inexistente. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.

Estado de preparação: `documentado` (rascunho). Não é `pronto`: debate de 15 papéis pendente e decisões `D-n` de asesor pendentes.
Estado de evidência: `spec-only` (sem código; a app de residentes ainda não existe no repo).
Estende: M12 (IoT/MQTT, sensores fixos), M5 (PQRS, evidência), M14 (dashboards), M21 (seguridad del conjunto, eventos de vibración e inundación).
Relacionado: M4 (app de residentes, geolocalización), M15 (citofonía), M20 (medios indoor, nenhum dado de residente).
Decisões de origem: pedido de Julio Cezar (2026-12-10), analisado pelo coordinador delegado como CEO. **Todas as decisões deste documento são revogáveis por Julio.**

Gates:
 - G-MOBILE-STORE: `abierto`. Bloqueia a app de residentes em loja e a revisão de privacidade das lojas (App Store e Google Play). **Decisão CISO+Julio (2026-12-10):** CISO definiu banimento de classes de voz (somente dB); Julio CPO+CTO definiu ownership do gate e autorização de contas Apple/Google Play (necessário apenas para publish, não bloqueia spec nem código).
- G-TENANT: `en progreso`. Isolamento por `coproperty_id` em todas as tabelas de telemetria e no broker.
- G-DPA-GEO: `abierto`. Geolocalização para presença; a mesma base legal precisa ser resolvida aqui.
- G-LEGAL-PQRS: `abierto`. Uso de evidência de ruido em PQRS.
- G-OBS-DASHBOARD: `abierto`. Painéis agregados.
- G-MQTT-DISPOSITIVOS (cluster plataforma): bloqueia sensores fixos via MQTT.
- **G-DPA-SENSORES (proposto, novo)**: consentimento por sensor, minimização, anonimização por zona e retenção. Nenhum sensor de celular entra em produção sem este gate.

Fontes técnicas (verificadas em 2026-12-10):
- Apple, [Device sensors](https://developer.apple.com/documentation/technologyoverviews/device-sensors.md): tabela de sensores, frameworks e chaves de descrição de uso (`NSMicrophoneUsageDescription`, `NSLocationAlwaysAndWhenInUseUsageDescription`, `NSBluetoothAlwaysUsageDescription`). Recomenda desligar sensores assim que não forem necessários e reduzir precisão e frequência.
- Apple, [Monitoring the user's proximity to geographic regions](https://developer.apple.com/documentation/corelocation/monitoring-the-user-s-proximity-to-geographic-regions.md): no iOS, um app não pode monitorar mais de **20 condições** ao mesmo tempo; o sistema reabre o app ao cruzar a fronteira; o monitor precisa ser recriado após reinício e só funciona depois de desbloquear o aparelho.
- Android, [Foreground service restrictions](https://developer.android.com/develop/background-work/services/fgs/restrictions-bg-start): no Android 12+, um app em background não pode iniciar foreground service. No Android 14+ (API 34+), um serviço em background que cria foreground service de microfone ou localização recebe `SecurityException`, porque essas permissões são "apenas em uso". Há exceções (notificação tocada, widget, PendingIntent de app visível, geofence).
- Android, [Environment sensors](https://developer.android.com/develop/sensors-and-location/sensors/sensors_environment): temperatura ambiente, pressão, luz e umidade são sensores de hardware **opcionais**, disponíveis só se o fabricante os incluir. Só a luz é quase universal. Temperatura ambiente não é garantida.
- Fontes ainda não lidas: página de restrições de background do Android (erro de acesso no fetch) e a documentação de BLE/Wi-Fi scan de ambas as plataformas. Ver seção 12, pergunta P1.

---

## 1. Escopo

Entra:
- Coleta **opcional, com consentimento por sensor**, de sinais do celular do residente, **só dentro do condomínio**, reduzidos no aparelho a agregados por zona e janela de tempo.
- Casos de uso priorizados (ver seção 4): sentinela de ruído opcional com mapa de calor anônimo, evidência de ruído para PQRS com consentimento do próprio residente, mapa de cobertura celular e Wi-Fi, e sinais de iluminação e vibração em áreas comuns.
- Arquitetura de ingestão em lote, isolamento por tenant e painéis agregados em shadcn dashboard-01.
- Recomendação de complementar com sensores fixos baratos via MQTT (M12), porque o celular é esparso e enviesado.

Não entra:
- Gravação ou armazenamento de áudio, em nenhuma circunstância. Só o nível em dB é calculado, no aparelho, e descartado.
- Rastreamento individual de residentes dentro do edifício. Não há trilha de posição por pessoa.
- Uso de qualquer sinal para decisões individuais (sanção, acesso, cobrança, score). Ver M25 e M58: proibição expressa.
- Sismos com o celular como fonte primária (ver seção 4).
- Sensores de saúde (frequência cardíaca, passos, sono) e biometria.
- Compartilhamento com terceiros fora do tenant, incluindo a administradora sem mandato.

Público: admin PH e consejo (visão agregada), administradora com mandato (agregado), residente (só o próprio consentimento e seus dados, e o resultado público da zona).

Jurisdição: `CO`. Enquadramento legal em seção 11, com marcações.

Épica: E5 ou posterior. Depende da app de residentes (M4/G-MOBILE-STORE) e da fase 0 de validação (seção 15). `[PENDENTE-CEO]` para o ponto de entrada no backlog.

---

## 2. Bloqueios

- Não existe app de residentes no repo. Nenhuma coleta de sensor pode começar antes dela.
- G-MOBILE-STORE: privacidade e conta de demonstração para as lojas.
- G-DPA-SENSORES (proposto): base legal, texto de consentimento e aviso de privacidade aprovados pelo asesor `[PENDENTE-ASESOR]`.
- G-TENANT e G-MQTT-DISPOSITIVOS para sensores fixos (fase 3).
- Limites de plataforma (seção 3) que tornam inviável qualquer coleta contínua em background no iOS e restrita no Android.

---

## 3. Viabilidade por sinal (plataforma, verificado em 2026-12-10 e fontes acima)

| Sinal | iOS | Android | Viável para o produto? | Observação |
| --- | --- | --- | --- | --- |
| Microfone, nível dB | Sem captura passiva. Com app em foreground e tela ligada, sim. Modo `audio` em background existe, mas o App Review exige finalidade de áudio e rejeita monitoramento de ruído `[verificar 2.5.4 e 5.1.1]`. Live Activity só mostra estado, não captura áudio `[verificar]` | Foreground service do tipo microfone, iniciado pelo usuário a partir de tela visível, com notificação persistente. Sem captura em background sem essa ação (API 34+) | Sim, em duas modalidades: **sentinela opt-in** (Android, seção 4.1) e **medição pontual** iniciada pelo residente (ambas as plataformas) | Nunca grava nem transmite áudio. dB calculado no aparelho e descartado. No iOS, a sentinela contínua fica como sessão em foreground, não como promessa de background. |
| Acelerômetro e giroscópio (vibração) | Core Motion; entrega em background muito limitada | Sensor disponível; entrega em background restrita | Fraco | Um celular no bolso não mede vibração do elevador nem da bomba. Ruído alto. Usar sensor fixo (fase 3). |
| Magnetômetro | Core Motion | Disponível | Não | Sem uso de produto claro. |
| Barômetro | `CMAltimeter` | Pressão (opcional) | Baixo | Altitude relativa por andar é possível, mas sensível e pouco precisa. Descartado na fase 1. |
| Luz ambiente | Sem API pública geral; SensorKit é para pesquisa | Disponível quase em todo aparelho | Parcial (Android) | Iluminação de áreas comuns deve vir de sensor fixo. |
| Temperatura ambiente | Sem sensor público | Opcional, pouco comum | **Não** | Temperatura da bateria é proxy fraco (carga e uso a distorcem). Descartado. |
| GPS e geofence | Região: máx. 20 condições por app | Geofence com Play Services; limite próprio, `[verificar]` | Sim, para "está no condomínio" | Só presença de zona (dentro/fora), sem trilha. Ver P2. |
| BLE beacons nas áreas comuns | iBeacon e BLE com UUID de serviço; background limitado a UUID declarado | Scan em background restrito, exige localização | Sim, como fase 4 | Beacon de área comum é fixo e pode ser da administração. Contagem agregada, nunca identidade. |
| Qualidade de rede (celular e Wi-Fi) | Só SSID da rede atual, com entitlement; sem scan livre | Scan de Wi-Fi limitado pelo SO | Sim, por teste iniciado pelo usuário | Medição de throughput e latência sob demanda, com localização de zona. |

Terremoto: o celular não é fonte confiável (sensores de baixa qualidade, sem entrega em background). Usar feed sísmico externo (Servicio Geológico Colombiano, `[verificar]`) e, opcionalmente, sensor fixo com acelerômetro.

---

## 4. Casos de uso (mapeamento sinal → produto)

| Caso | Sinal | Quem usa | Forma de entrega | Fase |
| --- | --- | --- | --- | --- |
| Evidência de ruído para PQRS (ruído noturno, obra, bar) | Medição de dB iniciada pelo residente, 10 a 30 s, com zona | Residente gera; admin e consejo veem | Anexo à PQRS com hora, zona e nível agregado. Não substitui medição oficial. | 1 |
| Mapa de calor de ruído acima do limite | Eventos da sentinela: "limite excedido em T, zona Z, nível L", agregados e com ruído diferencial | Consejo e admin (agregado) | Heatmap por zona e minuto-bucket, com contagem de dispositivos e piso de k | 2 |
| Triangulação de fonte provável | Eventos correlacionados de ≥ N dispositivos independentes na mesma janela | Admin, consejo | Zona provável de origem, nunca unidade nem pessoa. Hipótese para inspeção, não prova. | 2 |
| Vibração correlacionada entre dispositivos | Acelerômetro, só quando ativo em foreground e em sessão | Admin, M21 | Evento coletivo de vibração para triagem de sismo ou obra. Sismo oficial vem do SGC. | 2 |
| Luz em áreas comuns | Sensor de luz do Android em sessão, ou sensor fixo (fase 3) | Admin, M11 | Falha de iluminação por zona. Sensor fixo é a fonte confiável. | 3 |
| Mapa de cobertura celular e Wi-Fi | Teste sob demanda: throughput, latência, tipo de rede | Admin, consejo, administradora | Mapa por zona de áreas comuns | 2 |
| Presença agregada em áreas comuns | Geofence de zona + BLE beacon da área comum | Admin (ocupação) | Contagem por hora, sem identidade | 4 |
| Falha de iluminação em áreas comuns | Sensor fixo de luz (MQTT), não celular | Admin, mantenimiento (M11) | Alerta por zona | 3 |
| Vibração de elevador e bomba | Sensor fixo acelerômetro (MQTT) | Admin, M11, M21 | Alerta de anomalia por equipamento | 3 |
| Qualidade do ar em áreas comuns | Sensor fixo BLE ou MQTT | Admin | Série temporal por zona | 3 |
| Sismo | Feed externo SGC | Admin, M21 | Aviso e protocolo | Fora do celular |

Regra de produto: sinal de celular é sempre **evidência de tendência** e nunca fato. Todo painel mostra a quantidade de amostras e a cobertura antes do valor.


### 4.1 Sentinela de ruído (opt-in, mapa de calor)

Modo opcional, desligado por default, ativado pelo residente dentro do condomínio.

- **Android:** foreground service de microfone iniciado pelo residente em tela visível, com notificação persistente visível e botão de parar. Calcula nível em dB em janelas curtas. Só dispara evento quando o nível passa do limite configurado da copropiedad.
- **iOS (módulo Swift nativo `NoiseSentinel`, verificado em 2026-12-10):**
  - **Modo A, sessão em foreground (aprovado para a fase 1b):** `AVAudioEngine` com `AVAudioSession` na categoria `playAndRecord`, ativado com o app em primeiro plano e a tela ligada, com indicador visível no app e aviso de que o monitoramento para ao sair. Mic do sistema mostra o indicador de uso.
  - **Modo B, sessão em background com o modo `audio` (não aprovado; bloqueado até parecer da App Review):** a documentação da Apple diz que o `playAndRecord` continua com o modo `audio` ao ir para background, mas o modo é descrito para áudio tocado ou gravado como função principal. A Guideline 2.5.4 aceita background para "audio playback, VoIP, location..." e a diretriz de uso do modo pede economia de bateria. Medição contínua de dB para mapa de calor não se encaixa nesse propósito. Risco de rejeição alto. Interrupções (chamadas, Siri, outro áudio) não estão verificadas e tratam-se como fim da sessão.
  - **Descartado:** `BGTaskScheduler` para sentinela. São tarefas agendadas pelo sistema, não fluxo contínuo de áudio.
  - **Opcional, sem mudança de regra:** nível em dB; classes de som/voz proibidas (CISO 2026-12-10 item 16). Só envia nível ao Modo A, nunca áudio nem rótulo de classificação.
  - **Indicador de estado:** Live Activity pode mostrar "sentinela ativa", mas não captura áudio `[verificar]`.
  - **Privacy labels & Data Safety:**
  - **App Store (PrivacyInfo.xcprivacy):** chaves de privacidade obrigatórias (manifest no bundle do app): `NSPrivacyTracking`, `NSPrivacyAccessedAPITypes`, `NSPrivacyCollectedDataTypes` (com `NSPrivacyCollectedDataTypeAudioData` se áudio for coletado; se só dB processado no aparelho sair, justificar por que não é coleta). Cite: Apple Privacy manifest files (https://developer.apple.com/documentation/bundleresources/information_property_list#PrivacyInfo-xcprivacy).
  - **Info.plist (chaves de uso de mic/bluetooth):** `NSMicrophoneUsageDescription`, `NSBluetoothAlwaysUsageDescription` (se usar BLE; iOS 13+). Cite: Apple "Info.plist Key Reference" (https://developer.apple.com/documentation/bundleresources/information_property_list).
  - **Google Play Data Safety:** nível em dB processado no aparelho (não há gravação nem transmissão de áudio). Evento enviado: somente `{zona, minuto_bucket, nível_dB_arredondado, limite_da_copropiedad}` sem áudio, sem espectro. Finalidade: "measure noise level for silence zone detection". O campo `zona` reflete geofence interno + beacon BLE; categoria: App info and performance → "Diagnostics" (dados de sensor) + "Approximate location" (coleta de geofence). Níveis: opcional, processado de forma efêmera. Cite: Google Play Console Help ("Data Safety section").
  - **Consentimento es-CO (rascunho, aguarda asesor):** "Autorizo el app a acceder al micrófono para medir el nivel de ruido ambiente e identificar zonas de silencio. El app no almacena audio ni graba conversaciones. Puedo revocar en cualquier momento en la configuración del iPhone."
- **Evento enviado:** somente `{zona, minuto_bucket, nível_dB_arredondado, limite_da_copropiedad}`. Sem áudio, sem espectro, sem timestamp por amostra, sem identificador persistente de dispositivo (token rotacionado por janela, sem vínculo com a unidade).
- **Triangulação:** o servidor só gera zona provável quando há ≥ N dispositivos independentes (proposta: N = 3) na mesma janela e zona. Peso por zona e, quando houver, por sinal BLE de beacon de área comum. **Limite técnico:** o nível medido indica onde o ruído é ouvido, não de onde vem. Sem RSSI confiável dentro de prédio, a triangulação é estimativa grosseira por zona.
- **Heat map:** contagens por zona e hora passam por ruído diferencial (Laplace, sensibilidade 1 por dispositivo e janela), com orçamento de privacidade por dia (ε proposto = 1, `[validar com CTO]`) e piso de k (proposta: 5) antes de publicar.
- **Horário de silêncio:** limites configuráveis por copropiedad, por faixa horária, alinhados ao reglamento e à norma de ruído aplicável (`[PENDENTE-ASESOR]`).
- **Salvaguardas contra abuso:** o mapa nunca aponta uma unidade específica; eventos de uma mesma zona são limitados por taxa; o admin vê só agregados; nenhum evento vira sanção automática (D-M66-7).
- **PQRS com evidência:** só com consentimento do próprio residente que reportou, no momento do reporte, e apenas com o dado dele (nível, hora, zona). Nunca se usa a sentinela de outros residentes para instruir uma PQRS individual sem consentimento deles.
- **Recomendação complementar:** sensores fixos de ruído via MQTT em pontos de maior incidência (piscina, salão social, portaria, parqueadero), que dão cobertura contínua e reduzem o viés do celular (fase 3).

---

## 5. Atores e permissões

| Ação | Residente | Admin PH | Consejo | Administradora (mandato) | Plataforma |
| --- | --- | --- | --- | --- | --- |
| Ativar ou revogar sensor próprio | ✔ | ✖ | ✖ | ✖ | ✖ |
| Iniciar medição de ruído ou sentinela | ✔ | ✖ | ✖ | ✖ | ✖ |
| Configurar limites de ruído e horário de silêncio | ✖ | ✔ | ✔ (aprovação) | ✖ | ✖ |
| Ver próprios dados brutos (últimas 24 h) | ✔ | ✖ | ✖ | ✖ | ✖ |
| Ver agregados por zona (k ≥ mínimo) | ✔ (zona própria) | ✔ | ✔ | ✔ (agregado) | ✖ |
| Ver amostras ou contagem individual | ✖ | ✖ | ✖ | ✖ | ✖ |
| Configurar zonas e k | ✖ | ✔ | ✖ | ✖ | ✖ |
| Usar em PQRS como anexo | ✔ (sujeito) | ✔ | ✔ | ✖ | ✖ |

Plataforma (operação) não vê telemetria de tenant. Nenhum papel de tenant pode ver dados de outro tenant.

---

## 6. Modelo de dados (planejado)

Princípio: **a tabela de amostras crus não existe no servidor**. O servidor recebe lotes já agregados no aparelho.

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `sensor_consents` | id, user_id, coproperty_id, sensor_key, granted_at, revoked_at, notice_version | sim | sim | Append-only. Revogação gera registro, não apaga. |
| `telemetry_zones` | id, coproperty_id, zone_key, kind (`comun`, `torre`, `piso`), geom ou lista de beacon IDs | sim | não | Definida pelo admin. Zona é a menor unidade publicada. |
| `telemetry_buckets` | id, coproperty_id, zone_id, sensor_key, bucket_start (5 min), n_samples, avg, p95, device_token_hash_count | sim | não direta | Particionada por dia. Índice `(coproperty_id, zone_id, bucket_start)`. |
| `telemetry_rollups` | coproperty_id, zone_id, sensor_key, day, hour, n_samples, n_devices, avg, p95 | sim | não | Publicado somente se `n_devices >= k`. |
| `fixed_sensor_readings` (fase 3) | coproperty_id, sensor_id, ts, metric, value | sim | não | Vem do MQTT (M12). |

Índices e particionamento: `telemetry_buckets` por intervalo de dia; `telemetry_rollups` mensal para histórico.

Armazenamento: decisão de série temporal (P3). Recomendação inicial: **Postgres com particionamento nativo por dia** e rollups, sem novo serviço. Reavaliar TimescaleDB quando o volume passar do limite da seção 10 (limite pendente, dono ARQ).

RLS: todas as tabelas com `coproperty_id` com `FORCE ROW LEVEL SECURITY` (padrão do G-TENANT). Teste cross-tenant obrigatório (ver seção 10).


### 6.1 Eventos de sentinela e limites

| Tabela | Colunas-chave | Tenant | PII | Observações |
| --- | --- | --- | --- | --- |
| `noise_thresholds` | coproperty_id, zone_id, quiet_hours, limit_db, version, approved_by | sim | não | Configurável; versionada; aprovação do consejo. |
| `noise_events` | coproperty_id, zone_id, minute_bucket, level_db_rounded, device_token (rotacionado), received_at | sim | não direta | Retenção curta (7 dias) e só para triangulação; sem vínculo com unidade. |
| `noise_heatmap_cells` | coproperty_id, zone_id, hour, n_devices, noisy_count (com DP), epsilon_day | sim | não | Única tabela publicada; só lê o que passou pelo piso k. |

Dado bruto de evento (`noise_events`) é acessível só pelo job de triangulação, nunca por API de leitura.

---

## 7. API e ingestão (planejada)

| Método | Caminho | Papel | Resposta / erros |
| --- | --- | --- | --- |
| POST | `/v1/telemetry/batches` | residente (device autenticado) | 202 com `accepted`, `rejected`; 400 se o lote tiver campos de amostra crua; 403 sem consentimento ativo do sensor; 413 acima do limite; 429 por dispositivo |
| POST | `/v1/telemetry/consents` | residente | 201; revogação com `DELETE` |
| GET | `/v1/telemetry/zones/:zone_id/rollups?from=&to=` | admin, consejo, residente (zona própria) | 200; `n_devices` abaixo de k vira 204 sem valor |
| POST | `/v1/telemetry/requests/pqrs` | residente | 201; vincula medição a PQRS (M5) |
| POST | `/v1/telemetry/noise/events` | residente (sentinela ativa) | 202; 429 por dispositivo e por zona; 400 se houver campo de áudio ou timestamp por amostra |
| PUT | `/v1/telemetry/noise/thresholds` | admin (aprovação do consejo) | 200 com versão; 403 para outros papéis |
| GET | `/v1/telemetry/noise/heatmap?zone=&day=` | admin, consejo | 200 com células publicadas; células abaixo de k omitidas |

Regras de ingestão:
- O aparelho envia só buckets. Qualquer campo que pareça amostra crua (lista de valores de áudio, timestamp por amostra) gera 400.
- O `coproperty_id` vem do vínculo do usuário no servidor. O cliente não envia tenant como fonte de verdade.
- Idempotência por `(device_id, bucket_start, sensor_key)`.
- Fila local no aparelho com limite de tamanho e envio em lotes com backoff. Sem envio fora de Wi-Fi ou sem consentimento explícito de dados móveis.

Barramento: eventos de agregado publicados por tenant (NATS por organização, decisão do fork openbot), nunca entre tenants.

Sensores fixos (fase 3): MQTT com ACL por `coproperty_id` (ADR-004), TLS e autenticação por agente. Sem `allow_anonymous`.

---

## 8. Requisitos não funcionais

- **Bateria e dados:** coleta sob demanda ou com janela curta. Meta: impacto menor que 1% de bateria por dia com todos os sensores ativos, `[medir na fase 1]`.
- **Privacidade por projeto (privacy by design):** dado bruto fica no aparelho por no máximo 24 h, depois é descartado. Revogação apaga o buffer local no próximo ciclo.
- **Anonimização:** publicação somente com `n_devices >= k` (proposta: k = 5 por zona e hora) e `n_samples >= m` (proposta: m = 30). Abaixo disso, a API responde 204 sem valor. Os valores de k e m são decisão `D-n` do asesor e do CTO.
- **Retenção:** buckets de 5 min por 90 dias; rollups diários por 2 anos; sem histórico por dispositivo além disso. Prazos `[PENDENTE-ASESOR]`.
- **Desempenho:** ingestão de 10 mil dispositivos ativos com lotes de 5 min, p95 abaixo de 300 ms para 202, `[validar em staging]`.
- **Acessibilidade e tema:** dark, light e system obrigatórios. Painéis em shadcn dashboard-01.
- **Idiomas:** UI e textos ao usuário em es-CO; código em inglês.
- **Observabilidade:** métricas de taxa de rejeição, de k abaixo do mínimo e de revogações, sem valores de sensor em log.

---

## 9. Estado real no repo

- Nenhum código de telemetria, de app de residentes nem de sensor no repo.
- Já existe: M12 (spec-only, MQTT e ACL planejados), M4 (parcial, app e geolocalização de entrega não existem como app), G-MOBILE-STORE (`abierto`).
- Existe no repo a base de auth (Better Auth) e de RLS (ADR-001), a ser reutilizada.

---

## 10. Testes (planejados)

- Teste cross-tenant: um usuário de tenant A não lê rollups, buckets ou consentimentos de tenant B em nenhuma rota. Obrigatório para cada endpoint novo.
- Teste de contrato: lote com campo de amostra crua retorna 400.
- Teste de anonimização: rollup com `n_devices < k` não é retornado.
- Teste de consentimento: sem consentimento ativo, 403; após revogação, ingestão para o sensor é rejeitada.
- Teste de retenção: job remove buckets além de 90 dias e rollups além de 2 anos.
- Teste de bateria e de dados em dispositivo real (fase 1), com registro no gate.
- Scanners: CodeQL e Semgrep com regra para `Audio` e `Microphone` sem permissão explícita de consentimento.

---

## 11. Debate e decisões

Debate de 15 papéis: **não realizado**. Pendente antes de `pronto`.

Decisões tomadas pelo coordenador como CEO delegado (revogáveis por Julio):

| ID | Decisão | Motivo |
| --- | --- | --- |
| D-M66-1 | Nenhum áudio bruto em nenhuma fase. Só nível em dB calculado no aparelho. | Minimização e risco de gravação de conversas. |
| D-M66-2 | **Revisado em 2026-12-10 por pedido de Julio.** Sentinela de ruído existe como opt-in: no Android, foreground service iniciado pelo residente com notificação persistente; no iOS, só sessão em foreground, sem promessa de background. Nunca passiva e sem áudio. | Pedido de Julio; limites de plataforma (seção 3). Revogável por Julio. |
| D-M66-3 | Sem trilha de posição individual. Presença só como zona (dentro ou fora) e contagem agregada. | Minimização e risco de perfilagem. |
| D-M66-4 | Temperatura ambiente sai do escopo de celular. Vem de sensor fixo (fase 3). | Sensor opcional e bateria como proxy fraco. |
| D-M66-5 | Vibração de elevador e bomba vem de sensor fixo MQTT, não de celular. | Celular no bolso não mede o equipamento. |
| D-M66-6 | Sinal de celular é sempre tendência, nunca fato; painel mostra cobertura de amostras. | Viés de amostragem. |
| D-M66-7 | Sem uso de sinal para decisão individual (sanção, acesso, cobrança, score). | Coerente com M25 e M58; risco jurídico. |
| D-M66-8 | Consentimento por sensor, default desligado, sem condicionar o uso do app ao consentimento de sensor. | Lei 1581/2012, arts. 5 a 7 (ver seção 13). |
| D-M66-9 | Dados brutos ficam no aparelho por no máximo 24 h; servidor recebe só agregados. | Minimização. |
| D-M66-10 | Publicação somente com k e m mínimos (propostas 5 e 30). | Anonimização. Valores a validar. |
| D-M66-11 | Postgres particionado antes de nova infra de série temporal. | Não adicionar serviço sem necessidade comprovada. |
| D-M66-12 | Sismo fora do celular; usar feed externo. | Confiabilidade. |
| D-M66-13 | Fases: 0 validação; 1 ruído por PQRS; 2 cobertura; 3 sensores fixos; 4 BLE de presença. | Valor com menor risco primeiro. |
| D-M66-14 | Sentinela e triangulação exigem ≥ N = 3 dispositivos independentes por zona e janela antes de qualquer saída. | Evitar que um único aparelho defina um mapa. Revogável. |
| D-M66-15 | Heat map com ruído diferencial (Laplace, ε = 1 por dia, `[validar]`) e piso de k = 5 antes de publicar. | Anonimato verificável. Valores a validar com CTO e asesor. |
| D-M66-16 | Evento enviado sem áudio, sem timestamp por amostra e com token rotacionado por janela. | Minimização e impossibilidade de reconstruir trajetória. |
| D-M66-17 | Triangulação entrega zona provável, nunca unidade nem pessoa; sempre rotulada como hipótese para inspeção. | Evitar perfilagem e acusação indevida. |
| D-M66-18 | Limites e horário de silêncio são configuráveis por copropiedad, com aprovação do consejo. | Reglamento e norma de ruído variam por condomínio. |
| D-M66-19 | PQRS só com consentimento do residente que reporta, e só com o dado dele. | Não usar dado de terceiros sem base. |
| D-M66-20 | Sensores fixos de ruído via MQTT nos pontos de maior incidência, como complemento contínuo ao celular. | Cobertura confiável; viés do celular. |
| D-M66-21 | Sensores fixos em elevadores (vibração, ruído agregado, temperatura da casa de máquinas, paradas agregadas) entram no roadmap como fase futura, após a fase 3. Aprovado por Julio em 2026-12-10. | Maior confiabilidade para manutenção; sem identificação de usuários. Revogável por Julio. |
| D-M66-22 | Veredito sobre iOS em background (2026-12-10, pedido de Julio): módulo Swift nativo entra com Modo A (sessão em foreground). Modo B (background com modo `audio`) fica bloqueado até parecer de viabilidade da App Review, porque a finalidade não é áudio tocado e a Guideline 2.5.4 limita background a finalidades listadas. Revisão quando houver parecer. | Viabilidade técnica existe no SDK, mas risco de rejeição alto e sem precedente documentado. Revogável por Julio. |

---

## 12. Perguntas abertas

- **P1 (técnica):** confirmar com a documentação atual o uso de BLE em background no iOS e no Android, e os limites de scan de Wi-Fi. Responsável: CTO, antes da fase 2.
- **P2 (técnica):** limite de geofences por app no Android com Play Services e precisão de zona em prédio denso. Responsável: CTO, na fase 0.
- **P3 (técnica):** decisão de série temporal (Postgres particionado ou TimescaleDB), com limiar de volume. Responsável: CTO, na fase 2.
- **P4 (jurídica):** base legal para presença por zona e natureza de dado de localização dentro do condomínio. `[PENDENTE-ASESOR]`.
- **P5 (jurídica):** uso de áreas comuns para sensores fixos exige decisão da assembleia ou do consejo, conforme o reglamento de propiedad horizontal (Ley 675 de 2001). `[PENDENTE-ASESOR]`.
- **P6 (produto):** o consejo quer agregado por zona ou por torre. Responsável: CPO, na fase 0.
- **P7 (técnica):** o App Review aceita modo `audio` em background para monitoramento de ruído? Provavelmente não; confirmar antes de prometer algo no iOS. Responsável: CTO, fase 0.
- **P8 (técnica):** precisão real de zona por RSSI dentro do prédio, medida em piloto. Responsável: CTO, fase 1b.
- **P9 (jurídica):** limite de ruído aplicável (Resolución 0627 de 2006 do MADS e Código de Policía, Lei 1801/2016) e papel do reglamento da copropiedad na fiscalização. `[PENDENTE-ASESOR]`.

---

## 13. Riscos e dependências

- **Viés de amostragem:** quem tem app e está em casa mede mais. Mitigação: mostrar cobertura e não generalizar (D-M66-6).
- **Risco reputacional:** residentes percebem vigilância. Mitigação: opt-in, indicador de ativo na tela, revogação simples, texto claro.
- **Risco jurídico:** Lei 1581/2012 (consentimento, sensível, transferência internacional se a nuvem estiver fora da Colômbia). `[RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]` para o enquadramento geral.

Base legal verificada em fontes oficiais (Función Pública e Cancillería, 2026-12-10), para revisão do asesor:
- Lei 1581/2012, art. 4: tratamento sem autorização do titular não é permitido, salvo exceções legais.
- Art. 5: a autorização deve ser solicitada no momento da coleta, com aviso dos dados e das finalidades.
- Art. 6: dado sensível só com exceções legais; o titular não é obrigado a autorizar; nenhuma atividade pode ser condicionada ao fornecimento de dado sensível.
- Art. 7: autorização por escrito, oral ou conduta inequívoca; silêncio nunca é conduta inequívoca.
- Art. 8: o responsável deve guardar prova da autorização.
- Art. 14 e 15: aviso de privacidade com conteúdo mínimo.
- Arts. 26 e 27: responsabilidade demonstrada perante a SIC; medidas proporcionais ao risco.
- Decreto 1377/2013 regulamenta essas regras (texto verificado na Cancillería). Enquadramento de presença por zona como dado sensível ou equiparado: `[PENDENTE-ASESOR]`.
- **Risco de loja:** App Store e Google Play rejeitam coleta passiva. Mitigação: nenhuma coleta passiva (D-M66-2).
- **Vigilância entre vizinhos:** o mapa pode virar ferramenta para denunciar alguém. Mitigação: sem unidade, sem pessoa, com piso de k, com limite de taxa e com proibição de uso individual (D-M66-17).
- **Falsos positivos:** obra, festa e tráfego são medidos igual. Mitigação: horário de silêncio, rótulo de hipótese e revisão humana.
- **Viés de amostragem agravado pela sentinela:** quem fica em casa mede mais e quem está fora não contribui. Mitigação: exibir contagem de dispositivos e cobertura por zona.
- **Dependência:** app de residentes (M4, G-MOBILE-STORE), G-TENANT, M12 para fase 3.

---

## 14. Fora de escopo

- Reconhecimento facial, voz ou qualquer biometria (G-DPA-BIO).
- Vigilância individual e rastreamento dentro do edifício.
- Score de residente a partir de sensores (M58 exclui).
- Gravação de áudio ou vídeo.
- Substituição de medição oficial de ruído (autoridade ambiental e policial).
- Hardware próprio de sensor (fica para decisão de compra na fase 3).

---

## 15. Backlog (proposto)

**Fase 0 (sem código, 2 a 3 semanas):** validar com 3 consejos e 1 administradora; parecer do asesor sobre base legal, aviso e retenção; ADR de privacidade para telemetria; responder P1 a P6.

**Fase 1 (ruído por PQRS):** consentimento por sensor; medição de 10 a 30 s iniciada pelo residente; anexo na PQRS; testes de contrato e anonimização; medição de bateria.

**Fase 1b (sentinela e mapa de calor, só Android no início):** foreground service com notificação; eventos de limite; triangulação com N = 3; ruído diferencial; piso de k; horário de silêncio por copropiedad; piloto com 1 condomínio e validação de precisão (P8).

**Fase 2 (cobertura e mapa de ruído agregado):** teste de rede sob demanda; rollups com k e m; painel dashboard-01 com cobertura de amostras; decisão P3.

**Fase 3 (sensores fixos via MQTT):** piloto em um condomínio com sensores de luz, temperatura, umidade, vibração de bomba e elevador; depende de M12 e G-MQTT-DISPOSITIVOS.

**Fase 4 (BLE de presença agregada):** beacons de área comum; contagem por hora; sem identidade.

**Fase futura (sensores fixos em elevadores, via MQTT):** Julio aprovou em 2026-12-10 incluir sensores nos elevadores no roadmap, como evolução da fase 3. Escopo proposto, a validar com M11 e com a empresa de mantenimiento:
- Vibração e aceleração da cabina e da casa de máquinas, para detectar anomalias de operação e desgaste antes da falha.
- Ruído dentro da cabina, só como nível em dB agregado por viagem ou por hora, sem áudio e sem captura de conversa.
- Temperatura e umidade da casa de máquinas, para prever superaquecimento.
- Estado de porta e paradas por andar, em contagem agregada, sem identificação de quem usa o elevador.
- Sismo: a cabina pode servir de sensor de vibração correlacionado com o feed do SGC, sem substituir o alerta oficial.
- Restrições: sensor dentro de cabina exige aprovação técnica de segurança e do fabricante do elevador (NTC e reglamentos de ascensores `[verificar]`), sem interferência com o controlador. Instalação só por técnico habilitado, com decisão de assembleia para áreas comuns (P5).
- Privacidade: mesma regra de D-M66-16 e D-M66-17. Nenhum dado identifica pessoa nem viagem individual. Retenção de agregados conforme seção 8.

Recomendação: começar a fase 3 em paralelo à fase 1. Sensor fixo é o que entrega dados confiáveis; o celular entrega evidência e cobertura.

Estado: `documentado`. Não entra em desenvolvimento por agentes até o debate de 15 papéis e o parecer do asesor.

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente sensor | conjunto mais seguro sem vigilância | opt-in por sensor, revogar, mapa de calor anonimizado por zona | consentimento informado; sem sensor sem G-DPA-SENSORES | próprio consentimento e agregado | ligar/desligar sensor | cota (D20) | SAC/habeas data |
| Residente vizinho (não sensor) | não ser identificado por sinal alheio | anonimização por zona, minimização | — | agregado | — | cota (D20) | PQRS/SAC |
| Admin_ph/consejo | evidência de ruído/vibração/inundação | agregado e evento sentinela | uso em PQRS só com base legal (G-LEGAL-PQRS) | agregado por zona | política com consejo | — | apontar uso indevido |
| Plataforma (GestiaPH) | sinal útil sem dado bruto | — | retenção curta, precisão/frequência mínimas, loja de app (G-MOBILE-STORE) | métricas anonimizadas | — | custo da operação | — |

### Aceite e testes numerados

US-M66-1 residente ativa sentinela de ruído opt-in. **Aceite:** sem consentimento por sensor nenhum dado sai do celular; agregado nunca identifica unidade; revogar para a coleta na hora.

- T-M66-1 sem opt-in, zero ingestão (defeito: coleta por padrão).
- T-M66-2 cross-tenant: sinal de um conjunto não aparece em outro (RLS).
- T-M66-3 anonimização: zona com poucos sensores suprime o agregado.
- T-M66-4 retenção: dado bruto expira no prazo da política.
- T-M66-5 seed es-CO: evento sentinela demo anonimizado, sem geolocalização real.
