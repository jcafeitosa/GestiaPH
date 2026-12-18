---
title: Roteiro do piloto de 60 dias para administradoras (primeiro comprador)
status: proposta-cmo
owner: CMO
updated: 2026-12-10
---

# Roteiro do piloto de 60 dias para administradoras

Documento interno. Não é material público. O texto voltado ao cliente está em es-CO e segue o gate [G-LEGAL-MKT](../archive/2026-12/programa/acta-engagement-asesor-legal-co.md): nenhum material público sai antes da revisão legal.

Fontes usadas nesta proposta:
- `apps/api/src/app.ts` (rotas com handler na main, verificadas em 2026-12-10).
- [matriz-spec-codigo-2026-12-10.md](../archive/2026-12/programa/matriz-spec-codigo-2026-12-10.md) (leitura estática feita por agentes, **não revisada por pessoa**; conferir a linha antes de citar).
- `apps/marketing/src/pages/index.astro` e `apps/marketing/src/components/landing/Piloto.astro` (copy da landing).
- [copy-marketing-interino-es-co.md](../product/copy-marketing-interino-es-co.md) (copy permitido e lista PROIBIDO P1 a P6).
- [estrategia-marketing-2026-12.md](estrategia-marketing-2026-12.md) (trilha A, semanas de execução).

## Decisões vigentes

Estas decisões do CEO valem para este roteiro e não se renegociam aqui:

1. **Piloto sem custo.** Os 60 dias não têm cobrança.
2. **Coorte limitada.** Poucas administradoras entram no primeiro grupo, para acompanhar cada uma de perto.
3. **Contrato de conversão definido por escrito antes de começar.** Nenhum piloto inicia sem o contrato assinado (ver seção 6).
4. **Nenhum preço publicado.** Preço só se discute em reunião. Nenhuma página, one-pager, anúncio ou FAQ mostra cifra.
5. **Só prometer o que existe na main.** Todo o resto aparece como «en desarrollo».

Observação de rastreio: estas decisões aparecem na brief de marketing e na landing (`Piloto.astro`: «60 días sin costo», «Se define en reunión»). Não encontrei um item numerado com essas cinco decisões em [decisoes-ceo-2026-12-10.md](../archive/2026-12/programa/decisoes-ceo-2026-12-10.md). Pede-se ao CEO confirmar a referência (ver «Decisões pendentes»).

---

## 1. Objetivo e público

**Objetivo.** Provar, em 60 dias de uso real, que uma administradora com vários conjuntos consegue operar **portaria, paquetes, reservas e PQRS com radicado** num único acesso, com cada pessoa vendo só o que o seu papel permite. Ao final, decidir com dados se há conversão para contrato pago.

**Público (primeiro comprador).** Administradora (empresa de propiedad horizontal) com operação em Colômbia.
- Hipótese de trabalho: 2 a 15 conjuntos por administradora (trilha A da [estratégia](estrategia-marketing-2026-12.md)). Não é dado de mercado; é um recorte interno a validar.
- Quem decide: direção operacional da administradora. Quem usa: gerente de conjunto, porteiro (portaria) e equipe de atenção ao residente.

**Fora do público neste piloto.** Conjunto único com 80 a 400 unidades (trilha B), residentes sem administradora, e empresas de outros segmentos.

---

## 2. Critérios de entrada e de saída da coorte

### 2.1 Entrada (a administradora entra se cumprir tudo)

| # | Critério | Situação |
| --- | --- | --- |
| E1 | Tem entre 2 e 15 conjuntos ativos em Colômbia. | Hipótese (trilha A). Validar na descoberta. |
| E2 | Indica uma pessoa responsável pelo piloto, com tempo para configurar e acompanhar. | Requisito de operação. |
| E3 | Aceita o escopo do piloto (seção 4), incluindo o que **não** cobre. | Requisito. |
| E4 | Assina o contrato de conversão antes do dia 1 (seção 6). | Decisão 3. |
| E5 | Dispõe de lista de unidades, coeficientes e pessoas em planilha para importar. | Hipótese: a importação é o gargalo da configuração. |
| E6 | Não usa o piloto para decidir cobrança de cartera, pagos ou cierre contable (não cobertos). | Requisito de expectativa. |
| E7 | Concorda com o uso de dados de teste ou de produção definido no contrato. | Pendente na política de tratamento de dados. |

### 2.2 Saída (critérios para considerar o piloto bem-sucedido)

Os limites numéricos ainda estão em debate. Abaixo, a forma; os valores vêm na revisão do dia 60.

| # | Critério de saída | Limite |
| --- | --- | --- |
| S1 | Cada conjunto da coorte tem portaria, PQRS e reservas em uso. | A definir (hipótese de debate: todos). |
| S2 | As PQRS recebidas têm radicado e foram atendidas dentro do prazo que a administradora definir. | A definir. Não calculamos plazos legales. |
| S3 | Nenhum defeito bloqueante aberto no escopo do piloto. | Zero. |
| S4 | A administradora responde à pergunta «continuamos?» com uma decisão por escrito. | Obrigatório. |
| S5 | Há lista de funções em desenvolvimento que a administradora considera necessárias para converter. | Obrigatório. |

**Hipóteses (não são promessas ao cliente):**
- H1: a administradora usa o painel único para mais de um conjunto sem contas separadas.
- H2: a importação inicial leva menos de uma semana com planilha pronta.
- H3: os residentes passam a usar PQRS com radicado em vez de canais informais. (Só testável com residentes na coorte, o que depende da decisão D-4 da seção 9.)

---

## 3. Cronograma semana a semana

O piloto dura 60 dias, ou seja, cerca de 9 semanas. O contrato é assinado antes da semana 1.

| Semana | Fase | Atividades | Dono | Saída da semana |
| --- | --- | --- | --- | --- |
| 0 (pré-início) | Contrato | Confirmar E1 a E7. Assinar contrato de conversão. Agendar a demo de 20 minutos (seção 7). | CMO + comercial | Contrato assinado. |
| 1 | Descoberta | Levantar conjuntos, unidades, papéis e processos atuais de portaria, PQRS e reservas. Registrar o que a administradora já faz e o que quer resolver. | CS + administradora | Documento de escopo por conjunto. |
| 2 | Configuração do portafólio | Criar as copropiedades. Importar unidades e pessoas. Definir papéis. Revisar coeficientes antes de publicar. | CS + equipe técnica | Portafólio configurado e conferido. |
| 3 | Convite à equipe | Enviar convites por correio (expiram). Cada pessoa confirma o correo antes de entrar. Treinamento curto por papel. | Administradora (responsável) | Equipe convidada e com acesso confirmado. |
| 4 | Uso real (início) | Portaria registra visitantes e novidades de segurança. PQRS com radicado começa a entrar. Primeiro acompanhamento. | Administradora | Primeira semana de uso real. |
| 5 a 7 | Uso real | Atendimento semanal de 30 minutos. Registro de bloqueios em uma lista única. Correções priorizadas. | CS | Lista de bloqueios com dono e data. |
| 8 | Revisão prévia | Medir S1 a S5 com a administradora. Preparar a proposta a medida (sem cifras no documento de revisão). | CS + CMO | Rascunho da revisão. |
| 9 | Revisão e decisão | Reunião de revisão. Decisão por escrito: converter, ajustar ou encerrar. | CEO + administradora | Decisão registrada (S4). |

Regras do cronograma:
- Se a configuração (semana 2) não terminar, o uso real não começa. Não se empurra o problema para a semana 4.
- Sem contrato assinado, não há convite à equipe.
- Cada semana tem uma reunião curta com o responsável da administradora. Sem reunião, não há semana concluída.

---

## 4. O que o piloto cobre hoje e o que NÃO cobre

Regra: só entra no piloto o que tem **rota na main** (`apps/api/src/app.ts`) e comportamento confirmado. O restante aparece como «en desarrollo».

### 4.1 Cobre hoje (rota na main)

| Módulo (nome comercial) | Rotas na main | Estado confirmado | Ressalva para o piloto |
| --- | --- | --- | --- |
| Portaria e acesso (visitantes e novidades de segurança) | `GET /v1/porteria/visitors`, `GET|POST /v1/security/incidents` | Visitantes lidos de tabela persistida. Novidades com severidade (kind e severity inválidos devolvem 400). | Só leitura de visitantes. Não há registro de entrada/saída por rota própria no piloto. Sem controle de acesso por hardware. |
| Paquetaria | `GET /v1/parcels/pending` | Lista de pacotes pendentes por unidade, persistida. | Só consulta. Não há criação, notificação ou entrega por rota. |
| Reservas de zonas comunes | `GET /v1/common-areas`, `GET|POST /v1/reservations` | Criação com conflito de horário (409), limite de capacidade e aprovação automática ou manual. | Não há rota de cancelamento. Reserva cancelada não se libera por API. Testes de capacidade estão apenas com banco. |
| PQRS com radicado | `GET|POST /v1/pqrs`, `GET /v1/pqrs/:id`, `PATCH /v1/pqrs/:id/status` | Radicado sequencial por conjunto. Status: radicado, en investigación, en trámite, cerrado, archivado. | **Bloqueante para residentes:** o store devolve a lista completa de PQRS do conjunto também a residentes e copropietarios (D-4 aberto). Até fechar D-4, a coorte é só de administração e portaria. A UI não envia `type_code`. |
| Mantenimiento (tareas) | `GET /v1/workforce/tasks`, `PATCH /v1/workforce/tasks/:id` | Lista e atualização de estado, persistidas. | Sem criação de tarefa por API. Cobertura de teste parcial. |
| Servicio al cliente | `GET /v1/sac/tickets` | Leitura de casos com assunto e estado. | Só leitura. Não há criação, escalamento ou fila de atención. |
| Aprovaciones del consejo (registro de votos) | `GET /v1/governance/approvals`, `POST /v1/governance/approvals/:id/vote` | Voto com identidade e dedupe (409 `already_voted`). | Registra votos. Não define validade de decisões ni de asambleas. Só modos por contagem (double, triple, plenary); sem modos DUAL/BOARD_ALL. |
| Calendario de obligaciones | `GET /v1/obligations` | Vencimientos por área, persistidos. | Só consulta. Não calcula plazos legales. Não há criação, evidencia ou cierre por rota. |
| Base do conjunto: portafólio, unidades, personas, convites | `POST /v1/session/active-coproperty`, `GET|POST /v1/units`, `PATCH /v1/units/:id`, `GET|POST /v1/persons`, `POST /v1/onboarding/imports`, `GET /v1/coefficients/current`, `POST /v1/coefficients/versions` (+ publicação), `POST /v1/memberships/invitations` (+ aceptación) | Troca de copropiedad ativa, importação em lote, convites com correo confirmado. | Publicação de coeficientes falha se a soma não for 100 %, mas a checagem só ocorre no publish. A importação responde 201 com `inserted`, sem `import_id` (a spec diz 202). |
| Acesso e papéis | Sessão, roles e auditoria de convites e troca de copropiedad | Cada pessoa vê o que o seu papel permite. | Papéis fixos no código (`roles.ts`, 13 ids); a administração atribui. Não há 2FA. |

### 4.2 Não cobre (fora do piloto, mesmo que apareça em outra página)

| Item | Motivo |
| --- | --- |
| Cobrança, cartera e recuperação | Não existe rota. Além disso, a frase «recuperación de cartera garantizada» é P4 proibida. |
| Pagos en línea (checkout, webhook) | O código de Wompi tem rotas, mas a landing diz «No procesa pagos en línea». Fica fora do piloto. |
| Cierre contable, conciliación bancaria, month-close | `GET /v1/finance/month-close` responde sempre 501. |
| Facturación electrónica y cualquier integración fiscal | Não há rota na main para a copropiedad. Nada de «facturación DIAN» (P2). |
| Nómina, PILA, asistencia laboral | Não entram na main para este piloto (P6). |
| Asambleas con validez jurídica, firma electrónica y OTP | Não existem na main (`signatures/` ausente). Ver P3. |
| Portal del proveedor y licitaciones | `GET /v1/public/vendor-bids/:token` nunca responde 200. Não oferecer. |
| Rendición de cuentas (portal de transparencia) | Responde 501 fora de desenvolvimento. |
| Control de acesso por hardware, cámaras, barreras | Não existe na main. Em desenvolvimento. P5 proibida sem acta de laboratório. |
| Pânico, rondas, CCTV, planes de emergencia | Não existem na main. |
| Citofonía, Wi-Fi, contactos de guardia | Existem rotas (`/v1/wifi/*`, `/v1/oncall-contacts`), mas não estão no one-pager. Decisão pendente se entram no piloto (seção 9). |
| App móvil nativa, agentes e integrações OpenBot/MCP | Não são parte da oferta do piloto. |
| Residentes com acesso completo a PQRS | Bloqueado por D-4 (seção 4.1). |

---

## 5. Métricas de sucesso propostas

Estas métricas são para **uso interno** de CS e CEO. Não são promessas ao cliente. Os limites são propostos para debate.

| Métrica | Definição | Fonte | Limite proposto | Status |
| --- | --- | --- | --- | --- |
| Conjuntos com portaria em uso | Conjuntos com ao menos um registro de visitante na semana | Banco (consulta interna) | Todos da coorte | Proposta |
| PQRS com radicado | Total de PQRS criadas pelo sistema no período | Banco | A definir | Proposta |
| Tempo até primeira resposta a PQRS | Dias entre criação e primeira mudança de status | Banco | A definir pela administradora | Hipótese a validar |
| Unidades ativas | % de unidades com ao menos um acesso no período | Banco | Hipótese de debate: >60 % aos 90 dias | **Hipótese.** Mede-se após o piloto. Não se promete ao cliente. |
| Usuários com correo confirmado | % de convidados que confirmaram o correo | Banco (convites) | A definir | Proposta |
| Bloqueios abertos | Defeitos bloqueantes no escopo | Lista de bloqueios | Zero (S3) | Proposta |
| Decisão por escrito | Resposta «continuamos» com assinatura | Documento | Obrigatória (S4) | Proposta |

Observação: a métrica de unidades ativas aos 90 dias passa do fim do piloto (60 dias). Ela só pode ser medida depois de uma conversão, ou com um acompanhamento de pós-piloto que ainda não está definido. Por isso fica como hipótese.

---

## 6. Modelo de «contrato de conversão»

Este modelo lista os itens que precisam estar escritos **antes** do dia 1. Não contém cifras. Cada item tem dono e status.

| # | Item | O que deve ficar escrito | Dono | Status |
| --- | --- | --- | --- | --- |
| C1 | Escopo | Módulos da seção 4.1 e a lista de conjuntos da coorte. Exclusões explícitas da seção 4.2. | Jurídico + CMO | A definir |
| C2 | Duração | 60 dias de piloto, data de início, prazo de decisão após o dia 60. | Jurídico | A definir |
| C3 | Custo | Piloto sem custo (decisão 1). Sem cifra no contrato de piloto. Condições de conversão definidas em reunião (decisão 4). | CEO | Decisão vigente |
| C4 | Dados | Quais dados entram (unidades, pessoas, PQRS, visitantes). Dados de teste ou reais. Quem é responsável pelo tratamento e quem é encarregado. Referência à política de tratamiento de datos. | Jurídico | **Pendente** (política de tratamento de datos ainda não aprovada) |
| C5 | Saída dos dados | Como a administradora exporta seus dados ao fim. Prazo de retenção pós-piloto. Eliminação. Hoje não há exportação self-service documentada; confirmar antes de escrever. | CTO + Jurídico | A confirmar |
| C6 | Condições de continuidade | O que acontece se a administradora converte, ajusta ou encerra. Não há renovação automática sem aceite por escrito. | CEO + Jurídico | A definir |
| C7 | Responsabilidades do cliente | Designar responsável, cadastrar dados, convidar equipe, revisar coeficientes antes de publicar. | CS | Proposta |
| C8 | Suporte durante o piloto | Canal, horário e tempo de resposta. Sem SLA prometido se não houver acordo interno. | CS + CTO | A definir |
| C9 | Limitações | Lista das limitações da seção 4.2, assinada pelo cliente. | Jurídico | Proposta |
| C10 | Ferramentas de terceiros | Lista de subprocessadores, se houver. Não citar marcas no texto de cliente sem autorização. | CTO + Jurídico | A confirmar |
| C11 | Assinatura | Quem assina do lado da administradora e do lado GestiaPH. | CEO | A definir |

Regra: se um item não estiver escrito, o piloto não começa. Não se aceita «combinamos de boca».

---

## 7. Roteiro de demo de 20 minutos

Ambiente: demo com dados de exemplo, nunca com dados reais de um cliente. Mostrar apenas telas e rotas da seção 4.1.

| Minutos | Bloco | O que mostrar | Mensagem-chave |
| --- | --- | --- | --- |
| 0 a 2 | Contexto | Perguntar: quantos conjuntos, quem atende a portaria, como chegam as PQRS hoje. | Ouvir antes de mostrar. |
| 2 a 5 | Um acesso, vários conjuntos | Trocar a copropiedad ativa a partir da sessão. | Sem contas separadas por conjunto. |
| 5 a 8 | Portaria | Lista de visitantes com hora de ingreso. Registro de novidad de seguridad con severidad. | Consulta de visitantes e registro de novedades, sin hardware. |
| 8 a 11 | PQRS com radicado | Criar uma PQRS. Mostrar o número de radicado. Mudar o status. | Cada solicitud tem número e seguimento. |
| 11 a 13 | Reservas | Ver zonas comunes. Criar uma reserva e mostrar o conflito de horário. | Evita dupla reserva. Não mostrar cancelamento. |
| 13 a 15 | Papéis | Entrar como portaria e depois como consejo. Mostrar o que cada um vê. | A administración define os papéis. |
| 15 a 17 | Consejo e obligaciones | Aprovações com registro de votos. Calendário de obligaciones por área. | Registra votos; não determina validade. Não calcula plazos. |
| 17 a 19 | Limites honestos | Ler a lista da seção 4.2 em voz alta, incluindo pagos, contabilidade e hardware. | Confiança vem de dizer o que não existe. |
| 19 a 20 | Próximo passo | Propor o piloto: escopo, 60 dias sem custo, contrato por escrito antes do início. | Pedir a decisão ou o próximo encontro. |

Não mostrar: pagos, cierre contable, portal de proveedores, rendición, OTP, firma electrónica, cámaras ou qualquer tela marcada «en desarrollo». Não citar preço.

---

## 8. Objeções e respostas (es-CO, «usted»)

Regras desta seção: nenhuma resposta faz afirmação jurídica ou fiscal (nada de «cumple la Ley 675», «certificado», «validez garantizada», «DIAN nativa»). Respostas usam só o que a landing e a main dizem.

| Objeción | Respuesta sugerida |
| --- | --- |
| «¿Cuánto cuesta?» | «El piloto de 60 días no tiene costo. La propuesta para después se define en reunión, según el tamaño de su portafolio.» |
| «¿Calcula los plazos legales?» | «No. El sistema muestra las fechas que usted carga; no las determina. Los plazos los revisan sus asesores.» |
| «¿Reemplaza a mi contador o a mi abogado?» | «No. Las decisiones contables y jurídicas siguen en manos de sus asesores.» |
| «¿Factura electrónica? ¿Pagos en línea?» | «Esta versión no procesa pagos en línea ni hace el cierre contable. La facturación electrónica no está incluida en el piloto.» |
| «¿Los votos del consejo son válidos?» | «El módulo registra los votos. No determina la validez de decisiones ni de asambleas; eso lo decide su conjunto con su asesoría jurídica.» |
| «¿Controla la portería con cámaras o barreras?» | «El piloto no incluye control de acceso con hardware. Esa función está en desarrollo y no la prometemos para esta fecha.» |
| «¿Sus datos se mezclan entre conjuntos?» | «Cada copropiedad tiene su propio espacio de datos. La separación se aplica en la base de datos y se verifica con pruebas automáticas.» |
| «¿Mis residentes verán las solicitudes de otros?» | «Por ahora el piloto se hace con el equipo de administración y portería. Los residentes entran cuando confirmemos la separación de solicitudes para ellos.» (Refleja D-4.) |
| «¿Quién ve qué?» | «Lo que su rol permite. La administración asigna los roles; portería no ve lo mismo que el consejo.» |
| «¿Mi equipo tiene que instalar algo?» | «No. Se usa desde el navegador.» |
| «¿Ya lo usan otras administradoras?» | «Estamos seleccionando el primer grupo de piloto. Todavía no compartimos casos ni nombres de clientes.» |
| «¿Por qué confiar en un software nuevo?» | «Por eso el piloto no tiene costo, tiene un grupo limitado y las condiciones se escriben antes de empezar. Al final usted decide por escrito.» |
| «¿Qué pasa con mis datos si no seguimos?» | «Las condiciones de salida están en el contrato, que se firma antes del inicio. Lo revisamos juntos.» (Sin prometer exportación hasta confirmar C5.) |

---

## 9. Riscos

| # | Risco | Probabilidade (hipótese) | Impacto | Mitigação | Dono |
| --- | --- | --- | --- | --- | --- |
| R1 | Landing e copy bloqueadas por G-LEGAL-MKT. Não há material público válido. | Alta enquanto o gate estiver aberto | Alto | Piloto só por conversa direta até o gate fechar. One-pager só é usado após checklist P1 a P6. | CMO + Jurídico |
| R2 | Validade do copy interino: o documento diz «valid_until 2026-03-31», data já vencida em 2026-12-10. | Certa | Alto | Renovar a aprovação ou retirar o copy antes de qualquer uso. | CEO + CMO |
| R3 | Frases aprovadas do copy interino (cobranza, pagos, facturación electrónica, IoT, asambleas) citam funções que não estão na main. | Média | Alto | Não usar essas frases neste roteiro. Revisar o copy frase a frase (P1 a P6) antes de qualquer uso. | CMO |
| R4 | PQRS visíveis a residentes e copropietarios (D-4 aberto). Quebra a promessa «ve solo lo de su rol». | Certa enquanto D-4 estiver aberto | Muito alto (privacidade) | Não incluir residentes na coorte. Corrigir o store antes de ampliar. | CTO |
| R5 | Matriz spec x código é leitura estática por agentes, não revisada por pessoa e com testes não executados. | Média | Médio | Conferir cada linha antes de citar. Rodar a suíte com banco antes da demo. | CTO |
| R6 | Importação em lote e coeficientes: a checagem de soma só ocorre no publish. Erro de cadastro chega tarde. | Média | Médio | Conferir coeficientes na semana 2 antes de publicar. | CS |
| R7 | Sem rota de cancelamento de reserva e sem criação de tarefa. Operação precisa de ajuste manual. | Alta | Baixo a médio | Declarar no escopo. Tratar com a administradora no treinamento. | CS |
| R8 | Expectativa de cobrança ou de pagos. Cliente acha que o piloto cobre cartera. | Média | Alto | Lista de limites na demo e no contrato (C9). | CMO + CS |
| R9 | Coorte pequena e pouco representativa. Conclusão falsa de adoção. | Alta | Médio | Tratar as métricas como sinais. Não generalizar. | CEO |
| R10 | Preço pedido antes da reunião. Pressão para publicar cifra. | Média | Médio | Resposta padrão da seção 8. Nenhuma cifra escrita. | CEO + comercial |
| R11 | Prova social prematura (logotipos, depoimentos, números de caso). | Média | Alto | Proibido até autorização escrita e piloto concluído (estratégia, seção de dados de cliente). | CMO |
| R12 | Contrato de conversão sem política de tratamento de datos aprovada. | Certa hoje | Alto | Não assinar o contrato de dados (C4) sem a política. | Jurídico |

### Decisões pendentes

Antes de abrir a primeira conversa comercial, o CEO precisa decidir ou confirmar: (1) a referência das cinco decisões vigentes, que não aparecem como item numerado em `decisoes-ceo-2026-12-10.md`; (2) se o piloto inclui residentes, o que depende de fechar D-4; (3) se citofonía, Wi-Fi e contactos de guardia entram no piloto ou ficam fora; (4) a renovação ou retirada do copy interino, que venceu em 2026-03-31; (5) o modelo de suporte e de exportação de dados (C5 e C8); (6) quem assina o contrato do lado GestiaPH (C11); (7) a política de tratamento de datos, referência do C4.

---

## One-pager (es-CO)

> Para diagramação. Uso comercial apenas depois da checagem P1 a P6 e do fechamento do gate G-LEGAL-MKT.

**Título:** Un acceso para varios conjuntos, con piloto de 60 días sin costo

**Bullets de valor**
- Portería, paquetes y reservas de cada conjunto desde un solo acceso.
- PQRS con número de radicado y seguimiento de cada caso hasta el cierre.
- Cada persona ve lo que su rol permite, y la administración asigna los roles.

**Qué incluye el piloto**
- 60 días sin costo en un grupo limitado de copropiedades.
- Configuración del portafolio junto con su equipo.
- Invitación a su equipo por correo, con correo confirmado.
- Condiciones de conversión por escrito antes de empezar.
- Propuesta a la medida al terminar, conversada en reunión.

**Límites honestos**
- No calcula plazos legales. Muestra las fechas que usted carga; no las determina.
- No reemplaza a sus asesores contables ni jurídicos.
- No procesa pagos en línea en esta versión.
- No hace el cierre contable ni la conciliación bancaria.
- No incluye control de acceso con hardware; está en desarrollo.

**CTA:** Solicitar piloto

---

Decisiones pendentes, em um parágrafo: referência formal das cinco decisões vigentes; inclusão de residentes na coorte (D-4); escopo de citofonía, Wi-Fi e contactos de guardia; renovação ou retirada do copy interino vencido; modelo de suporte e de exportação de dados (C5, C8); assinante GestiaPH do contrato (C11); política de tratamento de datos (C4); e o limite numérico de cada critério de saída (seção 2.2).
