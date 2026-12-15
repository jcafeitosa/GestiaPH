---
modulo: M70
estado: parcial
completude: 60
dono: ARQ
prioridade: P2
---

# M70 Gestión de Wi-Fi en áreas comunes (MikroTik y UniFi): especificação técnica (proposta)

> **Estado auditado (2026-12-12):** `parcial` · 60% · P2 · dono ARQ — [índice único de módulos](../../modulos/README.md). Credencial hash, guest diário, NAS cifrado, RADIUS authorize, FreeRADIUS no compose; sem admin UI nem equipamento real evidenciado. Onde o status/§9 abaixo divergir desta linha, vale a auditoria; o texto original fica como registro até a próxima revisão da spec.
> **Estado honesto:** código mergeado sem debate/`pronto`; continua proposta até o debate.

Estado de preparação: `documentado` (proposta). Não é `pronto` até o debate de 15 papéis (seção 11) e as decisões `D-n` marcadas abaixo.
Estado de evidência: `spec-only`. A fatia 1 (seção 13) implementa só o núcleo de credenciais RADIUS, o serviço de senha diária de convidado e o endpoint de widget da portaria.
Estende: M29 (publicidade, para anúncios no portal cativo e no splash, ver seção 15), M67 (nós espaciais, para SSIDs por área), M4 (paquetería, para o portal do visitante), M65 (intercom, para o fluxo de visitantes), M25 (convivencia, para limites de uso), M26 (seguros, para o rol de consumo), M14 (dashboards, para métricas), M3 (control de acceso, para o registro de visitantes).
Decisões de origem: pedido de Julio Cezar (2026-12-10), via coordenador como CEO delegado. **Todas as decisões deste documento são revogáveis por Julio.**
Gates novos propostos: **G-WIFI-RADIUS** (armazenamento de credenciais e RADIUS, ver seção 4), **G-WIFI-CONVIDADO** (senha compartilhada e rotação, ver seção 5), **G-WIFI-LOGS** (registros de MAC e IP, ver seção 9).
Gates existentes que bloqueiam: G-TENANT, G-MQTT-DISPOSITIVOS (quando houver telemetria por MQTT), G-DPA-SENSORES (dados de dispositivos). Para a parte de publicidade (seção 15): **G-ADS** e **G-MARKETPLACE** (bloqueados em `abierto` no crítico consolidado), além de M29 (`bloqueado`).

ID: M70. É o próximo ID livre no catálogo em 2026-12-10 (M69 é o último atribuído).

---

## 1. Escopo

O módulo gerencia a rede Wi-Fi das áreas comuns de uma copropiedad: piscina, salão social, gimnasio, zonas de coworking e portería. Cada copropiedad tem a sua configuração, e nenhum dado cruza entre copropiedades (`coproperty_id` em toda tabela, RLS como no resto do produto).

Entra (proposta):
- **Integração com MikroTik RouterOS** via API REST (RouterOS 7.x) ou API binária, com Hotspot e autenticação por RADIUS (User Manager opcional).
- **Integração com Ubiquiti UniFi** via controller API, com portal de hotspot externo ou autenticação RADIUS.
- **Login de residentes**: o residente cria no app de residentes o seu próprio usuário e senha de hotspot. A senha é guardada com hash, nunca em texto puro.
- **Botão Convidado/Visitante** no portal cativo. Entra com o usuário `gest` e uma senha diária, mostrada na tela da portaria (seção 5).
- **Configuração administrativa**: SSIDs por área (nós de M67), horários, perfis de largura de banda, limite de dispositivos por unidade.
- **Métricas e alertas** de uso, com regras de privacidade para MAC e IP (seção 9).
- **Wi-Fi de evento vinculado a reservas** (seção 16): quem reserva um salón, churrasquera ou outra área recebe login e senha temporários para os convidados, com limite de dispositivos igual à ocupação máxima da área.
- **Publicidade no portal cativo** (M29): slots na tela de login e no splash pós-login, com segmentação por copropiedad, área e horário, opt-out do consejo e teto que nunca bloqueia o acesso (seção 15).

Não entra:
- Gestão de equipamentos físicos (instalação, firmware, VLAN, cabeamento). Só a conexão de controle com o equipamento já instalado.
- Filtragem de conteúdo, DPI ou inspeção de tráfego do residente. A plataforma não lê o conteúdo de navegação.
- Venda de planos de internet a terceiros. Isso é M29 (Capa C) e exige G-ADS.
- Publicidade no portal cativo só entra com M29 liberado (seção 15). Sem G-ADS, o portal sai sem anúncios.
- Cobrança automática de consumo de Wi-Fi. Pode ser ligada a M8 em fase posterior, por decisão própria.

Público: P-RES (residente, proprietário e arrendatário, para as próprias credenciais), P-PRV (portería, para a senha diária de convidado), P-ADM (administração, para configuração e métricas), P-CON (consejo, para métricas agregadas sem MAC). P-ADM-EXT só vê agregados.

Jurisdição: `CO`. Limites de retenção e de consentimento entram como dado (`jurisdiction_rule`), nunca como constante no código.

---

## 2. Atores e ecossistemas

Cada ator tem o seu ecossistema. Os nomes são iguais em alguns casos, mas não compartilham dados:

| Ator | Vê | Não vê |
| --- | --- | --- |
| Residente | Suas próprias credenciais, estado de conexão da sua unidade | Credenciais de outros residentes, MAC ou IP de terceiros |
| Portería | Senha diária de convidado da sua copropiedad, estado do equipamento | Logs de residentes, credenciais |
| Administrador PH | Configuração, métricas, histórico de alertas | Senhas em texto puro (nunca existem) |
| Consejo | Métricas agregadas por área | MAC e IP |
| Administradora (P-ADM-EXT) | Agregados por copropiedad delegada | Credenciais e logs de MAC |

---

## 3. Arquitetura

Três peças, todas por copropiedad:

1. **Serviço de credenciais RADIUS** (`apps/api/src/modules/wifi`): guarda as credenciais e responde às consultas do RADIUS. Em produção o daemon é FreeRADIUS em container (`radius`), com módulo `rlm_sql` ou `rlm_rest` lendo da plataforma. Não há lógica de senha no equipamento.
2. **Adaptadores de equipamento**: `mikrotik` (RouterOS API) e `unifi` (controller API). Cada adaptador aplica a configuração de SSID, perfil e limites no equipamento. O adaptador é o único código que fala com o hardware.
3. **Portal de convidado**: página servida pela plataforma (es-CO) que o equipamento redireciona no primeiro acesso. Valida `gest` e a senha do dia com o serviço da seção 5.

Fluxo do residente:
1. O residente cria usuário e senha no app. A API grava `wifi_credential` com hash (`bcrypt`, `$2b$`).
2. O FreeRADIUS consulta a credencial no `Access-Request` (PAP). O hash é verificado pelo daemon.
3. Em caso de sucesso, o `Access-Accept` traz `Session-Timeout`, `Mikrotik-Rate-Limit` ou `Ubnt-*` conforme o perfil.

Fluxo do convidado: ver seção 5.

Decisões técnicas:
- **PAP sobre RADIUS com hash bcrypt.** FreeRADIUS aceita `Crypt-Password` em `$2y$`/`$2b$`, e o MikroTik Hotspot usa PAP por padrão. Consequência: o hash é o segredo validado, nunca a senha em claro. **Limite**: clientes que exigem CHAP ou MS-CHAPv2 precisam de `NT-Password`, que é uma senha reversível fraca. Não usamos NT-Password. Se um modelo UniFi só aceitar CHAP, a credencial dele fica fora do RADIUS e usa o portal externo.
- **Um RADIUS central por plataforma, com isolamento por `NAS-Identifier`.** Cada equipamento tem um `nas_device` com segredo compartilhado (`Message-Authenticator` obrigatório). O daemon só responde por NAS cadastrado, e cada NAS pertence a uma copropiedad.
- **Sem senha de rede em logs de aplicação.** Logs redigem `User-Password` e não registram o hash.

[D-1] Hospedagem do FreeRADIUS: decidido (CEO, 2026-12-10): container gerenciado pela plataforma, multi-tenant por NAS e realm. Revogável por Julio.

---

## 4. Credenciais do residente

### 4.1 Regras

- Um residente pode ter **até 3 credenciais** ativas (um telefone, um notebook, um tablet). O limite vem de `device_limit_per_unit` (seção 7) e pode ser menor, nunca maior sem decisão.
- Usuário: 3 a 32 caracteres, `[a-z0-9._-]`, único dentro da copropiedad. Prefixo automático com a unidade (`apt-101-`) para evitar colisão entre copropiedades.
- Senha: 12 a 128 caracteres, sem espaços nas bordas. Sem requisito de caracteres especiais. A força é checada por tamanho e lista de senhas comuns.
- Senha **nunca** é gravada em texto puro. Só o hash bcrypt (`cost` 12) e o `hash_version`.
- Rotação: o residente pode trocar a senha a qualquer momento. Troca revoga sessões ativas do usuário no equipamento (CoA `Disconnect-Request` via RADIUS).
- Revogação: quando o residente deixa a unidade (M1, fim de vínculo), as credenciais dele são desativadas no mesmo evento de domínio.

### 4.2 Endpoints (fatia 1)

- `GET /v1/wifi/credentials`: lista as credenciais do próprio residente (usuário, estado, última troca). Sem senha.
- `POST /v1/wifi/credentials`: cria. Corpo `{ username, password }`. Resposta sem senha.
- `PUT /v1/wifi/credentials/:id/password`: troca a senha.
- `DELETE /v1/wifi/credentials/:id`: revoga (soft delete, mantém registro para auditoria).

---

## 5. Convidado/Visitante (usuário `gest`)

### 5.1 Fluxo

1. O visitante conecta no SSID de convidado e abre o portal cativo.
2. O portal mostra **Residente** (login com usuário e senha próprios) e **Convidado/Visitante**.
3. Ao tocar **Convidado/Visitante**, o portal preenche o usuário `gest` e pede a senha do dia.
4. A senha do dia está escrita na tela da portaria. O visitante a digita.
5. O RADIUS valida `gest` contra a senha vigente da copropiedad e aplica o perfil de convidado.

### 5.2 Senha diária determinística

- A senha é derivada, não sorteada: `HMAC-SHA256(key_copropiedad, "gest|" + data_local)`, codificada em base32 sem caracteres ambíguos, com 12 caracteres (~59 bits; RF-180 #452, antes 8). `data_local` é a data do fuso horário da copropiedad (`coproperty.time_zone`, padrão `America/Bogota`).
- `key_copropiedad` é um segredo por copropiedad, derivado de uma chave mestra do servidor (`WIFI_GUEST_MASTER_KEY`, mínimo de 32 caracteres, validada no boot quando presente) e do `coproperty_id`. Nunca sai do servidor. A derivação é **versionada** (`WIFI_GUEST_MASTER_KEY_VERSION`, domínio `copropiedad|<id>|v<N>`; versão 0 reproduz o formato legado pré-versionamento): na rotação, a chave anterior fica em `WIFI_GUEST_MASTER_KEY_PREVIOUS` (+ `_VERSION`) e continua verificando no RADIUS até ser removida, sem derrubar a senha vigente no meio do dia.
- **Rotação à meia-noite local.** A data muda no fuso da copropiedad, não em UTC. A transição é calculada com `Intl.DateTimeFormat` com o fuso da copropiedad, e a senha anterior expira às 00:00 local. Uma janela de tolerância de 5 minutos aceita a senha anterior para quem já a digitou.
- Determinística: a mesma data produz a mesma senha, então a portaria e o RADIUS chegam ao mesmo valor sem estado compartilhado. Isso dá resiliência se a portaria cair.
- Ao trocar a chave mestra, a senha muda para todas as copropiedades no próximo dia. Troca de chave segue procedimento de rotação de segredo (ADR a criar).

### 5.3 Limites do convidado

- **Largura de banda**: perfil `guest` com teto de download e upload (padrão 5 Mbps / 2 Mbps). Configurável por copropiedad, sem exceder o máximo de 20 Mbps definido pela plataforma.
- **Tempo**: `Session-Timeout` de 2 horas por sessão, com teto de 8 horas por dia para a mesma senha por MAC. Ambos configuráveis.
- **Sessões simultâneas**: no máximo 2 por senha. Acima disso, o RADIUS recusa.
- **Isolamento**: o SSID de convidado tem *client isolation* ligado e não alcança a rede interna da copropiedad.

### 5.4 Fraqueza da senha compartilhada

Uma senha compartilhada é um segredo de grupo. Quem a fotografa, repassa ou lê no painel de portaria obtém acesso ao SSID de convidado. Os controles acima limitam o dano (tempo, banda, sessões, isolamento), mas não eliminam o risco. Três mitigações:

- **Rotação diária** limita a validade de qualquer senha vazada a um dia.
- **Auditoria por MAC** (com as regras de seção 9) permite bloquear um dispositivo abusivo sem trocar a senha de todos.
- **Vouchers individuais** (seção 5.5) são o caminho para um visitante com identidade conhecida.

Decisão de produto: a senha compartilhada fica como padrão de baixo atrito. Pode ser desligada por copropiedad. [D-2] Decidido (CEO, 2026-12-10): senha diária compartilhada com vouchers como upgrade opcional. Revogável por Julio.

### 5.5 Upgrade: vouchers individuais por visitante

- Opcional por copropiedad. Ativa-se com o registro de visitante (M3 e M65).
- Cada visitante registrado gera um voucher de uso único, com validade de até 24 horas e limite de tempo e banda do perfil de convidado.
- O voucher é ligado ao registro do visitante (`visitor_id`) e é revogado quando o visitante sai ou expira.
- Vouchers não substituem `gest`: convivem. A portaria escolhe se mostra a senha diária ou emite voucher.

---

## 6. Perfis de largura de banda e limites

| Perfil | Quem usa | Download padrão | Upload padrão | Tempo por sessão | Sessões simultâneas |
| --- | --- | --- | --- | --- | --- |
| `residente` | Residentes | 50 Mbps | 25 Mbps | sem limite | 3 por credencial |
| `convidado` | `gest` e vouchers | 5 Mbps | 2 Mbps | 2 h | 2 por senha |
| `area_servicio` | Equipamentos de administração | 20 Mbps | 10 Mbps | sem limite | 1 |

Limites máximos da plataforma: o administrador configura dentro dos máximos. Um perfil nunca supera o teto do plano contratado pela copropiedad.

---

## 7. Configuração administrativa

- **SSIDs por área (M67)**: cada nó espacial (`space_node`) pode ter um SSID. Ex.: `Copropiedad-Piscina`, `Copropiedad-Salón`. O SSID de residentes e o de convidado são distintos por copropiedad.
- **Horários**: janela em que o SSID de área fica ativo (ex.: piscina 06:00 a 22:00). Fora da janela, o adaptador desativa o SSID ou retira a autorização.
- **Perfis de banda**: tabela da seção 6, editável dentro dos máximos.
- **Limite de dispositivos por unidade**: padrão 3 credenciais por unidade (residentes). Editável pela administração.
- **Equipamentos**: cada `nas_device` tem marca (`mikrotik` | `unifi`), modelo, `NAS-Identifier`, segredo RADIUS (guardado cifrado), endereço de gerenciamento e estado de saúde.

---

## 8. Métricas e alertas

Métricas, por área e por copropiedad:
- Sessões abertas, pico simultâneo, horas de uso, volume de dados agregado.
- Falhas de autenticação por hora (sinal de ataque ou senha errada em massa).
- Estado do equipamento (online, latência de gerenciamento).

Alertas (configuráveis, com canal de M6):
- Pico de falhas de autenticação acima do limite.
- Equipamento offline por mais de 5 minutos.
- Consumo de convidado acima de 80% do limite diário.
- Tentativa de uso fora da janela de horário.

Métricas exibidas ao consejo são só agregados, sem MAC nem IP.

---

## 9. Privacidade: MAC, IP e Ley 1581

- **Base jurídica**: os registros de MAC e IP são dado pessoal (Ley 1581 de 2012). A finalidade é segurança e gestão de capacidade da rede. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Fonte oficial consultada: texto da Ley 1581 e decretos reglamentarios (Decreto 1377 de 2013). Revisão jurídica de Julio pendente.
- **Retenção**: registros por MAC e IP ficam 30 dias, depois são agregados ou apagados. Prazo configurável como `jurisdiction_rule`, nunca constante no código. [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]
- **Mascaramento**: o MAC é guardado com hash salgado por copropiedad para consultas de abuso. O MAC em claro só aparece no painel da administração, com registro de quem consultou.
- **Consentimento e aviso**: o portal mostra aviso de tratamento de dados antes do acesso, com link à política de privacidade da copropiedad, em es-CO.
- **Regulação de telecomunicações**: obrigações de conexão e de registro de acesso a redes abertas ao público (CRC) não foram verificadas nesta versão. [verificar] Antes de qualquer lançamento, a regra aplicável precisa de fonte oficial da CRC e marcação [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente].
- **Gate G-WIFI-LOGS** bloqueia a ativação de qualquer registro de MAC sem a regra de retenção configurada.

---

## 10. Modelo de dados (fatia 1, `0047`)

Todas as tabelas com `coproperty_id`, RLS `FORCE` e `tenant_isolation`, como as demais.

- `wifi_credential`: `id`, `coproperty_id`, `user_id`, `unit_id` (opcional), `username` (único por copropiedad), `password_hash`, `hash_version`, `status` (`active` | `revoked`), `created_at`, `rotated_at`, `revoked_at`.
- `wifi_guest_secret`: `coproperty_id`, `key_version`, `created_at`. Guarda só a versão. A chave é derivada, nunca guardada.
- `wifi_nas_device` (fatia 2): equipamentos, com segredo cifrado.

Fatias seguintes: `wifi_profile`, `wifi_ssid`, `wifi_schedule`, `wifi_voucher`, `wifi_session_log` (com retenção da seção 9).

---

## 11. Debate e decisões pendentes

- **Debate de 15 papéis**: não realizado. Pendente antes de `pronto`.
- [D-1] Decidido (CEO, 2026-12-10): FreeRADIUS em container gerenciado pela plataforma, multi-tenant por NAS e realm.
- [D-2] Senha de convidado compartilhada: **decidido (CEO, 2026-12-10)**: mantém a senha diária compartilhada pedida por Julio, com vouchers por visitante como upgrade opcional. Revogável por Julio.
- [D-3] Fornecedor principal: **decidido (CEO, 2026-12-10)**: MikroTik primeiro, UniFi depois. Revogável por Julio.
- [D-4] Cobrança de consumo de Wi-Fi (M8): **decidido (CEO, 2026-12-10)**: fora de escopo nesta fase. Revogável por Julio.
- [PENDENTE-ASESOR → RESOLVIDO-PROVISÓRIO] Ley 1581 (seção 9) e obrigações CRC (`[verificar]`). Revisão jurídica de Julio pendente.

---

## 12. Segurança e isolamento

- Toda tabela tem `coproperty_id` e RLS `FORCE`. Teste cross-tenant obrigatório (padrão do gate G-TENANT).
- Credencial de residente só é lida pelo próprio residente, pela API de RADIUS (com segredo de NAS) e pela auditoria.
- Senha de convidado nunca é persistida. Só é derivada no momento da leitura.
- Segredo de NAS e `WIFI_GUEST_MASTER_KEY` ficam em variável de ambiente ou cofre, nunca em repositório.
- Rate limit no endpoint de autenticação do portal (padrão do módulo de auth).
- Logs de aplicação não contêm senha, hash nem segredo.

---

## 13. Plano de entrega

- **Fatia 0 (esta PR)**: esta especificação, sem código.
- **Fatia 1** (em PR #179): `wifi_credential` (migração `0047`, RLS; teste cross-tenant na fatia 2), hash bcrypt, endpoints de credencial do residente (seção 4.2), serviço de senha diária de convidado (seção 5.2) com teste de rotação à meia-noite em `America/Bogota`, e endpoint `GET /v1/wifi/guest-password` para o widget da portaria (papel `porteria`).
- **Fatia 2**: FreeRADIUS lendo `wifi_credential` (rlm_rest ou rlm_sql), clientes NAS por copropiedad, adaptador MikroTik e configuração de NAS.
- **Fatia 2b (Wi-Fi de evento, seção 16)**: credencial temporária ligada à reserva, revogação automática e cartão do residente no app.
- **Fatia 3**: portal de convidado e adaptador UniFi.
- **Fatia 3b**: portería vê credenciais de evento ativas.
- **Fatia 4**: vouchers, métricas e publicidade (M29, quando liberado).

---

## 14. Critérios de aceite (fatia 1)

- A senha do residente nunca aparece em resposta, log ou banco em texto puro.
- Duas copropiedades com a mesma data produzem senhas de convidado diferentes.
- A senha do dia muda exatamente à meia-noite de `America/Bogota`, testada com relógio injetado.
- A portaria de uma copropiedad não lê a senha de outra (teste cross-tenant).
- Residente não lê credenciais de outro residente.

---

## 15. Publicidade no portal cativo (M29)

Pedido de Julio Cezar (2026-12-10, revogável por ele): usar o hotspot para exibir anúncios do módulo de publicidade (M29). Esta seção é proposta. Depende de M29, que está `bloqueado` (G-ADS, G-MARKETPLACE, G-LEGAL-MKT ampliado, G-TENANT). **Dependência declarada**: sem M29 com campanhas e aprovação escrita, nenhum anúncio é servido. A fatia 1 (seção 13) não inclui publicidade.

### 15.1 Superfícies

- **Login do portal cativo**: um slot de banner abaixo do formulário (residente e convidado). Rótulo `Patrocinio` obrigatório (texto final em es-CO, D-9 de M29).
- **Splash pós-login**: uma tela curta de até 5 segundos, com botão **Continuar** sempre visível. Nunca bloqueia a conexão: a sessão é liberada antes do splash, e o botão só fecha a tela.
- Nenhuma superfície aparece no SSID de convidado sem o aviso de privacidade da seção 9 já visível.

### 15.1.1 Seleção do banner (D-12, implementada)

- Entradas permitidas para escolher o banner: copropiedad, área, horário e tipo de credencial (`residente`, `convidado`, `evento`). Não há campo de MAC, IP, unidade nem perfil na assinatura da função.
- Ordem: (1) comunicado vigente do condomínio, com título e texto, sem rótulo de patrocínio; (2) anúncio do M29, só se o consejo não desligou anúncios e o teto de impressões não foi atingido, sempre com o rótulo `Patrocinado` e o anunciante; (3) nada.
- Endpoint interno `GET /v1/internal/wifi/portal/:coproperty_id/banner`, autenticado como o authorize (x-radius-nas + API key do NAS). Responde sempre 200 com `{ banner: null }` quando não há conteúdo ou quando uma fonte falha, para nunca atrasar nem bloquear o acesso.
- As fontes (comunicados e M29) entram por interfaces. Enquanto M29 e o módulo de comunicados não existem no código, as fontes padrão devolvem vazio e o banner fica desligado.

### 15.2 Segmentação

- Chaves permitidas: copropiedad, área (nó de M67), janela de horário e tipo de credencial (`residente` ou `convidado`). Estas chaves não identificam pessoa.
- **Sem segmentação por dado pessoal.** Nenhuma chave usa MAC, IP, unidade, perfil ou histórico de navegação. Exceção só com consentimento explícito do residente, registrado, e nunca para convidado. [D-5] Decidido (CEO, 2026-12-10): sem segmentação individual. Parecer jurídico pendente.
- Vedações de M29 (RN-5) valem: sem campanha de saúde, religião, menores, visitantes de portaria, nem residentes em mora. Como o portal não sabe quem está em mora, a regra se aplica por lista de categorias, não por pessoa.

### 15.3 Métricas

- Impressões e cliques por campanha, superfície, área e hora, em agregado.
- Nenhum registro de impressão por MAC. O contador é incrementado sem gravar o dispositivo.
- As métricas seguem o relatório agregado de M29 (RN-12).

### 15.4 Receita e partilha

- Modelo híbrido, conforme R5 de M29: taxa da plataforma e parte para a copropiedad.
- A parte da copropiedad é registrada como receita do conjunto no ciclo de M32 (transparência), com estado de publicação.
- [D-6] Percentual e forma de pagamento ao conjunto. Padrão a ser fixado pelo M29.

### 15.5 Opt-out e controle

- O consejo ou a asamblea pode desligar anúncios no portal da copropiedad. Desligar é uma decisão registrada em ata (M34), com efeito no próximo ciclo de campanha.
- Desligado, o portal mostra só o aviso de privacidade e os termos, sem nenhum slot.
- [D-7] Opt-out de anúncios: **decidido (CEO, 2026-12-10)**: o consejo pode desligar anúncios no portal da copropiedad. Revogável por Julio.

### 15.6 Teto e proteção de acesso

- Limite de tempo do splash (5 s) e de peso da imagem (máximo 150 KB, formato WebP ou PNG).
- O portal resolve o acesso antes de qualquer anúncio. Falha do serviço de anúncios cai para tela sem anúncio, sem atrasar a autenticação.
- Teto de impressões por conjunto (RN-7 de M29) é o limite de exibição. Ao atingir o teto, a superfície some e o acesso segue normal.

### 15.7 Publicidade e consumidor

- Rotulagem clara de conteúdo patrocinado e identificação do anunciante.
- Proibido anúncio que simule aviso oficial da copropiedad, da administradora ou da plataforma.
- [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente] Estatuto do Consumidor (Ley 1480 de 2011) e normas de publicidade da SIC. Fonte oficial a consultar antes da publicação. Ley 1581 (dados) segue a seção 9.

### 15.8 Dependências e decisões

- Dependências: M29 (campanhas, aprovação escrita, RN-5 a RN-12), G-ADS, G-MARKETPLACE, G-LEGAL-MKT ampliado, M32 para a partilha, M34 para o registro de opt-out.
- [D-5] Segmentação com consentimento individual: **decidido (CEO, 2026-12-10)**: não. Sem segmentação por dado pessoal. Revogável por Julio.
- [D-6] Percentual da partilha com a copropiedad. Decidido pelo CEO em 2026-12-10, revogável por Julio.
- [D-7] Quórum de opt-out. Decidido pelo CEO em 2026-12-10, revogável por Julio.
- [D-8] Anúncios no SSID de convidado: decidido (CEO, 2026-12-10): sem anúncio no SSID de convidado, só no login de residente. **Substituído por D-12** (mesmo dia).
- [D-12] Banner no portal de visitante: **[DECIDIDO-CEO 2026-12-10, revogável]**. O portal de visitante mostra um banner via M29, sem segmentação por dado pessoal, sem bloquear o acesso e com aviso `Patrocinado`. O comunicado do condomínio tem prioridade sobre o anúncio: havendo comunicado vigente, o slot mostra o comunicado e nenhum anúncio. Valem as demais regras desta seção (opt-out do consejo, teto de impressões, aviso de privacidade visível, falha do serviço cai para tela sem anúncio).

---

## 16. Wi-Fi de evento vinculado a reservas

Pedido de Julio Cezar (2026-12-10, revogável por ele). Quando uma área comum (salón de fiestas, churrasquera ou outra) é reservada pelo módulo de reservas (M7), quem reservou recebe um login e senha temporários para os convidados. Esta seção é proposta e depende de M7 e da fatia 2 (leitura do RADIUS).

### 16.1 Regras

- **Ocupação máxima como teto de dispositivos.** A quantidade de dispositivos e sessões simultâneas do login de evento é limitada por `common_area.max_occupancy`, configurada no próprio módulo da área (M67 nó espacial e M7). Se o campo ainda não existe no módulo, ele é adicionado ali, não aqui. Proposta: 1 dispositivo por pessoa como teto padrão; fator configurável por área, nunca acima da ocupação máxima.
- **Janela de validade.** A credencial vale de `reservation.starts_at − buffer_antes` até `reservation.ends_at + buffer_depois`. Os buffers são configuráveis por área (`event_wifi_buffer_before_min`, `event_wifi_buffer_after_min`). Padrão: 30 minutos antes e 30 depois, configurável por área. [D-9] Decidido (CEO, 2026-12-10). Revogável por Julio.
- **Revogação automática.** Ao cancelar a reserva (`status = cancelled`) ou ao fim da janela, a credencial é revogada no mesmo evento de domínio. Ela também é revogada se a reserva for rejeitada.
- **Restrição de rede.** A credencial só autentica nos SSIDs ou APs da área (M67) quando o equipamento permite `Called-Station-Id` no RADIUS. Onde o hardware não permite, a área usa SSID próprio de evento. [D-10] Decidido (CEO, 2026-12-10): sim, SSID de evento dedicado quando o equipamento não restringe por AP. Revogável por Julio.
- **Quem reservou.** Só o residente titular da reserva (`reservation.unit_id`) recebe a credencial. Não se transfere a outra unidade sem nova reserva.
- **Compartilhamento.** O residente vê a credencial no app de residentes e pode copiá-la ou compartilhá-la com os convidados. Ver também a regra de senha de residente: a credencial de evento é diferente da credencial pessoal e não a substitui.
- **Portería.** Vê as credenciais de evento ativas da copropiedad (nome da área, unidade, janela de validade e quantidade de dispositivos em uso), sem ver a senha em claro depois de criada.

### 16.2 Modelo de dados (proposta, fatia 2b)

- `wifi_event_credential`: `coproperty_id`, `reservation_id`, `area_id`, `unit_id`, `username`, `password_hash`, `valid_from`, `valid_until`, `max_devices`, `status` (`active` | `revoked` | `expired`), `created_at`, `revoked_at`. RLS `FORCE` por `coproperty_id`.
- A senha de evento é mostrada ao residente uma vez na criação e pode ser regenerada enquanto a reserva estiver ativa. Como a credencial pessoal, é guardada só como hash bcrypt; a senha em claro existe apenas no retorno da API. [D-11] Decidido (CEO, 2026-12-10): o residente pode regenerar a senha de evento a qualquer momento durante a reserva, e a senha anterior é revogada. Revogável por Julio.
- `common_area`: campos novos `event_wifi_enabled`, `event_wifi_buffer_before_min`, `event_wifi_buffer_after_min`.

### 16.3 Critérios de aceite (fatia 2b)

- Cancelar uma reserva revoga a credencial de evento em até 1 minuto.
- Uma credencial de evento não autentica depois de `valid_until`.
- O teto de dispositivos é igual ao `max_occupancy` da área e não pode ser ultrapassado por outra credencial de evento.
- Residente de outra unidade não vê nem regenera a credencial (teste cross-tenant e cross-unidade).

### 16.4 Decisões novas (proposta, pendente CEO)

- [D-9] Decidido: buffers de 30 min antes e 30 min depois, configuráveis por área.
- [D-10] Decidido: SSID de evento dedicado quando o equipamento não restringe por AP.
- [D-11] Decidido: o residente regenera a senha de evento a qualquer momento durante a reserva, e a anterior é revogada.

---

## 17. Contrato da API: autorização por chave por NAS

- **Endpoint interno**: `POST /v1/internal/radius/:coproperty_id/authorize`. O `coproperty_id` vem da URL gerada a partir da configuração do NAS. O cuerpo não define o tenant.
- **Chave por NAS**: cada NAS tem a sua API key, enviada como `Authorization: Bearer` junto com `x-radius-nas`. A chave é gerada com 32 bytes aleatórios e guardada só como hash scrypt em `api_key_hash` (formato `scrypt$<sal>$<hash>`, sal aleatória por NAS, 32 bytes de saída, N=16384, r=8, p=1), sem persistir a chave em claro e com comparação em tempo constante. *Correção documental: alinha o texto à implementação vigente em `apps/api/src/modules/wifi/nas-crypto.ts`.* A busca do NAS roda no contexto da copropiedad da URL, então uma chave de A nunca autentica em B.
- **Secreto RADIUS por NAS**: o segredo compartilhado entre o NAS e o FreeRADIUS é guardado cifrado com AES-256-GCM (`radius_secret_enc`), com a chave de `RADIUS_NAS_SECRET_KEY`. Não pode ser só hash: o protocolo RADIUS precisa do segredo em claro no servidor para validar os pacotes do NAS. Por isso o item "hashed" do pedido vale para a API key, e o segredo RADIUS é cifrado e rotável.
- **Rotação**: `POST /v1/wifi/nas-devices/:id/rotate-api-key` e `rotate-radius-secret` (só `admin_ph`). A chave anterior deixa de servir na hora. As credenciais em claro saem uma única vez, na resposta.
- **Identidade de serviço**: as consultas usam a identidade `radius-service`, com a copropiedad da URL e a management company real, lida dentro do próprio contexto. Não há management company vazia.
- **Senha do residente**: verificada contra o hash bcrypt da credencial ativa daquela copropiedad. Usuário inexistente gasta o mesmo tempo e recebe a mesma recusa.
- **Resposta**: `200` com `control.Auth-Type = Accept`, ou `401` com `Reject`. Nenhuma senha, chave ou segredo entra em log. *(RF-180: o formato de fio com o `rlm_rest` 3.2.11 é o JSON estruturado — requisição `{"User-Name": {"value": ["..."]}, "User-Password": {"value": ["..."]}}` e resposta flat `{"control:Auth-Type": {"value": ["Accept"]}}`; a forma aninhada `{control: {...}}` é ignorada pelo daemon. Handler aceita as duas formas de requisição.)*

Pendências antes de produção:
- **Rede interna**: a rota só deve ser alcançável pela rede do compose ou por um proxy. A regra de borda ainda não está no repositório. Até lá, o acesso depende da chave por NAS, não de isolamento de rede.
- **mTLS**: não implementado. Fica como alternativa à rede interna se a borda não puder ser restrita.
- **FreeRADIUS** *(RF-180 #452)*: raddb próprio em `infra/radius/` montado pelo compose (sem segredo padrão da imagem, sem clientes ativos, `rlm_rest` para o endpoint interno; site default sem header de autorização = nega tudo até o provisionamento). O padrão `rlm_rest` foi provado com `radiusd -C` e `Access-Request` PAP reais (Accept e Reject) contra um stub do contrato. Falta o provisionamento por NAS (clientes + virtual servers com a API key de cada NAS) — é a tarefa M70-RADIUS-E2E abaixo. O login `gest` tem caminho no RADIUS (senha derivada verificada em `authorizeWifiLogin`, chave vigente ou anterior na rotação) e o username `gest` é reservado para não colidir com credenciais de residente.
- **Tarefa M70-RADIUS-E2E — integração FreeRADIUS por NAS**. Dono: frente de Wi-Fi (integrações), com apoio do responsável pela API. Critério de aceite: no perfil `wifi-lab`, iniciar o FreeRADIUS configurado com `rlm_rest` e enviar `Access-Request` reais de dois NAS registrados em copropiedades distintas; comprovar que as credenciais válidas de cada NAS resultam em `Access-Accept`, e que chave inválida e chave de NAS A usada no endpoint de B resultam em `Access-Reject`. Anexar como evidência a saída do teste automatizado, incluindo os casos positivos e negativos, sem expor senha, API key ou segredo RADIUS. Esta tarefa e seu critério ainda não foram executados por esta PR.

## Matriz de partes, aceite e testes (temático 11, auditoria 2026-12-12)

### Matriz de partes do ecossistema (princípio de Julio, 2026-12-12)

| Parte | Interesses | Direitos | Deveres | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|---|---|
| Residente | Wi-Fi das áreas comuns simples | credencial própria, perfis de banda justos | uso conforme reglamento (M25) | própria credencial | conectar | cota que financia a rede (D20) | SAC/PQRS |
| Visitante/convidado | acesso temporário | voucher/senha diária limitada | limites do convidado; senha compartilhada é fraqueza registrada | portal cativo | conectar | — | via portería |
| Admin_ph/portería | rede controlada sem vazar credencial | configuração administrativa, widget de portería, métricas/alertas | credencial só hash; NAS cifrado; logs MAC/IP com retenção (G-WIFI-LOGS) | rede do conjunto | configurar/revogar | — | via administradora |
| Consejo | custo e publicidade aprovados | aprovar portal/splash (M29 só com G-ADS) | anúncio rotulado | relatório agregado | aprovar publicidade | orçamento do conjunto | apontar uso indevido |
| Equipamento terceiro (MikroTik/UniFi) | operar hotspot/RADIUS | API do fabricante | RADIUS authorize sem expor segredo | sessões da rede | — | recebe fora da retenção de cota (D20) | via contrato |
| Plataforma (GestiaPH) | Wi-Fi por tenant isolado | — | nenhum dado cruza copropiedad (RLS) | métricas agregadas | — | custo da operação | — |

### Aceite e testes numerados

US-M70-1 residente conecta nas áreas comuns com credencial própria. **Aceite:** credencial nunca em claro; convidado expira; revogar residente corta a sessão.

- T-M70-1 cross-tenant: credencial de um conjunto não autentica em outro.
- T-M70-2 senha de convidado expira e rotaciona; voucher individual revogável.
- T-M70-3 RADIUS authorize nega credencial revogada/expirada.
- T-M70-4 log MAC/IP respeita retenção e não vaza segredo NAS.
- T-M70-5 seed es-CO: rede demo piscina/salão sem equipamento real.
