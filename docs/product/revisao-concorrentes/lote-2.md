# Revisão de concorrentes — Lote 2 (vendors 10 a 18)

Escopo: vendors 10 a 18 da tabela de `docs/product/analise-concorrentes-completa.md` (linhas 249–323).
Data de acesso de todas as leituras: **2026-12-08** (data do sistema no momento da coleta).
Inconsistência registrada: a base diz "evidência de 2026-12-09", data posterior à coleta. Não corrigida na base; registrada aqui.
Método: leitura das páginas públicas do próprio vendor (reader), sem cadastro, sem contato comercial, sem scraping de área logada. Preços só quando publicados na página do vendor. Afirmações que aparecem apenas em páginas de terceiros ou sem leitura direta estão marcadas `[NÃO VERIFICADO]`.

Legenda de status: **verificado** = página principal e de produto lidas integralmente; **parcial** = parte das páginas ou falha de leitura; **não verificado** = sem leitura útil.

---

## 1. Tabela-resumo

| # | Vendor | (a) Serviços vendidos | (c) Claims de IA | (c) Claims de segurança | (d) Verificação | Status |
|---|---|---|---|---|---|---|
| 10 | Portea | SaaS PH anual por copropiedade; portería (citofonía digital, QR, paquetes); módulo financiero com PSE/tarjeta; asambleas cobradas por evento; hardware cotizado e instalado com aliados; "Arturo IA" (portería remota assistida, em aliança com Portero Seguro) | "Arturo IA" atende citófono 24/7, anuncia visitas, usa reconocimiento facial, tarjeta ou celular; "no presta vigilancia" | Cifrado na nube e "100% Ley 1581" (autodeclaração); código de integridad no acta; cámaras com grabación; reconocimiento facial opcional | 2026-12-08 | verificado (marketplace/licitação/reloj: não confirmados) |
| 11 | SIPHO | SaaS PH (contabilidade NIIF/DIAN, portería, citofonía celular, asambleas, PQRS, parqueaderos, paquetería); 5 apps; plano "Todo incluido" | Não observado nas páginas lidas | Microsoft Azure com "99,9% de disponibilidad" (autodeclaração); Ley 1581 (autodeclaração) | 2026-12-08 | verificado |
| 12 | iHabitar | SaaS PH com apps gratuitas (residente, staff, invitados); módulo contábil pago à parte ("iHabitar Contable"); Golden Pass (compra única do residente); comissão de pasarela trasladável ao pagador | Não observado nas páginas lidas | Ingreso sin contraseña (documento + código único, registro de dispositivo); aprobación humana de accesos; aislamiento por conjunto (texto da home) | 2026-12-08 | verificado |
| 13 | ConjuntosApp | SaaS PH por assinatura (plano anual, trimestral, mensal); migração gratuita desde Excel (claim); assistente WhatsApp | "Informes de gestión con IA" (claim da home) | "Cumplimos al 100%" Ley 1581 (autodeclaração não verificada) | 2026-12-08 | verificado (conciliação e contabilidade: não confirmadas no corpo da página) |
| 14 | Homyco | SaaS PH em planos Esencial (grátis), Pro e Plan 360°; módulo CLARITY (contabilidade com IA) no 360° | "CLARITY: contabilidad con IA", "asistente IA contable" (claim da home) | Botão de pânico SOS (alerta para portaria + localização por WhatsApp a contatos); "Cloud Nativo" (termo de marketing) | 2026-12-08 | verificado |
| 15 | Kipo | SaaS PH com plano Esencial grátis e "Extras" pagos sob cotação (detecção de placas, apoio na publicação, respostas a solicitações básicas, admin adicional) | Não observado | "Protección de Datos Personales" e "Nos enfocamos en la privacidad" (texto genérico, sem controle técnico descrito) | 2026-12-08 | verificado (recaudo/PSE/mantenimiento/proveedores/licitação: não confirmados na home) |
| 16 | Copropio | SaaS multi-edifício com preço por unidade e mínimo por edifício; app de residente, administrador e vigilante | OCR de faturas: leitura de fornecedor, valor, datas e categoria a partir de foto (não rotulado como IA) | QR único com expiração; bitácora descargável em CSV | 2026-12-08 | verificado |
| 17 | Gestor PH | Serviço de assembleia virtual cobrado por hora (3 faixas de usuários); acesso por correio + unidade | Não observado | Sem descrição técnica; FAQ diz que não solicita dados sensíveis | 2026-12-08 | verificado |
| 18 | Helisa PH | ERP contábil e de PH (licença e nuvem), com faturação eletrônica, documentos eletrônicos, nómina (produto separado), cursos virtuais; "Cloud PH/Colegios" | Não observado | "Almacenamiento con políticas de seguridad" e cópias automáticas (nuvem); política de segurança da informação publicada (página legal) | 2026-12-08 | parcial (landing /productos/propiedad-horizontal não legível) |

---

## 2. Fichas por vendor

### 10. Portea
- **Páginas lidas:** `https://www.portea.com.co/` (home, 787 linhas, leitura integral), `https://www.portea.com.co/funciones/`, `https://www.portea.com.co/administrar-propiedad-horizontal/`. Data: 2026-12-08.
- **(a) Serviços vendidos:** SaaS de portaria e administração (anual por copropiedade). Hardware de acesso e câmeras cotizado e instalado por aliados. Módulo de assembleias cobrado por evento. Portaria remota "Arturo IA" em aliança com Portero Seguro.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | QR único por visita com expiração; registro fotográfico do visitante; notificação ao residente; histórico de ingressos; registro de pacotes com foto e assinatura digital | funciones/ (2026-12-08) |
| Portaria / acesso | Reconocimiento facial para residentes e pessoal autorizado, com equipamentos da Portea (opcional); integração com Akuvox, ZKTeco, Hikvision, Dahua, AccessPRO; motores de portão BFT, LiftMaster, NAS | funciones/ (2026-12-08) |
| Câmeras / vídeo | Streaming ao vivo no celular e no navegador; gravação vinculada a eventos de acesso; alertas; "portea no presta servicios de monitoreo" | funciones/ (2026-12-08) |
| Financeiro / cartera | Pasarela PSE, cartão débito/crédito; cobranças recorrentes; estado de conta por apartamento; lembretes de mora; relatórios contábeis exportáveis | funciones/ (2026-12-08) |
| Contabilidade / fiscal | **Não faz contabilidade formal**: registra recaudo, cartera, gastos e fornecedores e exporta; demonstrações sob PUC para ESAL, notas e renda ficam com o contador (FAQ da administrar-propiedad-horizontal) | administrar-propiedad-horizontal/ (2026-12-08) |
| Assembleias / governo | Módulo cobrado por assembleia: convocatória, padrão e coeficientes congelados, quórum ao vivo (art. 45 Lei 675), voto secreto, poderes com revogação, eleição de conselho por coeficiente, bloqueio de decisões de 70% em reuniões não presenciais (art. 46), acta com "código de integridad" e 6 CSV de evidência. Preço: desde $850.000 por assembleia, IVA incluído, até 50 aptos | asambleas/ e funciones/ (2026-12-08) |
| PQRS / comunicações | PQRS com número de radicado; comunicados com confirmação de leitura; segmentação por torre/piso/apto | funciones/ (2026-12-08) |
| RH / nómina | Não encontrado nas páginas lidas | — |
| Fornecedores / OT | Não encontrado nas páginas lidas. Alianças listadas no menu: integradores, empresas de vigilância, administradoras, operadores de internet, aseo y mantenimiento, constructoras | home (2026-12-08) |
| IA / agentes | Arturo IA: portero asistido 24/7 por citófono digital; anuncia visitas; autoriza ingressos com reconocimiento facial, tarjeta ou celular; recebe pacotes em casilleros eletrônicos. Preço "portea + Arturo IA desde $4.570.000/mes" (IVA incluído, conforme home/copy) | home e página de portero (2026-12-08) |
| IoT / hardware | Controle de acesso e portão com hardware cotizado; instalação "coordinada" com aliado; registro de instalação de equipamentos citado como em trâmite (Decreto Ley 356/1994) | funciones/ FAQ (2026-12-08) |
| Pagos / Wompi / PSE | PSE, tarjeta, Nequi e Daviplata aparecem como logos de compatibilidade | funciones/ (2026-12-08) |
| Marketplace de serviços | **[NÃO VERIFICADO]** — termo "marketplace" não aparece na home (787 linhas) nem em funciones/ e administrar. A base diz "landing 2026-12-08: marketplace" — divergência. | home (2026-12-08) |
| Reservas / espaços | Reservas de zonas comuns 24/7; aforos e regras; lembretes; cancelamento com antecedência mínima | funciones/ (2026-12-08) |
| App residente | Gera QR, recebe aviso de visitante e paquete, reserva, paga; app móvel e web | home, funciones/ (2026-12-08) |
| Transparência / rendição | Relatórios de acesso exportáveis; acta sellada com código de integridad; "portea no es contador" | home, asambleas/ (2026-12-08) |
| Outras | Operação em Colômbia e México (mesmas funções, vocabulário local); "Ganador DEVA 2026" e nota 5,0 no Google (autodeclarados) | home, funciones/ (2026-12-08) |

- **(c) IA e segurança:** ver tabela-resumo. Claims de segurança são do vendor, sem auditoria visível.
- **Preços (publicados pelo vendor, 2026-12-08):** plano anual Esencial $2.737.000 (≤50 aptos), Estándar $4.284.000 (51–150), Pro $5.474.000 (151–300), Enterprise $2.000 por apto/mês (>300), IVA incluído, sem permanência; hardware à parte.
- **Dados sobre concorrentes na página da Portea:** a Portea publica comparações com SIPHO, Kipo, Helisa, Vecindapp e outros (ex.: "SIPHO $181.500/mes", "Kipo Profesional $250.000/mes", "Helisa nube $226.800/mes", "Proplógica base $49.900/mes beta", "Kovive360 desde $70.000/mes", "Propiedata asambleas virtual desde $1.650.000"). São **afirmações do vendor Portea, não verificadas** — ver fichas de SIPHO, Kipo e Helisa. Divergência: a página da SIPHO dá $70.000 a $95.000/mes (ver ficha 11).
- **Status:** verificado nas páginas principais; marketplace/licitação/reloj **[NÃO VERIFICADO]**.

### 11. SIPHO
- **Páginas lidas:** `https://sipho.com.co/` (home e FAQ, 460 linhas, leitura integral). Data: 2026-12-08.
- **(a) Serviços vendidos:** SaaS de PH (contabilidade NIIF/DIAN, portaria, citofonía, asambleas) com módulos vendidos separadamente ou em plano "Todo incluido". Serviço de contabilidade e fiscal para conjuntos e centros comerciais.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | Portaria digital: visitantes registrados pelo vigia, autorizados pelo residente no celular; minuta digital e assinada; controle de estacionamento de visitantes com placa e tarifa; paquetaria com notificação "tu paquete llegó"; botão SOS na app do residente | sipho.com.co (2026-12-08) |
| Citofonía | Chamada por rede celular ao celular ou fixo do residente, número oculto, sem internet, sem cabeamento e sem app do residente (Habeas Data/Lei 1581) | sipho.com.co (2026-12-08) |
| Financeiro / cartera | Cuotas e juros de mora; cartera por imóvel; orçamento anual com execução em tempo real; fundo de imprevistos; conciliação bancária automática; contas a pagar e tesouraria | sipho.com.co (2026-12-08) |
| Contabilidade / fiscal | PUC; facturación electrónica DIAN; NIIF com notas e referências; exógena 12 formatos (1001, 1003, 1005–1012, 2275, 2276); IVA, retenção e ReteICA; leitura automática de faturas de fornecedores (e-mail/foto); app para contador com conciliação, estados financeiros e relatórios DIAN | sipho.com.co (2026-12-08) |
| Assembleias / governo | Quórum ao vivo; votação eletrônica por coeficiente; poderes; ata automática; apresentação e informe NIIF gerados para a assembleia; presencial, virtual ou mista. "SIPHO não opera nem grava a assembleia" | sipho.com.co (2026-12-08) |
| PQRS / comunicações | PQRS pela app com fotos, estados e prazos; conversão em tarefa para manutenção; comunicados e circulares | sipho.com.co (2026-12-08) |
| RH / nómina | Não encontrado nas páginas lidas | — |
| Fornecedores / OT | Lançamento de faturas de fornecedores; tarefas de manutenção a partir de PQRS | sipho.com.co (2026-12-08) |
| IA / agentes | Não observado nas páginas lidas | — |
| IoT / hardware | Citofonía sem app e sem cabeamento; controle de estacionamento | sipho.com.co (2026-12-08) |
| Pagos / Wompi / PSE | PSE, Nequi, Daviplata, Visa/Mastercard, American Express | sipho.com.co (2026-12-08) |
| Marketplace de serviços | Não encontrado | — |
| Reservas / espaços | Não encontrado nas páginas lidas | — |
| App residente | 5 apps (Administradores, Residentes, Citofonía, Vigilantes, Gestión Financiera); app do residente com visitantes, SOS, PQRS | sipho.com.co (2026-12-08) |
| Transparência / rendição | Balanço, resultado, fluxo de caixa; apresentação e informe NIIF para a assembleia | sipho.com.co (2026-12-08) |
| Outras | Centros comerciais; suporte por WhatsApp ilimitado; capacitação inicial incluída | sipho.com.co (2026-12-08) |

- **(c) IA e segurança:** IA não observada. Segurança: nuvem Microsoft Azure com "99,9% de disponibilidad" (autodeclaração); Lei 1581 (autodeclaração).
- **Preços (publicados pelo vendor, 2026-12-08):** Citofonía + App Residentes desde $70.000/mes; Contabilidad + App Residentes desde $60.000/mes; Todo incluido desde $95.000/mes; até 20 imóveis, valor cresce com o número de imóveis; 10% de desconto com pagamento anual antecipado; 10 dias de teste grátis, sem cartão e sem permanência.
- **Divergência de preço:** a página da Portea cita "SIPHO $181.500/mes" — diferente do valor publicado pela própria SIPHO. Usar o da SIPHO; o da Portea fica **[NÃO VERIFICADO]**.
- **Status:** verificado (home e FAQ integrais).

### 12. iHabitar
- **Páginas lidas:** `https://ihabitar.com/` (home e seções de FAQ, 346 linhas, leitura integral). Data: 2026-12-08.
- **(a) Serviços vendidos:** SaaS de PH com apps gratuitas para residentes, pessoal e convidados. Módulo contábil **iHabitar Contable** contratado à parte. Golden Pass é compra única do residente. Comissão de pasarela trasladável ao pagador, mostrada antes do pagamento.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | QR de acesso; código de acesso escrito para contingência; busca por placa; registro de visitas pela app de portaria; piscina com QR e cupo; Mi QR (muda a cada minuto) | ihabitar.com (2026-12-08) |
| Câmeras / vídeo | Não observado | — |
| Financeiro / cartera | Cuotas por coeficiente (Lei 675); mora com teto de 1,5× o juro bancário corrente; cartera por idade; estado de conta; conciliação bancária | ihabitar.com (2026-12-08) |
| Contabilidade / fiscal | Partida dobrada; retenção e reteIVA; orçamento; conciliação bancária; resoluções DIAN (módulo pago à parte) | ihabitar.com (2026-12-08) |
| Assembleias / governo | Assembleias com voto ao vivo (presencial, videochamada ou mista); quórum e resultados ao vivo; delegação de voto; unidades em mora marcadas como não elegíveis; assinatura eletrônica de atas, contratos e inventário ("Mi oficina") | ihabitar.com (2026-12-08) |
| PQRS / comunicações | Comunicados e notificações; canais de PQRS não detalhados nas páginas lidas | ihabitar.com (2026-12-08) |
| RH / nómina | Não encontrado | — |
| Fornecedores / OT | Não encontrado nas páginas lidas | — |
| IA / agentes | Não observado | — |
| IoT / hardware | Citofonía virtual (não hardware) | ihabitar.com (2026-12-08) |
| Pagos / Wompi / PSE | Nequi, PSE, botão Bancolombia, cartão de crédito/débito via Wompi, parcelamento de 1 a 48 vezes; upload de comprovante de transferência com aprovação/rejeição pela administração | ihabitar.com (2026-12-08) |
| Marketplace de serviços | Domicílios (anúncio de entregas) | ihabitar.com (2026-12-08) |
| Reservas / espaços | Reservas com depósito e bloqueio por inadimplência | ihabitar.com (2026-12-08) |
| App residente | App residente gratuita (Android, iOS, web); "101 funcionalidades documentadas" (texto da home) | ihabitar.com (2026-12-08) |
| Transparência / rendição | Atas e documentos assinados eletronicamente | ihabitar.com (2026-12-08) |
| Outras | Golden Pass (compra única do residente); seção de perguntas frequentes | ihabitar.com (2026-12-08) |

- **(c) IA e segurança:** IA não observada. Segurança: ingresso sem senha (documento + código único, registro de dispositivo); aprovação humana de acessos; isolamento por conjunto (texto da home).
- **Preços (publicados, 2026-12-08):** apps residente, pessoal e convidados gratuitas; iHabitar Contable e Golden Pass com preço **[NÃO VERIFICADO]** (sem valor na página lida).
- **Observação:** base diz "3 apps (Residente/Staff/Contable)"; a página atual diz 4 apps (Residentes, Staff, Invitados, Contable). Atualizar a base.
- **Status:** verificado.

### 13. ConjuntosApp
- **Páginas lidas:** `https://conjuntosapp.co/` (home e planos, 343 linhas, leitura integral). Data: 2026-12-08.
- **(a) Serviços vendidos:** SaaS de conjuntos por assinatura (mensal, trimestral, anual). Migração gratuita a partir de Excel (claim). Assistente de WhatsApp.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | QR de visitantes com verificação; citofonía no celular; controle de estacionamento | conjuntosapp.co (2026-12-08) |
| Câmeras / vídeo | Não observado | — |
| Financeiro / cartera | Cuota de administración com reportes de mora; PSE, Bancolombia, Nequi, Bre-B, cartão | conjuntosapp.co (2026-12-08) |
| Contabilidade / fiscal | **Não observado** na home e planos (base aponta como lacuna — confirmado). Estado de conta por apartamento | conjuntosapp.co (2026-12-08) |
| Assembleias / governo | Assembleias com voto por coeficiente e enquetes; libro de actas | conjuntosapp.co (2026-12-08) |
| PQRS / comunicações | PQRS e quejas; anuncios e circulares; notificações no app; chat com push; assistente WhatsApp (PQRS, dívidas, reservas) | conjuntosapp.co (2026-12-08) |
| RH / nómina | Não encontrado | — |
| Fornecedores / OT | Perfil "Todero" para manutenção (texto da home) | conjuntosapp.co (2026-12-08) |
| IA / agentes | "Informes de gestión con IA" (claim) | conjuntosapp.co (2026-12-08) |
| IoT / hardware | Não observado | — |
| Pagos / Wompi / PSE | PSE, Bancolombia, Nequi, Bre-B, tarjeta | conjuntosapp.co (2026-12-08) |
| Marketplace de serviços | Não observado | — |
| Reservas / espaços | Reservas de zonas comuns em todos os planos | conjuntosapp.co (2026-12-08) |
| App residente | Directório de residentes; avisos; notificações | conjuntosapp.co (2026-12-08) |
| Transparência / rendição | Informes de gestión | conjuntosapp.co (2026-12-08) |
| Outras | Trial de 7 dias sem cartão; migração gratuita em 24h a partir de Excel (claim); "100+ unidades" e "miles de unidades" (marketing, não verificado) | conjuntosapp.co (2026-12-08) |

- **(c) IA e segurança:** IA: "informes de gestión con IA" (claim sem detalhe). Segurança: "cumplimos al 100%" Lei 1581 (autodeclaração **[NÃO VERIFICADO]**).
- **Preços (publicados, 2026-12-08):** a partir de $96.000 COP/mês no plano anual (equivale a economia de $288.000/ano vs mensal de $120.000); trimestral $108.000/mês; mensal $120.000.
- **Divergência:** base cita "landing verificada 2026-12-08 — title/meta confirmam … conciliação". No corpo lido não há "conciliação" — marcado **[NÃO VERIFICADO]** pelo corpo.
- **Status:** verificado (corpo); conciliação no meta não verificada.

### 14. Homyco
- **Páginas lidas:** `https://homyco.com.co/` (home, planos e FAQ, 376 linhas, leitura integral). Data: 2026-12-08.
- **(a) Serviços vendidos:** SaaS de PH com plano Esencial grátis; Pro e Plan 360° pagos. Pagamento de administração e link de pagamento. Módulo CLARITY (contabilidade com IA) no Plan 360°.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | Citofonía virtual (via app, push); controle de acessos (Pro); botão de pânico SOS (Pro): alerta a portaria e localização por WhatsApp a contatos | homyco.com.co (2026-12-08) |
| Câmeras / vídeo | Não observado | — |
| Financeiro / cartera | Pagamento de administração e link de pagamento; cartera morosa com alertas e KPIs financeiros em tempo real (360°); prefacturación automática (360°); tesouraria CI/CE (Dashboard CLARITY) | homyco.com.co (2026-12-08) |
| Contabilidade / fiscal | CLARITY: PUC + NIIF; faturação eletrônica DIAN; asistente IA contable; "Cloud Nativo" (termo de marketing) | homyco.com.co (2026-12-08) |
| Assembleias / governo | Não encontrado nas páginas lidas | — |
| PQRS / comunicações | Comunicados em massa com confirmação de leitura; PQRS digital | homyco.com.co (2026-12-08) |
| RH / nómina | Nómina automática (texto do Dashboard CLARITY) | homyco.com.co (2026-12-08) |
| Fornecedores / OT | Não encontrado | — |
| IA / agentes | "Asistente IA contable" (claim) | homyco.com.co (2026-12-08) |
| IoT / hardware | Citofonía virtual (sem hardware) | homyco.com.co (2026-12-08) |
| Pagos / Wompi / PSE | PSE, cartão, link de pagamento | homyco.com.co (2026-12-08) |
| Marketplace de serviços | Não encontrado | — |
| Reservas / espaços | Reserva de zonas sociais (Pro) | homyco.com.co (2026-12-08) |
| App residente | Paquetaria com foto (notificação); notificações de serviços públicos | homyco.com.co (2026-12-08) |
| Transparência / rendição | KPIs financeiros em tempo real (360°) | homyco.com.co (2026-12-08) |
| Outras | Plano "360°" = assinatura com KPIs; "Implementación ágil"; 4.000+ hogares, 48h implementação, 24/7 (marketing) | homyco.com.co (2026-12-08) |

- **(c) IA e segurança:** IA: CLARITY/assistente IA contable (claim sem detalhe técnico). Segurança: botão SOS; "24/7" (marketing). Não há descrição de controles técnicos.
- **Preços (publicados, 2026-12-08, para 50 unidades):** Esencial $0 (citofonía, comunicados, pasarela de pagos); Pro $48.000/mes (ou $576.000/ano pago único; $960 por apto/mes); Plan 360° $81.600/mes (ou $979.200/ano pago único; $1.632 por apto/mes).
- **Divergência:** base descreve Homyco como "Similar PH Fácil light" com "DIAN/NIIF (copy)". A home atual mostra contabilidade PUC+NIIF, nómina e IA contable no 360°, com preço. Atualizar a base.
- **Status:** verificado.

### 15. Kipo
- **Páginas lidas:** `https://kipo.app/` e `https://kipo.app/#caracteristicas` (leitura integral). Data: 2026-12-08.
- **(a) Serviços vendidos:** SaaS de comunicação e participação com plano Esencial grátis e "Extras" pagos sob cotação. Implementação com equipe própria (texto).

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | Anúncio de visitantes; controle de encomendas; "Extras": detecção de placas (pago) | kipo.app (2026-12-08) |
| Câmeras / vídeo | Não observado | — |
| Financeiro / cartera | **Não observado** na home (base aponta recaudo/conciliação — não confirmado) | kipo.app (2026-12-08) |
| Contabilidade / fiscal | Não observado | — |
| Assembleias / governo | Votações e enquetes; solicitudes (PQS); "mejores asambleas" (texto de benefício, sem módulo de quórum descrito) | kipo.app (2026-12-08) |
| PQRS / comunicações | Notícias e anúncios; carteleras; solicitudes (PQS); notificações push | kipo.app (2026-12-08) |
| RH / nómina | Não observado | — |
| Fornecedores / OT | **Não observado** na home (base aponta mantenimiento, proveedores, licitação — não confirmado) | kipo.app (2026-12-08) |
| IA / agentes | Não observado | — |
| IoT / hardware | Não observado | — |
| Pagos / Wompi / PSE | Não observado na home | kipo.app (2026-12-08) |
| Marketplace de serviços | Não observado | — |
| Reservas / espaços | Não observado | — |
| App residente | Notícias, votações, solicitudes, push; usuários e armazenamento ilimitados (plano grátis) | kipo.app (2026-12-08) |
| Transparência / rendição | Não observado | — |
| Outras | Plano grátis "sem custos ocultos e não é teste"; 10% de desconto na anualidade dos Extras; sem permanência | kipo.app (2026-12-08) |

- **(c) IA e segurança:** IA não observada. Segurança: apenas "Protección de Datos Personales" e "nos enfocamos en la privacidad" (texto genérico).
- **Preços (publicados, 2026-12-08):** Esencial grátis; Extras sob cotação. **O preço "Profesional $250.000/mes" não aparece na home do kipo.app**; aparece apenas em afirmação da Portea → **[NÃO VERIFICADO]**.
- **Divergência:** base diz "recaudo/conciliação como gancho" e "landing 2026-12-08: mantenimiento, proveedores, licitação". A home lida (2026-12-08) não mostra esses itens. Marcados **[NÃO VERIFICADO]** até confirmação em página de produto.
- **Status:** verificado (home); funcionalidades financeiras e de fornecedores **não verificadas**.

### 16. Copropio
- **Páginas lidas:** `https://copropio.app/` (leitura integral). Data: 2026-12-08.
- **(a) Serviços vendidos:** SaaS multi-edifício com preço por unidade (mínimo por edifício); demo de 15 minutos; 30 dias grátis, sem permanência.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | Residente pré-avisa visitante; QR único com expiração; vigilante valida QR e pode negar com motivo; bitácora descarregável em CSV | copropio.app (2026-12-08) |
| Câmeras / vídeo | Não observado | — |
| Financeiro / cartera | Cuotas automáticas; dashboard de recaudo, mora e egresos por edifício | copropio.app (2026-12-08) |
| Contabilidade / fiscal | Não observado na home (apenas leitura de faturas) | — |
| Assembleias / governo | Não observado | — |
| PQRS / comunicações | Notificações ao residente | copropio.app (2026-12-08) |
| RH / nómina | Não observado | — |
| Fornecedores / OT | Escaneio de faturas com câmera: lê fornecedor, valor, datas e categoria | copropio.app (2026-12-08) |
| IA / agentes | Não rotulado como IA; OCR de faturas | copropio.app (2026-12-08) |
| IoT / hardware | Não observado | — |
| Pagos / Wompi / PSE | Não observado na home | — |
| Marketplace de serviços | Não observado | — |
| Reservas / espaços | Não observado | — |
| App residente | Pré-avisos; notificações; QR | copropio.app (2026-12-08) |
| Transparência / rendição | Dashboard por edifício; bitácora CSV | copropio.app (2026-12-08) |
| Outras | Operação tripartite residente/administrador/vigilante | copropio.app (2026-12-08) |

- **(c) IA e segurança:** OCR de faturas (não rotulado como IA). Segurança: QR com expiração; bitácora exportável. Sem descrição de controles técnicos.
- **Preços (publicados, 2026-12-08):** $2.500 por unidade/mês, mínimo $75.000 por edifício; 30 dias grátis, sem permanência.
- **Divergência:** base cita "WhatsApp" para Copropio; não encontrado na home lida → **[NÃO VERIFICADO]**.
- **Status:** verificado (home).

### 17. Gestor PH
- **Páginas lidas:** `https://gestorph.com/` (home e FAQ, leitura integral). Data: 2026-12-08.
- **(a) Serviços vendidos:** serviço de assembleia virtual cobrado por hora (3 faixas de usuários). Não é plataforma de gestão completa.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | Não observado | — |
| Câmeras / vídeo | Não observado | — |
| Financeiro / cartera | Não observado | — |
| Contabilidade / fiscal | Não observado | — |
| Assembleias / governo | Perfil único de assembleísta; votação em tempo real; registro em massa; perguntas decisórias; controle de quórum por coeficiente; administrador e revisor fiscal como anfitriões; pedir a palavra | gestorph.com (2026-12-08) |
| PQRS / comunicações | Não observado | — |
| RH / nómina | Não observado | — |
| Fornecedores / OT | Não observado | — |
| IA / agentes | Não observado | — |
| IoT / hardware | Não observado | — |
| Pagos / Wompi / PSE | Não observado | — |
| Marketplace de serviços | Não observado | — |
| Reservas / espaços | Não observado nas páginas lidas (base cita reservas) | — |
| App residente | Acesso por correio + unidade | gestorph.com FAQ (2026-12-08) |
| Transparência / rendição | Ata da assembleia | gestorph.com (2026-12-08) |
| Outras | Blog de 2021 sobre Decretos 398/579; FAQ diz que conselho pode contratar só se não houver administrador ou revisor fiscal (ata assinada) | gestorph.com (2026-12-08) |

- **(c) IA e segurança:** IA não observada. Segurança: FAQ diz que não solicita dados sensíveis; sem controle técnico descrito.
- **Preços (publicados, 2026-12-08, por hora):** $99.000 (até 30 usuários, 1 assembleia extraordinária de 2h); $150.000 (31–99 usuários); $200.000 (100–200 usuários).
- **Divergências:** base cita WhatsApp e reservas para Gestor PH — não encontrados na home lida (**[NÃO VERIFICADO]**).
- **Status:** verificado (home e FAQ).

### 18. Helisa PH
- **Páginas lidas:** `https://helisa.com/producto/licencia-helisa-propiedad-horizontal/`, `https://helisa.com/producto/cloud-propiedad-horizontal-colegios/`, `https://helisa.com/ayudas-helisa/propiedad-horizontal-colegios/propiedad-horizontal/propiedad-horizontal-2/`, `https://helisa.com/categoria-producto/propiedad-horizontal/`, `https://helisa.com/` (home). Data: 2026-12-08.
- **Falha de leitura:** `https://helisa.com/productos/propiedad-horizontal` (URL da base) retorna **imagem** (`Propiedad-Horizontal.png`), não a página. Registrado como falha de página; a landing não foi lida.
- **(a) Serviços vendidos:** software ERP contábil para PH (licença e nuvem), com faturação eletrônica e documentos eletrônicos; nómina e outros produtos separados; cursos virtuais; suporte técnico gerenciado.

| Área | Recursos (produto) | Fonte |
|---|---|---|
| Portaria / acesso | Não observado (produto de back-office) | — |
| Câmeras / vídeo | Não observado | — |
| Financeiro / cartera | Cartera de copropiedades; relatórios de estado de cartera, movimentos e saldos por imóvel; cuentas de cobro; condonaciones e exenções; anticipos; sanciones extemporáneas; importação de pagamentos bancários por arquivo | helisa.com/ayudas (2026-12-08), /producto/cloud (2026-12-08) |
| Contabilidade / fiscal | NIIF com conciliação fiscal; centros de costo; facturação eletrônica e documento soporte até 6.000 validações/ano (plano nuvem PH) | helisa.com/producto (2026-12-08) |
| Assembleias / governo | Não observado | — |
| PQRS / comunicações | Canal PQRS no site (link externo) | helisa.com (2026-12-08) |
| RH / nómina | Nómina separada (produto Helisa Cloud Nómina, fora do escopo PH) | helisa.com (2026-12-08) |
| Fornecedores / OT | Proveedores y contratos; control de proveedores | helisa.com/producto (2026-12-08) |
| IA / agentes | Não observado | — |
| IoT / hardware | Não observado | — |
| Pagos / Wompi / PSE | "Pagar Facturas PSE" (página da própria Helisa, para pagamentos à empresa) | helisa.com (2026-12-08) |
| Marketplace de serviços | Não observado | — |
| Reservas / espaços | Não observado | — |
| App residente | Não observado | — |
| Transparência / rendição | Presupuesto por períodos; informes contábeis, de cartera, de presupuesto e de auditoria | helisa.com (2026-12-08) |
| Outras | Helisa Cloud PH/Colégios: plano para 3 usuários; cursos virtuais de PH; Helisa Conekta (sem link) | helisa.com (2026-12-08) |

- **(c) IA e segurança:** IA não observada. Segurança: nuvem com "políticas de seguridad" (texto do produto); política de segurança da informação e SAGRILAFT publicadas (páginas legais).
- **Preços (publicados, 2026-12-08):** Helisa Cloud PH/Colégios $226.800/mês para 3 usuários (usuário adicional $55.000); Licença PH "desde $2.807.805" (página de produto; valor sem data de vigência visível); Cloud Plus $396.900; Cloud Estándar $249.480; Cloud Básico $192.780.
- **Divergências:** base diz "app residente/portería" é lacuna — confirmado que o produto PH não tem app de residente nem portaria nas páginas lidas. Base aponta URL `helisa.com/productos/propiedad-horizontal`, que não é legível (imagem).
- **Status:** parcial.

---

## 3. Funcionalidades novas desde a base de 2026-12-09

Observação: a base traz data 2026-12-09, posterior à coleta (2026-12-08). "Novo" aqui significa: aparece nas páginas lidas e não está na descrição da base para o vendor.

- **Portea:** câmeras integradas e streaming; reconhecimento facial e integração de hardware (Akuvox, ZKTeco, Hikvision, Dahua, AccessPRO, BFT, LiftMaster, NAS); operação em México; preço de Arturo IA ($4.570.000/mes) e planos anuais por faixa de aptos; asamblea a partir de $850.000; código de integridad no acta; casilleros eletrônicos.
- **SIPHO:** 5 apps (base cita "5 apps" — mantido); citofonía sem app; controle de estacionamento com tarifa; centros comerciais.
- **iHabitar:** 4 apps (base diz 3); Mi QR; Golden Pass; parcelamento de até 48 vezes via Wompi; 101 funcionalidades documentadas.
- **ConjuntosApp:** informes de gestión com IA; assistente WhatsApp; Bre-B; migração gratuita a partir de Excel.
- **Homyco:** planos com preço (Pro e 360°); botão SOS; CLARITY com KPIs e IA contable; nómina automática.
- **Kipo:** plano Esencial grátis com ilimitados; Extras (detecção de placas) sob cotação.
- **Copropio:** OCR de faturas com câmera; bitácora CSV.
- **Gestor PH:** preços por hora em 3 faixas.
- **Helisa PH:** preços de Cloud PH e licença PH; cursos PH; sem novidade funcional de produto PH.

## 4. Serviços não cobertos pela base

- **Hardware e instalação:** Portea (controle de acesso, portões, câmeras por aliados); SIPHO (celular de portaria opcional).
- **Portaria remota com IA e aliança:** Portea + Portero Seguro (Arturo IA). Portea afirma que não presta vigilância.
- **Operação internacional:** Portea Colômbia e México.
- **Serviços de assessoria/outsourcing:** iHabitar (módulo contábil à parte); Helisa (suporte de 240 min/ano no plano cloud PH; parametrização cobrada à parte).
- **Cobrança de pasarela e comissão:** iHabitar (comissão trasladável ao pagador); Helisa (Pagar Facturas PSE para receber).
- **Monetização do residente:** iHabitar Golden Pass (compra única).
- **Assembleias por hora ou por evento:** Gestor PH; Portea (por assembleia).
- **Produtos adjacentes da Helisa:** Helisa Cloud Nómina (desde $260.820, fora do PH); Helisa Conekta (sem link).
- **Infra em nuvem:** SIPHO (Microsoft Azure); Helisa (nuvem própria, sem fornecedor citado).
- **Telecom / mídia / locação / seguros / fintech de bolso:** não encontrados nas páginas lidas.

## 5. Divergências com a base (resumo)

| Vendor | Base diz | Leitura 2026-12-08 |
|---|---|---|
| Portea | marketplace, licitação, reloj (landing 2026-12-08) | **Não confirmado** (termos não aparecem na home de 787 linhas) |
| SIPHO | Nequi/wallets como lacuna | Nequi, Daviplata e cartão presentes; lacuna de wallets não se sustenta |
| iHabitar | 3 apps | 4 apps |
| ConjuntosApp | conciliação no meta | Não aparece no corpo lido |
| Homyco | "Similar PH Fácil light" | Planos com preço, contabilidade PUC+NIIF, nómina, IA no 360° |
| Kipo | recaudo/conciliação, mantenimiento, proveedores, licitação | **Não confirmado** na home |
| Copropio | WhatsApp | Não encontrado |
| Gestor PH | WhatsApp e reservas | Não encontrados |
| Helisa PH | landing de produto (URL da base) | URL retorna imagem; usado produto e categoria |

Preço de SIPHO citado pela Portea ($181.500/mes) diverge do publicado pela SIPHO ($70.000–$95.000/mes). Prevalece o da SIPHO.

---

## 6. Resumo

- Lote 2 (vendors 10–18) revisado em 2026-12-08 com leitura das páginas primárias; 8 de 9 com leitura integral da home.
- Helisa PH: landing `/productos/propiedad-horizontal` não legível (retorna imagem); usadas páginas de produto e categoria (parcial).
- Portea: preços e assembleia publicados; marketplace/licitação/reloj **não confirmados**; Arturo IA com preço publicado.
- SIPHO: preços e contabilidade NIIF/DIAN confirmados; preço de terceiro (Portea, $181.500) diverge.
- Kipo: recaudo, mantenimiento, proveedores e licitação **não confirmados** na home; plano grátis confirmado.
- ConjuntosApp e Homyco: preços publicados; Homyco tem IA contable e DIAN no 360°.
- Divergências com a base listadas na seção 5; base usa data 2026-12-09, posterior à coleta.
- Sem claims jurídicos de descumprimento; claims de segurança e IA são do vendor, sem auditoria.
