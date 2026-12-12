# GestiaPH — Dashboards de residentes e de profissionais/prestadores

> **Reconciliação D20/D21 (2026-12-12):** F-R8 “pagamento protegido” e §2.2 garantia sobre retido estão supersedidos pela D20 — residente paga fora, registra comprovante, profissional confirma; só dados de pagamento no app. Contato residente↔condomínio/administradora via SAC (D21).


> **Auditoria B (2026-12-12):** D20 supersede pagamento protegido/Wompi/comissão da classe B (§§3.2, 4.8, 5, 7 D1/D5 locais) — pagamento fora do app, só dados + comprovante + confirmação; D6 Baileys supersede "só API oficial" (§5, §7 D7 local); D21 SAC canal único (este dashboard não tinha SAC). IDs D1–D10 abaixo são **locais** e colidem com D1–D21 do blueprint 07 — citar sempre com o arquivo.

**Frente:** desenho de dashboards (paralela, material local — sem PR) · **Data:** 2026-12-12
**Assinatura:** **FDE C** (chefe do time FDE; níveis ativados C/A), com System Designer na mesma frente.
Coordenação: Lume (centro do círculo). Handoffs a Segurança, Banco de Dados, Integrações/API e Arquitetura estão marcados inline com dono.
**Base:** `gestiaph-time-papeis.md`, `gestiaph-modulos-relatorio.md`, grupos em `` (M1–M75), `gestiaph-arquitetura.md`, clone `GestiaPH` (`apps/web/src/features/{residente,proveedor,cuenta,intranet,intercom,documentos}`, `docs/specs/modulos/`, marketplace M27–M30). Idiomas: este documento em pt-BR (time); toda copy de UI proposta em **es-CO**; identificadores de código em inglês (regra do `AGENTS.md` do repo).

> **Tese central (FDE):** hoje o GestiaPH tem *telas soltas por feature*, não dashboards por persona. O residente entra e cai num formulário de PQRS; o profissional nem tem conta — é um token de licitação. Este documento desenha **três dashboards** (residente; profissional classe A — atende condomínios; profissional classe B — atende residentes) sobre **uma identidade única** e vínculos separados, reaproveitando o que já existe (M43 portal proveedor 70%, M16 documentos 75%, M69 intranet, contrato M27) e nomeando o que falta com dono e ordem.

---

## 0. Números crus (estado atual, evidência no clone)

| Fato | Número | Evidência |
|---|---|---|
| Rotas web registradas (todas as features) | 44 | `grep path: features/*/routes.ts` |
| Itens de navegação do grupo `residente` ("Mi copropiedad") | **5** | `/residente`, `/residente/zonas`, `/residente/novedades`, `/residente/prestadores`, `/residente/documentos` |
| Telas do residente que **escrevem** algo | **2** (criar PQRS; enviar contact-request M27) | `ResidentePage.tsx` (128 l.), `IntranetProveedorFichaPage.tsx` |
| Telas de pagar cuota / estado de cuenta | **0** | M8 18% (só domínio), M9 40% (sem rota de criar intent, sem tela) |
| Telas de visitas/QR, paquetes, asamblea do residente | **0 / 0 / 0** | M3 20%, M4 15%, M10 15% (só domínio) |
| Backend do marketplace M27 (rotas vitrine na API) | **0 rotas** | `grep vitrine apps/api/src/app.ts` = 0; cliente trata 404/501 como "no disponible" |
| Dashboard do profissional (conta logada) | **não existe** | `features/proveedor` = 1.548 l., 3 rotas: 1 pública por token + 2 de admin |
| Roles canônicos | 17 no contrato de sessão (+`supervisor_seguridad` só em invitables/web = **drift**) | `packages/contracts/src/session.ts` × `tenant.ts` × `features/types.ts` |
| Roles de profissional/prestador | **0** | sem `professional`, `vendor`, `lawyer` em roles; `accountant` existe e cai no grupo consejo |
| Vínculo pessoa↔unidade | 2 tipos só: `copropietario`, `residente`; **1 proprietário ativo/unidade** (unique parcial) | `unit_membership` em `apps/api/src/db/schema.ts:587-614` |
| Seed demo de residente | 3 copropietarios + 1 residente, nomes "Dev A/B/C" | `seed/modules/{users,residents}.ts` |
| Seed demo de profissional (qualquer classe) | **0** | seed só tem memberships/residents/spatial/tenants/users |
| Módulos que alimentam estes dashboards | completude: M1 70 · M2 75 · M3 20 · M4 15 · M5 45 · M6 35 · M7 65 · M8 18 · M9 40 · M10 15 · M15 45 · M16 75 · M17 55 · M22 0 · M24 20 · M27 25 · M43 70 · M69 40 · M72 5 · M74 25 (%) | auditoria 2026-12-12 |
| Apps móveis nativas | **0 código** | bloqueia push de chamada/visita (M15/M74) |
| WhatsApp / FCM / APNs | **0 / 0 / 0** | M74 é o gargalo (relatório-mestre) |

```
Dashboard residente        ██░░░░░░░░░░░░░░░░░░  ~10% do desenho abaixo (5 itens de nav, 2 escritas)
Dashboard profissional A   ██████░░░░░░░░░░░░░░  ~30% (M43 licitação pronto; conta/perfil/contrato/pagamento não)
Dashboard profissional B   ██░░░░░░░░░░░░░░░░░░  ~10% (contrato+cliente M27; backend 0)
```

---

## 1. Residentes

### 1.1 Quem é "residente" — três vínculos, não um papel

O erro de desenho a corrigir: hoje `residente` e `copropietario` são *roles de copropiedad* (`memberships.roles`) **e** tipos de vínculo com a unidade (`unit_membership.role`), sem distinguir quem mora, quem é dono e quem só foi autorizado. Na copropiedad real são três pessoas diferentes, com direitos diferentes (Ley 675: o voto e a obrigação da cuota são do proprietário; o uso cotidiano é de quem mora; o familiar/delegado só faz o que lhe delegaram).

**Desenho: vínculo com a unidade (`unit_link`) é a fonte da verdade; role de sessão é derivado.**

| Vínculo (`link_kind`) | Quem é | Origem do vínculo | Vigência |
|---|---|---|---|
| `owner` (propietario/copropietario) | Titular no certificado de tradición; pode morar ou não; pode haver **vários** (cónyuges, herencia, sociedad) com % de participação | Admin importa directorio (M1) / escritura verificada | Sem fim até traspaso |
| `tenant` (arrendatario/inquilino) | Mora por contrato de arrendamiento; paga cuota só se o contrato disser (obrigação legal continua do owner) | Owner ou admin registra contrato (início/fim) | `valid_from`–`valid_to` do contrato |
| `household` (familiar/residente autorizado) | Cônjuge, filho maior, familiar que mora sem ser dono nem arrendatario | Owner/tenant principal convida | Revogável a qualquer momento |
| `delegate` (delegado/apoderado de gestión) | Administra por outro: filho que paga a cuota da mãe, inmobiliaria que gestiona o arriendo, apoderado | Owner concede **escopos** explícitos | Com prazo; escopos individuais revogáveis |
| `assembly_proxy` (apoderado de asamblea) | Só representa numa asamblea específica (poder M10/M16) | Poder assinado por asamblea | Uma asamblea |
| `unit_worker` (trabalhador da unidade, M72) | Empregada doméstica, niñera, cuidador — **não é residente** | Owner/tenant registra | Vigência + dias/horários |

Regras duras do desenho:

1. **Múltiplos owners por unidade** com `ownership_share_bp` (basis points, soma 10.000). O unique atual "1 copropietario ativo" (`schema.ts:610`) bloqueia o caso mais comum da Colômbia (pareja propietaria) — remover e trocar por soma de shares. **[dono: Banco de Dados]**
2. **Owner não-residente ≠ residente.** Owner que arrenda vê dinheiro e asamblea, não recebe aviso de paquete nem autoriza visita do dia a dia (salvo se também for delegate). Quem mora (`tenant`/`household`/owner-residente) vê operação.
3. **Delegado nunca herda por padrão:** cada capacidade é um escopo concedido (`pay_fees`, `view_statement`, `manage_visits`, `book_areas`, `file_pqrs`, `view_documents`, `hire_professionals`, `assembly_vote` só via poder formal). Sem escopo = sem tela (fail-closed, padrão do repo).
4. **Uma pessoa, várias unidades/copropiedades** (owner em 2 conjuntos, tenant numa, delegado noutra): seletor de unidade ativa no topo, como já existe seletor de copropiedad (`active-coproperty`). Dashboard sempre escopado a **uma unidade ativa**; "todas as minhas unidades" só na tela de pagamentos consolidada.
5. **Fim de vínculo corta acesso na hora** (arrendamiento vencido, delegado revogado, unidade vendida): sessões e QRs derivados revogados; histórico financeiro continua visível ao owner, não ao ex-tenant. Hoje não há DELETE de membership (lacuna M2) — pré-requisito. **[dono: Segurança]**

#### Matriz de capacidades (resumo; `●` sim, `◐` só com escopo/config, `—` não)

| Capacidade | Owner residente | Owner não-residente | Tenant | Household | Delegate |
|---|:-:|:-:|:-:|:-:|:-:|
| Ver estado de cuenta / deuda da unidade | ● | ● | ◐¹ | — | ◐ escopo |
| Pagar cuota (pronto pago, mora) | ● | ● | ●¹ | ◐ | ◐ escopo |
| Acordo de pago / paz y salvo | ● | ● | — | — | ◐ escopo |
| Autorizar visitas / QR / domiciliarios | ● | — | ● | ● | ◐ escopo |
| Receber paquetes / correspondencia | ● | — | ● | ● | — |
| Reservar zonas comunes (e pagar depósito) | ● | ◐² | ● | ◐² | ◐ escopo |
| Radicar e acompanhar PQRS própria | ● | ● | ● | ● | ◐ escopo |
| Documentos: reglamento/manual/actas | ● | ● | ● | ● | ◐ escopo |
| Documentos financeiros da copropiedad | ● | ● | ◐² | — | ◐ escopo |
| Convocatoria, quórum, voto em asamblea | ● | ● | —³ | — | só com poder |
| Dar poder a outro (asamblea) | ● | ● | — | — | — |
| Contratar profissional classe B | ● | ● | ● | ● | ◐ escopo |
| Gerir pessoas da unidade (convidar/revogar) | ● | ● | ◐⁴ | — | — |
| Ver coeficiente da unidade | ● | ● | ◐ | — | ◐ escopo |

¹ Tenant vê/paga a cuota se o owner/admin marcar `tenant_pays_fees` no vínculo (caso comum: cuota incluida en el arriendo × cuota por cuenta del arrendatario). A **deuda continua sendo da unidade/owner** — a UI do tenant diz "cuota de tu unidad", nunca "tu deuda" quando ele não é o obrigado.
² Configurável no reglamento da copropiedad (`coproperty_policy`): owner não-residente reservando salón, tenant vendo estados financieros.
³ Tenant só vota com poder do owner (prática comum; o desenho trata como `assembly_proxy`).
⁴ Tenant convida household/worker; não convida outro tenant nem delegate financeiro.

### 1.2 Navegação completa proposta (es-CO) × estado atual

Shell: manter grupo `residente` ("Mi copropiedad") no `registry.ts`, mas com **home de verdade** e subnavegação por seção. Mobile-first: barra inferior com 5 destinos (Inicio, Pagos, Visitas, Reservas, Más) na PWA/app; sidebar completa no desktop. Rota raiz `/residente` vira **Inicio** (hoje é o formulário de PQRS — renomear o item atual "Radicar PQRS" para dentro de Solicitudes).

| # | Seção (nav es-CO) | Rota | Telas | Estado atual (evidência) |
|---|---|---|---|---|
| 1 | **Inicio** | `/residente` | Resumo: saldo/cuota do mês + vencimento, visitas de hoje, paquetes por recoger, reserva próxima, PQRS em curso, aviso fixado, convocatoria ativa | ⚠️ Existe mas é só formulário PQRS + atalho zonas (`ResidentePage.tsx`); zero resumo |
| 2 | **Mi unidad** | `/residente/mi-unidad` | Dados da unidade, coeficiente, pessoas vinculadas, convidar household/delegate/worker, veículos/mascotas (censo M18) | ❌ Não existe; copropietario nem lê a própria unidade (403, lacuna M1) |
| 3 | **Pagos** | `/residente/pagos` (+`/estado-de-cuenta`, `/pagar`, `/comprobantes`) | Estado de cuenta, cuota ordinaria/extraordinaria, pronto pago, mora, pagar (Wompi/Bre-B), acordo de pago, paz y salvo, histórico | ❌ 0 telas; M8 sem tabela, M9 sem criar intent |
| 4 | **Visitas y accesos** | `/residente/visitas` (+`/nueva`, `/autorizados`) | Pré-registrar visita + QR/enlace, domiciliario, autorizados permanentes, histórico de ingressos, citofonía (atender chamada) | ❌ 0; M3 só lista log na portería; intercom existe sem nav (`/intercomunicador/:unitId`) |
| 5 | **Paquetes** | `/residente/paquetes` | Por recoger (código/OTP), histórico, correspondencia certificada | ❌ 0; M4 só bloco na portería, residente não vê |
| 6 | **Zonas comunes** | `/residente/zonas` (+`/zonas/:id/reservar`, `/mis-reservas`) | Catálogo, disponibilidade, reservar, pagar depósito, cancelar, check-in | ⚠️ Lista zonas (nome/capacidade/aprovação) sem reservar (`ResidenteZonasPage.tsx`); backend M7 65% já tem criar/aprovar/cancelar |
| 7 | **Solicitudes (PQRS)** | `/residente/pqrs` (+`/nueva`, `/:id`) | Minhas PQRS com radicado, estado, prazo/SLA, resposta, anexos, satisfação | ⚠️ Só cria (tipo+assunto); **não lê nem a própria** (decisão C-1 em `operations/handlers.ts`); sem solicitante/unidade no modelo |
| 8 | **Novedades** | `/residente/novedades` | Feed M69 + comunicados oficiais M6 (com recibo de leitura) | ✅ Feed existe (`IntranetNovedadesPage`); comunicados M6 sem tela nem entrega |
| 9 | **Documentos** | `/residente/documentos` | Reglamento, manual, actas, estados financieros (audiência por vínculo) | ✅ Existe (M16, `ResidenteDocumentosPage`); audiência hoje é role, não vínculo |
| 10 | **Asamblea** | `/residente/asamblea` (+`/poder`, `/votacion`) | Convocatoria, orden del día, documentos, dar/receber poder, presença/quórum, voto por item, acta resultante | ❌ 0; M10 só domínio; M17 encuestas (backend 55%) sem tela — não confundir encuesta com voto Ley 675 |
| 11 | **Encuestas** | `/residente/encuestas` | Votar encuesta leve, ver resultado (disclaimer não-vinculante) | ❌ Backend pronto, tela não (desbloqueio mais barato do grupo M15–M30) |
| 12 | **Prestadores** | `/residente/prestadores` (+`/:profileId`, `/mis-solicitudes`) | Vitrine classe B, ficha, contratar, acompanhar serviço, avaliar | ⚠️ Lista+ficha+contact-request existem; **backend 0** → "no disponible"; sem contratação/pagamento |
| 13 | **Notificaciones** | `/residente/notificaciones` (+`/preferencias`) | Caixa de entrada, preferências por canal (push/email/WhatsApp), opt-in/out | ❌ 0; M74 25%, sem preferências nem WhatsApp |
| 14 | **Mi cuenta** | `/cuenta` (+`/cuenta/seguridad`) | Perfil, telefone/WhatsApp verificado, 2FA, sessões, habeas data (exportar/apagar) | ⚠️ Só `/cuenta/seguridad` (2FA), sem nav, sem perfil/preferências |

Colisão a corrigir já: `/residente/novedades` e `/residente/documentos` têm ambos `order: 2` (intranet × documentos) — ordem do menu hoje é acidente de registro. **[dono: System Designer]**

### 1.3 Fluxos do residente (desenho ponta a ponta)

**F-R1 Onboarding/convite.** Três portas, um destino (vínculo ativo + canais verificados):
(a) *Carga inicial da copropiedad:* admin importa directorio (M1, CSV ≤5.000 linhas) → sistema gera convites por unidade (email + enlace WhatsApp) → residente aceita (`/invitacion` já existe), cria conta, confirma telefone (OTP), aceita habeas data (Ley 1581) e opt-ins separados (transacional × comercial), vê tour de 3 telas (pagar, visitas, PQRS).
(b) *Owner convida:* em Mi unidad → convidar household/tenant/delegate/worker com escopos e vigência → convidado aceita; owner aprova se o convite veio de tenant.
(c) *Sem email (realidade de campo):* código de ativação impresso na portería/administração + OTP por SMS/WhatsApp; staff sem email já é lacuna FDE conhecida — mesmo padrão serve residente idoso. Meta FDE: **ativar em <5 min no celular, sem passar pela administração**.
Falhas desenhadas: convite expirado → reemitir 1 toque; unidade já tem owner → fluxo de co-propiedad/aprovação admin, nunca sobrescrever; telefone já usado noutra conta → mesclar identidade com prova (OTP nos dois canais), nunca duplicar pessoa.

**F-R2 Pagar cuota.** Inicio mostra "Cuota de diciembre: $X · vence el 10 · pronto pago hasta el 5: $Y" (pronto pago e mora **configuráveis por copropiedad**, nunca hardcoded — lacuna FDE do relatório-mestre). Pagos → estado de cuenta itemizado (ordinaria, extraordinaria com acta que a aprovou, mora, saldo anterior) → Pagar → escolher valor (total / pronto pago / parcial / acordo) → Wompi (PSE, tarjeta, Nequi) ou Bre-B (M55) → comprobante imediato (não é factura DIAN — copy explícita) → saldo atualiza só após settlement/webhook (M9), com estado "pago en verificación" honesto enquanto isso. Lembretes dentro da janela Ley 2300 via M54/M74 (ver §5). Paz y salvo: solicitação 1 toque, emissão após validação admin/contador, PDF em Documentos. *Dependência dura: M8 persistido + M9 criar intent — sem isso não há dashboard, há demo.*

**F-R3 Visitas/QR.** Visitas → Nueva visita (nome, documento opcional conforme política, placa, data/hora, tipo: visita/domiciliario/servicio técnico) → gera QR + enlace compartilhável por WhatsApp (o visitante não instala nada) → portería escaneia/valida em <60s (meta FDE M3), residente recebe aviso de chegada (push/WhatsApp) e pode autorizar/negar da notificação → check-in/out na bitácora visível ao residente. Autorizados permanentes (familiar, empleada) com vigência e revogação. Sem pré-registro: portería liga (citofonía M15) e o residente autoriza — o registro nasce igual. QR é **de uso único e com expiração**, revogável; nunca QR eterno da unidade. **[Segurança: lista negra por documento/placa é da copropiedad, invisível ao residente.]**

**F-R4 Zonas comunes.** Zonas → disponibilidade em calendário (regras M7: antecedência, duração, limite de reservas ativas, blackouts) → reservar → aprovação automática ou manual com SLA visível → depósito/multas via M8/M9 quando o reglamento cobrar (decisão D-1 M7) → lembrete, check-in na portería/QR, no-show libera horário e registra. Cancelamento com política exibida antes de confirmar.

**F-R5 PQRS.** Solicitudes → Nueva (tipo, assunto, descrição, foto/anexo, unidade pré-preenchida) → **radicado** imediato + prazo em dias hábeis visível ("respuesta antes del 18 de diciembre") → acompanhamento com histórico append-only, resposta da administração, reabertura, encuesta de satisfação ao fechar (M17). Roteamento interno (M11/M21/M25/M33) é invisível, mas o estado nunca é caixa-preta. Denúncia de convivencia: denunciante protegido (M25). Exportável para autoridade (lacuna FDE). *Correção obrigatória: residente lê as próprias PQRS — a decisão C-1 atual torna o módulo invendável.*

**F-R6 Documentos.** Documentos por audiência de vínculo (owner vê estados financieros; tenant vê reglamento/manual/actas conforme política) → aviso de nova versão (M6/M74) → download com grant e access log (M16 já faz). Busca por título/tipo; documento vigente destacado, versões antigas recolhidas.

**F-R7 Asamblea/voto/poder.** Convocatoria chega por todos os canais com prazo Ley 675/reglamento → Asamblea mostra orden del día, documentos (presupuesto, estados financieros), quórum em tempo real por coeficiente → owner presente (presencial QR / virtual LiveKit M65) vota por item com anti-duplo-conteo por unidade (coeficiente, não cabeça) → quem não vai dá **poder digital** a outro owner/tenant (assinatura M36, poder registrado em M16, revogável até abrir a asamblea; limite de poderes por pessoa conforme reglamento) → acta publicada em Documentos com resultado por item. Encuesta (M17) é outra coisa e a UI diz isso. *Gate: G-LEGAL-ASM (dictamen) antes de voto vinculante virtual.*

**F-R8 Contratar profissional classe B.** Prestadores → buscar por categoria/zona → ficha (verificação, reseñas de vizinhos do mesmo conjunto, preço de referência) → solicitar serviço com descrição/fotos/data → profissional responde com cotização → residente aceita → pagamento protegido (ver §2.2) ou combinado → execução com check-in na portería (visita tipo servicio, F-R3) → confirmação de conclusão → avaliação mútua → garantia/disputa. Detalhe em §2.2; a tela atual (contact-request cego, sem resposta na plataforma) é só o degrau 0.

**F-R9 Paquetes e citofonía (diário).** Paquete recebido → aviso com código de retirada → recoger na portería com código/OTP → histórico. Chamada da portería → toca no celular mesmo com app fechado (push nativo — depende M74+app/PWA, §4.4) → atender, autorizar ingresso com 1 toque, registro de quem autorizou (M15+M3).

---

## 2. Profissionais/prestadores — duas classes, um desenho

A classificação do Julio é a fronteira de produto mais importante deste documento, porque **quem contrata, quem paga, quem responde e que dados o profissional pode ver** são opostos nas duas classes. Misturar as duas num "marketplace de proveedores" genérico é como nascem vazamento de dados (advogado do condomínio vendo o caso do residente) e conflito de interesse.

| Dimensão | **Classe A — atende condomínios** | **Classe B — atende residentes** |
|---|---|---|
| Exemplos | Advogado da copropiedad, contador/revisor, empresa de mantenimiento/ascensores, vigilancia, aseo, jardinería, piscina | Advogado pessoal, contador pessoal (renta), plomero, electricista, cerrajero, empleada doméstica por días, niñera, paseador, técnico de eletrodomésticos |
| Cliente/contratante | A **copropiedad** (pessoa jurídica, NIT) via administrador + consejo (aprovação por umbral M32/M36) | A **pessoa/unidade** (residente) |
| Quem paga | Copropiedad, do orçamento de cuotas; CxP, factura DIAN, retenções, PILA | Residente, do bolso; recibo/cuenta de cobro; retenção só se aplicar |
| Vínculo | Contrato de prestação com vigência, pólizas, SLA; ou nomeação (contador/revisor fiscal) | Serviço pontual ou recorrente (ex.: aseo semanal); sem vínculo laboral com a plataforma |
| Acesso a dados | Escopado à copropiedad contratante e à função (ver §2.1) | Só o que o residente compartilhar no serviço; **zero** acesso a dados da copropiedad |
| Descoberta | Licitação/convite (M43), diretório B2B, indicação de administradora | Vitrine M27 dentro do conjunto + busca por zona |
| Reputação | Avaliação institucional (consejo/admin), histórico de contratos | Reseñas de vizinhos (RN-9: só com serviço documentado) |
| Módulos atuais | M24 (20%), M43 (70%), M22 jurídico (0%), M13 fiscal (25%), M11 (45%) | M27 (25%, sem backend), M72 trabalhadores por unidade (5%), M69 (40%) |

### 2.1 Classe A — profissionais da copropiedad

**Subtipos com desenho próprio** (não é um perfil genérico):
- **A1 Jurídico** (abogado de la copropiedad): cobrança de cartera, convivencia/sanciones, contratos, asambleas. Hoje: M22 0%, **nenhum role jurídico** em `roles.ts`. Precisa role escopado `legal_counsel` por copropiedad, com acesso só aos expedientes atribuídos — nunca à cartera inteira por padrão.
- **A2 Contábil** (contador, revisor fiscal): role `accountant` já existe mas cai no dashboard do consejo (`nav.ts` HOME_GROUP) — é um remendo declarado. Desenho: dashboard próprio (§3) com livro/PUC (M13), cierre, DIAN, rendición (M32), obrigações (M44). Revisor fiscal é órgão de controle: leitura ampla, escrita zero, independência do contador (mesma pessoa não pode ser os dois na mesma copropiedad — regra de sistema).
- **A3 Operação técnica** (mantenimiento, ascensores, piscina, planta eléctrica): recebe OT (M11), plano preventivo, evidência com foto, SLA; empresa com vários técnicos (conta empresa + usuários técnicos).
- **A4 Vigilância/aseo** (empresa prestadora): o contrato é da empresa; os guardas/auxiliares são staff da copropiedad ou da empresa (M52/M39) — o dashboard da empresa vê turnos, novidades, cumplimiento; **não** vê dados de residentes além do necessário ao posto. Empresa de vigilância exige licença Superintendencia de Vigilancia — verificação documental obrigatória.

**Quem contrata / quem paga.** Contrata a copropiedad: administrador propõe, consejo aprova acima do umbral (M36), asamblea aprova o que o reglamento reservar (ex.: revisor fiscal é eleito em asamblea). Paga a copropiedad via CxP (M24/M35): factura electrónica DIAN ou cuenta de cobro + RUT, retenções na fonte/ICA conforme regime, verificação de aportes PILA antes de pagar empresa com pessoal (risco laboral solidário — lacuna FDE M24). Pagamento **nunca** sai da conta Wompi de recaudo de cuotas sem trilha contábil; é tesouraria (M35/M45), não checkout.

**Onboarding/verificação (classe A).** Convite da administração (M43 já emite convite por enlace) ou candidatura a licitação → conta profissional (§2.3) → verificação documental por tipo:
- Pessoa jurídica: NIT + RUT, cámara de comercio vigente (<30 dias), cédula do representante legal, póliza de cumplimiento/responsabilidad civil, certificação de aportes parafiscales/PILA, antecedentes da empresa e do representante.
- Advogado: tarjeta profesional (Consejo Superior de la Judicatura) vigente, sem sanção disciplinar vigente.
- Contador/revisor: tarjeta profesional (Junta Central de Contadores), antecedentes disciplinares.
- Vigilância: licença de funcionamento vigente; ascensores: certificação técnica/organismo de inspeção conforme norma local.
Verificação é **estado com validade** (`verified_until`), não selo eterno: documento vencido → perfil suspenso para novos contratos e alerta ao admin 30/15/5 dias antes (M44). Validação inicial manual assistida (FDE) com fila de revisão na plataforma; automação (consulta a registros) é expansão, não pré-requisito — mas o desenho guarda fonte, data e revisor de cada verificação (M34 audit).

**Perfil/oferta.** Ficha institucional: razão social, categorias, zonas de cobertura, contratos vigentes (só contagem/anonimizado para terceiros), documentos verificados (selos com data), avaliação institucional agregada. Sem preço público obrigatório (B2B negocia); licitação é por sobre cerrado (M43) ou cotização direta abaixo do umbral.

**Contratação.** Três vias, uma trilha: (1) licitação M32+M43 (convite → sobre cerrado → abertura em dupla → avaliação 40/20/15/15/10 → adjudicação → contrato M24); (2) contratação direta abaixo do umbral com cotizações registradas; (3) nomeação/eleição (contador, revisor) com acta. Contrato gerado de plantilla com vigência, valor, SLA, pólizas, cláusula de confidencialidade e habeas data (encargado de tratamiento quando acessar dados pessoais) → assinatura M36 → documento M16 → obrigações/alertas M44. Renovação com comparativo; terminación com acta de entrega (crítico em troca de contador/advogado: livros, expedientes e senhas DIAN são da copropiedad).

**Pagamento.** CxP com três vias de conferência: contrato/OT cumprida × factura × aprovação (admin/consejo por umbral). Sem comissão da plataforma sobre o contrato na v1 (recomendação §6) — receita é o SaaS; comissão B2B aqui cria incentivo perverso e resistência do consejo. A plataforma pode cobrar da **empresa prestadora** um plano de conta profissional (ver §6), nunca % escondido do contrato da copropiedad.

**Reputação/avaliação.** Avaliação institucional ao fechar contrato/OT relevante (cumplimiento, qualidade, tempo de resposta) feita por admin+consejo; visível para outras copropiedades só de forma agregada e com consentimento da empresa (opt-in B2B, padrão M28). Avaliação negativa exige contraditório (resposta da empresa anexada) — Ley 1480 e risco de difamação.

**Suporte/disputa.** Canal com a administração dentro da plataforma (não WhatsApp pessoal do administrador); disputa contratual escala: admin → consejo → cláusula do contrato (conciliação/arbitragem). A plataforma registra e dá trilha (M34), não é parte nem árbitro na classe A.

### 2.2 Classe B — profissionais dos residentes

**Subtipos:** B1 profissionais liberais pessoais (abogado personal — família, laboral, penal; contador personal — declaración de renta); B2 serviços do lar e reparos (plomero, electricista, cerrajero, pintor, técnico); B3 cuidado e rotina (empleada por días, niñera, cuidador de adulto mayor, paseador de perros, professor particular). O risco e a verificação são diferentes por subtipo — um único "selo verificado" para todos é desonesto.

**Quem contrata / quem paga.** Contrata e paga o residente (pessoa natural). A copropiedad **não é parte**, não aprova e não responde — mas a portería registra o ingresso (F-R3) e o reglamento pode exigir registro de prestador recorrente (M72). Copy obrigatória na ficha: "GestiaPH conecta; el contrato es entre tú y el prestador" (Ley 1480), salvo se a plataforma assumir garantia/pagamento protegido — aí assume responsabilidade e precisa precificar isso (§6).

**Onboarding/verificação (classe B), proporcional ao risco:**
- Base (todos): identidade verificada (cédula + selfie/liveness ou validação assistida), telefone/WhatsApp verificado, antecedentes (consulta autorizada, com consentimento Ley 1581), aceite de termos e política de conduta no conjunto.
- B1: tarjeta profesional vigente (abogado/contador) — sem ela, não aparece na categoria, sem exceção.
- B2 técnico: certificação quando existir (ex.: trabalho elétrico RETIE), seguro de responsabilidade civil opcional com selo; RUT se faturar como independente.
- B3 cuidado: antecedentes reforçados + referências verificadas (2), porque entra em casa com crianças/idosos; empleada doméstica: a plataforma **não** é empregadora; desenho inclui calculadora/guia de obrigações do residente empregador (salário, PILA, prima) como conteúdo, não como folha de pagamento na v1.
Verificação com validade e re-verificação anual; denúncia grave suspende a vitrine preventivamente com devido processo interno (aviso, descargos, decisão registrada).

**Perfil/oferta.** Ficha M27 evoluída: foto, categorias, zona/raio, descrição, preço de referência ou "desde $X" (transparência Ley 1480; preço final é a cotização), disponibilidade, selos de verificação com data, reseñas de vizinhos, tempo de resposta, serviços concluídos na plataforma. **Telefone/email pessoais nunca públicos**: contato só pela plataforma até o serviço ser aceito (protege os dois lados e viabiliza a comissão — desenho atual do contact-request já acerta nisso).

**Contratação.** Solicitação com descrição/fotos → cotização fechada (valor, alcance, prazo, garantia) → aceite → agendamento → código de ingresso na portería → execução → confirmação bilateral de conclusão. Cancelamento/no-show com política exibida antes (janela gratuita, taxa depois). Serviço recorrente (aseo semanal) vira assinatura do residente com o prestador, pausável.

**Pagamento (Wompi) e comissão.** Recomendação de desenho (decisão do Julio, §6): **pagamento dentro da plataforma via Wompi com retenção até a confirmação** (escrow operacional: cobra do residente, libera ao prestador após conclusão + janela de disputa curta), porque sem pagamento na plataforma não há garantia, não há reseña confiável (RN-9) e a comissão é incobrável (desintermediação imediata pelo WhatsApp). Comissão proposta: **10–15% sobre o serviço B2/B3 pago na plataforma, cobrada do prestador e exibida na cotização**; B1 (abogado/contador pessoal) com **lead fee fixo ou assinatura**, não % sobre honorários (ética profissional e ticket alto inviabilizam %). Prestador recebe via dispersão (Wompi payouts/Bre-B M55) com conta verificada (titular = identidade verificada); factura/cuenta de cobro emitida pelo prestador, a plataforma emite o suporte da comissão. Impostos/retenções conforme regime do prestador — desenho com contador antes do lançamento (gate, §6).

**Reputação/avaliação.** Reseña só após serviço pago/concluído na plataforma (RN-9 já decidido), avaliação mútua (residente também é avaliado — protege prestador de abuso), nota agregada só aparece com mínimo de reseñas (contrato atual já tem `aggregate_rating` nullable + contagens), moderação com direito de resposta, sem pagar para subir no ranking sem rótulo "Patrocinado" (M29, Ley 1480).

**Suporte/disputa.** Chat na plataforma (trilha), garantia limitada declarada (ex.: refazer o serviço ou reembolso parcial até o valor pago, janela de 7–30 dias por categoria), mediação da plataforma com evidência (fotos antes/depois), escalada para reembolso do retido. Fora da plataforma = fora da garantia, dito antes do aceite.

### 2.3 Um mesmo profissional nas duas classes? — Sim: identidade única, vínculos separados

**Resposta de desenho: sim, e vai acontecer toda semana** (o contador da copropiedad faz a renta de 20 residentes; o advogado de cobrança é contratado por um residente; a empresa de mantenimiento atende o conjunto e os apartamentos). Proibir empurra para conta duplicada e WhatsApp. O desenho correto:

```
person_identity (1 por pessoa/empresa, verificada 1 vez)
├── professional_profile A (institucional: empresa, pólizas, categorias B2B)
│     └── engagement A × N copropiedades (contrato, role escopado, dados daquela copropiedad)
├── professional_profile B (vitrine pessoal: categorias B2C, reseñas de residentes)
│     └── service_job B × N residentes (contrato com a pessoa, pagamento Wompi)
└── resident_link × N unidades (ele também pode morar num conjunto)
```

Regras de isolamento (invioláveis, dono: Segurança):
1. **Contexto ativo explícito na UI** ("Actúas como: Contador — Conjunto X" × "Prestador — tu vitrine" × "Residente — Apto 501"), como já há copropiedad ativa. Trocar de contexto troca o dashboard inteiro; nunca mistura listas.
2. **Dados não atravessam:** o que ele vê como classe A numa copropiedad (cartera, expedientes) não é visível, exportável nem reutilizável na classe B; reseñas B não alimentam avaliação A e vice-versa; a copropiedad não vê os clientes pessoais dele; o residente não sabe que ele é o advogado do conjunto, salvo se ele declarar no perfil B.
3. **Conflito de interesse declarado e bloqueado onde importa:** advogado da copropiedad **não** pode ser contratado via plataforma por residente **contra** essa copropiedad (o sistema bloqueia o match e sugere outro profissional); contador e revisor fiscal da mesma copropiedad são pessoas distintas; quem avalia licitação (consejo) não pode ser prestador dela. Declaração de conflito no onboarding de cada vínculo A, renovada por contrato.
4. **Verificação reaproveitada, autorização não:** identidade/tarjeta verificadas uma vez valem para os dois perfis; cada vínculo A concede acesso novo, escopado e revogável pela copropiedad; cada perfil B é opt-in por zona/categoria.
5. **Dinheiro separado:** CxP da copropiedad (A) e dispersão Wompi de serviços (B) são trilhas, contas e suportes distintos; nunca compensar um com outro.
6. **Suspensão por classe:** sanção disciplinar (tarjeta) suspende as duas; disputa B grave suspende a vitrine B sem derrubar automaticamente o contrato A (mas gera alerta à copropiedad contratante se for fato relevante — desenho com asesor, habeas data).

Tecnicamente: `professional_identity` é **cross-tenant por desenho** (como M28), com RLS de leitura pública escopada só para campos de vitrine opt-in; `engagement` e `service_job` são tenant/pessoa-escopados com RLS regra C (`TO gestiaph_app`). Role de sessão ganha `professional` como contexto, não como role de copropiedad — o acesso A vem do engagement, não de `memberships.roles`. **[dono: Arquitetura + Segurança; padrão de catálogo público opt-in compartilhado M27/M28/M30]**

---

## 3. Navegação dos dashboards profissionais × estado atual

### 3.0 Estado atual (evidência) — não há dashboard profissional

`features/proveedor` (1.548 l.) é o portal de licitação M43, não uma conta:
- `/proveedor/invitacion` (pública, token no fragmento `#`, nunca no path): ver alcance/prazo e enviar **uma** proposta em sobre cerrado (valor + referência de documento), sem criar conta. Copy es-CO boa e honesta ("Nadie la verá… hasta la apertura registrada por el consejo").
- `/admin/proveedores/invitaciones` (`admin_ph`): emitir convocatória e copiar enlace.
- `/admin/proveedores/ofertas` (consejo/revisor): abertura em dupla em duas sessões.
Backend M43 é o mais completo do grupo (8 tabelas migration 0092, policy restritiva "hidden until opened", token só como hash, payload selado, 233 casos de teste). **O que não existe:** login do profissional, perfil, lista das suas convocatórias/contratos, adjudicação/avaliação (M32), cadastro de proveedor M24 (domínio puro órfão, 1.327 l. sem rota), role jurídico, dashboard do contador (cai no consejo), vitrine com backend (M27), seed de qualquer profissional. O desenho abaixo **reusa M43 como a via de licitação dentro do dashboard A**, não o descarta: quem já tem conta profissional aceita o convite logado; quem não tem, continua podendo ofertar por token e cria a conta depois da adjudicação.

### 3.1 Dashboard classe A — "Mis contratos con copropiedades" (`/profesional/...`)

Contexto ativo = engagement (copropiedad + função). Seletor de copropiedad quando atende várias (contador com 12 conjuntos é o caso normal, não exceção).

| Seção (es-CO) | Rota | Conteúdo por subtipo |
|---|---|---|
| **Inicio** | `/profesional` | Pendências de hoje: prazos (M44), OT vencendo, expedientes com término, cierre do mês, documentos por vencer |
| **Mis copropiedades** | `/profesional/copropiedades` | Engagements ativos, função, vigência do contrato, trocar de contexto |
| **Convocatorias** | `/profesional/convocatorias` | Convites M43 recebidos, sobre cerrado, resultado da abertura/adjudicação (hoje o resultado nem volta ao proveedor — lacuna FDE) |
| **Contratos** | `/profesional/contratos` | Contrato vigente, aditivos, pólizas/documentos com vencimento, renovação |
| **Trabajo** (por subtipo) | `/profesional/trabajo` | A1: expedientes/casos atribuídos, prazos, cobrança Ley 2300 · A2: libro/PUC, comprobantes, cierre, cola DIAN, rendición · A3: OT, preventivos, evidência foto · A4: turnos, novedades, cumplimiento |
| **Facturación y pagos** | `/profesional/facturacion` | Facturas/cuentas de cobro enviadas, estado CxP, retenções aplicadas, PILA do mês, data prevista de pago |
| **Documentos** | `/profesional/documentos` | Documentos do engagement (M16 escopado), subir evidência/acta de entrega |
| **Mi perfil profesional** | `/profesional/perfil` | Ficha institucional, categorias, cobertura, verificações e vencimentos, equipe da empresa (usuários técnicos) |
| **Notificaciones / Cuenta** | `/profesional/notificaciones`, `/cuenta` | Avisos por engagement, preferências, 2FA obrigatório para A1/A2 |

### 3.2 Dashboard classe B — "Mi vitrine y mis servicios" (`/prestador/...`)

Mobile-first de verdade: o plomero trabalha do celular, com uma mão, na rua. Barra inferior: Inicio, Solicitudes, Agenda, Ingresos, Perfil.

| Seção (es-CO) | Rota | Conteúdo |
|---|---|---|
| **Inicio** | `/prestador` | Serviços de hoje, solicitações novas (com prazo de resposta), saldo por liberar |
| **Solicitudes** | `/prestador/solicitudes` | Pedidos de residentes (categoria, descrição, fotos, zona — sem endereço exato antes do aceite), cotizar/recusar |
| **Mis servicios** | `/prestador/servicios` (+`/:id`) | Agendados, em curso (check-in portería), concluídos, chat com o residente, garantia/disputa |
| **Agenda** | `/prestador/agenda` | Disponibilidade, bloqueios, recorrentes |
| **Ingresos** | `/prestador/ingresos` | Por liberar (retido), liberado, comissão discriminada, dispersões, suportes/impostos |
| **Mi vitrine** | `/prestador/vitrine` | Ficha pública, categorias, preço de referência, zonas/conjuntos onde aparece, selos |
| **Reseñas** | `/prestador/resenas` | Avaliações recebidas, responder, avaliação de residentes |
| **Verificación** | `/prestador/verificacion` | Documentos, estado e vencimento de cada verificação, antecedentes |
| **Notificaciones / Cuenta** | `/prestador/notificaciones`, `/cuenta` | Push/WhatsApp de solicitação nova (opt-in), preferências |

### 3.3 Um shell, três contextos

Mesma conta, seletor de contexto no topo (Residente · Profesional A · Prestador B), cada um com seu grupo de navegação no `registry.ts` (`residente`, `profesional`, `prestador` — hoje só existe o primeiro; `NavGroupId` precisa crescer). Landing após login: último contexto usado; quem só tem um contexto cai direto nele (padrão `dashboardFor`/`HOME_GROUP` já existente, estender). Nunca mostrar item de outro contexto na sidebar — é o isolamento §2.3 virando UI.

---

## 4. Spec por dashboard, pronta para desenvolvimento

Convenções obrigatórias de todas as fatias (régua da auditoria): contrato Zod em `packages/contracts` + OpenAPI; tabela tenant com `coproperty_id`, RLS `ENABLE+FORCE`, **policy nova `TO gestiaph_app`** (regra C, decisão 2026-12-12), PK/FK compostas `(coproperty_id, id)`; eventos `modulo.entidade.acao.v1` no outbox (M73); copy es-CO em `locales/es-CO/*`; **seed demo idempotente** (rodar 2× sem mudar, CI `demo-seed`); testes rules+http+RLS/cross-tenant; spec §9 atualizada no mesmo PR. Fila de migrations: 0106 #514 → #659 → #634 (~0107) primeiro; slots abaixo são **ordem relativa**, renumerar no turno, um por vez.

### 4.1 Fatia R0 — Fundação de vínculo do residente (pré-requisito de tudo)

- **Escopo:** `unit_link` (kind: owner/tenant/household/delegate/assembly_proxy/unit_worker; `ownership_share_bp`; escopos de delegate; `tenant_pays_fees`; vigência; estado), migração de `unit_membership` (copropietario→owner, residente→household até classificar), remover unique de 1 owner, rota de vínculo persona-unidad (lacuna M1-10), leitura da própria unidade/coeficiente (US-4 M1), revogar/suspender membership e vínculo (lacuna M2), convite com escopo+vigência reusando `membership_invitation`, derivação de capacidades no servidor (`capabilitiesFor(link)`) consumida pela web para montar nav.
- **Dados:** 1 migration; backfill idempotente; CHECK soma de shares = 10.000 por unidade quando houver >1 owner (trigger/validação transacional).
- **Contratos:** `contracts/unit-links.ts`; `GET /v1/me/units` (minhas unidades+vínculo+capacidades), CRUD admin/owner de links, `POST /v1/me/units/:id/invitations`.
- **Permissões/RLS:** leitura do próprio link; owner gere links da sua unidade; admin gere todos; delegate só com escopo; cross-tenant probe obrigatório.
- **Seed demo:** unidade com 2 owners (60/40), 1 tenant que paga cuota, 1 household, 1 delegate só `pay_fees`, 1 unit_worker; owner não-residente noutra unidade; nomes es-CO reais (substituir "Dev A/B/C").
- **Testes/aceite:** matriz §1.1 como testes de capacidade (cada célula ●/— vira caso); revogação corta acesso na requisição seguinte; soma de shares inválida = 422; e2e convidar→aceitar→ver só o escopo.

### 4.2 Fatia R1 — Home + Pagos (o dashboard que vende)

- **Escopo:** Inicio (§1.2 #1) com cartões reais; Pagos completo sobre M8 persistido + M9 criar intent/settlement; pronto pago/mora configuráveis por copropiedad (`billing_policy`: dias, % pronto pago, taxa de mora dentro do teto legal — validar com asesor); acordo de pago; paz y salvo.
- **Dados:** tabelas M8 (`billing_charge`, `ledger_allocation`, `payment_agreement`) + `billing_policy`; `payment_intents` já existe (0100) — estender com rail/provider em vez de tabela paralela (lição M55).
- **Contratos:** `contracts/cartera.ts`, `payments.ts`; `GET /v1/me/units/:id/statement`, `POST /v1/payments/intents` (valor derivado dos cargos, Idempotency-Key), webhook→settlement→alocação idempotente.
- **Permissões:** statement só owner/delegate `view_statement`/tenant se `tenant_pays_fees`; pagar exige vínculo ativo com a unidade (terceiro pagando por outro = fluxo explícito com referência, sem ver o statement).
- **Seed:** 3 meses de cuotas (paga, pronto pago, em mora), 1 extraordinaria com acta, 1 acordo vigente.
- **Testes/aceite:** pagar pronto pago no dia-limite America/Bogota; webhook duplicado não aloca 2×; saldo exibido = soma de cargos−alocações; comprobante não se chama factura.

### 4.3 Fatia R2 — Operação diária (visitas, paquetes, zonas, PQRS, novidades)

- **Escopo:** M3 `visit`+`visit_event` (pré-registro, QR uso único, check-in/out, autorizados), M4 `parcel` com estado+FK de unidade+OTP de retirada, M7 reservar pela web do residente (backend já tem), M5 solicitante+unidade+leitura própria+prazo/SLA+histórico+anexos, M6 comunicados com entrega/recibo + feed unificado com M69, M17 tela de encuestas.
- **Ordem interna:** PQRS leitura própria e M17 tela primeiro (sem migration / migration leve), depois M3+M4 juntos (mesma timeline de portería), M7 web, M6 entrega sobre M74 núcleo.
- **Seed:** visita hoje, paquete por recoger, reserva confirmada, PQRS em curso com prazo, comunicado com recibo pendente, encuesta aberta.
- **Aceite FDE:** portería registra visita pré-registrada em <60s; residente autoriza da notificação; PQRS mostra radicado+prazo sem ligar para a administração.

### 4.4 Fatia R3 — Asamblea + canais (depende de decisão e de M74)

- **Escopo:** M10 persistido (assembly/item/attendance/vote/quorum, snapshot de coeficiente M1-11), poder digital (M16+M36), virtual LiveKit (M65 já tem admissão), acta→M16; M74 núcleo (preferências, templates, fila/retry, entrega in-app+email+Web Push ligados de verdade) e depois WhatsApp oficial + FCM/APNs.
- **Apps vs PWA (recomendação FDE):** **PWA instalável primeiro** para residente e prestador B (sem loja, atualização imediata, Web Push onde suportado), com duas exceções que podem forçar app nativo: citofonía tocando com app fechado (M15) e push confiável no iOS. Decisão do Julio registrada na auditoria (apps nativas vs PWA) — recomendação: PWA agora, app nativo (wrapper/Capacitor ou RN) só quando citofonía/push forem o gargalo comprovado em piloto; nunca bloquear R1/R2 esperando loja. Staff de portería/campo segue a mesma decisão (M3/M4/M11).
- **Aceite:** quórum por coeficiente bate com snapshot; voto duplicado por unidade impossível (constraint, não só UI); poder revogado antes da abertura não vota; comunicado crisis fura opt-out só com auditoria.

### 4.5 Fatia A1 — Conta profissional + engagement classe A

- **Escopo:** `professional_identity` + `professional_profile` (A/B) + `verification` (tipo, fonte, validade, revisor) + `engagement` (copropiedad, função A1–A4, contrato M16, vigência, role escopado); dashboard A §3.1 (Inicio, Mis copropiedades, Contratos, Documentos, Perfil); M43 ligado à conta (convite aceito logado, resultado volta ao proveedor); M24 cadastro de proveedor como a visão admin do mesmo dado (não duplicar vendor × professional).
- **Dados:** identidade/perfil cross-tenant com leitura pública escopada (só vitrine opt-in); engagement tenant-escopado RLS regra C; verificação com documentos em storage M16 (nunca URL pública).
- **Contratos:** `contracts/professionals.ts`; `GET /v1/professional/me`, engagements, verificações; admin: convidar/vincular/suspender engagement.
- **Permissões:** engagement concede capacidades por função (matriz A1–A4 no servidor); contador≠revisor mesma copropiedad (constraint); advogado só expedientes atribuídos; suspensão do engagement corta acesso na hora, preserva trilha.
- **Seed demo por classe/subtipo:** advogado da copropiedad com 3 expedientes, contador com 2 conjuntos, revisor fiscal, empresa de mantenimiento com 2 técnicos e OT aberta, empresa de vigilancia com contrato vencendo em 30 dias.
- **Testes/aceite:** profissional A do conjunto X não lê nada do conjunto Y (cross-tenant); documento vencido suspende novos contratos e alerta; resultado de licitação chega ao proveedor.

### 4.6 Fatia A2 — Trabalho por subtipo (jurídico, contábil, técnico)

- **Escopo:** M22 expedientes+prazos+role jurídico; M13 livro/PUC/cierre/DIAN com tela do contador (sai do consejo); M11 OT com evidência/SLA/preventivos e tela de campo; CxP M24/M35 (factura, retenções, PILA, aprovação por umbral M36); avaliação institucional pós-contrato.
- **Dependências:** M34 audit_log (P0 transversal) antes de expediente/CxP em produção; M36 criar aprovação; M44 CRUD+lembretes.
- **Aceite:** contador fecha mês sem Excel paralelo; advogado vê prazo vencendo antes de vencer; OT fechada exige foto; pagamento a proveedor sem PILA vigente bloqueia com motivo claro.

### 4.7 Fatia B1 — Vitrine com backend (M27 de verdade)

- **Escopo:** backend das rotas F5 já contratadas (`GET .../vitrine/professionals`, reviews, `POST .../contact-requests` idempotente), perfil B opt-in por conjunto/zona, verificação base+B1 tarjeta, moderação/denúncia, anti-spam/rate-limit, revelação de contato só pós-aceite. Telas do residente já existem — ligar e tirar o "no disponible".
- **Seed:** 6 profissionais B (plomero, electricista, cerrajero, empleada por días, abogado personal, contador personal) com reseñas documentadas.
- **Aceite:** residente do conjunto vê só quem optou por aparecer ali; contato sem consentimento não revela telefone (Ley 1581); reseña sem serviço = impossível (RN-9).

### 4.8 Fatia B2 — Contratação + pagamento protegido + reputação

- **Escopo:** `service_request → quote → service_job` (agendamento, código de ingresso M3, chat, conclusão bilateral, garantia/disputa), Wompi com retenção/liberação e dispersão, comissão configurável por categoria (dado, não constante), avaliação mútua, agenda/disponibilidade, recorrentes. Dashboard B §3.2 completo.
- **Dados:** job é da pessoa (não da copropiedad): escopo por `resident_person_id` + profissional, com `coproperty_id` só como contexto de ingresso/vitrine — RLS desenhada para não vazar job entre conjuntos nem para a administração (admin vê ingresso na portería, não preço/chat).
- **Testes/aceite:** dinheiro retido não libera sem conclusão ou fim da janela; disputa congela liberação; comissão exibida = comissão cobrada; prestador suspenso some da vitrine sem apagar histórico; e2e solicitar→cotizar→pagar→executar→avaliar.

### 4.9 Ordem e dependências (resumo executável)

```
Fila migrations: 0106 #514 → #659 → #634 (regra C) ──► tudo abaixo, um turno por vez
R0 vínculo ─► R1 home+pagos (M8/M9) ─► R2 operação (M5/M17 já; M3/M4; M7 web)
   │                                      │
   ├─► A1 conta+engagement (M43/M24) ─► A2 subtipos (M22/M13/M11/CxP; antes M34/M36)
   └─► B1 vitrine backend (M27) ─► B2 contratação+Wompi (precisa M9 settlement + M3 ingresso)
M74 núcleo (preferências/fila/in-app/email/push) ─► WhatsApp oficial ─► FCM/APNs (se app)
R3 asamblea (M10+M36+gate legal) — depois de R0/R1, não bloqueia operação diária
Marketplace M28/M30/M29: reusam padrão opt-in de B1; depois, nunca antes
```

Regra de ordem FDE: **residente pagando e operando (R0–R2) antes de marketplace**; classe A com conta (A1) antes de vitrine B crescer, porque é a classe A que a copropiedad já paga hoje fora da plataforma e onde está a receita SaaS; B1 é barato (contrato+cliente prontos) e pode andar em paralelo a A1, B2 só com M9 settlement provado em R1.

---

## 5. Validação FDE Colômbia

**Ley 2300 (cobranza/contacto).** A regra pura já existe (`comms/contact-window.ts`: L–V 7–19, S 8–15 America/Bogota, feriados CO, máx. 1 contato de cobrança/dia, bypass só segurança física auditado — M54 15%), mas **não está ligada a nenhum canal nem persiste log**. Desenho: todo lembrete de cuota/mora passa por M54 (janela + teto diário transacional + template aprovado versionado + `collection_contact_log` append-only); acordo de pago vigente suspende cobrança; opt-out de canal comercial nunca bloqueia aviso transacional essencial, e vice-versa. Parecer pendente: aplicabilidade plena a cuotas Ley 675 (Q-1 M54) — desenhar como se aplicasse; relaxar depois é fácil, o contrário não.

**WhatsApp opt-in.** Canal real do residente colombiano é WhatsApp — e é onde a plataforma hoje tem zero. Desenho: **só API oficial** (template aprovado, opt-in explícito e separado por finalidade: transacional — visita, paquete, cuota, asamblea; comercial — prestadores, ofertas M30), número verificado no onboarding, opt-out com uma palavra e efeito imediato, janela de 24h respeitada, custo por conversa medido por copropiedad (quem paga o WhatsApp é decisão comercial, §6). Baileys/não-oficial: risco ToS/banimento do número da administradora — **não** (recomendação já registrada em M6). Sem WhatsApp, todo fluxo acima precisa funcionar por push/email/SMS — WhatsApp é acelerador, nunca único caminho (idoso sem smartphone, conjunto sem orçamento).

**Pronto pago e mora.** Prática universal na PH colombiana: desconto por pagar antes do dia X, mora depois do vencimento. Desenho: política por copropiedad versionada (dia de vencimento, janela e % de pronto pago, taxa de mora com teto legal validado por asesor, ordem de aplicação do pagamento — recomendação da auditoria M8: antiguidade, mora primeiro dentro do cargo), exibida no estado de cuenta antes de pagar, nunca surpresa. Cuota extraordinaria só nasce de acta de asamblea (M10→M8) e a UI mostra a acta.

**Outras validações de campo:**
- **Ley 675:** voto/coeficiente/poderes conforme reglamento de cada copropiedad (limite de poderes, maiorias) — parâmetro, não constante; paz y salvo e certificado de deuda com trilha.
- **Ley 1581 (habeas data):** consentimento por finalidade, telefone do prestador/residente nunca público, antecedentes só com autorização, exportar/apagar dados em Mi cuenta, encargado de tratamiento nos contratos classe A.
- **Ley 1480 (consumidor):** preço total antes de aceitar (comissão incluída na exibição), publicidade rotulada, garantia declarada, reseñas reais (RN-9).
- **DIAN/fiscal:** cuota não é venda — comprobante de pago ≠ factura electrónica; prestador A fatura com retenções/PILA; prestador B emite cuenta de cobro/factura conforme regime; comissão da plataforma com suporte fiscal próprio. Validar com contador antes de B2.
- **Realidade operacional:** celular Android barato e dados pré-pagos (PWA leve, telas que funcionam com conexão ruim, QR que o visitante mostra sem instalar nada); residente idoso (fonte grande, 1 ação por tela no pagamento); portería com minuta de papel hoje (registro <60s ou não adota); administradora pequena sem equipe (onboarding assistido e seed que parece conjunto real, não "Dev A").
- **Segurança física:** prestador B recorrente e unit_worker registrados (M72) com vigência; ingresso sempre na bitácora; residente pode revogar autorizado na hora.

## 6. Lacunas por severidade, com dono

**P0 — sem isso não há dashboard vendável:**
| Lacuna | Dono |
|---|---|
| Vínculo owner/tenant/household/delegate inexistente; 1 owner/unidade; residente não lê própria unidade | System Designer + Banco de Dados |
| M8 cartera sem persistência + M9 sem criar intent/settlement → pagar cuota impossível | Banco de Dados + Integrações/API |
| Residente cria PQRS mas não lê a própria (C-1); sem solicitante/unidade/prazo | Banco de Dados + Segurança |
| M74 sem núcleo (preferências/fila/entrega) e WhatsApp/push nativo zero → aviso não chega | Integrações/API |
| Sem conta profissional nem engagement; role jurídico inexistente; contador no dashboard errado | System Designer + Segurança |
| Revogar membership/vínculo impossível por API (ex-tenant/ex-funcionário mantém acesso) | Segurança |
| M34 audit_log não persistido (trilha de dinheiro, expediente, verificação) | Segurança + Banco de Dados |
| Helper RLS gera `TO public`; varredura #634 pendente — tabela nova nasce fora da regra C | Segurança + Banco de Dados |

**P1 — sem isso o dashboard é demo:**
M3 visita/QR e M4 paquetes do residente (SD+FDE) · M7 reservar pela web e CRUD de zonas (SD) · M6 comunicados com entrega/recibo (INT) · M17 tela de encuestas (SD) · M24 cadastro/CxP e resultado de licitação ao proveedor (ARQ/INT) · M27 backend F5 (INT) · M36 criar aprovação para contrato/poder (SD) · M44 CRUD+lembretes de vencimento (BD/INT) · seed demo realista por papel/classe — hoje 0 profissional e residente "Dev" (FDE) · ordem de nav duplicada e home do residente = formulário (SD).

**P2 — expansão depois do núcleo:**
M10 asamblea completa pós-gate legal (SD/SEG) · B2 pagamento protegido/comissão (INT, pós-decisão §7) · M28 diretório de administradoras e M30 parceiros sobre o padrão opt-in (SD/SEG) · M29 ads rotulados (SD) · verificação automática em registros oficiais (INT) · app nativo se PWA não bastar para citofonía/push (ARQ/FDE).

## 7. Decisões só do Julio (com recomendação FDE)

| # | Decisão | Recomendação FDE C | Por quê |
|---|---|---|---|
| D1 | Comissão classe B: % e sobre quem | **10–15% do prestador em B2/B3 pago na plataforma, exibida na cotização; B1 com lead fee/assinatura, sem % de honorários** | Sem pagamento na plataforma não há garantia nem reseña confiável; % em honorário jurídico/contábil gera resistência ética e desintermediação |
| D2 | Comissão classe A | **Zero % sobre contrato da copropiedad**; monetizar conta profissional/licitação como plano do prestador | Consejo não aceita pedágio sobre a cuota; incentivo perverso na adjudicação |
| D3 | Verificação: manual assistida × automática; quem paga antecedentes | **Manual assistida no lançamento** (fila FDE/plataforma), custo absorvido na comissão/plano; automatizar por volume | Trava de oferta é o risco nº 1 do marketplace; verificação lenta mata os dois lados |
| D4 | Exclusividade do prestador B | **Sem exclusividade**; destaque só rotulado "Patrocinado" (M29) | Exclusividade sem volume é promessa vazia e risco Ley 1480/concorrência |
| D5 | Garantia classe B (plataforma responde?) | **Sim, limitada e precificada**: retenção até conclusão + janela de disputa, garantia até o valor pago | É o que justifica comissão e pagamento na plataforma; sem garantia, é só classificado |
| D6 | Apps nativas vs PWA | **PWA primeiro** (residente + prestador B); nativo só se citofonía/push iOS provarem gargalo em piloto | Loja atrasa meses; R1/R2 não podem esperar (decisão já pendente na auditoria) |
| D7 | WhatsApp: oficial e quem paga a conversa | **Só oficial, opt-in por finalidade**; custo transacional no plano da copropiedad, comercial de quem anuncia | Não-oficial arrisca o número da administradora; custo escondido vira churn |
| D8 | Mesmo profissional nas duas classes | **Permitir, identidade única + vínculos isolados + bloqueio de conflito** (§2.3) | Proibir gera conta duplicada; o risco se controla com isolamento, não com proibição |
| D9 | Tenant vê/paga cuota por padrão? | **Não por padrão**; owner/admin liga `tenant_pays_fees` por vínculo | Obrigação é do owner (Ley 675); padrão errado expõe deuda a quem não deve |
| D10 | Ranking da vitrine B | **Relevância + reseñas documentadas**; pago só rotulado; nunca vender posição disfarçada | Confiança do vizinho é o ativo; Ley 1480 |

Decisões de asesor (não do Julio, mas bloqueiam fatias): voto virtual/poder (G-LEGAL-ASM), Ley 2300 × cuotas (Q-1 M54), teto de mora e ordem de aplicação (M8), retenções/comissão B2 (fiscal), antecedentes e habeas data de prestadores (Ley 1581).

---

## Assinatura

**FDE C** — chefe do time FDE (realidade do cliente: copropiedad colombiana, personas, regulamentação local, implantação/onboarding, seed realista), com System Designer na mesma frente (fronteiras, fluxos ponta a ponta, navegação).
Níveis ativados: **C** (direção, decisões de desenho, assinatura) e **A** (evidência no clone, contagens, mapeamento spec×código). B/Worker não ativados — material local de desenho, sem construção nem PR, conforme a missão.
Handoffs via coordenação (Lume): Segurança (isolamento §2.3, revogação, audit), Banco de Dados (unit_link, M8, RLS regra C), Integrações/API (M74/WhatsApp, Wompi retenção/dispersão, M27 backend), Arquitetura (identidade cross-tenant, PWA×nativo).
