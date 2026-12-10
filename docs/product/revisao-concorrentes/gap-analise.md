# Gap análise: concorrentes × cobertura interna

Status: docs-only. Branch `docs/module-readiness`, worktree `/tmp/wt-gates`. Nenhuma spec criada; nenhum código alterado.
Insumos: `cobertura-interna.md` (matriz interna), `lote-1.md` (vendors 1–9, acesso 2026-12-08), `lote-2.md` (vendors 10–18, acesso 2026-12-08), `lote-3.md` (vendors 19–27, acesso 2026-12-09), `analise-concorrentes-completa.md` (base, para divergências).
Marcas: `[V]` = claim do vendor, não auditado. `[S]` = fonte secundária (Makatea ou snippet), indicação apenas. `[NÃO VERIFICADO]` = não lido ou não confirmado na página lida.
Legenda das células (seção 1): **S** = observado na página do vendor; **P** = parcial, só citado na base, ou com ressalva; **N** = não observado nas páginas lidas (não prova ausência); **?** = não lido ou não verificado.

## 0. Resumo

- Cobertura interna: 23 áreas Cobertas, 3 Parciais (6, 16, 25), 1 LACUNA (27). Todos os módulos `bloqueado` (`cobertura-interna.md:25-75`).
- Lacunas de maior impacto frente aos concorrentes: cobrança/PSE persistente (M8/M9), registro de visitas (M3), citofonía (M15), hardware de acceso (M12), asambleas com quórum (M10/M36/M46), contabilidad (M13), conciliación (M35), pânico (M21), app residente (área 16), IA com inbox (M19/M42).
- Diferenciais planejados sem concorrente observado: anti-fraude cross-tenant (M53), espacios ociosos (M51), concesiones (M49), calendário de obligaciones (M44), cambio de administradora (M31). Todos são spec-only; diferencial só conta após entrega.
- Concorrentes exibem serviços fora de PH: fintech de cobrança (Vivook, Neivor, Condovive), marketplace de vagas para administradores (Propi), curso (Edifito), faturação de terceiros (Copropiedad.co/Afacturar), conector MCP (AdminCondo só leitura; Propiedata), hardware (Portea, Propiedata), RH/nómina (Homyco 360°; Helisa separado), ERP (SIPHO, Helisa, Propi Completo).
- Dados de preço usados só com fonte explícita. Moeda "$" sem sigla não atribuída (PH Fácil, Propiedata).

## 1. Tabela A — concorrentes × capacidades

Colunas: **A** portaria/visitas · **B** citofonía · **C** cobrança/PSE · **D** contab./DIAN/FE · **E** asambleas · **F** PQRS · **G** reservas · **H** mant./OT · **I** IA · **J** hardware/IoT/cámaras · **K** app residente · **L** RH/nómina · **M** marketplace/serviços · **N** conciliação · **O** presupuesto · **P** multi-país/MX.

| # | Vendor | A | B | C | D | E | F | G | H | I | J | K | L | M | N | O | P | Fonte principal |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | PH Fácil | P | N | P | P | S | P | P | P | P | N | ? | N | N | ? | ? | N | `lote-1.md:32-73` |
| 2 | SmartPH / Sophi | S | S | S | P | S | P | ? | P | S | S | S | N | N | ? | ? | S | `lote-1.md:74-111`; `:442` |
| 3 | Edifia | P | P | S | P | P | P | S | P | S | N | P | N | N | ? | P | N | `lote-1.md:112-151` |
| 4 | Conjunto Cerrado App | S | N | P | N | N | N | S | P | N | S | ? | N | N | ? | ? | N | `lote-1.md:152-199` |
| 5 | HogarPH | P | N | S | N | S | N | S | N | N | N | ? | N | N | ? | N | N | `lote-1.md:200-241` |
| 6 | Mi Conjunto | S | P | P | N | S | S | P | P | S | P | P | N | P | ? | ? | N | `lote-1.md:242-279` |
| 7 | VecinoAI | P | N | P | N | ? | S | S | P | S | N | N | N | N | ? | N | N | `lote-1.md:280-316` |
| 8 | Vecindapp | P | S | P | P | S | P | S | P | S | N | S | N | S | ? | N | N | `lote-1.md:317-386`; `:469-472` |
| 9 | Propiedata | S | S | S | N | ? | S | S | ? | S | S | P | N | N | P | ? | N | `lote-1.md:387-434`; `:449` |
| 10 | Portea | S | P | S | P | S | P | ? | P | S | S | ? | N | ? | ? | ? | S | `lote-2.md:30-58`; `:290,302` |
| 11 | SIPHO | S | S | S | S | S | S | S | ? | N | P | S | N | N | S | P | N | `lote-2.md:59-86` |
| 12 | iHabitar | S | P | S | P | S | S | S | N | N | N | S | N | N | ? | N | N | `lote-2.md:87-114`; `:292,307` |
| 13 | ConjuntosApp | S | P | S | N | S | S | S | ? | P | N | ? | N | N | P | N | N | `lote-2.md:115-142`; `:293` |
| 14 | Homyco | P | S | S | S | N | S | S | N | S | P | ? | S | N | ? | N | N | `lote-2.md:143-170`; `:294` |
| 15 | Kipo | P | P | ? | ? | N | N | N | ? | ? | P | ? | N | N | ? | N | N | `lote-2.md:171-198`; `:295` |
| 16 | Copropio | S | P | P | N | N | N | S | N | N | N | ? | N | N | ? | N | N | `lote-2.md:199-226`; `:296` |
| 17 | Gestor PH | N | N | N | N | S | N | N | N | N | N | N | N | N | N | N | N | `lote-2.md:227-254`; `:297` |
| 18 | Helisa PH | N | N | S | S | N | N | N | N | N | N | N | P | N | ? | ? | N | `lote-2.md:255-285`; `:298` |
| 19 | Copropiedad.co | N | N | ? | P | N | N | N | N | N | N | N | N | N | ? | ? | N | `lote-3.md:34-57`; `:269` |
| 20 | ComunidadFeliz | P | S | S | P | S | S | S | N | ? | N | ? | N | P | ? | N | P | `lote-3.md:58-83` |
| 21 | Properix | P | S | S | S | S | P | ? | S | P | P | S | N | N | S | ? | ? | `lote-3.md:84-107`; `:263` |
| 22 | Edifito | P | P | P | P | P | S | ? | P | N | N | ? | N | N | ? | P | P | `lote-3.md:108-131`; `:130` |
| 23 | Neivor | N | N | S | N | ? | N | P | N | S | N | ? | N | P | S | N | P | `lote-3.md:132-155`; `:264,280` |
| 24 | Vivook | S | N | S | N | ? | N | P | P | N | P | S | N | P | ? | S | P | `lote-3.md:156-179`; `:265,280` |
| 25 | Condovive | S | N | S | N | ? | N | P | N | N | N | S | N | N | S | P | P | `lote-3.md:180-203`; `:266` |
| 26 | AdminCondo | S | S | S | N | ? | N | P | ? | S | P | S | N | N | S | ? | S | `lote-3.md:204-231`; `:267,284` |
| 27 | Propi | S | N | S | P | S | S | S | N | ? | N | P | N | S | S | N | N | `lote-3.md:232-257`; `:262,276` |

Notas da tabela:
- **M** em Propi é marketplace de vagas para administradores, não de serviços para condomínios (`lote-3.md:248`). Vecitienda (Vecindapp) e classificados (Mi Conjunto) são serviços entre residentes, não parceiros verificados. Vivook compra/venda é entre residentes (`lote-3.md:172`). ComunidadFeliz "Ecosistema" `[V]` sem detalhe (`lote-3.md:268`).
- **Portea** `lote-2.md:48` diz marketplace, licitação e reloj; na home lida não aparecem: célula M = `?`.
- **Helisa** `D` e `N` vêm do produto PH (`lote-2.md:255-285`); URL da base retorna imagem.

### Tabela B — cobertura interna por capacidade

Mesmas colunas A–P, mapeadas a M-id e estado de evidência (`cobertura-interna.md:83-111`). Todas as linhas `bloqueado`.

| Col. | Capacidade | M-id | Estado de evidência | Cobertura | Lacuna interna | Fonte |
|---|---|---|---|---|---|---|
| A | Portaria / visitas | M3, M4, M2 | M3 fixture; M4 fixture; M2 parcial | Coberta | Registro de visita persistente sem tabela; encomendas sem escrita | `cobertura-interna.md:85-86`; `M3-porteria.md:3,13`; `M4-paqueteria.md:6` |
| B | Citofonía | M15 (M3, M6) | M15 spec-only | Coberta | Sem rota, cliente WebRTC ou integração de voz | `cobertura-interna.md:87`; `M15-citofonia-voip.md:3,29` |
| C | Cobrança / PSE | M8, M9, M22 | M8 spec-only; M9 parcial | Coberta | M9 sem `payment_intents`; webhook sem gravação; M8 sem módulo em código | `cobertura-interna.md:88`; `apps/api/src/payments/wompi-routes.ts:98-108`; `M9-pagos-en-linea.md:24` |
| D | Contab. / DIAN / FE | M13, M47, M48 | spec-only | Coberta | Sem libro, PUC, FE, RADIAN nem export; FE depende de G-FISC | `cobertura-interna.md:89`; `M13-fiscal-contabilidad.md:16-17`; `catalogo-modulos.md:196` |
| E | Asambleas | M10, M36, M46, M17 | spec-only / fixture | Coberta | Quórum, votação identificada e acta sem código | `cobertura-interna.md:91`; `M36-firma-aprobaciones.md:2,45` |
| F | PQRS | M5, M6, M19 | fixture / spec-only | Coberta | Sem tabela de PQRS; sem canal de envio; horário Ley 2300 `[PENDENTE-ASESOR]` | `cobertura-interna.md:92`; `M5-pqrs.md:3`; `M6-comunicaciones.md:80` |
| G | Reservas | M7 | fixture | Coberta | Sem tabela; tarifa e depósito não definidos (RN-12, RN-13) | `cobertura-interna.md:93`; `docs/specs/modulos/M7-reservas.md:3,40`; `docs/programa/analise-receitas-condominio.md:15` |
| H | Mant. / OT | M11, M24, M43 | fixture / spec-only | Coberta | M11 só troca de estado; M24 sem tabela `vendors` | `cobertura-interna.md:94`; `M11-mantenimiento.md:13,62`; `M24-proveedores.md:12` |
| I | IA / agentes | M19, M42 | spec-only | Coberta | Sem inbox, fila, AiRun, ToolCall nem kill switch; `openbot/mcp` não é GAOS | `cobertura-interna.md:98`; `M42-agent-os.md:2,27`; `M19-ia-canales.md:292` |
| J | Hardware / IoT | M12, M20, M39, M21 | spec-only / fixture | Coberta | Sem cliente, topic ou tabela MQTT; câmeras só referência; monitoreo eléctrico = LACUNA | `cobertura-interna.md:99`; `M12-iot-mqtt.md:3` |
| K | App residente | M2 + superfícies (M5–M9, M16, M18, M30) | parcial | **Parcial** | Sem spec de shell/portal residente | `cobertura-interna.md:100`; `catalogo-modulos.md:17` |
| L | RH / nómina | M39, M52 | spec-only | Coberta | Sem nómina nem PILA (proibido por G-RH-LABORAL) | `cobertura-interna.md:96`; `M39-asistencia.md:6,27` |
| M | Marketplace / parceiros | M27, M28, M29, M30 | spec-only | Coberta | Sem tabela, rota ou fixture em nenhum dos quatro | `cobertura-interna.md:102`; `M27-vitrine.md:3-4`; `M30-parceiros.md:3,12` |
| N | Conciliação | M35 (M45) | fixture | Coberta | Sem importação OFX/CSV nem matcher | `cobertura-interna.md:90`; `M35-finanzas-conciliacion.md:2` |
| O | Presupuesto | M45 | spec-only | **LACUNA** | Nenhuma spec de orçamento anual | `cobertura-interna.md:90,118` |
| P | Multi-país / MX | — | — | **LACUNA** (área 27) | Sem módulo nem spec de country_pack; CFDI fora do núcleo CO | `cobertura-interna.md:111`; `docs/specs/modulos/README.md:46-54` |

Serviços fora de PH, cobertura interna:
- **Fintech de cobrança**: M8/M9 (parcial, ver C). Sem módulo de crédito; Neivor "evaluación crediticia" `[V]` não tem M-id.
- **Marketplace de vagas para administradores** (Propi): sem M-id. M28 é diretório de administradoras, não vagas (`M1-directorio.md:27`).
- **Curso de administração** (Edifito): LACUNA; nenhum módulo de educação.
- **Faturação de terceiros** (Copropiedad.co/Afacturar): M13 FE depende de G-FISC; catálogo não promete FE (`catalogo-modulos.md:196`).
- **Conector MCP / IA assistente**: M42 sem conector; `integrations/openbot/mcp` existe (`M19-ia-canales.md:292`) mas não é GAOS. Não há spec de conector MCP de leitura.
- **Hardware portaria / citofonía / IoT**: M12, M15, M20 spec-only (ver J, B).
- **Assembleias**: M10/M36/M46 (ver E).
- **RH / nómina**: M39/M52 (ver L).
- **ERP contábil**: M47 spec-only; sem cliente Siigo/Helisa (`M47:2`).

## 2. Lacunas reais, ordenadas por impacto

Impacto: **Crítico** = table stakes, a maioria dos concorrentes exibe e bloqueia a venda; **Alto** = concorrentes exibem e é diferencial de demo; **Médio** = presente em parte do mercado; **Baixo** = pouco ou nenhum concorrente.

| # | Lacuna | Fonte interna | Concorrentes que exibem (fonte) | Impacto | D-n |
|---|---|---|---|---|---|
| 1 | Cobrança PSE/Wompi sem persistência nem webhook gravado (M9); M8 sem código | `apps/api/src/payments/wompi-routes.ts:98-108`; `M9-pagos-en-linea.md:24`; `M8-cartera.md:3,21` | SmartPH (`lote-1.md:74`), Conj. Cerrado (pasarela, `:152`), Portea (`lote-2.md:30`), SIPHO (`:59`), iHabitar (`:87`), ConjuntosApp (`:115`), Mi Conjunto, Propiedata, Properix (`lote-3.md:84`), Condovive (`:180`), Neivor (`:132`), Vivook (`:156`) | Crítico | D-G1 |
| 2 | Registro de visitas e check-in/out persistentes (M3) | `cobertura-interna.md:85`; `M3-porteria.md:3,13` | Conj. Cerrado (`lote-1.md:152`), Copropio QR com expiração (`lote-2.md:199`), Vivook (`lote-3.md:156`), Propiedata (`lote-1.md:387`), Homyco | Crítico | D-G2 |
| 3 | Citofonía/VoIP sem rota, cliente WebRTC ou integração de voz (M15) | `cobertura-interna.md:87`; `M15-citofonia-voip.md:3,29` | SmartPH VoIP (`lote-1.md:74`), Vecindapp citofonía virtual Connect+ (`:317`), Mi Conjunto (`:242`), Propiedata plano Citofonía $2.761.000/ano (`:419`), SIPHO (`lote-2.md:59`), iHabitar (`:87`), Properix PRO (`lote-3.md:84`), AdminCondo interfone VoIP (`:204`), ComunidadFeliz (`:58`) | Crítico | D-G3 |
| 4 | Hardware de acceso, câmeras e cliente MQTT sem spec executável (M12); monitoreo eléctrico LACUNA | `cobertura-interna.md:85,99,118`; `M12-iot-mqtt.md:3` | SmartPH ONVIF/Hikvision/Dahua/ZKTeco e facial (`lote-1.md:442`), Portea facial e aliados (`lote-2.md:37,46`), Propiedata QR/PIN/chip/facial (`lote-1.md:402`), Conj. Cerrado Edge Hikvision (`lote-1.md:152`), Vivook rondas (`lote-3.md:156`) | Alto | D-G4 |
| 5 | Asambleas: quórum, votação identificada e acta sem código (M10/M36/M46) | `cobertura-interna.md:91`; `M36-firma-aprobaciones.md:2,45` | Vecindapp assembleias por evento + moderador e ata add-on (`lote-1.md:336,469-470`), Mi Conjunto quórum por coeficiente (`:242`), HogarPH módulo pago (`:200`), ConjuntosApp coeficiente (`lote-2.md:115`), iHabitar ata assinada (`:87`), Gestor PH por hora (`:227`), Portea módulo cobrado por assembleia (`lote-2.md:41`), Properix (`lote-3.md:84`), Propi Completo (`:232`) | Alto | D-G5 |
| 6 | Contabilidade / fiscal sem libro, PUC, FE ou export (M13); M47 sem cliente ERP | `cobertura-interna.md:89`; `M13-fiscal-contabilidad.md:16-17`; `M47-erp-siigo-helisa.md:2`; `catalogo-modulos.md:196` | SIPHO NIIF/DIAN/PUC/FE/exógena (`lote-2.md:59`), Helisa ERP NIIF e FE (`:255`), Homyco CLARITY PUC+NIIF (`:143`), Properix contabilidade PUC (`lote-3.md:84`), Propi Completo (`:232`), Edifia plano de contas e exógena (`lote-1.md:112`), PH Fácil Siigo (`:45`), iHabitar Contable pago à parte (`lote-2.md:87`) | Alto | D-G6 |
| 7 | Conciliação sem OFX/CSV nem matcher (M35); G-FIN-RECON | `M35-finanzas-conciliacion.md:2,41`; `cobertura-interna.md:90` | SIPHO conciliação automática (`lote-2.md:59`), Properix (`lote-3.md:84`), Propi confirmada (`:232,276`), Condovive automática (`:180`), Neivor reconciliação (`:132`), AdminCondo SPEI com confirmação (`:204`) | Alto | D-G7 |
| 8 | Incidentes e pânico só em memória; sem rondas persistentes | `cobertura-interna.md:97`; `M21-seguridad-conjunto.md:4` | Homyco botão SOS (`lote-2.md:143`), Mi Conjunto botão de pânico georreferenciado (`lote-1.md:242`), Vivook rondas (`lote-3.md:156`) | Alto | D-G8 |
| 9 | App residente: sem spec de shell/portal; apps nativas sem spec | `cobertura-interna.md:100`; `catalogo-modulos.md:17` | iHabitar 4 apps gratuitas (`lote-2.md:87,292`), SIPHO 5 apps (`:59`), Vecindapp iOS/Android (`lote-1.md:317`), Properix app residente com PSE (`lote-3.md:84`), Vivook (`:156`), Condovive (`:180`) | Alto | D-G9 |
| 10 | IA/agentes sem inbox, AiRun, ToolCall nem kill switch; sem conector MCP de leitura | `cobertura-interna.md:98`; `M42-agent-os.md:2,27`; `M19-ia-canales.md:292` | Sophi (`lote-1.md:74`), Edifia 4 perfis (`:112`), VecinoAI inbox multicanal (`:280`), Propiedata Copiloto + MCP (`:387,449`), Mi Conjunto Otto (`:242`), Portea Arturo IA (`lote-2.md:45`), AdminCondo assistente + MCP só leitura (`lote-3.md:204,267`), Neivor Intelligence (`:132,264`) | Alto | D-G10 |
| 11 | Presupuesto: nenhuma spec de orçamento anual | `cobertura-interna.md:90,118` | SIPHO orçamento `[NÃO VERIFICADO]` (`lote-2.md:59`), Edifia `[NÃO VERIFICADO]` (`lote-1.md:112`) | Médio | D-G11 |
| 12 | Tabela de PQRS sem persistência (M5) e canal de envio | `cobertura-interna.md:92`; `M5-pqrs.md:3` | 20+ vendors exibem PQRS (ver tabela A, col. F) | Médio (table stakes, execução) | sem D-n (backlog, dono CPO) |
| 13 | Reservas sem tabela, tarifa e depósito definidos | `cobertura-interna.md:93` | Conj. Cerrado (`lote-1.md:152`), Vecindapp (`:317`), iHabitar depósito (`lote-2.md:87`), ConjuntosApp (`:115`), Copropio (`:199`), Propi (`lote-3.md:232`) | Médio-alto | D-R4 |
| 14 | Mantenimiento/OT: M11 só troca de estado; M24 sem tabela vendors | `M11-mantenimiento.md:13,62`; `M24-proveedores.md:12`; `cobertura-interna.md:94` | Vecindapp `[NÃO VERIFICADO]` (`lote-1.md:317`), Edifito fornecedores (`lote-3.md:108`), Properix manutenção preventiva (`:84`), Kipo não confirmado (`lote-2.md:171`) | Médio | D-G12 |
| 15 | Multi-país: sem country_pack (área 27) | `cobertura-interna.md:111`; `docs/specs/modulos/README.md:46-54` | Portea CO+MX (`lote-2.md:52`), Vivook/Condovive/AdminCondo MX (`lote-3.md:156-231`), Neivor MX (`:132`), ComunidadFeliz CL (`:58`), Edifito multi-país `[NÃO VERIFICADO]` (`:108`) | Médio-alto (estratégico) | D-J1 |
| 16 | Marketplace (M27–M30) spec-only; comissão sem destino | `cobertura-interna.md:102`; `integracion-modulos-receitas-equipo.md:337` | Propi vagas (`lote-3.md:248`), Vecindapp Vecitienda (`lote-1.md:343,472`), Mi Conjunto classificados (`:242`), Vivook compra/venda (`lote-3.md:172`), ComunidadFeliz Ecosistema (`lote-3.md:268`) | Médio | D-R3 |
| 17 | Encomendas sem escrita nem estados (M4) | `cobertura-interna.md:86`; `M4-paqueteria.md:6` | Homyco paquetería (`lote-2.md:162`), Vivook encomendas com assinatura (`lote-3.md:162`), Mi Conjunto encomendas (`lote-1.md:479`) | Médio | sem D-n (backlog, dono CPO) |
| 18 | Seguros e riscos (M26) spec-only | `cobertura-interna.md:50`; `M26-seguros.md:3-4` | Properix apólices e seguros (`lote-3.md:285`) | Médio-baixo | D-G13 |
| 19 | Fondos de reserva: regra não definida (R8, M45) | `cobertura-interna.md:125` | Não observado nas páginas lidas | Baixo-médio | D-R2 |
| 20 | Nómina e RH (M39/M52) sem nómina nem PILA | `cobertura-interna.md:96`; `M39-asistencia.md:6,27` | Homyco nómina 360° (`lote-2.md:143,294`), Helisa Cloud Nómina fora PH (`lote-2.md:255-285`) | Baixo (poucos concorrentes PH) | D-G14 |
| 21 | Serviços extras com cota (R9) sem módulo | `cobertura-interna.md:126` | Não observado nas páginas lidas | Baixo | sem D-n (backlog, dono CPO) |
| 22 | Monitoreo eléctrico/telemetría sem módulo | `cobertura-interna.md:99,118` | Não observado nas páginas lidas | Baixo | sem D-n (backlog, dono CPO) |
| 23 | Status page pública (M37) sem spec | `cobertura-interna.md:61,109` | Não é diferencial de mercado observado | Baixo | sem D-n (backlog, dono CPO) |
| 24 | Google OAuth sem cliente (M38) | `M38-google-workspace.md:2,10`; `cobertura-interna.md:110` | Não observado nas páginas lidas | Baixo | sem D-n (backlog, dono CPO) |
| 25 | Cartelería/medios indoor sem código (M20) | `cobertura-interna.md:103`; `M20-medios-indoor.md:3` | Não observado nas páginas lidas | Baixo | D-G15 |
| 26 | Curso de administração (Edifito) sem módulo | — (sem M-id) | Edifito curso online `[V]` (`lote-3.md:108,282`) | Baixo | D-G15 |

## 3. Diferenciais que concorrentes não têm (com fonte)

Regra: diferencial conta só após entrega. Hoje todos os módulos abaixo são `bloqueado`. Ausência em concorrente = "não observado nas páginas lidas", não prova de ausência.

| # | Diferencial interno | Fonte interna | Concorrentes que não exibem (fonte) | Estado |
|---|---|---|---|---|
| 1 | Anti-fraude e base de conocimiento compartilhada entre tenants (M53) | `M53-anti-fraude.md:3,19`; `cobertura-interna.md:107` | Nenhum observado | spec-only; agregado k/n `[PENDENTE-ASESOR]` |
| 2 | Locação de espacios ociosos como módulo (M51) | `cobertura-interna.md:106`; `M51-locacion-espacios-ociosos.md:5-6` | Nenhum observado. Vecitienda (Vecindapp) é marketplace, não locação (`lote-1.md:343`) | spec-only; D-R2 pendente |
| 3 | Concesiones e autoservicio (M49) | `cobertura-interna.md:104`; `M49-concesiones-autoservicio.md:5-6` | Nenhum observado. iHabitar Golden Pass é monetização do residente, não concessão (`lote-2.md:108`) | spec-only; percentuais `[PENDENTE-ASESOR]` |
| 4 | Cambio de administradora tripartite (M31) | `analise-concorrentes-completa.md:394` (moat, base) | Nenhum observado nas páginas lidas `[NÃO VERIFICADO fora das páginas]` | spec-only |
| 5 | Calendário de obligaciones regulatórias (M44) | `cobertura-interna.md:108`; `M44-calendario-obligaciones.md:2` | Nenhum observado | fixture |
| 6 | IA auditável com kill switch e AiRun (M42/M19) | `M42-agent-os.md:2`; `analise-concorrentes-completa.md:91` | IA observada em 8+ vendors, sem evidência de kill switch ou trilha. AdminCondo MCP só leitura (`lote-3.md:267`) | spec-only; diferencial de desenho |
| 7 | Hardware multi-OEM com contrato (G-HW-OEM) | `cobertura-interna.md:85`; `analise-concorrentes-completa.md:112,154` | **Não é diferencial exclusivo**: Portea "aliados" com 7 marcas (`lote-2.md:290`); SmartPH com 4 marcas (`lote-1.md:442`) | depende de G-HW-OEM |

Itens que **não** são diferencial (concorrentes têm): seguros (Properix), mudanzas (Vecindapp, Edifia), ata e moderador de assembleia (Vecindapp), multi-admin com painel (Vecindapp, Propi, Portea), reservas, PQRS, citofonía.

## 4. Decisões de produto (D-n) com dono

Dono por CPO ou CEO conforme a tabela de proposta. Os D-R e D-J existentes mantêm o dono da fonte (`integracion-modulos-receitas-equipo.md:384-388`; `cobertura-interna.md:111`). Os D-G são propostos nesta análise e não substituem D-1 a D-5.

| D-n | Decisão | Lacuna(s) | Dono | Fonte |
|---|---|---|---|---|
| D-G1 | Cobrança PSE/Wompi (M9) com persistência e webhook gravado entra na fase CO antes de cartera (M8)? | #1 | CPO | `wompi-routes.ts:98-108`; `M9:24` |
| D-G2 | Registro de visitas persistente (M3) entra no primeiro release de portaria? | #2 | CPO | `cobertura-interna.md:85` |
| D-G3 | Citofonía (M15) fase 1: VoIP no app ou só aviso? | #3 | CPO | `M15:3,29` |
| D-G4 | Quais OEMs de acesso (G-HW-OEM) e se há parceria/aliados como Portea? | #4 | CEO | `cobertura-interna.md:85,99` |
| D-G5 | Escopo mínimo de asambleas (quórum, votação, acta) antes de GA; aprovação legal (G-LEGAL-ASM) | #5 | CPO (escopo); CEO (risco legal) | `cobertura-interna.md:91` |
| D-G6 | Contabilidad: native (M13: libro, PUC, FE) vs integração (M47: Siigo/Helisa) vs parceiro | #6 | CEO | `catalogo-modulos.md:196`; `analise-concorrentes-completa.md:78` (integração como roadmap) |
| D-G7 | Conciliação (M35): OFX/CSV no GA ou só MCP bancário (G-BANK-MCP)? | #7 | CPO | `M35:41-42` |
| D-G8 | Pânico/SOS e rondas (M21/M52): persistência e runbook antes de GA | #8 | CPO | `M21:4`; `M52:30,34` |
| D-G9 | Spec de shell/portal residente (área 16): apps nativas no escopo CO? | #9 | CPO | `cobertura-interna.md:100` |
| D-G10 | IA: o que vender agora (M19/M42) e se conector MCP de leitura entra no roadmap | #10 | CEO (narrativa); CPO (escopo) | `M19:292`; `M42:27`; `lote-3.md:267` |
| D-G11 | Presupuesto (LACUNA): criar spec ou sair da narrativa | #11 | CPO | `cobertura-interna.md:90,118` |
| D-G12 | Mant./OT (M11, M24): tabela vendors e estados; resolver duplicidade de ID (D-5 de M11) | #14 | CPO | `M11:270`; `cobertura-interna.md:133` |
| D-G13 | Seguros (M26): entra no escopo CO? | #18 | CPO | `M26-seguros.md:3-4` |
| D-G14 | Nómina/RH (M39/M52): fora do escopo PH CO ou mantém? | #20 | CEO | `M39:6,27` |
| D-G15 | Cartelería (M20) e curso (Edifito): fora de escopo? | #25, #26 | CEO | `cobertura-interna.md:103` |
| D-R1 | Aprovar M49–M51 com ID definitivo | área 20–22 | CEO + CFO | `integracion-modulos-receitas-equipo.md:388` |
| D-R2 | Destino da receita de locação e multas (asesor Ley 675 + CFO) | #19, M51 | CFO + asesor | `integracion-modulos-receitas-equipo.md:384` |
| D-R3 | Comissão de marketplace e mídia (CEO + CFO + CCO) | #16 | CEO + CFO + CCO | `integracion-modulos-receitas-equipo.md:337` |
| D-R4 | Tarifas, depósitos e multas de reserva (CEO + CFO) | #13 | CEO + CFO | `integracion-modulos-receitas-equipo.md:388` |
| D-J1 | Multi-país (country_pack): decisão de fase | #15 | CEO | `cobertura-interna.md:111` |

Nota: D-R1 a D-R4 incluem CFO e/ou CCO, fora do par CPO/CEO; a decisão final cabe ao CEO. Ordem sugerida: D-G1, D-G6, D-G5, D-J1.

## 5. Divergências: base × pesquisa atual

Não escolhi versão silenciosamente. Cada linha mostra o texto da base, a leitura atual e a situação. Prevalece a leitura da página do vendor, salvo onde marcado.

| # | Tema | Base (`analise-concorrentes-completa.md`) | Pesquisa atual (lote) | Situação |
|---|---|---|---|---|
| 1 | Data de coleta | Cabeçalho "evidência de 2026-12-09" (`:43`) | Lotes 1 e 2: 2026-12-08; lote 3: 2026-12-09 (`lote-1.md:504`; `lote-3.md:297`) | Diferença de data; base sem data por item |
| 2 | PH Fácil "DIAN (copy)" | `:179` | DIAN não visto no home; Siigo Nube confirmado (`lote-1.md:453`) | Não confirmado |
| 3 | SmartPH "exógena/DIAN" | `:186-188` | Não visto no home; import/export Siigo, World Office, Helisa, Mónica confirmados (`lote-1.md:454`) | Não confirmado; Edifia DIAN/NIIF também |
| 4 | Edifia preço | `:66` "não detalhado — validar site" | Licencia Personal $38.900 COP/mês por snippet (`lote-1.md:139,443`) | Só snippet; parcial |
| 5 | Vecindapp planos | `:83` Lite 1.068.000 / Connect 828.000 / Pro 1.788.000; `:170` "Lite/Pro ~1,0–1,8M" | Tabela verificada (`lote-1.md:448`); Connect abaixo de Lite na base sem explicação | Base precisa de revisão |
| 6 | Vecindapp domínio | `:234` vecindapp.co | Conteúdo lido é de vecindapp.com.co (`lote-1.md:319`) | Divergência de URL |
| 7 | HogarPH assembleias | Não citado como pago | Módulo adicional pago (`lote-1.md:456`) | Base não diz; lote confirma |
| 8 | Conj. Cerrado PSE | `:204` "PSE" | "pasarela de pagos", PSE não nomeado (`lote-1.md:457`) | Não confirmado |
| 9 | Mi Conjunto PSE/DIAN | `:220` | Não vistos; citofonía própria não lida (`lote-1.md:458,498`) | Não confirmado |
| 10 | VecinoAI PSE/DIAN/visitas | `:228` | Não vistos; força é inbox multicanal (`lote-1.md:459`) | Não confirmado |
| 11 | Propiedata citofonía | `:246` "Citofonía não central" | Plano Citofonía $2.761.000/ano e controle de acesso (`lote-1.md:449,461`) | **Base desatualizada** |
| 12 | Propiedata preço | Sem preço | $2.761.000 / $5.300.000 / $9.900.000 por ano, moeda não explícita (`lote-1.md:419-421`) | Sem sigla; não atribuir moeda |
| 13 | Portea marketplace, licitação, reloj | `:252` "landing 2026-12-08" | Não confirmados na home de 787 linhas (`lote-2.md:48,57`) | **Não confirmado** |
| 14 | SIPHO wallets | `:263` "wallets Apple/Google como lacuna" | Nequi, Daviplata e cartão presentes (`lote-2.md:318`) | Base incorreta nessa parte |
| 15 | SIPHO preço | `:64`, `:169` ~$60k–$95k | Publicado $70.000 / $60.000 / $95.000 (`lote-2.md:83`); Portea cita $181.500 (`:84`) | Prevalece SIPHO; Portea `[NÃO VERIFICADO]` |
| 16 | iHabitar número de apps | `:95` "três apps" | 4 apps (`lote-2.md:112`) | **Base desatualizada** |
| 17 | ConjuntosApp plano | `:277` "desde $96.000 COP/mes" | "desde $96.000" é plano anual; trimestral $108.000; mensal $120.000 (`lote-2.md:139`) | Base confunde base de cobrança |
| 18 | ConjuntosApp conciliação | `:278` "conciliação no meta" | Não aparece no corpo (`lote-2.md:320`) | Não confirmado |
| 19 | Homyco | `:286` "Similar PH Fácil light; DIAN/NIIF (copy)" | Planos com preço; CLARITY PUC+NIIF; nómina; IA no 360° (`lote-2.md:143-170`) | **Base desatualizada**; lacuna fiscal é menor |
| 20 | Kipo | `:294` recaudo, mantenimiento, proveedores, licitação | Não confirmados na home (`lote-2.md:322,337`) | Não confirmado |
| 21 | Copropio WhatsApp | `:302` | Não encontrado (`lote-2.md:323`) | Não confirmado |
| 22 | Gestor PH WhatsApp e reservas | `:310` | Não encontrados (`lote-2.md:324`) | Não confirmado |
| 23 | Helisa URL | `:318` landing de produto | Retorna imagem; usados produto e categoria (`lote-2.md:325,334`) | Parcial |
| 24 | Helisa presupuesto | `:320` "presupuesto" | Não lido na página de produto (`lote-2.md:255-285`) | `[NÃO VERIFICADO]` |
| 25 | Copropiedad.co | `:327` Sinfo / Afacturar / Teleinte | Site é de Teleinte (2017); Afacturar/Teleinte `[V]` (`lote-3.md:269`); Sinfo não lido | Parcial |
| 26 | ComunidadFeliz Peru | `:337` "forte Chile/Peru" | Peru não verificado; CL "+5000 comunidades" (`lote-3.md:58,268`) | `[NÃO VERIFICADO]` (Peru) |
| 27 | Edifito DIAN e PSE | `:354` | Não confirmados; PSE só "pagamento online" (`lote-3.md:130`) | Não confirmado |
| 28 | Neivor cobrança | `:362` "Cobros, PSE (genérico)" | SPEI/CLABE, cartão, domiciliação (`lote-3.md:132,280`) | **Base incorreta**: trilho MX |
| 29 | Vivook IA | Matriz `:151` "IA ◐" | "sem IA" (lote-3 não observou IA) (`lote-3.md:156`) | Base diverge; sem IA |
| 30 | AdminCondo | `:384` "QR, áreas comuns, CFDI" | Assistente IA, MCP só leitura, SPEI com confirmação (`lote-3.md:267`) | **Base incompleta** |
| 31 | AdminCondo site | `:383` "buscar site oficial" | Encontrado em admincondo.com.mx (`lote-3.md:206`) | Base desatualizada |
| 32 | Condovive TLS | `:378` "restrição TLS" | Leitura em /en-US funcionou (`lote-3.md:182`) | Base desatualizada |
| 33 | Propi parqueadero e licitação | `:392` | Não encontrados; conciliação confirmada (`lote-3.md:232-257`) | Parcial |
| 34 | Propi "RFP CO" | `:393` citado em RFP junto PH Fácil | Não verificado | `[NÃO VERIFICADO]` |
| 35 | Mi Conjunto ↔ Edifia | Não citado | Colisão de nome "Edifia - Mi Conjunto" (`lote-1.md:510`) | Risco de marca |
| 36 | SIPHO IA | Matriz `:137` "IA ◐" | IA não observada (`lote-2.md:59`) | Não confirmado |
| 37 | Copropio citofonía/fiscal | Matriz `:142,144` "citofonía ●" e "fiscal ◐" | Citofonía não lida; sem DIAN observado | `[NÃO VERIFICADO]` |
| 38 | Kipo IA e fiscal | Matriz `:141` | Não confirmado | `[NÃO VERIFICADO]` |
| 39 | Gestor PH IA | Matriz `:145` "IA ◐" | Não observado | Não confirmado |
| 40 | Serviços de terceiros | Não citados na base | Afacturar/Teleinte (FE), Portero Seguro (portaria), Propi vagas | Adicionar à base |

## 6. Limites

- Preço e recurso sem fonte explícita não foram incluídos.
- Vendors com páginas de login, 404 ou TLS: ver `lote-1.md:490-495` e `lote-3.md:297`.
- Makatea e snippets: `[S]`, não usados como verdade.
- Nenhum build, teste ou lint.
