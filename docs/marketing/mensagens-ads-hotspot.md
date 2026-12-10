---
title: Mensagens comerciais e guardrails — Wi-Fi de áreas comuns (M70) e publicidade no portal (M29)
status: proposta-cmo
owner: CMO
updated: 2026-12-10
---

# Mensagens e guardrails: Wi-Fi de áreas comuns e anúncios no portal

Documento interno (pt-BR). Os textos voltados ao cliente estão em **es-CO**, registro «usted».

Base de leitura: M70 (`docs/specs/propostas/M70-wifi-areas-comunes.md`), M29 (`docs/product/modulo-plataforma-publicidad-ads.md`), M20 (`docs/product/modulo-medios-indoor.md`), ecossistema marketplace, M27, M30, GTM es-CO (Capas B e C), copy interino es-CO e o estado de código em 2026-12-10 (`apps/api/src/modules/wifi`, `apps/api/src/app.ts`, `apps/web/src/features/porteria`).

**Regra geral:** nenhum texto deste documento tem preço, CPM, percentual ou número de ingresos. Tudo que depende de funcionalidade ainda não implementada aparece marcado como **[em desarrollo]**.

---

## 1. Princípios e limites

1. **Consentimento e privacidade antes de qualquer mensagem.** Os moradores vêm primeiro (Ley 1581). Nenhuma mensagem, segmentação ou métrica identifica um residente. Não se rastreia individualmente quem vê um anúncio.
2. **Anúncio dentro da copropiedad, nunca rede aberta.** O conteúdo é aprovado pelo consejo e pode ser desligado por ele (M70 §15.5; M20 «modo editorial»). Não se vende programática, RTB, remarketing nem inventário a redes de terceiros.
3. **Sem promessa que o código não sustenta.** Todo texto de produto se compara com o estado real (seção 3.2). Se o recurso não existe, o texto diz «en desarrollo».
4. **Sem preço, sem CPM, sem «ingresos pasivos garantizados».** Capa B não vende M29 (GTM es-CO, tabela de pricing). Números só após validação do CFO.
5. **Sem velocidade prometida.** Os limites de banda (perfis de convidado e residente) são configuração padrão, não promessa comercial.
6. **Não se descreve o Wi-Fi como «seguro» ou «cifrado» sem ressalva.** A senha de residente é guardada só como hash irreversível. Não dizer «cifrada», porque hash e cifra são coisas diferentes.
7. **Sem imitar marcas de terceiros.** Não usar logos, cores ou nomes de operadores de internet, de fabricantes (MikroTik, UniFi), de concorrentes do setor PH ou de marcas de bancos. Nenhum anúncio pode parecer aviso oficial da copropiedad, da administradora ou da GestiaPH (M70 §15.7).
8. **Sem acesso condicionado por publicidade.** O portal libera a conexão antes de qualquer anúncio. Falha do serviço de anúncios cai para tela sem anúncio.
9. **Copy aprovado por CEO em 2026-12-08 vale só com ressalva.** O arquivo `copy-marketing-interino-es-co.md` tem `valid_until` em 2026-03-31 ou dictamen externo, o que vier primeiro. Essa data já passou. Antes de usar qualquer frase, confirmar com Legal se existe dictamen externo arquivado.

---

## 2. Públicos e mensagens

| Público | O que importa para ele | Estado do produto para a mensagem |
| --- | --- | --- |
| Administradora (P-ADM) | Configurar várias copropiedades sem misturar dados; menos atrito na portería | Endpoints e configuração de NAS existem; adaptadores de equipamento **[em desarrollo]** |
| Consejo (P-CON) | Ver uso das áreas comuns sem ver pessoas | Métricas **[em desarrollo]** (fatia 4) |
| Comerciante / anunciante local | Alcançar residentes no portal, com rotulagem e aprovação | Só **Capa C**, bloqueado por **G-ADS** e M29. Não oferecer em prospecção |
| Residente (P-RES) | Conectar os próprios dispositivos sem depender da portería; privacidade | Endpoints de credencial existem; tela na app de residentes **[em desarrollo]** |
| Portería (P-PRV) | Entregar a senha do dia a visitantes | Widget de portería **existe** (`GuestWifiHeader`) |

### 2.1 Administradora

> Configure el Wi-Fi de cada copropiedad con sus propias reglas, sin mezclar datos entre conjuntos. Usted decide los horarios de cada área y el límite de dispositivos por unidad. [em desarrollo: configuración por equipo]

### 2.2 Consejo

> El consejo ve cuánto se usan las zonas comunes, por área y por horario, sin ver quién se conecta ni sus dispositivos. Las decisiones sobre anuncios quedan registradas en acta. [em desarrollo: métricas]

### 2.3 Comerciante o anunciante local

> Su negocio puede llegar a los residentes en la pantalla de conexión de su conjunto, identificado como patrocinio y con aprobación del consejo. Usted recibe un reporte de visualizaciones agregado, sin datos de personas. [Capa C; en desarrollo; requiere G-ADS]

Nota interna: não usar esta mensagem em prospecção antes de G-ADS e do dictamen jurídico. A GTM diz que M29 é «no vendible» na Capa B.

### 2.4 Residente

> Cree su propia clave de Wi-Fi en la app y conecte hasta tres dispositivos. Su clave se guarda de forma irreversible: ni la administración ni nosotros podemos leerla. [em desarrollo: tela na app de residentes]

### 2.5 Portería (operacional)

> Contraseña de visitantes de hoy: usuario **gest**, clave [XXXXXXXX]. Vence a medianoche, hora de Bogotá. Entréguela solo a quien esté en la portería, sin publicarla en grupos ni redes.

---

## 3. Wi-Fi de áreas comuns

### 3.1 Proposta de valor

- **Para o residente:** conectar os próprios dispositivos com credencial pessoal, sem pedir senha à administração.
- **Para o visitante:** acessar a rede com uma senha do dia, entregue pela portería, que vence sozinha.
- **Para a administradora e o consejo:** controlar quem acessa e ver uso agregado das áreas, sem expor dados individuais.

Mensagem central (es-CO):

> Wi-Fi para las áreas comunes de su conjunto, con clave personal para cada residente y clave diaria para visitantes. Sus datos de conexión se protegen y no se usan para publicidad personal.

Ressalva: a última frase só pode ser usada depois de dictamen jurídico (seção 6).

### 3.2 O que existe e o que está em desenvolvimento

Verificado no código em 2026-12-10 (worktree `wt-kit`). O estado de merge da PR #179 não foi verificado.

| Capacidade | Estado | Evidência |
| --- | --- | --- |
| Credencial de residente (criar, listar, trocar senha, revogar) | Existe (API) | Rotas `/v1/wifi/credentials` em `apps/api/src/app.ts`; módulo `apps/api/src/modules/wifi` |
| Senha do dia `gest` determinística, rotação à meia-noite de `America/Bogota` | Existe (serviço + teste) | `guest-password.ts`, `guest-password.test.ts` |
| Widget de senha do dia na portería | Existe | `GET /v1/wifi/guest-password`; `apps/web/src/features/porteria/components/GuestWifiHeader.tsx` |
| Autorização RADIUS por NAS (`rlm_rest`) e chave por equipamento | Existe (API) | `POST /v1/internal/radius/...`; `radius-authorize.ts`; rotação de chave em `nas-handlers.ts` |
| FreeRADIUS lendo a API | **Em desenvolvimento** | M70 §17: ainda não lê o endpoint |
| Adaptador MikroTik (RouterOS) | **Em desenvolvimento** | Só aparece o enum de marca; não há adaptador |
| Adaptador UniFi | **Em desenvolvimento** (depois do MikroTik, D-3) | Idem |
| Portal cativo (tela de login para residente e visitante) | **Em desenvolvimento** | Não encontrado no código |
| Tela de Wi-Fi na app de residentes | **Em desenvolvimento** | Não encontrada em `apps/web` |
| Wi-Fi de evento vinculado a reservas (M70 §16) | **Em desenvolvimento** (fatia 2b; depende de M7 e campo `max_occupancy`) | Não encontrado |
| Vouchers individuais de visitante | **Em desenvolvimento** (fatia 4, opcional) | Não encontrado |
| Métricas e alertas de uso | **Em desenvolvimento** (fatia 4) | Não encontrado |
| Publicidade no portal | **Bloqueado** (M29, G-ADS) | Nenhum código de anúncios em `apps/api/src` |

Regra de comunicação: só se afirma como disponível o que está na linha «Existe». Para as demais linhas, usar «en desarrollo» ou «próximamente», sem prazo, salvo decisão do CEO.

### 3.3 Texto do portal cativo (rascunho es-CO)

Textos de tela. Os colchetes são variáveis. Tudo é rascunho até revisão jurídica.

**Tela principal**

- Título: *Bienvenido al Wi-Fi de [Nombre del conjunto]*
- Botão 1: *Soy residente*
- Botão 2: *Soy visitante*

**Caminho residente**

- Texto: *Ingrese el usuario y la clave que creó en la app de residentes.*

**Caminho visitante**

- Texto: *Usuario: gest. Ingrese la contraseña del día que está publicada en la portería. Vence a medianoche, hora de Bogotá.*

**Aviso de privacidade (mostrado antes de liberar a conexão)**

- *Antes de conectarse, lea cómo tratamos sus datos. [Nombre del conjunto], administrado por [Administradora], usa la dirección MAC y la dirección IP de su dispositivo para la seguridad de la red y para gestionar su capacidad. Estos registros se conservan [30 días: pendiente de revisión jurídica] y solo los consulta personal autorizado.*
- *Puede leer la política completa de privacidad aquí: [enlace].*
- Botão: *Continuar*

Atenção (jurídico): o aviso acima informa, mas o botão *Continuar* pode não ser consentimento válido segundo a Ley 1581 (autorização prévia, expressa e informada). Antes de publicar, Legal define se o portal pede aceite explícito e como se registra.

**Rotulagem de patrocínio (só se G-ADS e M29 forem liberados)**

- Rótulo fixo do espaço: *Patrocinio*
- Dentro do criativo: *Contenido patrocinado por [Anunciante]. Esta publicidad no es un aviso de la administración del conjunto.*

**Tela de conexão ativa (splash)**

- *Ya está conectado. Puede continuar.*
- Botão: *Continuar* (sempre visível; só fecha a tela)

**Mensagens de erro**

- Usuário ou senha inválidos: *Usuario o contraseña no válidos. Revise que la escribió bien.*
- Excesso de tentativas: *Demasiados intentos. Espere unos minutos e intente de nuevo.*
- Serviço indisponível: *No podemos conectarlo en este momento. Intente de nuevo o consulte en la portería.*

### 3.4 Mensagem da senha diária na portería

Ver seção 2.5. Regras de uso:

- Mostrar a senha na tela da portería, não em papel nem em foto de celular.
- Não enviar a senha por WhatsApp a grupos da copropiedad.
- Se a portería cair, a senha continua valendo (é determinística); não há senha alternativa a improvisar.
- Lembrar: a senha de visitante é um segredo de grupo. Quem a fotografa ou repassa dá acesso ao SSID de convidado por um dia. Para visitante identificado, o caminho é o voucher individual [em desarrollo].

---

## 4. Anúncios no portal

Estado: **bloqueado**. Sem G-ADS e sem M29 com campanhas e aprovação escrita, nenhum anúncio é servido (M70 §15; GTM es-CO). O conteúdo abaixo é a regra que o produto deve cumprir quando liberar.

### 4.1 Formatos permitidos

| Superfície | Formato | Limite |
| --- | --- | --- |
| Login do portal (residente) | Banner abaixo do formulário | Imagem WebP ou PNG, até 150 KB |
| Splash pós-login | Tela curta, com *Continuar* sempre visível | Até 5 segundos; nunca bloqueia a conexão |

Não previstos (não oferecer): vídeo, áudio, pop-up, tela que impede a navegação, anúncio com som.

Superfície de visitante: M70 §15.1 diz que o login de visitante também tem banner, mas a decisão D-8 diz que não há anúncio no SSID de visitante. **Conflito aberto (seção 6). Até resolver, não ofereça banner para o SSID de visitante.**

### 4.2 Rotulagem

- Todo espaço patrocinado leva o rótulo *Patrocinio*. O texto final depende da decisão D-9 do M29.
- O criativo identifica o anunciante: *Contenido patrocinado por [Anunciante]*.
- O anunciante não pode simular aviso oficial (copropiedad, administradora, GestiaPH).
- Não se usa a mesma tela para cobrança de cuotas, mora ou PQRS. Templates separados (M29 e GTM, risco R-CCO-1).

### 4.3 Política de aprovação do consejo

1. O administrador PH cria a campanha e a envia para aprovação.
2. O consejo (ou o admin, se a política do conjunto permitir) aprova por escrito antes de publicar (checklist M29, item 1).
3. A aprovação fica no log de auditoria (M34, item 5).
4. O consejo ou a asamblea pode **desligar** anúncios no portal. A decisão vai em ata (M34), com efeito no próximo ciclo de campanha.
5. Desligado, o portal mostra só aviso de privacidade e termos, sem nenhum espaço.

Quórum para desligar: **não definido** no texto (D-7 aparece com dois sentidos). Ver seção 6.

### 4.4 Categorias proibidas

Lista de partida, tirada do checklist M29 e da regra RN-5 de M70. **A definir com jurídico**; não é lista final.

- Bebidas alcoólicas.
- Apostas e jogos de azar.
- Crédito predatório.
- Saúde sem registro sanitário.
- Campanhas direcionadas a menores.
- Campanhas de saúde, religião e política (segmentação sensível).
- Anúncios que usem visitantes de portería como público.
- Anúncios dirigidos a residentes em mora.

Regra de fundo: não se segmenta por dado pessoal (D-5). Só se usam chaves de copropiedad, área, janela de horário e tipo de credencial (residente ou visitante). Essas chaves não identificam pessoa.

### 4.5 Exemplo de criativo (placeholder)

> *Patrocinio* · [Nombre del negocio]: [oferta de una línea]. Contenido patrocinado por [Anunciante].

Sem preço, sem desconto numérico e sem promessa de resultado nos exemplos, até validação de Legal e CFO.

---

## 5. FAQ de vendas e objeções

Perguntas em pt-BR (interno). Respostas em es-CO (para usar com o cliente).

**5.1 «¿Los demás pueden ver lo que navego?»**

> No. Nuestra plataforma no lee el contenido de su navegación. Registramos la dirección MAC y la IP de cada dispositivo por un tiempo limitado, para seguridad y gestión de la red, y eso queda explicado en el aviso de privacidad. [Confirmar tiempo de retención com jurídico]

**5.2 «¿Guardan datos de mis residentes?»**

> Guardamos lo necesario para la seguridad de la red. La clave de cada residente se almacena de forma irreversible, y nadie la puede leer. Los registros de conexión tienen un plazo definido en el aviso de privacidad. [Retención pendente]

**5.3 «¿Funciona con mi router?»**

> Empezamos con equipos MikroTik y después incorporamos UniFi. Antes de comprometer su conjunto, validamos el equipo en un piloto. [Nunca citar lista de marcas certificadas sin acta de laboratorio vigente: P5 do copy interino.]

**5.4 «¿Cobran por el Wi-Fi?»**

> Por ahora no. La facturación del consumo de Wi-Fi no está en el alcance de esta etapa. [D-4: fora de escopo]

**5.5 «La clave del día la conoce cualquiera, ¿no es inseguro?»**

> La clave de visitantes cambia cada día a medianoche y el acceso tiene límites de tiempo, de velocidad y de dispositivos. Si necesita control por persona, puede usar un acceso individual para cada visitante, que estará disponible más adelante. [em desarrollo: vouchers]

**5.6 «¿Pondrán anuncios en el Wi-Fi?»**

> Solo si el consejo lo aprueba. Se muestran con la etiqueta *Patrocinio*, el consejo puede apagarlos cuando quiera y no usamos datos personales para elegirlos. [Só após G-ADS; não afirmar banner no visitante]

**5.7 «¿Esto nos va a generar ingresos?»**

> No podemos garantizar ingresos. Si el consejo activa patrocinios, la participación del conjunto se define en el contrato y se reporta a la asamblea. [Sem número; CFO valida a forma de partilha]

**5.8 «Ya tenemos un proveedor de internet, ¿para qué esto?»**

> Esta solución no reemplaza su proveedor de internet. Organiza el acceso de residentes y visitantes a la red de las áreas comunes, y da al consejo visibilidad del uso. [Nunca dizer que substitui o provedor]

**5.9 «¿Mis residentes podrán conectarse sin la app?»**

> Hoy la clave de residente se crea desde la app. [em desarrollo: mecanismo alternativo, não definido]

**5.10 «¿Funciona sin internet?»**

> No lo prometemos. El acceso depende de la red del conjunto y del equipo instalado. Lo validamos en el piloto.

Objeções para tratar sem prometer:

- **«Se van a meter con mi privacidad.»** Responder com o princípio 1 e o aviso de privacidade. Nunca minimizar a preocupação.
- **«Va a llenar mi Wi-Fi de publicidad.»** Reforçar aprovação do consejo, opt-out e ausência de anúncio no visitante (quando confirmado).
- **«Ya me lo prometieron otros.»** Não comparar com concorrentes por nome. Só falar do que existe (seção 3.2).

---

## 6. Pendências por área

### 6.1 Jurídico

1. **Base legal de MAC e IP** (Ley 1581 e Decreto 1377): finalidade, consentimento ou aviso, e se «Continuar» vale como autorização. Hoje consta como provisório (M70 §9).
2. **Retenção de 30 dias** para registros de MAC e IP. Provisória (M70 §9).
3. **Obrigações da CRC** para acesso a rede aberta ao público. Marcado `[verificar]` no M70 e ainda sem fonte oficial.
4. **Estatuto do Consumidor (Ley 1480) e normas da SIC** para publicidade no portal. Pendente.
5. **Categorias proibidas** (seção 4.4). Confirmar a lista e as exceções.
6. **Responsabilidade do conjunto** pelo uso indevido da rede por residentes ou visitantes. Não está tratada nos documentos.
7. **Anexo ao reglamento** para anúncios em áreas comuns (exigido pelo G-MEDIA para slots comerciais).
8. **Validade do copy interino** (`copy-marketing-interino-es-co.md`, venceu em 2026-03-31 se não houve dictamen externo). Confirmar.
9. **Revisão frase a frase** dos textos das seções 2, 3.3 e 5 contra os itens P1 a P6 do copy interino.
10. **Política de desativação do acesso** por inadimplência: se a mora afeta o Wi-Fi. Não definido. Hoje a regra só diz que banner nunca se mistura com cobrança.

### 6.2 CFO

1. **Percentual e forma de partilha** com a copropiedad (D-6). Decidido como «a fixar pelo M29», sem valor.
2. **Tratamento tributário** da receita de patrocínio e da partilha (M70 §15.4, M32).
3. **Tabela de preços da Capa C** para M29. Não há número validado; não publicar nenhum.
4. **Cobrança de consumo de Wi-Fi** (M8): fora de escopo nesta fase (D-4). Confirmar quando reabrir.

### 6.3 Produto

1. **Conflito D-8 x §15.1 (M70):** o D-8 diz que não há anúncio no SSID de visitante, e a §15.1 mostra banner no login de visitante. Decidir uma das duas.
2. **Texto final do rótulo** («Patrocinio» no M70, «Contenido patrocinado» no checklist do M29). Escolher um e alinhar D-9 do M29.
3. **Quórum de opt-out** (D-7 aparece com dois sentidos no M70 e no M70 §15.8). Definir.
4. **Tela de Wi-Fi na app de residentes**: confirmar se entra na fatia 1 ou depois (hoje não existe no código).
5. **Mecanismo alternativo** para residente sem app (resposta 5.9). Não definido.
6. **Restrição por AP** do login de evento: confirmar se o MikroTik permite `Called-Station-Id` (D-10). Se não permitir, o SSID dedicado vira obrigatório para cada área.
7. **Dependência do Wi-Fi de evento**: o campo `max_occupancy` não consta em M7 e precisa ser criado no módulo da área.
8. **Perfis de banda** (5 e 2 Mbps para visitante, 50 e 25 para residente): são padrão de spec. Confirmar se o produto quer publicá-los ou só usar como referência interna.
9. **Debate de 15 papéis** do M70 ainda não foi feito. Pendente antes de `pronto`.
10. **Estado de merge** da PR #179 e dos módulos wifi: confirmar na branch principal antes de qualquer frase de «já disponível».

---

Revisão: CMO. Jurídico, CFO e produto revisam as seções 3.3, 4 e 6 antes de qualquer uso externo.

## Decisões do CEO sobre o portal de visitante (2026-12-10, [DECIDIDO-CEO 2026-12-10, revogável])

Resolvem o conflito D-7/D-8 do M70 para fins de mensagem. O registro no spec do M70 fica com a thread do Wi-Fi.

- O portal de visitante do Wi-Fi mostra um banner de anúncio via M29.
- Sem segmentação por dados pessoais do visitante.
- O anúncio nunca bloqueia o acesso ao Wi-Fi.
- O banner leva aviso claro de publicidade («Patrocinado»).
- O comunicado do condomínio tem prioridade sobre o anúncio no portal.
- Estado: nada disso existe no código hoje (portal cautivo e M29 estão «en desarrollo»); não prometer em material comercial.
