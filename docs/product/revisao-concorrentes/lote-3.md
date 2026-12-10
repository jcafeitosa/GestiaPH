# Revisão de concorrentes — Lote 3 (vendors 19 a 27)

- Escopo: vendors 19 a 27 de `/tmp/wt-gates/docs/product/analise-concorrentes-completa.md` (seções 19–27).
- Data de acesso: 2026-12-09 (UTC), salvo indicação.
- Base de comparação: `analise-concorrentes-completa.md` (evidência de 2026-12-09). A base não traz data de publicação por funcionalidade; "novo" abaixo significa "aparece nas páginas lidas hoje e não está na ficha da base".
- Convenções: **[V]** = afirmação do próprio vendor, na URL indicada; **[S]** = fonte secundária (ver nota); **[NÃO VERIFICADO]** = não lido ou não confirmado; **—** = não encontrado nas páginas lidas (não significa que o vendor não ofereça).
- Fora do intervalo 19–27 e não tratados aqui: SIPHO, Kipo, Vecindapp, Propiedata, Helisa, iHabitar. Dentro do intervalo, só ComunidadFeliz (20) foi citado na tarefa; os demais vendors do intervalo foram cobertos integralmente.
- Fonte secundária usada: Makatea, "Los 6 mejores software para condominios (2026)", `https://makatea.ai/blog/mejores-software-para-administrar-condominios` (metadado: publicado 2026-10-23; acesso 2026-12-09). Makatea é um vendor de cobrança e não está na base; seus números são citados apenas quando marcados [S] e nunca como verdade.

## Falhas e limitações de acesso

- `copropiedad.co` redireciona para `teleinte.com/soluciones/copropiedad/`. A leitura foi feita nessa página (site Teleinte/Afacturar).
- `admincondo.com.mx/precios` retornou a home (`/#pricing`). Preços vieram de `/comparativa` e da calculadora da home.
- `condovive.com` foi lido em `/en-US` (copy em inglês com trechos em espanhol). A calculadora de preço não foi extraída.
- `edifito.co/planes/`: a tabela de funções saiu sem marcadores legíveis e sem preço.
- `comunidadfeliz.cl/funciones-admin-b`: texto quase só de CTA; a lista de funções não foi extraída.
- Preço não publicado nas páginas lidas: ComunidadFeliz, Properix (planes sem valores no texto), Neivor, Edifito.
- Não usado: um spill local (`local://309.log`) de outra sessão, sem URL de origem.

## Resumo por vendor

| # | Vendor | (a) Serviços vendidos | (c) IA e segurança (claims) | (d) Verificação | Status |
|---|---|---|---|---|---|
| 19 | Copropiedad.co | Software de administração de PH (página Copropiedad dentro do site Teleinte); links de facturación electrónica (Afacturar/Teleinte) | Sem claim de IA. Segurança: "página privada" [V] | 2026-12-09 | parcial |
| 20 | ComunidadFeliz | SaaS de administração de condomínios; ecossistema multi-produto (landing "Ahora ComunidadFeliz es un Ecosistema"); conteúdo gratuito (ebooks, estudos) no site CL | Sem claim de IA lido. Segurança: "códigos QR de acceso" [V]; sem certificação lida | 2026-12-09 | parcial |
| 21 | Properix | SaaS ERP + residentes; contabilidade integrada; citofonía; asambleas; implementação em 24 h [V]; marca "ConsorcioAbierto" (origem Argentina) [V] | IA: "ComunicadosIA" (assistente de redação, lançamento) [V]. Segurança: "auditoría por usuario" [V]; "ISO 9001" [V, claim não verificado em certificado] | 2026-12-09 | verificado |
| 22 | Edifito | Software de gestão de PH; curso online de administração de PH (pré-inscrição) [V] | Sem claim de IA/IoT lido. Segurança: —. Sem certificação lida | 2026-12-09 | parcial |
| 23 | Neivor | Software imobiliário: condomínios, preventas, rentas [S]; cobranças com SPEI/CLABE; firma digital; evaluación crediticia; avance de obra [V] | IA: "Neivor Intelligence" (resumo em linguagem natural por relatório; perguntas livres) [V]. Segurança: — (não lido) | 2026-12-09 | verificado |
| 24 | Vivook | SaaS de administração de condomínios; pagamentos online (CLABE referenciada, cartão, OXXO) [V]; CFDI só no México [V] | Sem claim de IA lido. Segurança: controle de acesso por QR, visitas, encomendas com assinatura digital, "control de infantes", QR pessoal doméstico, rondas de supervisor [V] | 2026-12-09 | verificado |
| 25 | Condovive | SaaS multi-condomínio; CondoPay (cobrança SPEI/cartão) [V]; apps para administradores, staff e residentes [V] | Sem claim de IA lido. Segurança: histórico de acessos/e-mails, perfis e permissões [V] | 2026-12-09 | parcial |
| 26 | AdminCondo | SaaS de administração de condomínios (México), 35 módulos [V]; "asistente IA" para administração e residentes [V]; conector MCP para ChatGPT/Claude, só leitura [V] | IA: assistente que executa ações com cartão de confirmação para movimentos de dinheiro [V]; MCP só leitura [V]. Segurança: QR com validade e revogação [V]; "Nada se aplica solo" [V]; sem certificação lida | 2026-12-09 | verificado |
| 27 | Propi | SaaS de administração de PH (planos Básico e Completo) [V]; marketplace de vagas para administradores [V]; "Club de Administradores Fundadores" [V] | Sem claim de IA lido. Segurança: —. Sem certificação lida | 2026-12-09 | verificado |

## 19. Copropiedad.co

Fontes: `https://www.copropiedad.co` → `https://teleinte.com/soluciones/copropiedad/` (acesso 2026-12-09). A página exibe data de publicação 2017-06-16 (metadado).

| Área | Recursos |
|---|---|
| Portaria/acesso | — |
| Financeiro/cartera | — (não detalhado) |
| Contabilidade/fiscal | Links para facturación electrónica (Afacturar/Teleinte) [V] |
| Assembleias/governo | Consulta a propietarios [V] (escopo não detalhado) |
| PQRS/comunicações | Comunicados por e-mail e app [V] |
| RH/folha | — |
| Fornecedores/OT | — |
| IA/agentes | — |
| IoT/hardware | — |
| Pagamentos (Wompi/PSE) | — [NÃO VERIFICADO] |
| Marketplace | — |
| Reservas/espaços | — |
| App residente | App móvel e página privada [V] |
| Transparência | — |
| Outras | Referência à Lei 675 [V] |

Preço: não publicado nesta leitura [NÃO VERIFICADO].

## 20. ComunidadFeliz

Fontes: `https://comunidadfeliz.co/` (CO), `https://www.comunidadfeliz.cl/funciones-admin-b` (CL), `https://www.comunidadfeliz.cl` (CL, guias) — acesso 2026-12-09.

| Área | Recursos |
|---|---|
| Portaria/acesso | Controle de acesso; citofonia virtual; visitas no app do residente [V] |
| Financeiro/cartera | Facturação e cartera; controle de cartera; relatórios financeiros para administradores; histórico de cobranças e pagamentos para residentes [V] |
| Contabilidade/fiscal | Contabilidade e finanças [V]; "facturación 4.0" e pagos por SPEI [S, Makatea] |
| Assembleias/governo | Transparência financeira e revisão em tempo real para comitês; votações e enquetes no app [V] |
| PQRS/comunicações | Comunicação [V]; PQRs para residentes [V]; anúncios e notificação de correspondência [V] |
| RH/folha | — |
| Fornecedores/OT | Mantenimientos e seguimento de mantenimentos para comitês [V] |
| IA/agentes | — (nenhum claim de IA lido) |
| IoT/hardware | Citofonia virtual (hardware não detalhado) [V] |
| Pagamentos (Wompi/PSE) | Pagos e cargos automáticos [S, Makatea]; Wompi/PSE — [NÃO VERIFICADO] |
| Marketplace | — |
| Reservas/espaços | Reserva de zonas comunes [V] |
| App residente | Anúncios, biblioteca, reservas, votações e enquetes, visitas, notificações de correspondência, estado de conta [V] |
| Transparência | Transparência financeira para comitês [V] |
| Outras | "+50 soluciones" [V]; site CO: "+6.900 conjuntos residenciales, +1.000 M residentes, 10 países" [V]; site CL: "+5000 comunidades y 500.000 residentes" [V]; guias sobre Registro Nacional de Administradores (MINVU, Chile) [V] |

Preço: não publicado. Cotiza por número de unidades [S, Makatea]. Teste de 15 dias [S, Makatea].

Observação: a base diz "forte Chile/Peru". Os sites lidos mostram Chile (CL) e 10 países (CO); Peru não foi verificado [NÃO VERIFICADO].

## 21. Properix

Fontes: `https://www.properix.com/` (publicado 2026-04-30), `https://www.properix.com/planes-properix/` (publicado 2026-05-04), `https://www.properix.com/prueba-gratis/` (formulário), acesso 2026-12-09.

| Área | Recursos |
|---|---|
| Portaria/acesso | Citofonía PRO; app para vigilantes; ligações com número oculto; tickets com QR/PDF no estacionamento [V] |
| Financeiro/cartera | PSE no app de residentes [V]; contas a pagar; caixa menor; conciliação bancária [V] |
| Contabilidade/fiscal | Contabilidade integrada; PUC; orçamentos; ReteFte/ICA [V] |
| Assembleias/governo | Convocatória, votação e acompanhamento [V]; votações nominais e por coeficiente [V] |
| PQRS/comunicações | PQRS [V]; ComunicadosIA (lançamento) [V] |
| RH/folha | — |
| Fornecedores/OT | Manutenção preventiva [V]; apólices e seguros [V] |
| IA/agentes | ComunicadosIA: assistente de redação de comunicados (lançamento) [V] |
| IoT/hardware | Citofonía (hardware não detalhado) [V] |
| Pagamentos (Wompi/PSE) | PSE [V]; Wompi — [NÃO VERIFICADO] |
| Marketplace | — |
| Reservas/espaços | Reserva de zonas comuns [V] |
| App residente | Biblioteca; votações; PQRS; PSE; reservas [V] |
| Transparência | Acesso por perfis: administrador, contador, residente, conselho [V]; "auditoría por usuario" [V] |
| Outras | "+17.000 copropiedades y +2000 administraciones", "+110 personas", "10 años" [V]; "única plataforma para PH en LATAM con ISO 9001" [V, claim não verificado]; "Cuota simple" (lançamento) [V]; plan Integral e adicionais Parqueaderos e Asambleas [V] |

Preço: não publicado no texto lido [NÃO VERIFICADO]. Teste grátis: página só com formulário, sem prazo lido.

## 22. Edifito

Fontes: `https://edifito.co/` (publicado 2021-06-16), `https://edifito.co/planes/` (publicado 2021-04-19), `https://edifito.co/curso-online-propiedad-horizontal/` (publicado 2021-06-25), acesso 2026-12-09.

| Área | Recursos |
|---|---|
| Portaria/acesso | Portería; visitas; encomendas (tabela de funções) [V] |
| Financeiro/cartera | Egresos; contas a pagar; cheques; caixa menor; ingressos; morosos; banco [V] |
| Contabilidade/fiscal | Contabilidade; livro maior; balanço; informes de gestão [V] |
| Assembleias/governo | Assembleias e notícias [V] |
| PQRS/comunicações | PQRS [V]; cartas de condomínio [V] |
| RH/folha | — |
| Fornecedores/OT | Manutenções; registro e biblioteca de fornecedores [V] |
| IA/agentes | — |
| IoT/hardware | — |
| Pagamentos (Wompi/PSE) | Pagamento online [V]; PSE — [NÃO VERIFICADO] nesta leitura |
| Marketplace | — |
| Reservas/espaços | — |
| App residente | App para copropietários [V] |
| Transparência | Informes de gestão; balanço; livro maior [V] |
| Outras | Curso online de administração de PH (pré-inscrição; acesso via educa.edifito.co) [V]; "Líderes en Latinoamérica" com números não verificados ("+38M de colillas" [sic], "+3.900M USD cobros gastos comunes", "+2.200M USD pagos liquidaciones") [V, não verificado] |

Preço: não visível nas páginas lidas [NÃO VERIFICADO]. A base menciona "DIAN" e "PSE" para Edifito; esta leitura confirma apenas pagamento online [V] e não confirma DIAN.

## 23. Neivor

Fontes: `https://www.neivor.com/` (publicado 2026-04-23), `https://www.neivor.com/condominios-casa-club/` (2026-06-23), `https://www.neivor.com/funcionalidades-comunicados/` (2026-07-15), `https://www.neivor.com/condominios-transparencia-financiera/` (2026-07-06), acesso 2026-12-09.

| Área | Recursos |
|---|---|
| Portaria/acesso | Controle de acessos [V]; encomendas [V] |
| Financeiro/cartera | Cobrança com SPEI e CLABE única; cartão; Apple/Google Pay; domiciliação; reconciliação automática; "cobranza al 100%" [V]; reserva condicionada a morosidade verificada por torre (Casa Club) [V] |
| Contabilidade/fiscal | CFDI [V]; 10 relatórios financeiros (resultados, contas a receber, antiguidade de saldo, fluxo de caixa, orçamento e outros) [V] |
| Assembleias/governo | Convocatórias de assembleia com anexos [V]; comitê com acesso aos mesmos relatórios em tempo real [V] |
| PQRS/comunicações | Comunicados por e-mail, push e app; segmentação; evidência de entrega [V] |
| RH/folha | — |
| Fornecedores/OT | Gestão de manutenção e contratos [V] |
| IA/agentes | "Neivor Intelligence" (NI): resumo em linguagem natural por relatório e perguntas livres. O exemplo na página é ilustrativo [V] |
| IoT/hardware | — |
| Pagamentos (Wompi/PSE) | SPEI, CLABE, cartão, domiciliação [V]; Wompi/PSE — não citados |
| Marketplace | — |
| Reservas/espaços | Amenidades e club house [V]; reservas multi-torre (Casa Club) [V] |
| App residente | App de residentes [V] |
| Transparência | Relatórios em tempo real para o comitê [V] |
| Outras | "+5.000 administradores, +40.000 viviendas, +1M transacciones, +1.770M MXN procesados" [V]; firma digital; evaluación crediticia; avance de obra; clientes de desarrolladores [V] |

Preço: não publicado; pede assessoria [S, Makatea]. Teste: não indicado [S, Makatea]. Integrações com um banco e uma seguradora [S, Makatea].

## 24. Vivook

Fontes: `https://www.vivook.com/`, `/seguridad`, `/administrativo`, `/comunicacion`, `/pagos` — acesso 2026-12-09.

| Área | Recursos |
|---|---|
| Portaria/acesso | Controle de acesso QR; visitas; encomendas com assinatura digital; controle de infantes; QR pessoal doméstico; rondas de supervisor; chat/voz com a segurança [V] |
| Financeiro/cartera | Cotas; receitas/despesas; orçamento; fundos; contas a pagar; impressão de cheques; relatórios em Excel [V]; morosos publicados [V] |
| Contabilidade/fiscal | CFDI (só México) [V] |
| Assembleias/governo | Enquetes e votações com peso por índiviso [V] |
| PQRS/comunicações | Avisos; solicitações; documentos; obras [V]; compra e venda entre residentes [V] |
| RH/folha | — |
| Fornecedores/OT | Obras [V]; detalhe de ordens de trabalho — não encontrado |
| IA/agentes | — (nenhum claim de IA lido) |
| IoT/hardware | Controle de acesso QR (hardware não detalhado) [V] |
| Pagamentos (Wompi/PSE) | CLABE referenciada a $7 MXN + IVA por vivenda/mês; cartão e OXXO sem custo ao condomínio; comissão coberta pelo residente [V]. Wompi/PSE — não citados |
| Marketplace | Compra e venda entre residentes [V] (não é marketplace de serviços) |
| Reservas/espaços | Reservas de instalações [V] |
| App residente | Apps iOS e Android [V] |
| Transparência | Relatórios e morosos publicados [V] |
| Outras | "#1 LATAM condominios", "3.000+ condominios", "13 países", 15 dias de teste, $0 de implementação, configuração em 24 h [V]; Academia Vivook [V] |

Preço: $7 MXN + IVA por vivenda/mês via CLABE [V, /pagos]. Tabela de planos (460 MXN para 1–15 viviendas; 709 para 16–50; 989 para 51–100; 2.199 para 101–250; sem IVA) [S, Makatea] — não encontrada na página do Vivook lida [NÃO VERIFICADO].

## 25. Condovive

Fontes: `https://condovive.com/en-US`, `https://condovive.com/en-US/functionalities`, `https://condovive.com/en-US/pricing` — acesso 2026-12-09.

| Área | Recursos |
|---|---|
| Portaria/acesso | Controle de acesso com QR para visitantes; guarda verifica no app; diário digital [V] |
| Financeiro/cartera | Cobrança e inadimplência (cálculo de juros e multas) [V]; CondoPay (SPEI e cartão), conciliação automática, liquidação no 2º dia útil [V]; gastos, cheques em trânsito, contas a pagar, orçamentos [V] |
| Contabilidade/fiscal | Relatórios financeiros [V]; CFDI [V] |
| Assembleias/governo | — (enquetes listadas em comunicação) [V] |
| PQRS/comunicações | Comunicação, circulares, enquetes [V]; tickets e ocorrências [V] |
| RH/folha | — |
| Fornecedores/OT | Tickets e ocorrências [V] |
| IA/agentes | — |
| IoT/hardware | — |
| Pagamentos (Wompi/PSE) | CondoPay (SPEI e cartão) [V]; Wompi/PSE — não citados |
| Marketplace | — |
| Reservas/espaços | Reservas de áreas comuns [V] |
| App residente | Apps para administradores, staff e residentes [V] |
| Transparência | Transparência em tempo real [V, home] |
| Outras | Múltiplos condomínios; perfis e permissões; importação; usuários e armazenamento ilimitados [V]; "+10 países, +3.000 condominios" [V] |

Preço: por número de unidades (calculadora não extraída) [V]; 30 dias grátis, sem contrato [V]; promoção "12x10 / 6x5, válida até 31 de janeiro" (sem ano explícito na página) [V]; IVA aplicável só ao México [V].

## 26. AdminCondo

Fontes: `https://admincondo.com.mx/` (home, com calculadora e seção IA), `https://admincondo.com.mx/comparativa` ("Última actualización: Junio 2026") — acesso 2026-12-09. `/precios` retornou a home (ver limitações).

| Área | Recursos |
|---|---|
| Portaria/acesso | Controle de acesso QR com validade e revogação [V]; pluma que não abre se a unidade está inadimplente, com limite configurável [V]; foto da placa [V]; rondas de vigilância [V]; controle de elevador [V]; passes em Apple/Google Wallet [V]; chamadas VoIP / interfone incluído [V] |
| Financeiro/cartera | Cobrança com conciliação de SPEI proposta ao usuário, confirmação humana [V]; caixa pequena e orçamentos [S, Makatea] |
| Contabilidade/fiscal | CFDI 4.0 emitido na cobrança [V]; "Documentos fiscales" (validação de faturas de fornecedores no SAT) [V, /precios] |
| Assembleias/governo | — (Makatea: não organiza assembleias) [S] |
| PQRS/comunicações | Queixas do residente viram ticket de manutenção [V] |
| RH/folha | — |
| Fornecedores/OT | Tickets de manutenção com áreas e fornecedores [S, Makatea]; inventário de equipamentos [S] |
| IA/agentes | Assistente para administração: gera cobranças, multas, relatórios e comunicados; ações que movem dinheiro passam por cartão de confirmação [V]. Assistente para residentes: consulta saldo, gera passe, reserva amenidade [V]. Conector MCP para ChatGPT/Claude, só leitura, com autorização da própria conta [V] |
| IoT/hardware | Controle de pluma; foto de placa; interfone VoIP (hardware não detalhado) [V] |
| Pagamentos (Wompi/PSE) | Conciliação de SPEI [V]; meios de pagamento do residente — [NÃO VERIFICADO] |
| Marketplace | — |
| Reservas/espaços | Reserva de amenidades [V]; lista de espera [S, Makatea] |
| App residente | App nativa bilíngue (es/en) [V]; chat com assistente [V] |
| Transparência | — |
| Outras | 35 módulos [V]; "Reconstrucción histórica" (IA, adicional) [V, /precios]; oferta "Primer mes GRATIS para los primeros 50 condominios" [V] |

Preço: a partir de $999 MXN/mês até 50 unidades (comparativa) [V]; calculadora da home usa "Pro · $1,899/mês" [V]; [S, Makatea] confirma 999 (até 50) e 1.899 (até 200). Teste de 30 dias sem cartão [V, comparativa; S, Makatea]. Sem certificações lidas.

A comparativa cita Neivor e ComunidadFeliz [V, afirmação do vendor, não verificada de forma independente].

Base: a ficha diz "Patrón fiscal MX" e "buscar site oficial". O site foi encontrado; CFDI 4.0 e SPEI estão confirmados.

## 27. Propi

Fontes: `https://propi.co/`, `https://propi.co/club-fundadores`, `https://propi.co/administradores/vacantes` — acesso 2026-12-09.

| Área | Recursos |
|---|---|
| Portaria/acesso | Visitantes e encomendas (Completo) [V]; inscrição de residentes com link e QR [V] |
| Financeiro/cartera | Cartera; extrato de conta no app de residentes [V] |
| Contabilidade/fiscal | Contabilidade e conciliação bancária (Completo) [V] |
| Assembleias/governo | Assembleias com quórum por coeficiente, votação e ata (Completo) [V]; "perfil ante consejos" (Básico) [V] |
| PQRS/comunicações | PQRs [V]; comunicados [V]; emergências no app [V] |
| RH/folha | — |
| Fornecedores/OT | Manutenção; fornecedores e contratos (Completo) [V] |
| IA/agentes | — |
| IoT/hardware | — |
| Pagamentos (Wompi/PSE) | — (residente não paga [V]) |
| Marketplace | Vagas para administradores: 8 vagas abertas, candidatura gratuita, honorários publicados (ex.: $900.000–$1.400.000/mês e $5.200.000–$6.900.000/mês) [V, /administradores/vacantes]; Propi apresenta finalistas ao conselho [V] |
| Reservas/espaços | Reservas de zonas comuns [V] |
| App residente | Reservas, PQRs, visitantes e entregas, encomendas, assembleias, extrato, comunicados, emergências [V] |
| Transparência | Relatórios de gestão (Completo) [V] |
| Outras | "Club de Administradores Fundadores": 20 vagas, 6 meses do plano Básico sem cartão e sem permanência, tarifa congelada 12 meses, até 200 unidades [V]; "Quedan 20 de 20 cupos" no momento do acesso [V] |

Preço [V, propi.co]: Básico $15.000 COP/mês por administrador (tarifa plana); Completo $15.000 COP/unidade/mês, mínimo 20 unidades.

Base: a ficha cita "landing 2026-12-08" com "conciliação, parqueadero, copy licitación". Nesta leitura, conciliação aparece no Completo; parqueadero e licitação não foram encontrados [NÃO VERIFICADO].

## Funcionalidades novas desde a base de 2026-12-09

Aparecem nas páginas lidas hoje e não estão na ficha da base (a base não tem data por item):

- **Propi**: marketplace de vagas para administradores com honorários publicados [V]; "Club de Administradores Fundadores" com 20 vagas e tarifa congelada [V].
- **Properix**: ISO 9001 [V, claim]; ConsorcioAbierto (origem Argentina) [V]; ComunicadosIA e Cuota Simple como lançamentos [V]; planos Esencial, Citofonía PRO, Contabilidade, Integral [V].
- **Neivor**: Neivor Intelligence com resumo e perguntas em linguagem natural [V]; 10 relatórios para o comitê em tempo real [V]; Casa Club com reserva condicionada a morosidade por torre [V]; comunicados com evidência de entrega [V]; firma digital, evaluación crediticia [V].
- **Vivook**: pagamento referenciado por CLABE a $7 MXN + IVA por vivenda/mês [V]; controle de infantes e QR pessoal doméstico [V]; compra e venda entre residentes [V].
- **Condovive**: CondoPay com conciliação automática e liquidação no 2º dia útil [V]; promoção "12x10 / 6x5" [V].
- **AdminCondo**: assistente IA para administração e residentes [V]; conector MCP só leitura [V]; conciliação de SPEI com confirmação humana [V]; CFDI 4.0 [V]; oferta do primeiro mês grátis para os primeiros 50 condomínios [V].
- **ComunidadFeliz**: "+50 soluciones" e "Ecosistema" [V]; site CL com "+5000 comunidades" e guias de registro nacional [V].
- **Copropiedad.co**: sem novidade identificada; o site lido é de 2017 (metadado) [V].
- **Edifito**: curso online de administração de PH [V]; a base não o registra.

Confirmações e correções à base:
- Condovive: a base diz "site com restrição TLS". A leitura em `/en-US` funcionou em 2026-12-09.
- AdminCondo: a base diz "buscar site oficial". Encontrado em `admincondo.com.mx`.
- Edifito: "DIAN" e "PSE" da base não foram confirmados nesta leitura (PSE só aparece como "pagamento online").
- Propi: "conciliação" confirmada; "parqueadero" e "licitação" não encontrados.

## Serviços não cobertos pela base

- **Fintech de cobrança e meios de pagamento**: Vivook (CLABE referenciada, OXXO) [V]; Neivor (SPEI/CLABE, cartão, domiciliação, evaluación crediticia) [V]; Condovive (CondoPay, liquidação em 2º dia útil) [V].
- **Marketplace de vagas para administradores**: Propi [V]. Não é marketplace de serviços para condomínios.
- **Educação**: Edifito (curso online de administração de PH) [V].
- **Construtora e preventas**: Neivor (preventas, avanço de obra) [S, Makatea; V home].
- **Voz e telefonia**: citofonia virtual (ComunidadFeliz, Properix) [V]; chamadas VoIP / interfone (AdminCondo) [V].
- **Seguros**: Properix (apólices e seguros) [V].
- **Implementação e migração**: Properix (implementação em 24 h) [V]; Vivook ($0 de implementação) [V]; ComunidadFeliz ("proceso de migración") [V, CL]; AdminCondo (migração assistida com IA) [V].
- **Faturação eletrônica (serviço de terceiros)**: Copropiedad.co (Afacturar/Teleinte) [V].
- **Conteúdo e pesquisa**: ComunidadFeliz (ebooks e estudo de gastos comunes na RM de Santiago) [V, CL].
- **Não encontrado**: infraestrutura, mídia, locação como produto próprio, conveniência. "Rentas" aparece para Neivor só em fonte secundária [S].

## Fontes de terceiros (não usadas como verdade)

- Makatea, "Los 6 mejores software para condominios (2026)", `https://makatea.ai/blog/mejores-software-para-administrar-condominios`, acesso 2026-12-09, metadado 2026-10-23. Usado para: preços de Vivook e AdminCondo (conferidos pela própria página do AdminCondo), status de preço de ComunidadFeliz e Neivor, duração de testes, e listas de módulos de AdminCondo e ComunidadFeliz. Marcado [S].

## Resumo (máx. 8 linhas)

- Lote 3 (vendors 19–27) revisado em 2026-12-09; 5 verificados (Properix, Neivor, Vivook, AdminCondo, Propi), 4 parciais (Copropiedad, ComunidadFeliz, Edifito, Condovive).
- Mudanças principais: AdminCondo com assistente IA e conector MCP só leitura; Neivor com Neivor Intelligence; Condovive acessível em /en-US.
- Preços com fonte: Propi $15.000 COP; AdminCondo $999 MXN (até 50 unidades); Vivook $7 MXN + IVA por vivenda (CLABE).
- Sem preço publicado: ComunidadFeliz, Neivor, Edifito, Properix.
- Serviços fora da base: fintech de cobrança (Vivook, Neivor, Condovive), marketplace de vagas (Propi), curso de administração (Edifito).
- Falhas: copropiedad.co redireciona para Teleinte; AdminCondo /precios retorna a home; Condovive calculadora não extraída; tabela de planos Edifito sem valores.
- Fonte secundária Makatea marcada [S] e não usada como verdade.
- Arquivo: `/tmp/wt-gates/docs/product/revisao-concorrentes/lote-3.md`.
