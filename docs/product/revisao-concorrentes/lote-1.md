# Revisão de concorrentes — Lote 1 (vendors 1–9)

**Escopo:** vendors 1 a 9 da tabela de [analise-concorrentes-completa.md](../analise-concorrentes-completa.md) (linhas 51–247): PH Fácil, SmartPH/Sophi, Edifia, Conjunto Cerrado App, HogarPH, Mi Conjunto, VecinoAI, Vecindapp, Propiedata.
**Data de acesso de todas as leituras:** 2026-12-08. (A base diz "evidência de 2026-12-09"; esta revisão usa 2026-12-08. Ver divergências.)
**Método:** `web_search` para localizar páginas, depois leitura direta das páginas de home, produto, preço e FAQ listadas em cada vendor. Snippets de busca são marcados como parciais.

**Legenda de status (campo d):**
- **verificado**: home e páginas de produto/preço lidas no acesso de 2026-12-08.
- **parcial**: só parte das páginas lida, ou preço vindo de snippet, ou página de preço indisponível.
- **não verificado [NÃO VERIFICADO]**: sem leitura direta da página.

**Convenções:** "[V]" = afirmação do próprio vendor na página lida (não é verificação independente). Métricas de clientes, avaliações e economia de tempo são autodeclaradas. Moeda "$" sem sigla é indicada como "$ (moeda não explícita)" quando a página não diz COP.

---

## Resumo de status

| # | Vendor | URL usada | Páginas lidas | Status | Preço público |
|---|---|---|---|---|---|
| 1 | PH Fácil | https://phfacil.com/ | home (`#precios`), /auth/login | parcial | Sim (por unidade/mês; moeda não explícita) |
| 2 | SmartPH / Sophi | https://smartph.co/ | home, /sophi, /modulos | verificado (preço parcial) | Não encontrado [NÃO VERIFICADO] |
| 3 | Edifia | https://edifia.com.co/ | home, /licencia-personal, /modulo-contable, /residentes, /licencia-porteria, /contacto | parcial (preço) | Snippet de busca: Licencia Personal $38.900 COP/mês; página /precios redirecionou para /contacto |
| 4 | Conjunto Cerrado App | https://conjuntocerrado.com/ | home (com preços) | verificado | Sim (COP; 5 planos) |
| 5 | HogarPH | https://hogarph.com/ | home (2 blocos) | verificado | Sim (COP/mês; 3 faixas) |
| 6 | Mi Conjunto | https://miconjunto.co/ | home, /otto-ai.html, /asambleas-virtuales.html; /precios = 404 | parcial | Não encontrado [NÃO VERIFICADO] |
| 7 | VecinoAI | https://vecinoai.co/ | home, /software-propiedad-horizontal/, /whatsapp-propiedad-horizontal/; /precios = home | verificado | "Desde $150.000 COP/mês" (faixas por unidades) |
| 8 | Vecindapp | https://vecindapp.com.co/ (URL da base: vecindapp.co) | home, /asambleas/, /citofonia-virtual-vecindapp/, /precios/, /precios/software-para-propiedad-horizontal/, /precios/asambleas/ | verificado | Sim (COP/ano para software; COP/evento para assembleias) |
| 9 | Propiedata | https://www.propiedata.com/software-administracion-propiedad-horizontal/ | home, /precios-plataforma/, /control-de-acceso/, /app-residentes-propiedad-horizontal/ | verificado (matriz de funções sem marcações extraídas) | Sim (planos anuais; moeda não explícita) |

---

## 1. PH Fácil

**Fontes:** https://phfacil.com/ (home, seção `#precios`), https://phfacil.com/auth/login. Acesso 2026-12-08.
**Falha registrada:** https://phfacil.com.co/ falhou com `ERR_TLS_CERT_ALTNAME_INVALID` / `ERR_CERT_COMMON_NAME_INVALID` (certificado inválido). Usado o domínio `phfacil.com`. https://phfacil.com/precios retornou a tela de login.

**(a) Serviços vendidos:** SaaS por assinatura por unidade/mês com plano gratuito. Programa para constructoras: 24 meses do plano Empresarial grátis para novos projetos PH [V]. Integração com Siigo Nube [V]. Empresa: Webcol Group S.A.S. (rodapé do login/home) [V]. Não foram vistos hardware, pagamentos próprios, seguros ou marketplace.

**(b) Recursos por área:**

| Área | Recursos (fonte: home, acesso 2026-12-08) |
|---|---|
| Portaria / acesso | Visitantes com QR (Gratis); correspondência/paquetería; parqueaderos (Empresarial). Citofonía e hardware: não encontrados. |
| Financeiro / cartera | Cartera e cuotas (Empresarial); relatórios CSV/PDF (Empresarial). |
| Contabilidade / fiscal | Integração Siigo Nube (Empresarial). DIAN e NIIF: não encontrados no home (a base cita "DIAN (copy)"). |
| Asambleas / gobierno | Coeficientes, votações e atas (Básico em diante). |
| PQRS / comunicações | PQRS "com radicado formal" com referência à Ley 675 (Gratis); notificações em massa por WhatsApp (Gratis limitado; Empresarial completo). |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Manutenção e OT com proveedores e evidências fotográficas (Gratis: manutenção básica). |
| IA / agentes | "Asistente de IA para propiedad horizontal", sem detalhes [NÃO VERIFICADO quanto a funções]. |
| IoT / hardware | Não encontrado. |
| Pagos / PSE | Não encontrado no home. |
| Marketplace | Não encontrado. |
| Reservas / espaços | Reservas (Básico em diante). |
| App residente | Portal do residente via convite e QR único; login com Google. |
| Transparência / rendição | Não encontrado como módulo específico. |
| Outras | Carga em massa de usuários (Excel/CSV); correspondência; reportes. |

**Planos (home, `#precios`) [V]:**
- Gratis: $0. Usuários, visitantes QR, PQRS, manutenção básica, WhatsApp limitado.
- Básico: $1.000 por unidade/mês. Adds reservas e assembleias/votações. Sem cartera nem parqueaderos.
- Empresarial: $1.500 por unidade/mês. Adds cartera/cuotas, parqueaderos, relatórios, WhatsApp massivo, integração Siigo Nube.
- Moeda: "$" sem sigla. COP presumido, [NÃO CONFIRMADO NA PÁGINA].
- Promoções: 6 meses de Empresarial grátis no cadastro; 24 meses grátis para constructoras (novos projetos PH).

**(c) Claims de IA e segurança:**
- IA: "asistente de IA para propiedad horizontal", sem descrição de funções.
- Segurança: "99.9% uptime garantizado"; SaaS 24/7 [V, autodeclarado]. Login com Google. Nenhuma certificação ou política de dados encontrada.

**(d) Verificação:** 2026-12-08. **Status: parcial.** Home e login lidos. Página de preço redireciona para login. Preço de referência: [V], moeda não explícita.

---

## 2. SmartPH / Sophi

**Fontes:** https://smartph.co/ (home), https://smartph.co/sophi, https://smartph.co/modulos. https://smartph.co/precios retornou o conteúdo da home (sem página de preço). Acesso 2026-12-08. Busca indicou "+40 módulos, 9 portales" (snippet, não verificado na página).

**(a) Serviços vendidos:** SaaS integral com app web e nativa (Google Play, App Store, Microsoft Store) [V]. Citofonia conectada por VoIP [V]. Agente IA Sophi (chat, WhatsApp e voz) [V]. Migração de dados com mapeamento assistido por IA [V]. Preço por unidade/mês, sem permanência; trial de 15 dias (plano mensal) ou 2 meses (anual) [V, condições de cadastro].

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Visitantes QR; portaria digital (minuta, paquetes, contratistas com documentos, botão de emergência, parqueaderos) [V]; reconhecimento facial; integração de câmeras (Hikvision, Dahua, ONVIF, ZKTeco) [V]; citofonia conectada VoIP [V]. |
| Financeiro / cartera | Cartera e recaudo; PSE e pagamentos online; paz e salvo em PDF; cobrança escalonada (Ley 2300); orçamento e relatórios [V]. Importação/exportação de cartera com Siigo, World Office, Helisa e Mónica [V]. |
| Contabilidade / fiscal | Compatibilidade de importação/exportação com Siigo, World Office, Helisa, Mónica [V]. Exógena/DIAN: não encontrado no home (a base cita "exógena/DIAN"). |
| Asambleas / gobierno | Assembleias virtuais: quórum, voto por poder, ata assistida por IA, assinaturas [V]. |
| PQRS / comunicações | PQRS; comunicados; enquetes; classificados [V]. |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Manutenção e proveedores [V]. |
| IA / agentes | Sophi com 5 especialistas: Cobrança, Recepção, Negociação, Capacitação, Agenda [V]. Canais: chat, WhatsApp, chamada de voz [V]. "Executa ações sob controle do administrador" [V]. |
| IoT / hardware | Câmeras, reconhecimento facial e citofonia VoIP [V]. MQTT não encontrado. |
| Pagos / PSE | PSE e pagamentos online [V]. |
| Marketplace | Classificados entre vizinhos [V] (não é marketplace de serviços). |
| Reservas / espaços | Reservas [V]. |
| App residente | Apps em Google Play, App Store, Microsoft Store [V]. |
| Transparência / rendição | Relatórios de orçamento [V]. Prestação de contas: não encontrada como módulo. |
| Outras | Portais por perfil: residentes, administração, portaria, constructoras (Ley 1796), empresas administradoras [V]. Leis citadas: 675, 1801, 2300, 1755, 1581, 1796 [V]. |

**Caso citado pelo vendor (autodeclarado, [V]):** Castilla Imperial (Bogotá); 4.681 gestões; 277 h de economia (estimativa do sistema); 57 de 60 propostas aprovadas; 61,1% fora do horário de escritório; 99% sem falhas (4.671 de 4.720). Dados não verificados de forma independente.

**Presença [V]:** 80+ conjuntos, 16.000+ unidades; cliente no México (León, Guanajuato).

**(c) Claims de IA e segurança:**
- IA: Sophi "entrenado en la ley colombiana de PH" [V]; "aprueba propuestas" e "ejecuta acciones bajo control del administrador" [V].
- Segurança: não há certificação ou política de dados detalhada na leitura. Reconhecimento facial e câmeras citados como funções [V], sem descrição de controles.

**(d) Verificação:** 2026-12-08. **Status: verificado** nas páginas de produto. Preço: **[NÃO VERIFICADO]** (sem página pública de preço; /precios retorna home).

---

## 3. Edifia

**Fontes:** https://edifia.com.co/ (home), /licencia-personal, /modulo-contable, /residentes, /licencia-porteria, /contacto. Página https://edifia.com.co/precios redirecionou para /contacto (leitura de 2026-12-08). Preço Licencia Personal obtido de snippet de busca de `edifia.com.co/precios` (página truncada na leitura), portanto **parcial**.

**(a) Serviços vendidos:** SaaS com agente IA "Edifia" (chat) para 4 perfis: Administração, Portaria, Contadores e Residentes [V]. App residente "Edifia - Mi Conjunto" (App Store id6811909910; Google Play com.edifia.residentapp) [V]. Empresas administradoras: orçamento sob consulta [V]. Contato por e-mail info@edifiapp.com (domínio diferente do site) [V].

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Visitantes e autorizações; estacionamento de visitantes (tarifas, IVA); correspondência e domicílios; minuta; diretório e "chamadas pelo aplicativo" (não é citofonia de hardware) [V]; reservas e mudanças [V]. |
| Financeiro / cartera | Cartera; contas a pagar; faturação às unidades; tesouraria; orçamento; ativos fixos; demonstrações financeiras [V]. |
| Contabilidade / fiscal | Plano de contas; comprovantes; terceiros; informação exógena; impostos e retenções [V]. NIIF e DIAN não citados literalmente. |
| Asambleas / gobierno | Assembleias: procurações, votações [V]. Documentos com IA: transcrição de atas e relatórios [V]. |
| PQRS / comunicações | PQR; cartelera; comunicados [V]. |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Operação e manutenção: inventário de equipamentos, manutenções, proveedores, tarefas [V]. |
| IA / agentes | Agente conversacional "Edifia" para 4 perfis; "Edifia hace el trabajo. Tú revisas y confirmas" [V]. |
| IoT / hardware | Não encontrado. |
| Pagos / PSE | Não encontrado na leitura. |
| Marketplace | Não encontrado. |
| Reservas / espaços | Zonas comuns e reservas [V]. |
| App residente | Visitas, reservas, mascotas e veículos, comunicados, PQR, pacotes [V]. |
| Transparência / rendição | Não encontrado como módulo específico. |
| Outras | Usuários e papéis [V]. |

**Preço:**
- "Licencia Personal" PERSONAL: $38.900 COP/mês. Fonte: snippet de busca de edifia.com.co/precios, 2026-12-08 [parcial, não lido na página].
- Empresas administradoras: orçamento sob consulta [V].
- Home e /contacto têm CTA "Crear cuenta gratis" [V] (cadastro na app, não confirmado como plano gratuito).

**(c) Claims de IA e segurança:**
- IA: agente conversacional; transcrição de atas [V]. Nenhuma métrica de IA encontrada.
- Segurança: nenhuma certificação ou política de segurança encontrada na leitura [NÃO VERIFICADO].
- Nome: app residente "Edifia - Mi Conjunto" coincide com o nome usado pelo vendor 6 (Mi Conjunto). Registrar como risco de confusão.

**(d) Verificação:** 2026-12-08. **Status: parcial** (módulos verificados; preço só por snippet; /precios redirecionado).

---

## 4. Conjunto Cerrado App

**Fontes:** https://conjuntocerrado.com/ (home, com seção de preços), https://conjuntocerrado.com/society-signup (trial de 90 dias, [V]). Acesso 2026-12-08. Autor do site: Super Fibra SAS [V].

**(a) Serviços vendidos:** SaaS com portal por conjunto (subdomínio). Trial de 90 dias [V]. Conector Edge para sincronizar chips e portas com Hikvision (FAQ) [V].

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Controle de visitantes (registro, passes, autorização do residente); controle de acesso com Hikvision via conector Edge (chips e portas) [V]. |
| Financeiro / cartera | Cartera e cotas (recibos, paz e salvo, extratos); faturação automática (aluguéis, serviços públicos, cotas); pagamentos online pela "pasarela de pagos de su plan" [V]. PSE não citado. |
| Contabilidade / fiscal | Não encontrado. |
| Asambleas / gobierno | Não encontrado. |
| PQRS / comunicações | Comunicados; solicitudes [V]. |
| RH / nómina | Controle de pessoal dos fornecedores (assistência) [V]. |
| Proveedores / OT | Controle de pessoal de fornecedores [V]. |
| IA / agentes | Não encontrado. |
| IoT / hardware | Conector Edge com Hikvision [V]. |
| Pagos / PSE | Pasarela de pagos do plano; PSE não nomeado [V]. |
| Marketplace | Não encontrado. |
| Reservas / espaços | Reservas de áreas comuns [V]. |
| App residente | Não encontrado como app nativa. |
| Transparência / rendição | Painel de análise [V] (conteúdo não detalhado). |
| Outras | Parqueaderos [V]. |

**Planos (home) [V], COP. Válido para até 1.000 unidades por plano:**

| Plano | Mensal | Anual (1º ano) | Renovação anual |
|---|---|---|---|
| Esencial | $89.000 | $590.000 | $890.000 |
| Portería | $149.000 | $990.000 | $1.490.000 |
| Administración | $229.000 | $1.490.000 | $2.290.000 |
| Profesional | $349.000 | $2.290.000 | $3.490.000 |
| Integral | $499.000 | $3.290.000 | $4.990.000 |

- WhatsApp incluído em todos os planos, com cota de notificações; cota extra comprável [V].
- Suporte: só e-mail; meta de 24 horas úteis; e-mail limitado no fim de semana [V].

**(c) Claims de IA e segurança:**
- IA: nenhuma claim encontrada.
- Segurança: isolamento de dados por copropiedade [V]. Nenhuma certificação encontrada.
- **Qualidade:** depoimentos parecem template (nomes "GreenView"/"Lakeside") e rodapé com "Bond Hobbs Inc" e `support@example.com`. Não usar como evidência.

**(d) Verificação:** 2026-12-08. **Status: verificado** (home com preços).

---

## 5. HogarPH

**Fontes:** https://hogarph.com/ (home, 2 blocos de leitura). Acesso 2026-12-08. Contato via WhatsApp (link de vendas) [V].

**(a) Serviços vendidos:** SaaS multi-conjunto para administração, propietários/residentes, finanças e reservas [V]. Serviços à parte: domínio próprio ("disponível como serviço adicional, sujeito a disponibilidade") e módulo de assembleias e votações ("módulo adicional") [V]. Página web incluída no plano Integral [V].

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Vigilância; acessos por unidade; períodos de acesso [V]. |
| Financeiro / cartera | Cartera; pagamentos; acordos de pagamento; cotas extraordinárias [V]. PSE não citado. |
| Contabilidade / fiscal | Não encontrado (base cita DIAN/NIIF; não visto). |
| Asambleas / gobierno | Módulo adicional de assembleias e votações [V] (base: "asambleas" sem marcar como módulo pago). |
| PQRS / comunicações | Notificações internas e avisos [V]. PQRS não encontrado. |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Não encontrado. |
| IA / agentes | Não encontrado. |
| IoT / hardware | Não encontrado. |
| Pagos / PSE | Pagos registrados; não há PSE nomeado [V]. |
| Marketplace | Não encontrado. |
| Reservas / espaços | Zonas comuns; documentos financeiros habilitados para reservas [V]. |
| App residente | App mobile para proprietários: estado de conta, pagamentos, notificações, reservas [V]. |
| Transparência / rendição | Relatórios, histórico, auditoria [V]. |
| Outras | Usuários individuais; papéis e permissões; separação lógica por conjunto [V]. |

**Planos (home, COP/mês) [V]:**

| Plano | Preço | Faixa de unidades |
|---|---|---|
| Esencial | $185.000 | até 150 |
| Profesional | $230.000 | 151–449 |
| Integral | $310.000 | a partir de 450; página web incluída |

**(c) Claims de IA e segurança:**
- IA: nenhuma claim encontrada.
- Segurança: HTTPS; usuários individuais; papéis e permissões; separação lógica por conjunto; rastreabilidade [V]. Nenhuma certificação encontrada.

**(d) Verificação:** 2026-12-08. **Status: verificado** (home).

---

## 6. Mi Conjunto

**Fontes:** https://miconjunto.co/ (home), https://miconjunto.co/otto-ai.html, https://miconjunto.co/asambleas-virtuales.html. https://miconjunto.co/precios = 404. Não lido: /citofonia-virtual.html. Acesso 2026-12-08. Empresa: Mi Social Media SAS [V].

**(a) Serviços vendidos:** SaaS com 19 módulos [V]. Academia de capacitação (capacitacion.miconjunto.co) e web (web.miconjunto.co) [V]. Demo gratuita com "15 días de prueba completa" [V].

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Citofonia virtual ("0 cables", chamadas por celular ou fixo) [V]; pases QR; minuta com fotos; botão de pânico georreferenciado [V]; controle de bicicletas e estacionamento [V]; objetos perdidos [V]. |
| Financeiro / cartera | Cartera com pasarela bancária [V]; dashboard executivo [V]; Web Pro com controle de recaudo e descargas contábeis [V]. PSE não nomeado. |
| Contabilidade / fiscal | Descargas contábeis (Web Pro) [V]. DIAN não encontrado. |
| Asambleas / gobierno | Assembleias virtuais: quórum automático pelos coeficientes; votação com peso por coeficiente; voto secreto ou público; ata em PDF [V]. "100% validado por la Ley 675" [V, claim]. Convivência e multas com devido processo [V]. |
| PQRS / comunicações | PQRS com fotos, estados e prazos normativos [V]; comunicados push [V]; enquetes [V]. |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Não encontrado como módulo. |
| IA / agentes | Otto: assistente com IA sobre Ley 675 e regulamento interno; disponível 24/7 [V]. Busca vetorial no regulamento [V]. |
| IoT / hardware | Não encontrado além da citofonia virtual. |
| Pagos / PSE | Não encontrado nomeado. |
| Marketplace | Classificados entre vizinhos [V]. Encomendas [V]. |
| Reservas / espaços | Reservas de áreas comuns (aforo, depósitos) [V]. |
| App residente | Perfis multi-papel; cadastro de pets [V]. |
| Transparência / rendição | Dashboard executivo [V]. |
| Outras | Veículos (alertas SOAT e tecnomecânica) [V]; Mascotas; Encuestas; Multas. |

**(c) Claims de IA e segurança:**
- IA: Otto "responde a residentes 24/7" [V]. "Latência 0.8s" e "libera o 70% do tempo" [V, autodeclarado]. Otto cita o artigo aplicável em demo [V].
- Segurança: pânico georreferenciado [V]. Nenhuma certificação encontrada. Contadores "0" na home [observação, não confirmado].

**Preço:** não encontrado. Home sem valores; /precios = 404. **[NÃO VERIFICADO]**.

**Nome:** existe `miconjunto.app` (diretório de negócios, "MiConjunto") e app "Edifia - Mi Conjunto" (vendor 3). Ver risco de confusão.

**(d) Verificação:** 2026-12-08. **Status: parcial** (home e 2 subpáginas; preço não encontrado).

---

## 7. VecinoAI

**Fontes:** https://vecinoai.co/ (home), https://vecinoai.co/software-propiedad-horizontal/, https://vecinoai.co/whatsapp-propiedad-horizontal/. https://vecinoai.co/precios retornou a home (sem página de preço). Acesso 2026-12-08.

**(a) Serviços vendidos:** SaaS com agente IA 24/7 (WhatsApp, e-mail e Telegram) [V]. Diagnóstico gratuito e configuração acompanhada [V]. Plano "Desde $150.000 COP/mês" [V]. Teste de 30 dias sem cartão (FAQ) [V].

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Não encontrado (visitantes, citofonia ou controle de acesso não aparecem nas páginas lidas). |
| Financeiro / cartera | Não encontrado. Base cita "PSE" e cartera; não visto. |
| Contabilidade / fiscal | Não encontrado. Base cita "DIAN (copy)"; não visto. |
| Asambleas / gobierno | Minutas de assembleia: IA melhora atas; "Asambleas · Actas" no plano [V]. |
| PQRS / comunicações | PQR com radicado, classificação, prioridade e SLA [V]; notificação por e-mail; comunicados em massa multicanal [V]. |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Contratos com proveedores e histórico; e-mail do contrato vira thread [V]. |
| IA / agentes | Agente 24/7; classifica e prioriza PQR; sugere respostas; abre tickets; confirma reservas; redige comunicados; busca em documentos (RAG) [V]. |
| IoT / hardware | Não encontrado. |
| Pagos / PSE | Não encontrado. |
| Marketplace | Não encontrado. |
| Reservas / espaços | Reservas de zonas comuns com disponibilidade em tempo real pelo WhatsApp [V]. |
| App residente | Não há app: residentes usam WhatsApp, e-mail ou Telegram [V]. |
| Transparência / rendição | Histórico e rastreabilidade de cada conversa [V]. |
| Outras | Inbox unificado: WhatsApp, e-mail, Telegram [V]. Base documental (reglamento, contratos, actas) [V]. |

**Planos (home e /software-propiedad-horizontal/) [V]:** tudo incluído em todos os planos. Sem cobrança por usuário, conversa ou consulta à IA. Faixas por unidades: Starter até 100; Growth até 300; Business até 700; Enterprise 700 ou mais (múltiplos conjuntos). Preço por faixa: "Desde $150.000 COP/mês". Valores por faixa não publicados na leitura.

**(c) Claims de IA e segurança:**
- IA: "trazabilidad legal" 100% [V, claim]; "−80% solicitudes por teléfono" [V]; "−70% carga operativa" [V]; "<2 min tiempo de respuesta" [V]. Sem fonte independente.
- WhatsApp: "98% apertura" e "98% de los colombianos tienen WhatsApp" [V, sem fonte] [NÃO VERIFICADO].
- Segurança: cada comunicação "firmada con timestamp" [V]. Nenhuma certificação ou política de dados encontrada. Usa WhatsApp Business API com número dedicado [V].

**(d) Verificação:** 2026-12-08. **Status: verificado** (home e páginas de produto; preço por faixa não publicado).

---

## 8. Vecindapp

**Fontes:** https://vecindapp.com.co/ (home). A URL da base (`vecindapp.co`) retornou o conteúdo de `vecindapp.com.co`. Demais: /asambleas/, /citofonia-virtual-vecindapp/, /precios/, /precios/software-para-propiedad-horizontal/, /precios/asambleas/. https://vecindapp.com.co/erp = **404**. Acesso 2026-12-08. Razão social: INTUS ALIADO TECNOLÓGICO S.A.S. (marca registrada) [V].

**(a) Serviços vendidos:**
- Software de propiedad horizontal (ERP) em planos Lite, Connect e Pro, licença anual [V].
- Assembleias digitais (virtuais, presenciais, mistas), licença por evento [V].
- Citofonia virtual (plano Connect e acima) [V].
- Moderador de assembleias (antes, durante e depois) e transcrição de ata como add-on [V].
- Integração contábil para importação e conciliação [V].
- Hosting incluído em AWS [V].

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Citofonia virtual: chamadas automáticas de portaria, historial de chamadas e acessos [V]. Controle de acesso de visitantes; QR para visitantes; controle de veículos (bicicletas, motos, carros); minuta digital; botão de pânico; Seguridad 360 [V]. Correspondência [V] (tabela de planos). |
| Financeiro / cartera | Link de pagamento; distribuição de contas de cobrança; comprovantes de pagamento; recordatórios [V]. PSE não visto. |
| Contabilidade / fiscal | Módulo de contabilidade na tabela de planos [V]. Integração com softwares contábeis via importação [V]. DIAN/NIIF não encontrados. |
| Asambleas / gobierno | Votação eletrónica por WhatsApp (ferramenta de terceiros, sem afiliação) [V]; quórum automático; relatório digital; delegados e procurações (quadro de comparação) [V]; gravação e atas digitais exportáveis [V]. Módulo de Conselho de Administração [V]. |
| PQRS / comunicações | Gestão de PQR com IA; difusão de comunicados com IA; votações e enquetes; llamados de atención [V]. |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Ativos e manutenções; diretório de fornecedores [V]. |
| IA / agentes | IA em PQR e em comunicados [V]. Assistente WhatsApp 24/7 (Lite e acima, conforme tabela) [V]. |
| IoT / hardware | Não encontrado além da citofonia digital. Não exige hardware complexo [V]. |
| Pagos / PSE | Link de pagamento [V]. PSE não citado. |
| Marketplace | Vecitienda (tabela de planos, sem detalhes) [V]. |
| Reservas / espaços | Reserva de zonas comuns [V]. |
| App residente | Apps iOS e Android sem limite de residentes [V]. |
| Transparência / rendição | Relatórios de gestão [V]; relatório da assembleia. |
| Outras | Mudanzas; tarificador de parqueaderos; carpeta de documentos; consignas de vigilância [V]. |

**Planos de software (ERP), por unidades, anual, COP [V]:**

| Faixa de unidades | Lite | Connect | Pro |
|---|---|---|---|
| 1–50 | $1.068.000 | $828.000 | $1.788.000 |
| 51–100 | $1.788.000 | $1.188.000 | $2.388.000 |
| 101–300 | $2.388.000 | $1.992.000 | $2.988.000 |
| 301–500 | $2.988.000 | $2.364.000 | $3.720.000 |
| 501–700 | $3.588.000 | $3.180.000 | $4.728.000 |
| 701–1000 | $4.188.000 | $4.536.000 | $6.240.000 |
| 1001–1500 | $4.788.000 | $6.804.000 | $8.760.000 |
| 1501–2000 | $5.388.000 | $7.788.000 | $8.988.000 |

- Lite: gestão administrativa básica. Connect: + citofonia digital. Pro: tudo.
- IVA: serviços isentos de IVA [V].
- Preços cobrem até 2.000 unidades; mais de 2.000 ou vários conjuntos: plano sob medida [V].

**Assembleias, preço por evento (COP, licença por evento) [V]:**

| Faixa | Virtual | Presencial | Mista |
|---|---|---|---|
| 1–50 | $594.000 | $429.000 | $683.000 |
| 51–100 | $970.000 | $617.000 | $1.115.000 |
| 101–300 | $1.449.000 | $856.000 | $1.665.000 |
| 301–500 | $2.626.000 | $1.445.000 | $2.990.000 |
| 501–1000 | $4.334.000 | $2.299.000 | $4.985.000 |
| 1001–1500 | $7.200.000 | $3.720.000 | $8.280.000 |
| 1501–2000 | $9.600.000 | $4.920.000 | $11.040.000 |

**(c) Claims de IA e segurança:**
- IA: IA em PQR e comunicados [V]. Sem métricas de IA além de "respuesta de 1–2 h" comercial.
- Segurança: dados cifrados; backups automáticos diários; controle de acesso por papéis [V]. Hosting AWS [V]. Declara cumprir a Lei 1581 de 2012 [V, claim]. Votações "legales" e "seguras" [V], com ressalva na FAQ: validez depende do reglamento e da lei [V].
- Presença: "+900 copropiedades, 10+ ciudades, 150.000+ usuarios" [V, autodeclarado]. "+4.000 asambleas realizadas" [V, autodeclarado].

**(d) Verificação:** 2026-12-08. **Status: verificado** (home e páginas de preço e produto). Matriz de funções nos planos: marcações não extraídas da leitura.

---

## 9. Propiedata

**Fontes:** https://www.propiedata.com/software-administracion-propiedad-horizontal/ (home), https://www.propiedata.com/precios-plataforma/, https://www.propiedata.com/control-de-acceso/, https://www.propiedata.com/app-residentes-propiedad-horizontal/. Acesso 2026-12-08. Não lido: /propiedad-horizontal.

**(a) Serviços vendidos:**
- SaaS com planos Citofonía, Premium e Copiloto (IA) [V].
- Controle de acesso com configuração por diagnóstico, dispositivos e manutenção (FAQ indica dispositivos e possível atualização de hardware) [V].
- Integração bancária para identificação de pagamentos e faturação digital [V].
- Servidor MCP para Claude e ChatGPT (plano Copiloto) [V].
- Não encontrado: seguros, telecom, locação, marketplace.

**(b) Recursos por área:**

| Área | Recursos |
|---|---|
| Portaria / acesso | Controle de acesso: residentes, visitantes, veículos, portas; QR, PIN, chip, reconhecimento facial e abertura remota [V]; autorizações por WhatsApp [V]; histórico auditável [V]; visitas processadas (+3.500 por dia, autodeclarado) [V]. Citofonia virtual e minuta (plano Citofonía) [V]. |
| Financeiro / cartera | Faturação digital; integração com banco de recaudo; identificação automática de pagamentos; lembretes de pagamento; estado de conta online; pagamentos online [V]. PSE citado em demo de chat da home [V] (demonstração, não confirmado como função). |
| Contabilidade / fiscal | Contabilidade (plano Premium) e relatórios contábeis (planos) [V]. DIAN não encontrado. |
| Asambleas / gobierno | Votações em linha [V]; plataforma de assembleias virtuais (Premium em diante) [V]. Serviço logístico de assembleia: não verificado. |
| PQRS / comunicações | PQR com responsáveis, estados, anexos e trilha [V]; anúncios [V]; geração de comunicados com IA [V]; modelos de documentos (paz e salvo, cartas de cobrança) com IA [V]. |
| RH / nómina | Não encontrado. |
| Proveedores / OT | Não encontrado como módulo. |
| IA / agentes | Copiloto: agente de IA para PQRS e WhatsApp, tarefas automáticas e servidor MCP [V]. Geração de respostas com IA em PQR [V]. |
| IoT / hardware | Controle de acesso com leitores, fechaduras, barreiras (FAQ) [V]; biometria opcional [V]. |
| Pagos / PSE | Pagos online [V]. PSE: ver acima. |
| Marketplace | Não encontrado. |
| Reservas / espaços | Reservas automáticas, controle de horários e lotação, restrição de reserva por inadimplência, aprovação ou recusa [V]. |
| App residente | Consulta e pagamento da administração; reservas; PQR; votações; autorização de visitantes; registro de pets e visitas; alertas de pagamento; anúncios [V]. "Lleva tu copropiedad a WhatsApp" [V]. |
| Transparência / rendição | Relatórios: demográficos, segurança, atividade, reservas, PQR, contábeis [V] (lista no plano). |
| Outras | Suporte 24/7 (controle de acesso) [V]. Relatórios de atividade. |

**Planos (/precios-plataforma/) [V], $ (moeda não explícita):**
- Citofonía: $2.761.000 por ano.
- Premium: $5.300.000 por ano ("Ahorras $1.060.000 al año").
- Copiloto: $9.900.000 por ano ("Ahorras $1.980.000 al año").
- Promoção: "Paga 10 meses y recibe 12".
- Preço por número de unidades: seletor não lido; valores são os da página.

**(c) Claims de IA e segurança:**
- IA: Copiloto como agente para PQRS e WhatsApp; geração de respostas e comunicados com IA [V]. "Automatización con IA" [V].
- Segurança: rastreabilidade de cada evento (pessoa, autorização, porta, hora) [V]. Política de dados da copropriedade define permissões e retenção [V]. Protocolos de contingência para falhas de internet ou dispositivo [V]. Nenhuma certificação encontrada.
- Métricas autodeclaradas: 250+ copropriedades; 250.000+ usuários; 11 anos; 1.249 horas economizadas por dia [V].
- Avaliação: "4.7 / 1,400+ reseñas positivas" com link a avaliações do Google [V, autodeclarado]. Número não verificado de forma independente.

**(d) Verificação:** 2026-12-08. **Status: verificado** (home, preço, controle de acesso e app). Matriz de funções de planos: checkmarks não extraídos.

---

## Funcionalidades novas desde a base de 2026-12-09

"Novo" = presente nas páginas lidas em 2026-12-08 e ausente ou diferente no texto da base (linhas 51–247). A base não tem data de coleta uniforme, então a comparação é com o texto, não com a data.

| Vendor | O que apareceu / mudou | Fonte | Ajuste sugerido na base |
|---|---|---|---|
| PH Fácil | Estrutura de planos por unidade (Gratis, Básico, Empresarial) e promoções (6 meses e 24 meses grátis para constructoras) | https://phfacil.com/ (#precios) | Incluir preços (moeda a confirmar); base não tinha preço |
| SmartPH | Sophi com 5 especialistas (Cobrança, Recepção, Negociação, Capacitação, Agenda); portaria digital com contratistas e documentos; câmeras ONVIF/Hikvision/Dahua/ZKTeco | https://smartph.co/sophi ; https://smartph.co/modulos | Atualizar módulos e narrativa IA |
| Edifia | Licencia Personal $38.900 COP/mês (snippet); 4 perfis de agente; "Crear cuenta gratis" | snippet de busca; https://edifia.com.co/contacto | Incluir preço como parcial |
| Conjunto Cerrado | 5 planos com preços e primeiro ano; trial de 90 dias; conector Edge Hikvision | https://conjuntocerrado.com/ | Incluir preços; PSE não confirmado |
| HogarPH | 3 faixas de preço; assembleias como módulo adicional; domínio próprio como serviço adicional | https://hogarph.com/ | Corrigir: assembleias é módulo pago |
| Mi Conjunto | Assembleias: quórum pelos coeficientes, voto secreto ou público; Otto com Ley 675 | /asambleas-virtuales.html ; /otto-ai.html | Preço não encontrado |
| VecinoAI | Planos por faixa de unidades (Starter até 100, Growth até 300, Business até 700, Enterprise 700+); "desde $150.000 COP"; WhatsApp, e-mail e Telegram; contratos com proveedores | https://vecinoai.co/ ; /software-propiedad-horizontal/ | Corrigir módulos: sem PSE, DIAN ou visitas verificados |
| Vecindapp | Tabelas completas ERP e assembleias (COP); Seguridad 360; Vecitienda; Mudanzas; tarificador de parqueaderos; moderador de assembleia | /precios/software-para-propiedad-horizontal/ ; /precios/asambleas/ | Base diz "Lite/Pro 1,0–1,8M" (verificado); atualizar com tabela |
| Propiedata | Plano Copiloto (agente IA, MCP); planos Citofonía/Premium/Copiloto com preços; controle de acesso com reconhecimento facial opcional | /precios-plataforma/ ; /control-de-acceso/ | Corrigir: citofonia existe e é plano; base diz "não central" |

**Divergências da base (para ajuste pelo agente principal):**
- **Data:** cabeçalho da base diz "evidência de 2026-12-09"; esta revisão foi lida em 2026-12-08.
- **PH Fácil:** "DIAN (copy)" não visto no home; Siigo Nube confirmado.
- **SmartPH:** "exógena/DIAN" não visto no home; importação/exportação com Siigo, World Office, Helisa e Mónica confirmada.
- **Edifia:** "DIAN/NIIF não evidenciado" confirmado; exógena e impostos aparecem na lista de módulos.
- **HogarPH:** "WhatsApp" aparece só como canal de contato de vendas; não como função do produto. "Asambleas" é módulo pago.
- **Conjunto Cerrado:** "PSE" não nomeado; a página diz "pasarela de pagos".
- **Mi Conjunto:** "PSE" e "DIAN (copy)" não vistos; "Lacuna: contabilidade profunda" não testável nas páginas lidas.
- **VecinoAI:** "PSE", "DIAN (copy)" e "visitas" não vistos nas páginas. Sua força é inbox multicanal e IA.
- **Vecindapp:** "+900 conjuntos" confirmado no home; "Escala Cali" não verificado.
- **Propiedata:** "IA" e "+1.400 reseñas" confirmados como claims autodeclaradas; "Citofonía não central" está desatualizado (há plano Citofonía e página de controle de acesso).

---

## Serviços não cobertos pela base

| Vendor | Serviço | Evidência |
|---|---|---|
| Vecindapp | Assembleias como licença por evento (tabela de preços separada) | https://vecindapp.com.co/precios/asambleas/ |
| Vecindapp | Moderador de assembleia e transcrição de ata como add-on | https://vecindapp.com.co/precios/asambleas/ (FAQ) |
| Vecindapp | Hosting incluído (AWS); backups | https://vecindapp.com.co/precios/software-para-propiedad-horizontal/ |
| Vecindapp | Vecitienda e Mudanzas (módulos, sem detalhe) | tabela de planos, /precios/software-para-propiedad-horizontal/ |
| Propiedata | Controle de acesso com instalação e hardware sob diagnóstico (preço sob cotização) | https://www.propiedata.com/control-de-acceso/ (FAQ) |
| Propiedata | Integração bancária para identificação de pagamentos | https://www.propiedata.com/software-administracion-propiedad-horizontal/ |
| Propiedata | Servidor MCP para Claude e ChatGPT | https://www.propiedata.com/precios-plataforma/ |
| Propiedata | "Servicios P.H." e logística de assembleias (snippet de busca, não lido) | [NÃO VERIFICADO] |
| HogarPH | Domínio próprio e página web incluída (Integral) como serviços | https://hogarph.com/ |
| Conjunto Cerrado | Faturação automática de aluguéis e serviços públicos (cobrança) | https://conjuntocerrado.com/ |
| Mi Conjunto | Encomendas, classificados entre vizinhos, academia de capacitação | https://miconjunto.co/ ; capacitacion.miconjunto.co |
| SmartPH | Citofonia conectada VoIP; apps nas lojas; cliente no México | https://smartph.co/ |
| VecinoAI | Número WhatsApp Business API dedicado e configuração acompanhada | https://vecinoai.co/whatsapp-propiedad-horizontal/ |
| PH Fácil | Programa para constructoras (meses grátis para novos projetos PH) | https://phfacil.com/ |

**Não encontrado nos 9 vendors (seguros, telecom, mídia, fintech de bolso, locação como produto próprio):** nenhuma evidência nas páginas lidas. Não foram pesquisados fora das páginas dos vendors.

---

## Falhas de acesso registradas

- https://phfacil.com.co/ — erro de certificado TLS (`ERR_TLS_CERT_ALTNAME_INVALID` / `ERR_CERT_COMMON_NAME_INVALID`). Usado `phfacil.com`.
- https://phfacil.com/precios — redireciona para login.
- https://edifia.com.co/precios — redireciona para /contacto. Preço só por snippet.
- https://smartph.co/precios — retorna a home. Sem página de preço.
- https://miconjunto.co/precios — 404.
- https://vecindapp.com.co/erp — 404.
- https://vecinoai.co/precios — retorna a home. Preço "desde $150.000" lido na home e em /software-propiedad-horizontal/.
- https://vecindapp.co/ — o conteúdo lido foi de https://vecindapp.com.co/.
- Não lidos: https://miconjunto.co/citofonia-virtual.html (citofonia de Mi Conjunto não verificada na página própria).

---

## Resumo (final)

- 9 vendors revisados em 2026-12-08: 5 verificados (Conjunto Cerrado, HogarPH, VecinoAI, Vecindapp, Propiedata), 3 parciais (PH Fácil, Edifia, Mi Conjunto), 1 verificado com preço não encontrado (SmartPH).
- Preços confirmados com fonte: Vecindapp (ERP e assembleias), Propiedata (Citofonía/Premium/Copiloto), Conjunto Cerrado, HogarPH, VecinoAI ("desde $150.000"), PH Fácil (moeda não explícita). Edifia só por snippet ($38.900).
- Divergências principais da base: DIAN/PSE/visitas não vistos em VecinoAI, HogarPH e Mi Conjunto; Propiedata tem citofonia e controle de acesso; HogarPH cobra assembleias como módulo.
- Claims de IA e métricas de clientes são autodeclaradas; nenhuma certificação de segurança encontrada nos 9 vendors.
- Falhas: phfacil.com.co (TLS), /precios de Edifia, SmartPH, Mi Conjunto (404) e VecinoAI, /erp da Vecindapp (404).
- Data da base (2026-12-09) diverge do acesso (2026-12-08).
- Nome "Mi Conjunto" colide com o app "Edifia - Mi Conjunto".
- Arquivo: /tmp/wt-gates/docs/product/revisao-concorrentes/lote-1.md.
