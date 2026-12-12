# Decisões pendentes decididas em 2026-12-11 (provisórias)

> Origem: as 121 decisões em aberto de [decisoes-ceo-2026-12-10.tsv](decisoes-ceo-2026-12-10.tsv) (classes `pendente-asesor`, `pendente-contador`, `pendente-externo`). Pedido do CEO em 2026-12-11: nenhuma decisão fica bloqueada por dependência externa; pesquisar, decidir, implementar e revisar depois.

**Estas decisões são padrões de produto, não parecer jurídico nem fiscal.** Cada linha traz a evidência (arquivo:linha ou fonte oficial) e quem confirma. Onde há lei, contabilidade ou contrato de terceiro, o padrão adotado é o mais conservador e reversível (configurável por tenant ou flag), implementável hoje, e fica marcado para confirmação posterior do asesor, do contador ou do fornecedor.

Redação por workers `gpt-6-luna` (omp); as 6 que vieram `bloqueada-externa` foram repesquisadas com fontes oficiais. Revisão pelo crítico `gpt-6.2-sol` e pelo bot `produto` pendente.

## Resumo

| Classe | Qtde |
|---|---|
| `decidida-provisoria` | 113 |
| `decidida-provisoria-pesquisada` | 4 |
| `proposta-inativa` | 2 |
| `pendente` | 1 |
| `pendente-externo` | 1 |

Total: 121. Os registros `pendente` (M51 D-8) e `pendente-externo` (M16 D-8) seguem sem decisão, com os donos indicados na linha. Registros `proposta-inativa` são hipóteses jurídicas sem efeito em código, copy ou fluxo até validação do asesor; não são regra aplicável. Arquivo completo: [decisoes-ceo-2026-12-11-pendentes.tsv](decisoes-ceo-2026-12-11-pendentes.tsv).

## M3

### D-11 — hardware-iot

- **Decisão:** Manter `VendorAdapter` separado por fabricante; até acta H1 assinada, apresentar ZKTeco e Hikvision como “candidatos”, não “certificados” ou “Soportado”. Reabrir após sessão física H1, acta assinada e evidência do modelo/firmware; responsável: Integrações e CSO.
- **Evidência:** docs/architecture/adr/ADR-004-access-oem-adapters.md:12-13,27-28; docs/programa/acta-lab-h1-hardware.md:7,41-48; docs/engineering/integracion-hardware-acceso.md:18-24
- **Confiança:** alta · **Confirma:** Integrações e CSO
- **Não resolve:** Validação física H1 e acta assinada

### D-17 — hardware-iot

- **Decisão:** Manter Dahua, HID e Suprema fora do GA E2 e do material de “Soportado”; só adicionar adaptador por fabricante após certificação de modelo/firmware, acta de laboratório e contrato aplicável. Reabrir quando fornecedor e Integrações entregarem essas evidências.
- **Evidência:** docs/engineering/integracion-hardware-acceso.md:25-29; docs/architecture/adr/ADR-004-access-oem-adapters.md:12,23
- **Confiança:** alta · **Confirma:** Integrações e fornecedor
- **Não resolve:** Contrato e certificação por fabricante/modelo

### D-2 — hardware-iot

- **Decisão:** Adotar 5 s como meta de produto, não SLA nem promessa comercial; não declarar p95 até medição reproduzível no lab H1, que deve registrar evento→UI e modelo/firmware. Reabrir após acta assinada e resultado medido.
- **Evidência:** docs/programa/acta-lab-h1-hardware.md:7,20-26; docs/engineering/integracion-hardware-acceso.md:18,49; docs/specs/modulos/M3-porteria.md:190
- **Confiança:** alta · **Confirma:** Integrações e CTO
- **Não resolve:** Medição reproduzível no lab H1 e acta assinada

### D-13 — ley-1581-retencion-auditoria

- **Decisão:** Não implementar lista negra; manter o recurso desativado e fora da produção até validação expressa da base legal, finalidade, acesso e prazo de revisão.
- **Evidência:** docs/specs/modulos/M3-porteria.md:275
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Não há base legal confirmada no repo; reabrir após parecer documentado do asesor.

### D-7 — ley-1581-retencion-auditoria

- **Decisão:** Retenção configurável por coproperty_id, com padrão de 90 dias após a visita; registros vinculados a incidente, reclamação ou processo ficam no expediente até encerramento mais o prazo de prescrição aplicável.
- **Evidência:** docs/programa/resolucoes-juridicas-retencao-2026-12-10.md:24-29
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** O prazo padrão é escolha provisória de produto, não exigência legal; confirmar política, exceções e prazos.

## M4

### D-7 — ley-1581-retencion-auditoria

- **Decisão:** Retenção configurável por coproperty_id, com padrão de 90 dias após entrega; registros vinculados a incidente, reclamação ou processo ficam no expediente até encerramento mais o prazo de prescrição aplicável.
- **Evidência:** docs/programa/resolucoes-juridicas-retencao-2026-12-10.md:24-29
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** O prazo padrão é escolha provisória de produto, não exigência legal; confirmar exceções e prazos.

### D-3 — producto-alcance-ux

- **Decisão:** Permitir prazo de devolução configurável por `coproperty_id`, sem devolução automática; avisar previamente o residente e registrar a devolução.
- **Evidência:** docs/specs/modulos/M4-paqueteria.md:218
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Prazo aplicável e responsabilidade pela custódia dos pacotes.

## M5

### D-5 — otro

- **Decisão:** Manter matriz de prazos por tipo parametrizável, sem afirmar cumprimento legal nem fixar prazos até validação do asesor; reabrir quando a matriz jurídica for aprovada.
- **Evidência:** docs/specs/modulos/M5-pqrs.md:221
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** matriz de prazos e base legal

### D-13 — producto-alcance-ux

- **Decisão:** Manter `requires_board_notification` e `public_transparency_m32` falsos por padrão; habilitar notificações ao consejo apenas por tipo configurado, sem publicar transparência até validação jurídica.
- **Evidência:** docs/specs/modulos/M5-pqrs.md:230
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Obrigação legal de notificar ou publicar por tipo de PQRS.

## M6

### D-6 — arquitectura-tecnica

- **Decisão:** Runtime por serviço: Bun como padrão do relay e consumidores; Node LTS no serviço Baileys se exigido pela biblioteca. Não iniciar código de relay até teste de publish, consume, ack e reconexão de `@nats-io/jetstream` sob Bun 1.4.5; se falhar, usar Node ≥22 dedicado. Reabrir após teste de compatibilidade e decisão de G-COMMS-PLATFORM.
- **Evidência:** docs/specs/modulos/M6-comunicaciones.md:137; docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:37; docs/engineering/stack-catalog.md:118
- **Confiança:** media · **Confirma:** CTO
- **Não resolve:** G-NATS-BUN e aceite formal do ADR-020 continuam pendentes

### D-2 — comunicaciones-notificaciones

- **Decisão:** Aplicar por padrão a janela mais restritiva configurada por jurisdição a todos os canais externos, inclusive avisos operativos e crisis; `crisis` exige categoria, justificativa e aprovador registrado, sem contornar opt-out até parecer do asesor. `in_app` permanece disponível. Reabrir com dictamen jurídico para G-LEGAL-COMMS-HORARIO.
- **Evidência:** docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:25; docs/specs/modulos/M6-comunicaciones.md:75,217
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não é parecer sobre alcance da Ley 2300 nem valida exceções legais

### D-3 — comunicaciones-notificaciones

- **Decisão:** Substituir `emergency_override` por categoria `crisis`; preservar envio `in_app` e exigir justificativa e aprovador registrado. Não furar opt-out em canal externo sem parecer; opt-in de WhatsApp e consentimento comercial nunca são contornados. Reabrir após decisão do asesor sobre opt-out e escopo de crise.
- **Evidência:** docs/specs/modulos/M6-comunicaciones.md:218; docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:24-25
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define quem pode legalmente contornar opt-out em cada canal

### D-4 — comunicaciones-notificaciones

- **Decisão:** Urgente sem SMS até provedor selecionado e gate G-COMMS-EMAIL-SMS fechado; não prometer nem implementar fallback SMS. Manter canais já disponíveis. Reabrir com escolha do provedor e custo aprovado pelo CFO.
- **Evidência:** docs/specs/modulos/M6-comunicaciones.md:202,219; docs/programa/gates/decisoes-autonomas.md:31
- **Confiança:** media · **Confirma:** CTO/CFO
- **Não resolve:** Não escolhe provedor nem aprova custos

### D-8 — comunicaciones-notificaciones

- **Decisão:** Fluxo GestiaPH registra o opt-in associado ao conjunto/responsable e ao canal, antes de qualquer envio de WhatsApp; armazenar evidência na tabela de consentimento. Reabrir após revisão do asesor sobre papéis de responsável e encarregado.
- **Evidência:** docs/specs/modulos/M6-comunicaciones.md:76; docs/engineering/integracion-comunicaciones-whatsapp.md:123
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não determina o papel jurídico final nem substitui consentimento válido

### D-5 — ley-1581-retencion-auditoria

- **Decisão:** Não fixar retenção legal de 12 meses nem de 60 dias; deixar a política de retenção configurável por tenant e desativar purga automática até validação jurídica.
- **Evidência:** docs/specs/modulos/M6-comunicaciones.md:220
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Reabrir para definir prazo, exceções e tratamento por categoria após parecer.

## M8

### D-1 — dinero-fiscal-dian

- **Decisão:** Aplicar pagamento somente à cobrança explicitamente indicada por `charge_id`, gravando `amount_cop` como inteiro COP em `ledger_allocations` e sem imputação automática por antiguidade ou prioridade. Não permitir alocação superior ao saldo da cobrança; usar transação e `Idempotency-Key`.
- **Evidência:** docs/specs/modulos/M8-cartera.md:69-76,91-95
- **Confiança:** alta · **Confirma:** contador e CFO
- **Não resolve:** A ordem contábil/legal de imputação entre cobranças e tratamento de eventual saldo a favor.

## M10

### D-11 — legal-asamblea-firma

- **Decisão:** Registrar assembleia, acta e votos como trilha auditável; não certificar validade jurídica nem afirmar equivalência notarial. Usar o disclaimer de RN-18 somente após aprovação do texto pelo asesor; sem aprovação, não enviar acta à firma.
- **Evidência:** docs/specs/modulos/M10-asambleas.md:90-91,273-275; docs/architecture/adr/ADR-005-firma-electronica-esign.md:16-18,51-52
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não valida assembleia, acta, voto nem texto do disclaimer

### D-2 — legal-asamblea-firma

- **Decisão:** Fixar no voto coefficient_version_id e snapshot do coeficiente usado, sem recálculo retroativo; não afirmar qual versão tem validade jurídica. A versão vigente na convocatoria pode ser registrada separadamente quando disponível; aprovação da regra fica pendente.
- **Evidência:** docs/specs/modulos/M10-asambleas.md:83,266
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** não resolve qual versão do coeficiente rege juridicamente a assembleia

### D-4 — legal-asamblea-firma

- **Decisão:** Preservar votos e actas sem exclusão; configurar retention_policy por copropriedade e não expurgar registros até parecer. Reabrir após confirmação dos decretos aplicáveis e prazo de retenção.
- **Evidência:** docs/specs/modulos/M10-asambleas.md:268; docs/specs/modulos/README.md:58-60
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não define vigência normativa nem prazo legal de retenção

### D-6 — legal-asamblea-firma

- **Decisão:** Tratar as 48 horas como parâmetro configurável de revisão por copropriedade, sem apresentá-las como prazo legal; não calcular consequências legais a partir desse parâmetro.
- **Evidência:** docs/specs/modulos/M10-asambleas.md:270; docs/specs/modulos/README.md:49-51
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não determina natureza ou prazo legal de revisão

## M11

### D-13 — otro

- **Decisão:** Calcular apenas prazos operacionais informados, sem declarar cumprimento legal; manter a matriz Q-3 pendente e reabrir após validação do asesor.
- **Evidência:** docs/specs/modulos/M11-mantenimiento.md:278
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** matriz validada para Q-3

## M12

### D-15 — hardware-iot

- **Decisão:** Manter Dahua, HID e Suprema fora do M12 e sem alegação de paridade; expor somente via adaptador, sem escrita de abertura em GA inicial. Reabrir quando houver certificação, contrato e validação física do modelo/firmware.
- **Evidência:** docs/engineering/integracion-hardware-acceso.md:25-29; docs/architecture/adr/ADR-004-access-oem-adapters.md:12-13,23-27
- **Confiança:** alta · **Confirma:** CTO
- **Não resolve:** não confirma compatibilidade, certificação nem contrato de fornecedor

### D-16 — rh-laboral

- **Decisão:** Manter biometria de colaboradores desativada; não coletar nem processar dados biométricos até parecer do asesor e fechamento de G-DPA-BIO-STAFF.
- **Evidência:** docs/specs/modulos/M12-iot-mqtt.md:40; docs/programa/gates/decisoes-autonomas.md:43
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Não determina base legal, consentimento, retenção nem condições para eventual ativação.

## M13

### D-4 — dinero-fiscal-dian

- **Decisão:** Representar valores como COP inteiro (`amount_cop bigint`), sem `float` nem casas fracionárias; não arredondar automaticamente. Exibir/formar valores conforme locale `es-CO`; qualquer arredondamento necessário ao documento fiscal deve ser configurado por versão de `country_pack`/jurisdiction rule após validação.
- **Evidência:** docs/specs/modulos/M13-fiscal-contabilidad.md:430
- **Confiança:** media · **Confirma:** contador e CFO
- **Não resolve:** A regra fiscal de arredondamento e os formatos de documentos fiscais aplicáveis.

### D-8 — dinero-fiscal-dian

- **Decisão:** Manter provisoriamente o emissor padrão como NIT da copropiedad conforme a ata H3; não emitir FE nem alterar emissor até validação do asesor. Configurar emissor por `coproperty_id` e versionar a configuração, sem fallback automático para NIT da administradora.
- **Evidência:** docs/specs/modulos/M13-fiscal-contabilidad.md:434,458-459
- **Confiança:** media · **Confirma:** asesor e contador
- **Não resolve:** A confirmação do NIT emissor válido e de eventual uso do NIT da administradora.

### D-9 — rh-laboral

- **Decisão:** M13 não emite nómina electrónica DIAN. O empregador continua responsável pela obrigação fora do produto, com orientação do contador; não implementar emissão nem apresentação automática.
- **Evidência:** docs/product/departamento-rh-recursos-humanos.md:9
- **Confiança:** alta · **Confirma:** contador
- **Não resolve:** Não define obrigações específicas do empregador nem substitui validação contábil/fiscal.

## M14

### D-6 — ley-1581-retencion-auditoria

- **Decisão:** Não assumir 24 meses como prazo legal; manter retenção configurável por tenant e sem purga automática até parecer do asesor.
- **Evidência:** docs/specs/modulos/M14-dashboards.md:281
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Validar finalidade, prazo e eventual agregação/anonimização antes de ativar retenção automática.

## M15

### D-18 — comunicaciones-notificaciones

- **Decisão:** Manter citofonia para provedores externos fora do módulo até existir política por jurisdição e janela de contato aprovada pelo asesor; reabrir com esse dictamen e regra configurável por país.
- **Evidência:** docs/specs/modulos/M15-citofonia-voip.md:268; docs/programa/gates/cluster-juridico-privacidade.md:30
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define janela nem autoriza contato com provedores

### D-6 — comunicaciones-notificaciones

- **Decisão:** Até dictamen, aplicar janela configurada mais restritiva às chamadas operativas; nenhuma chamada fora da janela, inclusive portería/crisis, salvo exceção legal confirmada e registrada. Reabrir após parecer do asesor e fechamento de G-LEGAL-COMMS-HORARIO.
- **Evidência:** docs/specs/modulos/M15-citofonia-voip.md:256; docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:25
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não emite parecer nem valida exceção para portería ou crisis

### D-7 — dinero-fiscal-dian

- **Decisão:** Selecionar Twilio Programmable Voice como adaptador inicial de CPaaS, sujeito a contrato, disponibilidade e aprovação de produção; manter `telephony_enabled=false` como padrão global e por tenant. Não fixar tarifa de produção: armazenar a cotação contratada como `rate_per_minute_cop` (inteiro), com `effective_from`, `provider` e `approved_by`; chamadas pagas exigem configuração vigente e `Idempotency-Key`. Sem configuração aprovada, negar chamadas PSTN, manter o fluxo sem custo externo e não repassar custo ao PH; o custo é só registro interno, sem cobrança.
- **Evidência:** docs/specs/modulos/M15-citofonia-voip.md:97-117,257; docs/product/modulo-citofonia-voip.md:42-49; docs/engineering/stack-catalog.md:97-108,151; https://www.twilio.com/en-us/voice/pricing/co; https://www.twilio.com/docs/voice/api/call-resource; https://www.twilio.com/docs/voice/pricing-api/voicecountry-resource
- **Confiança:** media · **Confirma:** CPaaS e CFO
- **Não resolve:** Não autoriza produção, não define tarifa contratual nem faturamento. Tarifa pública varia por destino, tipo de número, moeda da conta e impostos; revisar com fornecedor (rotas colombianas, moeda, termos) e com CFO/CCO e asesor/contador (tarifa, repasse ao PH, tratamento contábil). Até essa revisão, cobrança ao PH permanece desabilitada.

### D-4 — ley1581-retencion-auditoria

- **Decisão:** Gravação de áudio e vídeo desativada por padrão; não gravar até base legal e consentimento serem validados.
- **Evidência:** docs/specs/modulos/M15-citofonia-voip.md:254-255
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não é parecer jurídico; confirmar base legal, consentimento e requisitos por jurisdição antes de habilitar.

## M16

### D-5 — ley-1581-retencion-auditoria

- **Decisão:** Proposta inativa, sem efeito até validação do asesor. Hipóteses para análise (FIN: 10 anos; LEG: vigência do contrato + 10 anos; SST: 20 anos após fim do vínculo, só para registros listados e se a copropiedad for empregadora; GOV: atas e registro de proprietários/residentes permanentes) não viram prazo configurado nem guarda permanente; nenhuma categoria recebe retenção adicional e a purga permanece desligada.
- **Evidência:** docs/programa/resolucoes-juridicas-retencao-2026-12-10.md:31-40
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não é regra de retenção aplicável; pendente confirmar aplicabilidade legal por categoria, especialmente analogia de FIN e escopo SST.

### D-6 — ley-1581-retencion-auditoria

- **Decisão:** Manter soft-delete de 30 dias apenas para exclusão operacional sem pedido de supressão; pedido de supressão de dado pessoal deve ser atendido no prazo aplicável, salvo dever legal de guarda, caso em que restringir acesso e documentar a exceção.
- **Evidência:** docs/programa/resolucoes-juridicas-retencao-2026-12-10.md:42-46
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Validar fluxo, prazo de resposta e exceções de guarda; janela de 30 dias não se aplica ao pedido de supressão.

### D-8 — papeis-rbac

- **Decisão:** Sem nova decisão: a criação de `legal_external` em `apps/api/src/auth/roles.ts` segue `pendente-externo` (canônico decisoes-ceo-2026-12-10.tsv:423), dependente de a copropiedad ou administradora contratar advogado externo com escopo de delegação (Q-8). Uma flag desligada não satisfaz esse pré-requisito. Bloqueio vigente distinto: por M22 D-6 (canônico :429, decidida), `legal_external` não entra em M22 e não tem acesso até o contrato com advogado e a matriz CPO.
- **Evidência:** docs/programa/decisoes-ceo-2026-12-10.tsv:423,429; docs/specs/modulos/M16-documentos-contratos.md:42,311,334; docs/specs/modulos/M22-gestion-juridica.md:55,64,237
- **Confiança:** media · **Confirma:** copropiedad ou administradora (contrato) e CPO (matriz)
- **Não resolve:** Não é parecer jurídico; não define escopo de delegação nem matriz CPO. Conflitos editoriais existentes, não resolvidos aqui e sem escolha de lado: a spec M16:311 registra D-8 `aceita` para criar o papel, contra o canônico :423 (`pendente-externo`); a spec M22:237 registra D-6 `pendente CEO`, contra o canônico :429 (`decidida`).

## M18

### D-5 — ley-1581-retencion-auditoria

- **Decisão:** Não bloquear ou negar mudança por limite legal não verificado; deixar cupo, antelación, paz y salvo e retenção configuráveis por coproperty_id, sem valores legais fixos, e exigir revisão humana das regras locais.
- **Evidência:** docs/specs/modulos/M18-mudanzas-censos.md:210
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Confirmar parâmetros e retenção aplicáveis antes de automatizar restrições ou purga.

## M19

### D-11 — comunicaciones-notificaciones

- **Decisão:** Aplicar janela ADR-019 apenas a cobrança e lembrete; por conservadorismo, demais categorias externas seguem a janela mais restritiva até parecer. Reabrir após dictamen do asesor e fechamento de G-LEGAL-COMMS-HORARIO.
- **Evidência:** docs/specs/modulos/M19-ia-canales.md:367; docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:25
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não amplia a aplicação legal da janela

### D-6 — comunicaciones-notificaciones

- **Decisão:** Usar o adaptador de e-mail do M6; manter Telegram fora. Não fixar SES ou outro provedor até G-COMMS-EMAIL-SMS, decisão CTO/CFO e aprovação de custo.
- **Evidência:** docs/specs/modulos/M19-ia-canales.md:362; docs/architecture/adr/ADR-020-plataforma-comunicaciones-notificaciones-eventos.md:23; docs/programa/gates/decisoes-autonomas.md:31
- **Confiança:** media · **Confirma:** CTO/CFO
- **Não resolve:** Não escolhe provedor de e-mail nem aprova orçamento

### D-13 — ley-1581-retencion-auditoria

- **Decisão:** Manter residência do provedor e armazenamento como configuração por país; não enviar dados pessoais a provedor cuja localização e condições de tratamento não estejam documentadas, e recusar operação sem pacote jurisdiction_rule validado.
- **Evidência:** docs/specs/modulos/M19-ia-canales.md:369; docs/specs/modulos/README.md:62-63
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Confirmar residência, transferência internacional, subprocessadores e base legal por país antes de habilitar provedor.

### D-3 — ley-1581-retencion-auditoria

- **Decisão:** Não enviar dados pessoais ao provedor de IA até validação da base legal; manter o processamento desativado para dados pessoais e permitir apenas dados não pessoais minimizados, com aprovação humana.
- **Evidência:** docs/specs/modulos/M19-ia-canales.md:359; docs/specs/modulos/README.md:49
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Confirmar base legal, consentimento quando aplicável e salvaguardas por país antes de habilitar processamento pessoal.

### D-4 — ley-1581-retencion-auditoria

- **Decisão:** Manter retenção configurável por categoria e tenant; até validação, minimizar dados, não impor prazo legal e permitir eliminação/anonimização por política operacional, preservando apenas registros necessários à operação; reabrir quando asesor definir prazos e bases legais por categoria.
- **Evidência:** docs/specs/modulos/M19-ia-canales.md:359
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define prazo legal nem substitui análise da base legal de cada categoria.

## M20

### D-10 — hardware-iot

- **Decisão:** Excluir Capa B do plano inicial de 90 dias enquanto G-HW-OEM estiver aberto; reabrir após contrato com parceiro e acta de laboratório H1 preenchida com sessão física.
- **Evidência:** docs/specs/modulos/M20-medios-indoor.md:268; docs/programa/gates/decisoes-autonomas.md:34; docs/programa/acta-lab-h1-hardware.md:7
- **Confiança:** alta · **Confirma:** CTO
- **Não resolve:** não confirma contrato nem compatibilidade do hardware

## M21

### D-7 — ley-1581-retencion-auditoria

- **Decisão:** Não adotar os 60 dias como regra fixa. Configurar retenção por tipo de evidência e copropiedade, com coleta e acesso restritos; desativar eliminação automática até validar prazo e preservar somente o necessário conforme política provisória; reabrir após orientação do asesor sobre incidentes, fotos e clips CCTV.
- **Evidência:** docs/specs/modulos/M21-seguridad-conjunto.md:96
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não fixa prazo legal de retenção nem autoriza coleta ou vigilância.

## M22

### D-9 — dinero-fiscal-dian

- **Decisão:** Não calcular nem cobrar honorários jurídicos automaticamente. Deixar base, moeda do pacote de país e faturação sem valor padrão; qualquer valor deve ser configurado e versionado por `coproperty_id`, em COP inteiro no pacote CO, somente após aprovação humana.
- **Evidência:** docs/specs/modulos/M22-gestion-juridica.md:240
- **Confiança:** alta · **Confirma:** CFO e contador
- **Não resolve:** A base de cálculo, o teto, a moeda e o tratamento fiscal/faturação dos honorários.

### D-11 — ley-1581-retencion-auditoria

- **Decisão:** Restringir acesso aos expedientes judiciais e de convivência por papel e finalidade, com auditoria de acesso; não apagar automaticamente até o asesor definir retenção e custódia aplicáveis; reabrir após orientação sobre Q-9.
- **Evidência:** docs/specs/modulos/M22-gestion-juridica.md:242
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define prazo de conservação, custódia probatória ou base legal.

### D-8 — otro

- **Decisão:** Tratar 90/60/30 dias como lembretes configuráveis de produto, não prazos legais; não declarar cumprimento legal e submeter copy ao asesor. Reabrir após validação da inexistência de prazo legal aplicável.
- **Evidência:** docs/specs/modulos/M22-gestion-juridica.md:239
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** prazo legal aplicável e texto de aviso

## M24

### D-4 — dinero-fiscal-dian

- **Decisão:** Manter `approval_thresholds` versionado por `coproperty_id`, com `level1_amount_minor < level2_amount_minor`, moeda do `country_pack` (CO: COP inteiro), sem valores padrão globais nem limiares embutidos no código. Bloquear aprovação que dependa de limiar enquanto não houver configuração aprovada para a copropiedade.
- **Evidência:** docs/specs/modulos/M24-proveedores.md:75,115-124
- **Confiança:** alta · **Confirma:** asesor e CFO
- **Não resolve:** Valores dos dois limiares e exigências legais de aprovação por montante.

## M25

### D-2 — legal-asamblea-firma

- **Decisão:** Até parecer, exigir ratificação do consejo e acta de asamblea para multa; bloquear cobrança sem os registros de aprovação. Configurar órgão/quórum em jurisdiction_rule após orientação do asesor.
- **Evidência:** docs/specs/modulos/M25-convivencia.md:215
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não determina órgão ou quórum legal aplicável

## M26

### D-2 — marketplace-comercial

- **Decisão:** Manter `insurance_commissions` desabilitada: não registrar nem exibir comissões de corretagem até parecer. Se autorizada, registro append-only, declaração de conflito e invisível a residentes; reabrir com parecer do asesor e aprovação por acta conforme aplicável.
- **Evidência:** docs/specs/modulos/M26-seguros.md:76,208
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** percentual, destino, divulgação e aprovação

### D-11 — rh-laboral

- **Decisão:** ARL e seguros de pessoal ficam fora do M26; não operar afiliação. Tratar a afiliação fora do produto e manter qualquer registro de cobertura de pessoal no módulo de RH, sem assumir que o sistema valida habilitação.
- **Evidência:** docs/specs/modulos/M26-seguros.md:217
- **Confiança:** alta · **Confirma:** contador
- **Não resolve:** Não define obrigações, cobertura ou procedimento aplicável à afiliação ARL.

## M28

### D-4 — marketplace-comercial

- **Decisão:** O texto e o formato do rótulo de patrocínio não são fixados aqui: seguem a decisão canônica M28 D-3 (decidida), G-ADS e DPT-16, fonte única; nenhum gate é liberado por este registro e nenhum patrocínio é publicado antes do fechamento desses gates. Reabrir após validação do asesor sobre publicidade/SIC.
- **Evidência:** docs/programa/decisoes-ceo-2026-12-10.tsv:340; docs/programa/matriz-plano-debate-aprovacao.md:69
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** rótulo jurídico validado

### D-5 — producto-alcance-ux

- **Decisão:** Usar `verified_doc` para indicar checagem documental, sem afirmar que a administradora é licenciada; habilitar apenas verificação documental registrada.
- **Evidência:** docs/specs/modulos/M28-directorio-administradoras.md:260,275
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Se existe licença legal exigida para administradoras na Colômbia e como verificá-la.

## M29

### D-11 — ley-1581-retencion-auditoria

- **Decisão:** Manter o limite de frequência configurável por tenant, sem atribuir-lhe valor apresentado como legal; aplicar configuração conservadora e reabrir quando Q-4 definir o valor e a base legal.
- **Evidência:** docs/specs/modulos/M29-ads.md:328
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não estabelece limite numérico nem base jurídica para limitar frequência por residente.

### D-3 — marketplace-comercial

- **Decisão:** Manter G-LEGAL-MKT ampliado (patrocínio, menores e dados in-app) como pré-requisito de G-ADS; não liberar anúncios até parecer do asesor via change order e fechamento dos critérios do gate.
- **Evidência:** docs/specs/modulos/M29-ads.md:320
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** resposta jurídica e gate G-ADS

### D-8 — marketplace-comercial

- **Decisão:** Até G-LEGAL-MSA e G-ADS fecharem, aceitar campanha apenas do conjunto ou administradora em nome dele, com aprovação escrita do `admin_ph`; não habilitar anunciante externo. Reabrir após contrato externo validado e critérios do G-ADS cumpridos.
- **Evidência:** docs/specs/modulos/M29-ads.md:325
- **Confiança:** media · **Confirma:** asesor/fornecedor de contrato
- **Não resolve:** contrato G-LEGAL-MSA e gate G-ADS

### D-16 — otro

- **Decisão:** Não emitir parecer jurídico; manter Q-1 a Q-7 como questões do asesor CO e bloquear claims ou publicação que exijam conclusão jurídica até resposta. Reabrir após parecer cobrindo as sete perguntas.
- **Evidência:** docs/specs/modulos/M29-ads.md:333
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** questões Q-1 a Q-7

### D-9 — producto-alcance-ux

- **Decisão:** O texto e o formato do rótulo de patrocínio não são fixados aqui: seguem a decisão canônica M28 D-3 (decidida), G-ADS e DPT-16, fonte única; nenhum gate é liberado por este registro e nenhum patrocínio é publicado antes do fechamento desses gates. Nenhum rótulo próprio do M29 é adotado.
- **Evidência:** docs/programa/decisoes-ceo-2026-12-10.tsv:340; docs/specs/modulos/M29-ads.md:326
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Suficiência jurídica do rótulo publicitário.

## M30

### D-3 — dinero-fiscal-dian

- **Decisão:** Manter a Capa C desabilitada; não calcular nem contabilizar revenue share até o CFO aprovar critério fiscal e modelo de receita. Reabrir quando houver critério documentado e validado para cada país aplicável.
- **Evidência:** docs/specs/modulos/M30-parceiros.md:82,91
- **Confiança:** media · **Confirma:** CFO e contador
- **Não resolve:** Critério fiscal e de contabilização do revenue share.

### D-5 — marketplace-comercial

- **Decisão:** O texto e o formato do rótulo de patrocínio não são fixados aqui: seguem a decisão canônica M28 D-3 (decidida), G-ADS e DPT-16, fonte única; nenhum gate é liberado por este registro e nenhum patrocínio é publicado antes do fechamento desses gates. Bloquear «Beneficio al conjunto» até validação do asesor e cumprimento do G-LEGAL-MKT; reabrir após parecer sobre copy de cupom.
- **Evidência:** docs/programa/decisoes-ceo-2026-12-10.tsv:340; docs/specs/modulos/M30-parceiros.md:68
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** copy validado

## M31

### D-13 — arquitectura-tecnica

- **Decisão:** - **D-13 decidida:** produção começa com **um único shard PostgreSQL**; M31 não oferece nem automatiza migração entre regiões ou shards (`M31-cambio-administradora.md:13,219`). - Para o provedor provisório já escolhido, fixar **`region = "nyc3"` por ambiente**, no `*.tfvars` não versionado; `infra/tofu/variables.tf:13-16` já prevê essa configuração. - **Não criar campo ou migração de shard.** Região continua configurável por ambiente; uma mudança futura exige mudança operacional separada, fora do fluxo de M31. - Até revisão do asesor sobre transferência internacional, **não usar dados pessoais reais colombianos em produção**; manter essa restrição configurável como `ALLOW_CROSS_BORDER_PII=false`. É uma precaução de produto, não uma conclusão jurídica.
- **Evidência:** - [DigitalOcean — disponibilidade regional](https://docs.digitalocean.com/platform/regional-availability/): lista `nyc3` e disponibilidade de PostgreSQL gerenciado; não lista região colombiana. - [DigitalOcean — criação de clusters PostgreSQL](https://docs.digitalocean.com/products/databases/postgresql/how-to/create/): região escolhida na criação e regiões disponíveis conforme plano. - [DigitalOcean — relocação de clusters PostgreSQL](https://docs.digitalocean.com/products/databases/postgresql/how-to/relocate/): relocação entre datacenters; a documentação limita essa opção a Standard Edition.
- **Confiança:** media · **Confirma:** CTO/infra
- **Não resolve:** `nyc3` é uma escolha configurável dentro do provedor provisório, **não** uma afirmação de menor latência nem de conformidade colombiana. A disponibilidade depende do plano escolhido; a relocação também tem restrições por edição. O asesor deve confirmar o tratamento de transferência internacional sob a Ley 1581; CTO/infra e CFO devem validar latência, plano, custos e recuperação antes do uso de dados reais.

### D-9 — dinero-fiscal-dian

- **Decisão:** Não emitir documento fiscal de corte nem escolher NIT emissor automaticamente; manter o corte bloqueado até validação fiscal, preservando a ata de saldos assinada antes de `FISCAL_CUT`.
- **Evidência:** docs/specs/modulos/M31-cambio-administradora.md:169
- **Confiança:** media · **Confirma:** CFO e asesor
- **Não resolve:** NIT emissor e faturação aplicáveis ao corte da troca de administradora.

### D-8 — legal-asamblea-firma

- **Decisão:** Não executar cutover de traspaso sem regra de quórum aprovada; manter o cálculo em M10 e registrar a versão da regra usada em jurisdiction_rule, sem presumir quórum legal.
- **Evidência:** docs/specs/modulos/M31-cambio-administradora.md:11-15; docs/specs/modulos/M31-cambio-administradora.md:165-169
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não determina quórum ou forma legal de aprovação do traspaso

### D-10 — ley-1581-retencion-auditoria

- **Decisão:** No traspaso, exportar apenas dados necessários à continuidade, com acesso controlado e registro de entrega; não definir prazo de retenção nem residência de dados como obrigação legal até orientação do asesor; reabrir antes de habilitar exclusão automática ou transferência internacional.
- **Evidência:** docs/specs/modulos/M31-cambio-administradora.md:168
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não determina prazo de retenção, base legal ou permissão para transferência internacional de PII.

### D-3 — producto-alcance-ux

- **Decisão:** Conceder à administradora saliente acesso somente de leitura por 7 dias, com auditoria; exigir que o export seja entregue antes do corte.
- **Evidência:** docs/specs/modulos/M31-cambio-administradora.md:45-51
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Prazo legal de acesso aos dados e obrigações de transferência.

## M32

### D-10 — dinero-fiscal-dian

- **Decisão:** Registrar locações e multas sem atribuir destino contábil ou lançar receita em fundo/conta automaticamente; deixar a regra ausente em `jurisdiction_rule` até aprovação por país e versão.
- **Evidência:** docs/specs/modulos/M32-rendicion-licitaciones.md:83
- **Confiança:** media · **Confirma:** asesor e CFO
- **Não resolve:** Destino legal e contábil das receitas de locação e multas.

### D-3 — dinero-fiscal-dian

- **Decisão:** Manter `UM_MENOR` e `UM_LICITACION` configuráveis, versionados e vinculados à ata e à copropiedade; não usar os valores indicativos de 3.000.000 e 15.000.000 COP como regra ativa até aprovação. Reabrir após validação do asesor e CFO.
- **Evidência:** docs/specs/modulos/M32-rendicion-licitaciones.md:83-85
- **Confiança:** media · **Confirma:** asesor e CFO
- **Não resolve:** Valores aprovados dos limiares e exigências legais aplicáveis.

### D-4 — legal-asamblea-firma

- **Decisão:** Manter estados pendiente_consejo e pendiente_asamblea configuráveis; bloquear publicação até aprovação em M36 completado e só liberar após o fluxo escolhido registrar aprovação. Até parecer, exigir ambos os estados como padrão conservador.
- **Evidência:** docs/specs/modulos/M32-rendicion-licitaciones.md:80-81,315
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** não define juridicamente qual órgão aprova nem se ambos são exigidos

## M33

### D-10 — ley-1581-retencion-auditoria

- **Decisão:** Deixar retenção por tier configurável e sem prazo legal presumido; restringir acesso aos dados de SAC e registrar operações; reabrir quando o asesor validar períodos e bases legais aplicáveis ao Habeas Data.
- **Evidência:** docs/specs/modulos/M33-sac.md:251
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define prazo de retenção nem interpretação jurídica de Habeas Data.

### D-12 — otro

- **Decisão:** Manter o CSAT público oculto até revisão do asesor; só exibir após autorização, sem tratar a espera como conclusão jurídica.
- **Evidência:** docs/specs/modulos/M33-sac.md:251-253
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Validade jurídica e critérios de publicação do CSAT público.

## M34

### D-2 — ley-1581-retencion-auditoria

- **Decisão:** Manter append-only e hash conforme RN-5 e RN-9; tratar 10 e 5 anos apenas como propostas não ativadas, sem descarte automático até asesor validar prazo e base por categoria; reabrir após essa validação.
- **Evidência:** docs/specs/modulos/M34-compliance.md:90
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não confirma os prazos de 10/5 anos nem a base legal de cada categoria.

### D-1 — otro

- **Decisão:** Não fixar itens nem fontes normativas dos programas no produto; manter o conteúdo por jurisdição em `country_pack` e publicar programas apenas após validação do asesor.
- **Evidência:** docs/specs/modulos/M34-compliance.md:211,216; docs/specs/modulos/README.md:58-60
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Conteúdo normativo e fontes aplicáveis a cada programa.

## M35

### D-1 — dinero-fiscal-dian

- **Decisão:** Não fazer conciliação automática por tolerância enquanto os parâmetros não forem aprovados; exigir correspondência exata de valor e data e permitir resolução manual auditada. Configurar `amount_tolerance_minor` e `date_tolerance_days` por versão após validação do CFO e contador.
- **Evidência:** docs/specs/modulos/M35-finanzas-conciliacion.md:203
- **Confiança:** media · **Confirma:** CFO e contador
- **Não resolve:** Valores de tolerância monetária e de data aprovados para a conciliação.

### D-3 — dinero-fiscal-dian

- **Decisão:** Manter a ordem operacional do piloto como BCOL, DAV e BBOG; não tratar essa ordem como prioridade de mercado nem liberar GA sem piloto com banco real (G-FIN-RECON). Reabrir quando houver acesso a extratos/API e sandbox bancário para validar a sequência.
- **Evidência:** docs/specs/modulos/M35-finanzas-conciliacion.md:204-205; docs/programa/gates/decisoes-autonomas.md:35
- **Confiança:** media · **Confirma:** bancos participantes e CFO
- **Não resolve:** Acesso bancário, sandbox e evidência de mercado para confirmar ou mudar a ordem do piloto.

## M36

### D-5 — comunicaciones-notificaciones

- **Decisão:** Manter OTP por e-mail como único canal habilitado inicialmente; não usar WhatsApp para OTP. Habilitar SMS somente após G-COMMS-EMAIL-SMS fechado e tarifa em COP aprovada pelo CFO; reabrir diante de mudança de gate, custo ou disponibilidade de short code na Colômbia.
- **Evidência:** docs/specs/modulos/M36-firma-aprobaciones.md:214; docs/architecture/adr/ADR-010-whatsapp-baileys.md:29
- **Confiança:** media · **Confirma:** CFO e CTO
- **Não resolve:** A disponibilidade, custo e aprovação do canal SMS em produção; não decide política geral de OTP.

### D-2 — legal-asamblea-firma

- **Decisão:** Usar apenas o copy já autorizado pelo ADR-005 — “experiencia tipo firma electrónica en la nube” — e proibir alegação de equivalência notarial; bloquear copy final até revisão do asesor sob G-LEGAL-ESIGN.
- **Evidência:** docs/architecture/adr/ADR-005-firma-electronica-esign.md:18,49-52; docs/specs/modulos/M36-firma-aprobaciones.md:4,27
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não classifica legalmente o nível de assinatura nem aprova copy final

### D-6 — ley-1581-retencion-auditoria

- **Decisão:** Manter PDF selado e evidência de assinatura com acesso restrito e trilha de auditoria; não definir retenção legal nem descarte automático até validação do asesor; reabrir antes de habilitar política de eliminação ou expiração.
- **Evidência:** docs/specs/modulos/M36-firma-aprobaciones.md:215
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não valida admissibilidade probatória, retenção ou valor jurídico da assinatura.

## M37

### D-3 — ley-1581-retencion-auditoria

- **Decisão:** Não tratar 24 meses como prazo legal; manter o prazo como configuração desativada até validar base e retenção, com mascaramento de uso conforme G-OBS-DASHBOARD; reabrir após confirmação do asesor e do gate de observabilidade.
- **Evidência:** docs/specs/modulos/M37-observabilidad.md:198
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define base legal nem prazo de retenção para eventos de uso.

## M38

### D-4 — arquitectura-tecnica

- **Decisão:** L2 não usa DWD. Manter L1 enterprise fora do escopo executável até contrato do cliente e autorização do administrador Google do cliente; reabrir somente com ambos e decisão específica de delegação.
- **Evidência:** docs/specs/modulos/M38-google-workspace.md:187
- **Confiança:** media · **Confirma:** CEO
- **Não resolve:** Não autoriza DWD para L2 nem decide requisitos contratuais do cliente

### D-6 — ley-1581-retencion-auditoria

- **Decisão:** Manter indexação de Gmail desativada até validação do asesor sobre Ley 1581 e do DPA Google; usar integração por API sem persistir conteúdo indexado enquanto esse gate estiver aberto; reabrir quando ambos forem aprovados.
- **Evidência:** docs/specs/modulos/M38-google-workspace.md:189
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não valida base legal, DPA nem autorização para indexar conteúdo de Gmail.

## M39

### D-7 — arquitectura-tecnica

- **Decisão:** Manter marcação offline desabilitada; habilitá-la apenas após fechar G-RH-TIME-ENGINE e validar sincronização idempotente por (coproperty_id, device_id, vendor_event_id), sem perder auditoria. Reabrir no fechamento do gate e conclusão dos testes.
- **Evidência:** docs/architecture/adr/ADR-007-colombian-labor-time-engine.md:13,93,115
- **Confiança:** alta · **Confirma:** CTO
- **Não resolve:** Não fecha G-RH-TIME-ENGINE nem aprova pacote legal

### D-12 — hardware-iot

- **Decisão:** Não habilitar coleta nem armazenamento de huella de colaborador; manter a marcação por QR e reavaliar somente após política de biometria aprovada e G-DPA-BIO-STAFF fechado.
- **Evidência:** docs/specs/modulos/M39-asistencia.md:43-47,214; docs/architecture/adr/ADR-007-colombian-labor-time-engine.md:117
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não decide base legal, consentimento ou retenção biométrica

### D-4 — ley-1581-retencion-auditoria

- **Decisão:** Não armazenar plantilla biométrica enquanto G-DPA-BIO-STAFF estiver aberto; para TimeEntry, restringir acesso e manter retenção configurável, sem descarte automático até validação do asesor; reabrir após definição de base legal e prazos.
- **Evidência:** docs/specs/modulos/M39-asistencia.md:206
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não valida tratamento biométrico nem prazo legal de TimeEntry.

### D-2 — rh-laboral

- **Decisão:** Não calcular recargos, jornada, dominical ou festivos sem pacote de regras CO versionado e aprovado pelo asesor; manter G-RH-TIME-ENGINE aberto até aprovação documentada do pack.
- **Evidência:** docs/architecture/adr/ADR-007-colombian-labor-time-engine.md:25,115; docs/programa/gates/decisoes-autonomas.md:28
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Não valida percentuais, calendários, combinações de recargos nem conformidade jurídica do motor.

### D-9 — rh-laboral

- **Decisão:** M39 registra assistência e exporta apenas novidades/códigos estáveis para sistema externo; liquidação de nómina e PILA permanecem fora do produto.
- **Evidência:** docs/architecture/adr/ADR-007-colombian-labor-time-engine.md:17,38; docs/product/departamento-rh-recursos-humanos.md:9
- **Confiança:** alta · **Confirma:** contador
- **Não resolve:** Não define o catálogo contábil/fiscal de novidades nem valida a obrigação de nómina eletrônica.

## M40

### D-5 — arquitectura-tecnica

- **Decisão:** Não distribuir builds até definir stack (M40 D-1), obter certificados de code signing e aprovar canal de atualização; reabrir com stack escolhida e credenciais/canal provisionados.
- **Evidência:** docs/programa/gates/decisoes-autonomas.md:41-42; docs/programa/decisoes-ceo-2026-12-10.tsv:60
- **Confiança:** media · **Confirma:** CEO/CTO
- **Não resolve:** Não escolhe Tauri/Electron nem compra certificados

### D-3 — otro

- **Decisão:** Não usar comercialmente nem liberar em produção código herdado PolyForm Noncommercial; manter o componente bloqueado até licença comercial do titular ou substituição comprovadamente sem código herdado, com revisão do asesor.
- **Evidência:** docs/architecture/adr/ADR-021-fork-openbot-servidor-contenedor.md:15,53,61-62
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Permissão comercial do código herdado e análise de obrigações GPL/AGPL.

## M45

### D-R2 — dinero-fiscal-dian

- **Decisão:** Registrar a receita de bem comum e multas sem destino automático; manter a regra fiscal/legal ausente em `jurisdiction_rule` até aprovação, com trilha auditável e isolamento por `coproperty_id`/RLS.
- **Evidência:** docs/specs/modulos/M45-tesoreria-consejo.md:193,201
- **Confiança:** media · **Confirma:** asesor e CFO
- **Não resolve:** Destino legal e contábil das receitas de bens comuns e multas.

### D-R5 — dinero-fiscal-dian

- **Decisão:** Registrar rendimentos de fundos de reserva em sub-ledger separado por coproperty_id, sem transferência automática para fundos imprevistos, extraordinários ou ordinários; não habilitar aplicação/pagamento nem lançamento fiscal até configuração aprovada. Reabrir após parecer do asesor e validação do CFO sobre destino e tratamento contábil.
- **Evidência:** docs/specs/modulos/M45-tesoreria-consejo.md:12,62,194
- **Confiança:** media · **Confirma:** asesor e CFO
- **Não resolve:** O destino legal e a contabilização dos rendimentos

## M46

### D-2 — legal-asamblea-firma

- **Decisão:** Não enviar acta ou convocatoria à firma enquanto o disclaimer e o texto final não forem aprovados pelo asesor; preparar rascunho sem afirmar validade legal.
- **Evidência:** docs/specs/modulos/M46-secretaria-asamblea.md:236; docs/specs/modulos/M10-asambleas.md:90-91
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não aprova conteúdo legal de acta, convocatoria ou disclaimer

## M47

### D-2 — arquitectura-tecnica

- **Decisão:** - **Aceitar D-2**: oferecer intercâmbio por arquivo para `siigo` e `helisa`, sem inventar layout fixo. O tenant fornece o modelo gerado pelo próprio ERP e configura o mapeamento de colunas; o adaptador valida e preserva esse modelo. - Habilitar `POST /v1/ledger/exports` e `POST /v1/ledger/imports` por `M47_SIIGO_FILES_ENABLED` e `M47_HELISA_FILES_ENABLED`, ambos inicialmente `false`; ativar por tenant somente após validar modelo e mapeamento. - Restringir Siigo a `.xlsx` e Helisa a `.xls`; aplicar dry-run antes de qualquer importação. Persistir hash do modelo e versão do mapeamento para reproduzir operações. - Valores monetários em **COP inteiro**; formato de células e colunas segue o modelo do tenant, sem inferir separadores ou codificação.
- **Evidência:** - Siigo, [importação de comprobantes contables desde Excel](https://siigonube.portaldeclientes.siigo.com/subir-desde-excel-comprobantes-contables/): o modelo é gerado no Siigo, não se deve alterar nome ou estrutura, há mapeamento de campos e limite de 500 registros. A documentação consultada não especifica um esquema universal de colunas. - Helisa, [importação de movimento contábil](https://helisa.com/ayudas-helisa/propiedad-horizontal-colegios/transferencia-de-datos/importar-movimiento-contable/): orienta arquivo `.xls` (Excel 97–2003), associação manual de títulos às colunas e revisão de err
- **Confiança:** media · **Confirma:** Siigo/Helisa e CEO/CFO
- **Não resolve:** A documentação pública consultada não fecha todos os campos requeridos nem a compatibilidade entre versões/produtos dos ERPs; por isso, o modelo e o mapeamento por tenant são condição para habilitar cada integração, não um bloqueio para decidir a arquitetura. A revisão do contador deve confirmar contas, regras de negócio e valores; CEO/CFO, o dono de GAP-C01. O asesor deve revisar base legal e retenção de dados de terceiros, sem converter esta decisão técnica em parecer jurídico ou fiscal. **G-F

### D-4 — dinero-fiscal-dian

- **Decisão:** D-4 fica **aceita**: não selecionar uma “versão oficial única” de PUC-CO nem aplicar automaticamente o Decreto 2.650/1993 como catálogo padrão. As fontes consultadas descrevem marcos contábeis aplicáveis e regras para livros, mas não identificam um catálogo universal vigente para todas as copropiedades; essa conclusão é limitada às fontes verificadas. ([Decreto 2420/2015](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76745); [Supersociedades — livros contábeis](https://www.supersociedades.gov.co/web/nuestra-entidad/cap-1-libros-de-contabilidad)) Usar `co-ph-tenant-v1` como versão **do formato GestiaPH**, não como selo normativo: plano configurável por copropiedade, derivado do ERP existente ou cadastrado pelo contador; importação começa em `dry_run`, e aplicação é opt-in por tenant, após revisão/aprovação humana. ([M13, §4 RN-8 e §5](../../../specs/modulos/M13-fiscal-contabilidad.md); [M47, §1 e §4 RN-3](../../../specs/modulos/M47-erp-siigo-helisa.md)) A API mantém `/v1/ledger/imports` com `mode=dry_run|apply`; adicionar `pack_version=co-ph-tenant-v1` e impedir sobrescrita/exclusão do plano ativo: mudanças geram nova versão e mapeamento explícito. Sem migração global; valores monetários da importação ficam em COP inteiro. ([M47, §5–6](../../../specs/modulos/M47-erp-siigo-helisa.md); [M13, §5](../../../specs/modulos/M13-fiscal-contabilidad.md))
- **Evidência:** - [Decreto 2420/2015 — Función Pública](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76745): organiza os marcos técnicos por grupo; também menciona 2649/2650 como base dos últimos demonstrativos antes da transição para os novos marcos. - [Supersociedades — Capítulo I, livros contábeis](https://www.supersociedades.gov.co/web/nuestra-entidad/cap-1-libros-de-contabilidad): livros devem observar as disposições aplicáveis; descreve moeda legal, partidas dobradas e requisitos de integridade. - [CTCP — marco contábil para propriedades horizontais comerciais ou mistas](https://www
- **Confiança:** media · **Confirma:** CFO e contador
- **Não resolve:** O contador deve confirmar, por copropiedade, o grupo/marco contábil aplicável e revisar o mapeamento antes da primeira aplicação; o asesor deve confirmar qualquer consequência normativa da escolha e da migração. Isso é confirmação posterior, não bloqueio para construir o fluxo seguro e reversível. ([Decreto 2420/2015](https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=76745); [CTCP — PH comerciais ou mistas](https://www.ctcp.gov.co/conceptos/2025/marco-normativo-contable-aplicable

### D-3 — ley-1581-retencion-auditoria

- **Decisão:** Exportar NIT de pessoa natural apenas quando necessário ao processo configurado, com acesso restrito e retenção configurável; não persistir cópia adicional além do artefato de exportação até orientação do asesor; reabrir antes de retenção prolongada ou uso secundário.
- **Evidência:** docs/specs/modulos/M47-erp-siigo-helisa.md:214
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define base legal, prazo de retenção ou autorização para exportar NIT pessoal.

## M48

### D-1 — dinero-fiscal-dian

- **Decisão:** Manter `dual_approval_required` configurável por coproperty_id e exigir segunda aprovação humana distinta para qualquer valor enquanto não houver limiar em COP validado; sem configuração, rejeitar confirmação com `422 threshold_not_configured`. Definir limiar numérico só após validação do CFO.
- **Evidência:** docs/specs/modulos/M48-ocr-facturas.md:48,60,78,208
- **Confiança:** alta · **Confirma:** CFO
- **Não resolve:** Valor do limiar de dupla aprovação

### D-5 — dinero-fiscal-dian

- **Decisão:** Aplicar deduplicação estrita por NIT normalizado do emitente e número de factura normalizado exatamente (sem tolerância fuzzy ou remoção de zeros à esquerda); conflito retorna `409 duplicate_invoice` e exige revisão humana. Reabrir se CFO e contador validarem regra de equivalência.
- **Evidência:** docs/specs/modulos/M48-ocr-facturas.md:80,106,212
- **Confiança:** media · **Confirma:** CFO e contador
- **Não resolve:** Tolerância fiscal de equivalência entre números de factura

### D-3 — ley-1581-retencion-auditoria

- **Decisão:** Manter o arquivo com NIT pessoal restrito a papéis autorizados e sem retenção automática presumida; permitir descarte operacional após processamento quando não houver obrigação de preservação configurada, e reabrir ao definir base legal e prazo com asesor.
- **Evidência:** docs/specs/modulos/M48-ocr-facturas.md:210
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define base legal nem prazo de conservação do arquivo com NIT pessoal.

## M49

### D-13 — dinero-fiscal-dian

- **Decisão:** (a) Exclusão de emissão, decidida provisoriamente: M49 não emite factura nem causa fiscalmente a venda e transmite a M13 somente os dados confirmados, sem automação fiscal enquanto G-FISC estiver aberto. (b) Atribuição do emissor à operadora: NÃO decidida; segue pendente de CFO e revisor fiscal (M49-concesiones-autoservicio.md:239), e nada neste registro atribui à operadora a obrigação de emitir.
- **Evidência:** docs/specs/modulos/M49-concesiones-autoservicio.md:28,86,239
- **Confiança:** alta · **Confirma:** CFO e revisor fiscal
- **Não resolve:** Pendente: quem emite a factura eletrónica da venda (operadora ou outro), obrigação de factura eletrónica e causação tributária aplicável.

### D-2 — dinero-fiscal-dian

- **Decisão:** Manter `destination_fund` sem valor padrão e rejeitar liquidação sem destino; enquanto não houver validação, não contabilizar nem encaminhar receita a fundo. Habilitar apenas após parecer do asesor e aprovação do CFO.
- **Evidência:** docs/specs/modulos/M49-concesiones-autoservicio.md:19,87,228
- **Confiança:** alta · **Confirma:** asesor e CFO
- **Não resolve:** Destino legal da receita de bem comum

### D-8 — dinero-fiscal-dian

- **Decisão:** Representar valores em COP inteiro (`bigint`, sem fração) e rejeitar liquidação cujo cálculo resulte em fração de COP; não arredondar automaticamente. Reabrir quando CFO e revisor fiscal aprovarem regra explícita de arredondamento.
- **Evidência:** docs/specs/modulos/M49-concesiones-autoservicio.md:85,151,234
- **Confiança:** alta · **Confirma:** CFO e revisor fiscal
- **Não resolve:** Regra contábil de arredondamento

### D-4 — legal-asamblea-firma

- **Decisão:** Exigir approval_act_id antes de ativar contrato ou alteração; até parecer, bloquear a concessão sem acta de aprobación e manter o órgão aprovador configurável por jurisdiction_rule.
- **Evidência:** docs/specs/modulos/M49-concesiones-autoservicio.md:88,230
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não determina órgão competente nem quórum legal de aprovação

### D-10 — otro

- **Decisão:** Não tornar seguro RC obrigatório nem afirmar mínimos; registrar cobertura e vigência informadas pela operadora e bloquear a concessão quando o contrato exigir evidência, sem declarar conformidade legal.
- **Evidência:** docs/specs/modulos/M49-concesiones-autoservicio.md:236,257
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Exigência legal e mínimos de seguro RC aplicáveis à operadora.

## M50

### D-R2 — dinero-fiscal-dian

- **Decisão:** Registrar receita do contrato como pendente, sem gerar rateio, transferência ou lançamento contábil; `destination_fund` deve ser configurado por coproperty_id e não ter padrão. Habilitar o destino após parecer do asesor e validação do CFO.
- **Evidência:** docs/specs/modulos/M50-infraestructura-energia-telecom.md:17,21,45,214
- **Confiança:** media · **Confirma:** asesor e CFO
- **Não resolve:** Destino legal da receita de bem comum

### D-M50-1 — legal-asamblea-firma

- **Decisão:** Proposta inativa, sem efeito em código, copy ou fluxo de aprovação até validação do asesor. Hipótese de trabalho: contrato que cede direito sobre bem comum ou explora economicamente o bem exigiria asamblea e autorização no reglamento; contrato ordinário dentro do orçamento aprovado ficaria com o administrador, nos limites do reglamento; acima deles, com o consejo. Não há regra legal geral de alçada por valor.
- **Evidência:** docs/programa/resolucoes-juridicas-retencao-2026-12-10.md:67-72
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não é regra de alçada aplicável nem parecer jurídico; a fonte proíbe levar a hipótese a código/copy sem validação. Pendente: alçada aplicável, redação do reglamento e requisitos de contrato/licenças.

## M51

### D-3 — dinero-fiscal-dian

- **Decisão:** Exigir `destination` explícito por lançamento de receita, sem valor padrão; bloquear o lançamento em M13 e qualquer distribuição até aprovação do destino por coproperty_id. Reabrir após parecer do asesor e validação do CFO.
- **Evidência:** docs/specs/modulos/M51-locacion-espacios-ociosos.md:25,92,210,356
- **Confiança:** alta · **Confirma:** asesor e CFO
- **Não resolve:** Destino legal da receita de locação

### D-5 — dinero-fiscal-dian

- **Decisão:** Não habilitar locação por percentual sobre faturamento bruto; manter apenas tarifa fixa aprovada com fonte registrada até haver faturamento auditável e validação fiscal/comercial do percentual. A faixa 5–15% permanece hipótese, não regra.
- **Evidência:** docs/specs/modulos/M51-locacion-espacios-ociosos.md:91,173,358
- **Confiança:** media · **Confirma:** CFO e asesor
- **Não resolve:** Base verificável e tratamento do percentual de receita

### D-7 — legal-asamblea-firma

- **Decisão:** Locação a terceiro não residente só pode ser ativada após confirmar que o reglamento autoriza; para uso ou exploração de bem comum, exigir aprovação da asamblea antes de ativar, mantendo o fluxo desativado até a autorização registrada.
- **Evidência:** docs/specs/modulos/M51-locacion-espacios-ociosos.md:360
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Não é parecer jurídico; confirmar a interpretação da Ley 675, a autorização no reglamento e o órgão competente.

### D-8 — marketplace-comercial

- **Decisão:** Sem decisão: o D-8 da spec é a comissão de marketplace de espaços (parte do condomínio ou só GestiaPH) e permanece pendente de CEO + CFO + CCO; nenhuma comissão é definida aqui. Estado provisório à parte, sem mapear a este D-8: o gate G-MARKETPLACE segue `abierto`, condição para qualquer listagem de espaços a terceiros fora da copropiedad.
- **Evidência:** docs/specs/modulos/M51-locacion-espacios-ociosos.md:44,361; docs/programa/analise-receitas-condominio.md:50; docs/programa/decisoes-ceo-2026-12-10.tsv:365
- **Confiança:** media · **Confirma:** CEO + CFO + CCO
- **Não resolve:** Não decide a comissão nem a abertura de listagens públicas; não resolve G-MARKETPLACE, autorização para locar bens comuns, assembleia ou conselho, contratos, tributos nem proteção de dados. Conflito de rastreabilidade existente, sem escolha de lado: decisoes-ceo-2026-12-10.tsv:365 e M51:44 associam D-8 à listagem de espaços; M51:361 e analise-receitas-condominio.md:50 (D-R3) definem a comissão pendente. Nenhuma flag nem decisão nova.

## M52

### D-37 — ia-agentes

- **Decisão:** Manter marcação e folha de agente fora de M39/M52; agente não recebe vínculo ou folha de colaborador. Atribuir a humanos a decisão e responsabilidade por atos do agente; reabrir após parecer jurídico e definição explícita de governança e responsabilidade.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:622; docs/architecture/adr/ADR-019-operacion-por-agentes-humanos-residuales.md:70
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** não determina responsabilidade civil ou penal nem cria regime laboral para agentes

### D-26 — ley-1581-retencion-auditoria

- **Decisão:** Manter localização do residente desativada e fora do M52, em linha com a decisão canônica M52 D-36 (decidida): biometria, geolocalização e reconhecimento facial de colaborador e no pânico ficam fora de M52. Este registro não prevê habilitação; qualquer revisão desse escopo depende de decisão explícita do CEO, precedida de orientação do asesor sobre consentimento e G-DPA-GEO-RES.
- **Evidência:** docs/programa/decisoes-ceo-2026-12-10.tsv:315; docs/specs/modulos/M52-equipo-operativo.md:607
- **Confiança:** media · **Confirma:** CEO (revisão de escopo) e asesor
- **Não resolve:** Não reabre o escopo decidido em M52 D-36; não valida consentimento, base legal ou prazo de retenção de localização.

### D-29 — ley-1581-retencion-auditoria

- **Decisão:** Registrar a trilha de pânico sem expurgo automático; `retention_policy` configurável por `coproperty_id`, sem prazo definido até parecer do asesor. Fazer simulacro trimestral, com `is_drill=true` e sem acionar autoridades nem canais externos; reabrir frequência com CSO e retenção após parecer.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:614
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** prazo legal de retenção

### D-31 — otro

- **Decisão:** Resolver o telefone pelo `country_pack` (CO: 123), sem hardcode global; manter a copy de emergência oculta até aprovação no G-LEGAL-MKT e pelo asesor.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:616; docs/specs/modulos/M21-seguridad-conjunto.md:89-100
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Validação legal da copy e aprovação de marketing para o texto de emergência.

### D-25 — producto-alcance-ux

- **Decisão:** Não emitir confirmação visível nem som, relé ou sirene no dispositivo do residente; confirmar o acionamento apenas no painel staff, sem impedir resposta humana.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:610; docs/specs/modulos/M21-seguridad-conjunto.md:90-91
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Regra jurídica sobre confirmação do acionamento e notificações ao residente.

### D-27 — producto-alcance-ux

- **Decisão:** Aplicar limite de acionamentos por usuário e unidade, responder 429 e oferecer modo de treino; exigir revisão humana posterior e não aplicar penalidade automática.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:612
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Validade e procedimento de eventual penalidade como regra de convivência.

### D-2 — rh-laboral

- **Decisão:** Adotar provisoriamente cadastro único de colaborador da administradora em `management_company`, com assignações por `coproperty_id`; RLS deve impedir que cada conjunto leia dados ou assignações de outros conjuntos. Revisar contrato, NIT e cessão de dados antes da implementação/GA.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:183,587; docs/product/modulo-personal-colaboradores.md:46-51
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não decide quem é empregador contratual, NIT aplicável nem base e condições da cessão de dados.

### D-34 — rh-laboral

- **Decisão:** M52 não implementa nómina, liquidação, PILA nem export certificado; manter esses processos em sistemas externos e só reconsiderar escopo mediante nova decisão de produto e validação contábil.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:619-620; docs/product/departamento-rh-recursos-humanos.md:9
- **Confiança:** alta · **Confirma:** contador
- **Não resolve:** Não determina obrigações do empregador nem valida um eventual formato de export ou integração.

### D-6 — rh-laboral

- **Decisão:** Não tornar habilitações, competências ou validades obrigatórias por regra fixa. Manter catálogo e requisitos de CO inativos até orientação documentada do asesor; depois parametrizar por `country_code`/`jurisdiction_rule`, com registros associados à `coproperty_id` e isolamento RLS.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:186,467; docs/specs/modulos/M52-equipo-operativo.md:672-674
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Não identifica habilitações exigidas, órgão verificador, prazos de validade ou requisitos de SST.

### D-7 — rh-laboral

- **Decisão:** Supervisor pode propor a avaliação, mas somente admin PH a fecha; não permitir autoavaliação aprovada, avaliação individual de `vendor` nem avaliação 360 por residentes. Manter o fluxo sem ativar a avaliação em GA até parecer sobre rubricas e dados de desempenho e fechamento de G-RH-EVAL.
- **Evidência:** docs/specs/modulos/M52-equipo-operativo.md:187-189,592; docs/programa/gates/decisoes-autonomas.md:29
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não define base jurídica, papéis avaliáveis, conteúdo das rubricas, retenção ou limites laborais da avaliação.

## M53

### D-3 — dinero-fiscal-dian

- **Decisão:** Não aplicar limiares numéricos inferidos (incluindo 0,5%, 5 dias, 5 dias, 1 mês, 30/90 dias e 100%); manter os cruzamentos como alertas de revisão humana, sem retenção/bloqueio por esses valores, até parametrização por coproperty_id validada pelo CFO e asesor.
- **Evidência:** docs/specs/modulos/M53-anti-fraude.md:170-178,451
- **Confiança:** media · **Confirma:** CFO e asesor
- **Não resolve:** Limiares numéricos de cruzamento aprovados

### D-8 — legal-asamblea-firma

- **Decisão:** Resumo para assembleia só pode ser apresentado como informação auxiliar, com aviso em es-CO: “Este resumen es informativo y no reemplaza la revisión del asesor ni los documentos oficiales.” Obrigatoriedade e redação final dependem de validação.
- **Evidência:** docs/specs/modulos/M53-anti-fraude.md:442
- **Confiança:** media · **Confirma:** asesor
- **Não resolve:** Não emitir parecer sobre obrigatoriedade; validar aviso e uso antes de produção.

### D-KB-10 — ley-1581-retencion-auditoria

- **Decisão:** Não usar dados de um tenant em benchmark de outro; benchmark fica desativado até opt-in explícito e separado por `coproperty_id`, finalidade informada e validação do asesor. Reabrir após parecer sobre base legal e papéis de controlador/encargado.
- **Evidência:** docs/programa/mapa-superficies-fraude.md:312,338
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** consentimento/base legal e finalidade

### D-KB-3 — ley-1581-retencion-auditoria

- **Decisão:** Adotar limites conservadores por célula: mínimo k≥5 tenants e n≥10 transações; suprimir min, max e célula abaixo dos limites. CTO e Legal validam antes de publicar agregados; reabrir se teste de reidentificação ou parecer exigir limites maiores.
- **Evidência:** docs/programa/mapa-superficies-fraude.md:288-290
- **Confiança:** alta · **Confirma:** CTO e asesor
- **Não resolve:** limites validados e teste de reidentificação

### D-KB-8 — ley-1581-retencion-auditoria

- **Decisão:** Não publicar agregados nem casos públicos sem política de retenção aprovada; manter agregados retidos sem expurgo automático e atribuir remoção a Legal com execução do CTO, por registro auditado. Configurar prazo por `coproperty_id` quando aplicável; reabrir após parecer do asesor.
- **Evidência:** docs/programa/mapa-superficies-fraude.md:336
- **Confiança:** alta · **Confirma:** asesor e CTO
- **Não resolve:** prazo legal de retenção

### D-7 — producto-alcance-ux

- **Decisão:** Manter a comunicação mensal e antes de assembleias, sem nomes nem valores; não exibir disclaimer como aprovado até revisão pelo asesor.
- **Evidência:** docs/programa/decisoes-cpo-2026-12-09.md:54; docs/specs/modulos/M53-anti-fraude.md:445
- **Confiança:** alta · **Confirma:** asesor
- **Não resolve:** Texto do disclaimer e sua validação jurídica.
