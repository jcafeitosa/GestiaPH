# GestiaPH — Ocupação e vínculos · 05c Simplicidade (UX técnica) + spec delta do cadastro de inquilinos temporários

**Time:** Architect / Database / Design Patterns / Integrations-API (C assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Ordem do Julio (2026-12-12 14:47 -05):** proprietários cadastram **todos** os inquilinos temporários, com dados, documento de identificação, período e demais informações — **simples, porém completo; cadastro essencial em menos de 2 minutos**.
**Base (não duplicada):** relatório-mestre `gestiaph-ocupacao-vinculos-relatorio.md`; anexo 04 (fluxo Airbnb autorizado, check-in/check-out, notificações, chaves); **04c spec delta** — 11 tabelas novas + 4 estendidas, RLS regra C `TO gestiaph_app`, invariantes, 18 templates, épicos E-AIR; **04d controle de chaves** — custódia derivada do vínculo/estadia, PIN rotativo, entrega/devolução registradas. Este arquivo é **delta sobre o 04c/04d**: só especifica a camada de simplicidade do cadastro (importação, reuso, link do hóspede, rascunho, lote, offline, acessibilidade, medição de tempo) e o **gate de completude** que liga cadastro → credencial/chave. Onde o 04c já resolve (estadia, hóspede, autorização por unidade, política, notificação, ocorrência), referencia e estende.
**Regras herdadas, sem reabrir:** hóspede com **0 contas** (QR/PIN + link de dados, nunca login); importação **sem scraping** (API oficial, iCal ou manual — nunca pedir senha da plataforma); WhatsApp via **Baileys com opt-in** por finalidade (decisão D6, número da administradora, fallback in-app/email); portería **offline** com sincronização idempotente; produto em **es-CO**; 0 sanções automáticas; documento mascarado, menor só contagem + responsável (Ley 1581, 14 campos mínimos do 04b §2.2).
**Natureza:** desenho/documentação executável, pronto para codar. Não é implementação.

---

## 0. Tese em uma página

1. **Completo é condição de acesso, não de cadastro.** O proprietário pode começar em segundos (rascunho, importação iCal sem identidade), mas **nenhum QR, PIN ou chave nasce de estadia incompleta**. O gate de completude (§2) é invariante de banco, não validação de tela: credencial e empréstimo de chave só inserem se a estadia estiver `completa_para_acceso`.
2. **Essencial <2 min é orçamento de tempo desenhado e medido**, não slogan: 1 tela, 3 blocos, defaults da política, no máximo 9 campos digitados no caminho manual, e telemetria de sessão de cadastro (§6.1) com meta p95 < 120 s no seed/E2E e no piloto. Se estourar, é defeito de UX com dono, não culpa do proprietário.
3. **Quem sabe o dado é quem digita.** O anfitrião digita o essencial; o hóspede completa os próprios dados e os acompanhantes por **link seguro sem conta** (§3.3); a reserva importada traz o que a plataforma já sabe (§3.1); hóspede recorrente não redigita documento (§3.2). O proprietário continua responsável pelo cadastro de todos — delegar a digitação não delega a responsabilidade.
4. **Importar não é autorizar, e sincronizar não é raspar.** API oficial (quando houver programa/parceria aprovado) ou iCal colado pelo anfitrião ou manual/lote. Reserva importada nasce pendente de dados/validação; nunca confirma sozinha, nunca emite credencial sozinha.
5. **Dado sensível não se duplica para ficar simples.** Reuso é referência cifrada com consentimento e expiração, escopada ao tenant e ao anfitrião; documento completo não aparece em tela, CSV, cache offline, QR, notificação nem log.
6. **Simplicidade também é para a portería e para quem tem baixa visão, mão ocupada ou conexão ruim:** offline com conflito explícito (§3.7), acessibilidade WCAG 2.2 AA (§3.8), app e web com o mesmo contrato (§3.7).

---

## 1. O cadastro essencial em <2 minutos (orçamento de tempo)

### 1.1 Uma tela, três blocos, defaults primeiro

Caminho manual (o pior caso; importação e reuso são mais rápidos): `Mi unidad → Estancias → Nueva estancia`, uma única tela rolável com três blocos e barra de completude fixa no rodapé. Sem wizard de 6 passos, sem modal encadeado, sem campo que a política não exige.

| Bloco | Campos | Default / automação | Tempo orçado |
|---|---|---|---|
| **1. ¿Cuándo y dónde?** | Unidade (pré-selecionada se o anfitrião tem 1; seletor só se tiver várias), check-in, check-out, canal (`directa` padrão) | Check-in hoje 15:00 / check-out +2 noites 11:00 ou horários da política (`check_in_window`/`check_out_deadline` do 04c); calendário com noites e teto restante visíveis ("Te quedan 6 noches en diciembre") | 15 s |
| **2. ¿Quién se hospeda?** | Nome completo do principal, tipo de documento (seletor curto es-CO), número do documento, nº adultos, nº menores | Teclado numérico para documento; tipo `cédula` pré-selecionado; contadores +/− grandes; acompanhantes nomeados depois (link ou "Agregar acompañantes") | 45 s |
| **3. Confirmar** | Veículo sim/não (+ placa só se sim), mascota sim/não, aceite das regras pelo anfitrião em nome da estadia, botão único | "No" pré-selecionado em veículo/mascota; resumo de 3 linhas; validação instantânea inline, erro nomeado em es-CO com o campo focado | 15 s |
| **Total essencial** | **9 campos digitados/tocados** (unidade automática conta 0) | Autosave de rascunho a cada campo (§3.4) | **75 s típico; meta p95 < 120 s** |

Regras de simplicidade que valem para todos os caminhos:

- **Nada de campo "porque o concorrente pede"**: formulário fechado nos 14 campos do 04b §2.2. Preço da diária, comissão e pagamento hóspede↔anfitrião continuam fora do sistema.
- **Validação no ato, em linguagem simples**: sobreposição, capacidade, teto de noites e duração ≥30 dias aparecem no bloco 1 antes de digitar o hóspede — ninguém preenche tudo para descobrir no fim que a data não pode.
- **Progresso nomeado, não percentual vago**: "Faltan 2 datos para poder entregar el acceso: documento del acompañante y placa del vehículo."
- **Um botão por estado**: `Guardar borrador` (sempre), `Confirmar estancia` (essencial completo), `Enviar enlace al huésped` (falta dado do hóspede). Nunca dois botões primários competindo.
- **Duplicar estadia anterior** ("Repetir una estancia anterior") e **reuso de hóspede** (§3.2) a um toque a partir da lista de estadias — o caminho mais rápido é o que já foi digitado uma vez, com consentimento.
- **Sem foto de documento, sem selfie, sem OCR obrigatório** (proibições do 04b): digitar número + conferência visual na portería é o desenho; OCR local no aparelho é expansão futura com gate de privacidade, nunca requisito.

### 1.2 Três níveis de completude (a régua do gate)

| Nível (`short_stay.completeness_status`) | O que tem | O que pode | O que não pode |
|---|---|---|---|
| `borrador` | Qualquer subconjunto (importação iCal, rascunho, lote com erro) | Salvar, retomar, enviar link, importar | Confirmar, bloquear calendário como confirmada, emitir QR/PIN, reservar chave |
| `esencial_completa` | Unidade autorizada + período válido + principal identificado (nome + tipo + número de documento) + contagem adultos/menores + veículo/mascota declarados + canal | **Confirmar a estadia** (se política/autorização/teto/sobreposição ok), aparecer para a portería como chegada esperada, receber link de complementação | Emitir QR/PIN ou entregar chave se houver acompanhante adulto ainda não identificado |
| `completa_para_acceso` | Essencial + **todos os adultos identificados** (nome + tipo + número de documento de cada um) + menor com responsável adulto nomeado + aceite das regras registrado (anfitrião ou hóspede pelo link) + placa se veículo declarado | Emitir QR/PIN, reservar/entregar chaves do 04d, check-in normal | — |

Leitura da ordem do Julio: **todos** os inquilinos temporários são cadastrados com dados e documento — por isso acompanhante adulto sem documento **não** é estado final aceitável; é pendência nomeada com dono (anfitrião ou hóspede pelo link) e prazo (antes do check-in). Menor é a única exceção desenhada: contagem + adulto responsável, sem documento próprio (04b §2.2, minimização) — se o gate jurídico exigir registro de menor, muda o campo, não o fluxo. Contato do hóspede (telefone/email) é **opcional com opt-in dele** e nunca trava o gate: sem contato, tudo vai pelo anfitrião.

Exceção presencial (hóspede na portería com estadia `esencial_completa` e acompanhante não identificado): a portería **não** emite credencial nem entrega chave por improviso; registra chegada, aciona anfitrião/gestor, e o completamento acontece na hora pelo link ou pelo anfitrião no app. Divergência vira registro fundamentado e escala (04b E01) — nunca negativa automática com a pessoa na porta, nunca acesso sem cadastro completo por "jeitinho".

---

## 2. Matriz delta por parte (10)

Só o que a simplicidade muda em relação às matrizes do 04b/04c/04d. Destino = permissão/tela/teste deste delta.

| # | Parte | Vê · Decide · Paga · Arrisca · Contesta (delta cadastro simples) | Destino |
|---|---|---|---|
| 1 | **Proprietário anfitrião** | Vê suas estadias, pendências nomeadas, fontes de importação · Decide cadastrar/importar/reutilizar/enviar link/cancelar · Paga taxa se política · Arrisca cadastrar errado (responsabilidade dele) · Contesta rejeição/teto/gate | P-REG-01, T-REG-RES-01..05, REG-T01 |
| 2 | **Proprietário não anfitrião** | Vê estadias da unidade sem documento de hóspede · Decide autorizar/revogar operação · Contesta estadia/taxa | P-REG-02, REG-T02 |
| 3 | **Arrendatario / gestor delegado anfitrião** | Igual ao 1 dentro do mandato/autorização · Decide no escopo · Contesta idem | P-REG-03, REG-T03 |
| 4 | **Hóspede principal e acompanhantes** | Vê só o próprio link (dados próprios, regras, datas) · Decide completar/corrigir o próprio dado, consentir reuso e notificações · Paga ao anfitrião (fora) · Arrisca link vazado (mitigado §3.3) · Contesta dado via link/anfitrião/gestor | P-REG-04, T-REG-HUE-01, REG-T04 |
| 5 | **Gestor / administrador da PH** | Vê fila de pendências, importações com erro, conflitos offline · Decide exceção fundamentada, resolver conflito · Contesta decisão do consejo internamente | P-REG-05, T-REG-CON-01..02, REG-T05 |
| 6 | **Portería / vigilância** | Vê chegadas completas (nome, unidade, janela, últimos 3 dígitos, chaves) e pendências sem detalhe · Decide entrada pela credencial · Não completa cadastro de hóspede no lugar dele (só registra fato) | P-REG-06, T-REG-POR-01, REG-T06 |
| 7 | **Administradora multi-conjunto** | Vê pendências/importações só de conjuntos com link ativo · Decide operação delegada e lote multi-unidade no mandato · Arrisca misturar tenants (RLS impede) | P-REG-07, T-REG-ADM-01, REG-T07 |
| 8 | **Consejo** | Vê agregado de adoção/completude (sem nome de hóspede) · Decide política de campos obrigatórios dentro do gate jurídico | P-REG-08, REG-T08 |
| 9 | **Limpeza / manutenção entre estadias** | Vê janela e mascota sim/não, nunca documento · Decide nada do cadastro | P-REG-09, REG-T09 |
| 10 | **Plataforma GestiaPH** | Vê telemetria agregada de tempo de cadastro sem dado pessoal · Decide produto · Arrisca vazamento de link/documento | P-REG-10, REG-T10 |

---

## 3. Simplicidade, caminho por caminho

### 3.1 Importar reserva (Airbnb / Booking / direta)

Três vias, nesta ordem de preferência, **scraping recusado**: nunca pedir senha de Airbnb/Booking, nunca raspar anúncio, mensagens ou caixa de entrada. A tela de importação diz isso em es-CO ("Nunca te pediremos tu contraseña de Airbnb o Booking").

| Via | Como o anfitrião conecta | O que vem | O que falta preencher (pendência nomeada) | Latência honesta |
|---|---|---|---|---|
| **API oficial** (só se houver programa/parceria aprovado da plataforma; sem aprovação, a via não aparece no produto) | OAuth do anfitrião, escopos mínimos de leitura de reservas, revogável | Código da reserva, datas/horas, unidade/anúncio mapeado, nome do principal (quando a plataforma entrega), nº de hóspedes, status (confirmada/cancelada/alterada) via webhook idempotente | **Documento de todos** (plataforma não entrega), acompanhantes nomeados, veículo/mascota, aceite das regras. Telefone, quando vem, é mascarado/proxy: não vira contato direto nem opt-in | Quase tempo real; alteração/cancelamento gera evento e revalidação |
| **iCal** (URL de calendário que o anfitrião cola, Airbnb/Booking/outra) | Colar URL uma vez por anúncio/unidade; URL guardada cifrada, nunca exibida inteira depois | Datas ocupadas, UID do evento, código da reserva quando a plataforma o expõe no evento | **Identidade inteira** (nome/documento do principal e acompanhantes), contagem confiável de hóspedes, veículo/mascota, aceite. Resumo/descrição do evento é texto não confiável: não se extrai identidade dele | Leitura periódica (padrão a cada 2 h + botão "Sincronizar ahora"); cancelamento só na próxima leitura — a tela mostra "Última sincronización: hace 40 min" |
| **Direta / manual assistida** | Cadastro essencial (§1), duplicar estadia, ou link de pré-cadastro que o anfitrião manda ao hóspede antes de confirmar | O que anfitrião/hóspede declarar | O que o formulário fechado pedir; validação igual às outras vias | Imediato |

Regras comuns de importação:

- **Mapeamento anúncio → unidade** feito uma vez pelo anfitrião/gestor; fonte sem mapeamento importa para fila de revisão, nunca para unidade chutada.
- **Deduplicação** por (fonte, UID/código externo com hash) e, sem código, por unidade + datas + nome normalizado do principal. Reimportar atualiza a estadia existente (alteração de datas gera evento; credencial já emitida é revogada e reemitida), nunca cria segunda estadia.
- **Reserva importada nasce `borrador`** (iCal) ou no máximo `esencial_completa` sem documento — e documento falta sempre, logo **importação nunca emite QR/PIN/chave sozinha**. A revisão da importação é uma tela de "completar 3 datos" com o que já veio pré-preenchido e somente-leitura marcado como "Vino de Airbnb".
- **Cancelamento/alteração externa** não apaga história: estadia vira `cancelada` por evento com origem `importacion`, credencial revoga, anfitrião é notificado (N-REG-04). Se já houve check-in, cancelamento externo vira conflito para humano — fato de portería vence dado de plataforma.
- **Sobreposição** importada × direta nas mesmas noites: segunda fica pendente com conflito explicado; humano decide qual a copropiedad reconhece. O sistema não cancela reserva na plataforma externa.
- **Consentimento por fonte, revogável**: revogar para a sincronização e apaga a URL/segredo; estadias já importadas permanecem. Erro de sincronização (URL morta, OAuth expirado) é visível ao anfitrião com ação de reconectar — nunca falha silenciosa com calendário desatualizado.
- **Sem dado além do necessário**: payload bruto da importação guarda só o mínimo mapeado + hash para auditoria; descrição livre de evento iCal não é persistida.

### 3.2 Reutilizar hóspede recorrente sem duplicar dado sensível

- **Referência cifrada, não cópia**: a identidade reutilizável vive uma vez no cofre (M16) como `guest_identity_ref` (§4.1): documento cifrado com envelope encryption (chave por tenant via KMS), índice cego `HMAC-SHA256(tenant + tipo + número normalizado)` para casar duplicidade sem ler o documento, e máscara derivada (nome abreviado + últimos 3 dígitos) para exibição. `short_stay_guest` aponta para a referência; nenhuma estadia guarda documento completo em claro.
- **Escopo estreito**: reuso só dentro do **mesmo tenant e do mesmo anfitrião** (vínculo I8/unidade do mandato). Outro anfitrião do mesmo conjunto não vê, não busca e não reutiliza: se o hóspede voltar por outra unidade, ele consente de novo pelo link e só então a referência é ligada à nova estadia — sem que o novo anfitrião aprenda que já houve estadia anterior.
- **Consentimento do hóspede, separado e revogável**: capturado no link (§3.3) com texto es-CO próprio ("Guardar mis datos para próximas estancias con este anfitrión"), finalidade única (pré-preencher cadastro futuro com este anfitrião), nunca pré-marcado, nunca condição para se hospedar. Sem consentimento, o dado vale só para aquela estadia e segue a retenção do 04b.
- **Expiração**: consentimento e referência expiram em **12 meses após a última estadia** com aquele anfitrião (ou antes, se revogado); expirar apaga a referência reutilizável e mantém só o agregado anonimizado da estadia passada. Revogação pelo link, pelo anfitrião a pedido, ou pelo gestor com registro — efeito imediato para cadastros futuros.
- **Um toque, com confirmação proporcional**: ao cadastrar, o anfitrião busca por nome entre **seus** hóspedes anteriores e vê só máscara ("María G. ···123 · última estancia: nov 2026"). Reutilizar pré-preenche nome/documento **sem exibir o documento** e pede confirmação dos últimos 3 dígitos digitados pelo anfitrião ou confirmação do hóspede pelo link — busca por nome não vira oráculo de documento.
- **Correção propaga com história**: documento corrigido (erro de digitação, documento novo) atualiza a referência com evento; estadias passadas mantêm a máscara que valia na época. Duplicidade detectada pelo índice cego no mesmo escopo funde referências por decisão registrada, nunca por merge silencioso entre anfitriões.

### 3.3 Link seguro para o hóspede completar os próprios dados (sem conta)

O hóspede continua com **0 contas e 0 telas de produto**; o link é uma página pública de finalidade única, não um portal.

- **O que o link faz**: mostra conjunto/unidade/datas e regras da casa (versão), pede os dados que faltam **daquela pessoa** (principal completa acompanhantes; acompanhante com link próprio completa só a si), registra aceite das regras, opt-in de notificações e consentimento de reuso (§3.2) — cada um separado. Não mostra documento de outra pessoa, preço, cartera, vizinhos nem outras estadias.
- **Token**: aleatório de 256 bits, guardado só como hash SHA-256, escopo = 1 estadia + 1 hóspede (ou principal + acompanhantes da estadia), uso limitado (padrão: até completar + 3 reaberturas para corrigir antes do check-in), revogável e reemissível pelo anfitrião (reemitir mata o anterior). URL sem dado pessoal, `noindex`, `Referrer-Policy: no-referrer`, sem encurtador de terceiro.
- **Expiração**: o que vencer primeiro entre **7 dias da emissão** e **check-in + 2 h** (janela curta para corrigir na chegada); estadia criada na véspera gera link válido até essa janela, nunca link eterno. Link vencido mostra página es-CO com caminho ("Pídele un enlace nuevo a tu anfitrión"), sem vazar se a estadia existe para token inválido (resposta genérica + rate-limit por IP/token).
- **Entrega**: pelo canal do anfitrião (share sheet do app: WhatsApp dele, email, SMS) é o padrão. Envio pela plataforma via **Baileys só com opt-in do hóspede** registrado para essa finalidade e número da administradora (D6), com fallback email/in-app do anfitrião; sem opt-in, a plataforma não escreve para o hóspede a partir de telefone digitado pelo anfitrião como se fosse consentimento dele. Template N-REG-01 curto, sem documento, sem código de acesso no mesmo envio do link de dados.
- **Pré-preenchimento mascarado**: nome vindo da importação aparece para confirmar/corrigir; documento nunca vem pré-preenchido em claro — o hóspede digita o dele. Quem já completou vê resumo mascarado e pode corrigir até o check-in (§3.5).
- **Idioma**: es-CO por padrão; seletor visível `Español · English · Português` na primeira tela, escolha guardada na estadia (`guest_locale`) para regras e notificações daquela estadia. Tradução é da interface e das regras versionadas, não tradução automática de texto livre do anfitrião.
- **Sem fricção de conta**: nada de senha, email obrigatório, app para baixar ou captcha por padrão; desafio anti-abuso só sob rate-limit. Funciona em navegador móvel modesto, com conexão ruim (formulário leve, salvamento por campo, retomada pelo mesmo link).

### 3.4 Rascunho e retomada

- **Autosave** a cada campo (debounce 800 ms) no aparelho e, havendo conexão, no servidor como `borrador` com `draft_version`. Fechar o app, trocar de aparelho ou cair a conexão não perde o que foi digitado; retomar abre exatamente no bloco incompleto, com pendências nomeadas.
- **Lista de rascunhos** do anfitrião ("Borradores y pendientes") com unidade, datas, o que falta e idade; rascunho sem toque por **30 dias** expira com aviso prévio ao anfitrião (N-REG-05, opt-in) e expurgo do dado parcial de hóspede — rascunho não é arquivo de documento alheio.
- **Rascunho não bloqueia calendário** nem consome teto de noites; só estadia confirmada conta. Dois rascunhos sobrepostos são permitidos; o conflito aparece ao confirmar o segundo.
- **Descartar** é ação explícita com confirmação e expurgo; rascunho importado descartado não volta na próxima sincronização se a reserva externa continuar existindo — volta como pendência de importação marcada "descartada por el anfitrión", para não ressuscitar nem sumir em silêncio.

### 3.5 Edição até o check-in (e o que muda depois)

| Momento | Anfitrião/gestor pode editar | Efeito automático |
|---|---|---|
| `borrador` | Tudo | Revalidação inline |
| Confirmada, antes do check-in | Datas/horas, hóspedes (adicionar/remover/corrigir), veículo/mascota, canal/código externo | Revalida política/teto/sobreposição/capacidade; se janela mudou, credencial futura é revogada e reemitida; portería e proprietário não anfitrião notificados da mudança material (datas/contagem) |
| Janela de check-in aberta, sem check-in registrado | Idem, com aviso "la portería ya ve esta llegada" | Sincronização prioritária para o cache da portería; link do hóspede segue válido até check-in + 2 h |
| `en_curso` (check-in feito) | Adicionar acompanhante (com identificação completa antes de credencial própria), veículo, contato opt-in, estender check-out (revalida teto/sobreposição; extensão cruzando 30 dias orienta vínculo I1, 04b E05) | Credencial/chave acompanham a nova janela; encurtar check-out para antes de agora é proibido — saída é check-out registrado |
| `completada`/`cancelada`/`no_show` | Nada pelo anfitrião; correção de fato só gestor com motivo e evento auditado | História preservada; correção não reescreve evento de portería |

Toda edição material gera `short_stay_event` com ator e antes/depois resumido (sem documento em claro no evento). Edição concorrente (anfitrião no app × hóspede no link × gestor na web) resolve por versão (§3.7): quem salva com versão velha vê o que mudou e reaplica, nunca sobrescreve em silêncio.

### 3.6 Cadastro em lote (CSV/planilha, várias estadias e unidades)

Para operador com muitas unidades/estadias (gestor delegado, administradora) — sem virar caminho para burlar completude.

- **Modelo oficial es-CO** (CSV UTF-8 e planilha `.xlsx` com as mesmas colunas): `unidad, check_in, check_out, canal, codigo_reserva, huesped_principal, tipo_documento, numero_documento, adultos, menores, vehiculo_placa, mascota, acompanantes` (acompanhantes como lista nome|tipo|número separada por `;`). Modelo com linha de exemplo fictícia e ajuda por coluna; data em formato declarado no modelo (`AAAA-MM-DD HH:mm`, America/Bogota).
- **Pré-visualização obrigatória (dry-run)**: antes de gravar, tela de revisão linha a linha — válida, pendente (o que falta), erro (sobreposição, capacidade, documento inválido, unidade sem autorização/mandato) — com documento mascarado na revisão. Nada grava sem o operador confirmar a prévia.
- **Sucesso parcial é o padrão**: linhas válidas confirmam (se completas) ou viram rascunho pendente; linhas com erro ficam em fila corrigível no app/web, sem reenviar o arquivo inteiro. Opção "todo o nada" para quem preferir atomicidade do lote.
- **Limites e segurança**: até **500 linhas e 50 unidades por lote**, só unidades sob autorização/mandato do operador; arquivo cifrado em repouso, varredura de malware, **expurgo em 24 h** após processar; aviso explícito no upload de que planilha com documentos não deve circular por email/WhatsApp. Reenviar o mesmo arquivo é idempotente por (lote, linha, hash da linha) e por código de reserva — não duplica estadia.
- **Lote não emite credencial em massa**: estadia do lote segue o mesmo gate; QR/PIN nasce por estadia completa, e o envio ao hóspede continua individual pelo anfitrião/link.

### 3.7 App, web e offline com sincronização e conflito

- **Paridade app/web**: mesmo contrato Zod, mesmas pendências, mesmo gate. App é o caminho principal do anfitrião (share sheet do link, notificações, rascunho offline); web é o caminho do lote, da revisão de importações e do gestor. Deep link de notificação abre direto na pendência ("Completar datos de la estancia del 20 dic"), não na home.
- **Offline do anfitrião**: rascunho e edição de estadia futura funcionam offline com fila de mutações idempotentes (`client_mutation_id`); confirmar estadia offline é **confirmação local provisória** marcada como tal até o servidor revalidar teto/sobreposição — a tela nunca promete o que o servidor ainda não aceitou.
- **Offline da portería** (herdado do 03/04c): cache mínimo de 72 h só com estadias `completa_para_acceso` (nome, unidade, janela, últimos 3 dígitos, chaves a entregar, hash de credencial); estadia incompleta aparece só como "llegada pendiente de datos — contactar anfitrión", sem detalhe de hóspede. Check-in/out e entrega de chave offline sincronizam depois, idempotentes.
- **Conflitos, regra por tipo de fato** (nunca last-write-wins cego):

| Conflito | Quem vence | O que o perdedor vê |
|---|---|---|
| Check-in/out registrado na portería × cancelamento/edição remota | **Fato de portería** | Anfitrião/gestor veem evento e ocorrência de divergência para decidir |
| Datas editadas em dois aparelhos | Primeira versão aceita pelo servidor; segunda recebe conflito com diff | Tela de resolução com as duas janelas e revalidação de sobreposição |
| Hóspede completa pelo link × anfitrião edita o mesmo hóspede | Campo a campo: dado do próprio hóspede vence para identidade/contato; anfitrião vence para datas/unidade/canal | Resumo "actualizado por el huésped" no cadastro |
| Importação altera datas × edição manual posterior | Edição manual posterior vence; importação marca divergência | Aviso ao anfitrião para reconciliar com a plataforma |
| Duas confirmações sobrepostas (uma offline) | Primeira confirmada no servidor; segunda volta a pendente | Conflito explicado com a estadia que ocupa as noites |
| Revogação de credencial online × portería offline | Revogação vale na sincronização; janela curta mitiga (risco declarado 04c) | Registro de uso offline pós-revogação vira ocorrência |
| Consentimento de reuso revogado × cadastro em andamento com reuso | Revogação vence para usos futuros; estadia já confirmada mantém o dado daquela estadia | Anfitrião é avisado a pedir o dado de novo na próxima |

### 3.8 Acessibilidade

Meta **WCAG 2.2 AA** nas telas de cadastro e no link do hóspede, testada, não declarada:

- Rótulos es-CO sempre visíveis (nunca só placeholder), instruções antes do campo, erro em texto ligado ao campo (`aria-describedby`) + resumo de erros com foco no primeiro erro; cor nunca é o único sinal de pendência (ícone + texto "Falta: …").
- Alvos de toque ≥ 44 px, contadores de adultos/menores operáveis por teclado e leitor de tela, calendário com alternativa de digitação de data, contraste AA inclusive na barra de completude.
- Leitor de tela anuncia mudança de nível ("Estancia completa para acceso") e pendências; ordem de foco = ordem visual; sem armadilha de foco em modal; `prefers-reduced-motion` respeitado.
- Link do hóspede sem timeout curto de sessão; se houver expiração de página, aviso e retomada sem perder o digitado. Linguagem simples es-CO, frases curtas, sem jargão jurídico na tela do hóspede; números de documento com agrupamento visual opcional sem alterar o valor.
- Acessibilidade da chegada (necessidade voluntária do 04a) é campo opcional separado, visível só a portería/anfitrião, nunca usado para negar estadia nem para completar gate.

---

## 4. Spec delta (sobre o 04c/04d — não duplicar)

### 4.1 Tabelas novas (8) e estendidas (6), RLS regra C

Regra geral herdada: `coproperty_id` obrigatório, `ENABLE + FORCE ROW LEVEL SECURITY`, toda policy **`TO gestiaph_app`** sem exceção, FK composta `(id, coproperty_id)`, grants mínimos, teste de policy por tabela. Segredo (URL iCal, token OAuth, token de link, documento) nunca em claro: cifrado no cofre M16 ou hash, conforme a tabela. Tabelas de evento/consentimento append-only sem `UPDATE`/`DELETE` para `gestiaph_app`.

**Novas (8):**

| # | Tabela | Conteúdo essencial |
|---|---|---|
| 1 | `short_stay_import_source` | Fonte de importação por unidade/anfitrião: `kind` (`api_airbnb/api_booking/ical/manual_lote`), `unit_id`, `host_bond_id`, `external_listing_ref` (hash), segredo cifrado ref M16 (URL iCal/OAuth), `status` (`activa/pausada/error/revocada`), `last_sync_at`, `last_error_code`, consentimento do anfitrião (quem/quando) |
| 2 | `short_stay_import_item` | Item importado: `source_id`, `external_uid_hash`, `external_code_hash`, janela externa, `short_stay_id` mapeada, `state` (`nueva/actualizada/cancelada_externa/conflicto/descartada`), `payload_min_hash`, `seen_at` — sem descrição livre nem identidade raspada |
| 3 | `guest_completion_link` | Link do hóspede: `short_stay_id`, `short_stay_guest_id` (nulo = principal + acompanhantes), `token_hash` único, `scope` (`principal/acompanante`), `locale`, `expires_at`, `max_uses/uses_count`, `status` (`activo/completado/revocado/vencido`), `created_by`, `completed_at` |
| 4 | `guest_identity_ref` | Referência cifrada reutilizável: `host_bond_id` (escopo), `document_type`, `document_blind_index` (HMAC), `vault_ref` M16 (documento + nome cifrados), `masked_name`, `document_last3`, `consent_id`, `expires_at`, `status` (`activa/revocada/vencida`) |
| 5 | `guest_reuse_consent` | Append-only: `guest_identity_ref_id`, finalidade, texto/versão do consentimento, canal de captura (`enlace_huesped`), `granted_at/revoked_at`, ator da revogação |
| 6 | `stay_bulk_import` | Lote: `created_by`, mandato/escopo, `file_ref` cifrado (expurgo 24 h), `mode` (`parcial/todo_o_nada`), contadores (filas/válidas/pendentes/errores), `status` |
| 7 | `stay_bulk_import_row` | Linha do lote: `bulk_import_id`, `row_number`, `row_hash`, dados mapeados mínimos (documento só hash + máscara até confirmar), `short_stay_id` resultante, `state`, erros tipados por campo |
| 8 | `stay_registration_session` | Telemetria de tempo sem dado pessoal: `host_bond_id`, `source_kind` (`manual/importacion/reuso/lote/enlace`), `started_at`, `essential_completed_at`, `access_complete_at`, `steps_count`, `device_class`, `outcome` — base da medição <2 min (§6.1) |

**Estendidas (6):**

| Tabela (origem) | Delta |
|---|---|
| `short_stay` (04c) | + `completeness_status` (`borrador/esencial_completa/completa_para_acceso`), `essential_completed_at`, `access_complete_at`, `source_kind`, `import_item_id`, `draft_version`, `guest_locale`, `rules_version_accepted` + `rules_accepted_at/by_kind` |
| `short_stay_guest` (04c) | + `identity_ref_id`, `data_source` (`anfitrion/enlace_huesped/importacion/reuso/lote`), `document_status` (`pendiente/declarado/conferido_porteria`), `is_adult` derivado/responsável já existente, `completed_at` |
| `occupancy_policy` (03/04c) | + campos de cadastro na versão: `required_guest_fields` (dentro do teto dos 14 campos), `completion_link_ttl_hours` (teto 7 dias), `guest_reuse_enabled`, `bulk_import_enabled`, horários padrão de check-in/out para defaults |
| `access_credential` (03/04c) | + `completeness_snapshot_hash` (prova do nível no ato da emissão); emissão condicionada ao gate (§4.2) |
| `key_loan` (04d) | + `completeness_snapshot_hash`; empréstimo a hóspede condicionado ao mesmo gate |
| `stay_notification` (04c) | + templates N-REG-01..06 (§4.5) no catálogo; transporte continua M74/Baileys opt-in |

Reuso sem alteração: `unit_short_stay_authorization`, `short_stay_event` (novos `kind`: `borrador_guardado/esencial_completa/completa_para_acceso/enlace_enviado/enlace_completado/importada/conflicto_sincronizacion`), `occupancy_bond` I7/I8, M74, M16, M34.

### 4.2 Invariantes de banco (28) — gate, sobreposição, capacidade e o resto

1. **Gate de credencial**: `INSERT` em `access_credential` de hóspede exige `short_stay.completeness_status = completa_para_acceso` no ato (trigger/função transacional); tentativa com estadia incompleta falha no banco, não só na API.
2. **Gate de chave**: `key_loan` para hóspede/estadia exige o mesmo nível; chave de limpeza/manutenção segue janela própria do 04d e não depende do cadastro do hóspede.
3. **Completude é derivada e verificável**: transição para `completa_para_acceso` só por função que confere principal + todos os adultos identificados + menor com responsável + aceite de regras + placa se veículo; nenhum `UPDATE` direto de status por grant da aplicação.
4. **Exatamente 1 principal** por estadia (unique parcial) e principal sempre adulto identificado antes de `esencial_completa`.
5. **Capacidade**: adultos + menores declarados = linhas de hóspede contáveis (menor como contagem com responsável) e ≤ menor entre política e autorização da unidade (04c inv. 5); acompanhante adicionado depois revalida antes de credencial própria.
6. **Sobreposição**: `EXCLUDE USING gist` do 04c vale para estadia confirmada em diante; rascunho/importação pendente não bloqueia, mas confirmar sobreposta falha com erro tipado `stay_overlap`.
7. **Duração** <30 dias e tetos de noites do 04c valem igual para manual, importação, lote e edição — nenhuma via de entrada pula validação.
8. **Documento único por estadia**: mesmo índice cego de documento não se repete em dois adultos da mesma estadia (erro de digitação provável), salvo decisão fundamentada do gestor registrada.
9. **Menor sem documento próprio** e sem credencial própria; menor exige `responsible_guest_id` adulto da mesma estadia.
10. **Link**: `token_hash` único; link vencido/revogado/completado não aceita escrita; escopo do link não alcança outra estadia/hóspede (checagem transacional, resposta genérica).
11. **Link não cria conta nem sessão de produto**: escrita pelo link só toca os campos do escopo, com ator `enlace_huesped` no evento.
12. **Reuso escopado**: `guest_identity_ref` só é ligável a estadia do mesmo `coproperty_id` e `host_bond_id` com consentimento ativo e não expirado; policy de leitura do anfitrião é por escopo, não por tenant inteiro.
13. **Índice cego único** por (tenant, anfitrião, tipo, índice) entre referências ativas; documento completo nunca em coluna comum, log, evento ou cache.
14. **Consentimento revogado/expirado** bloqueia novo reuso na mesma transação da revogação; estadia já confirmada não é apagada retroativamente.
15. **Importação deduplicada**: unique (fonte, `external_uid_hash`); reimportação atualiza item/estadia, nunca duplica.
16. **Fonte revogada** não sincroniza e seu segredo é expurgado; item importado sem unidade mapeada não cria estadia.
17. **Importação nunca confirma nem emite**: item importado cria no máximo `borrador`; transição a confirmada exige ação/validação do anfitrião e completude essencial.
18. **Lote idempotente**: unique (lote, `row_hash`) e deduplicação por código de reserva; linha com erro não grava estadia parcial sem estado pendente nomeado.
19. **Lote escopado**: linha só grava em unidade sob autorização/mandato do operador; arquivo do lote expurga em 24 h (job auditado).
20. **Rascunho expira**: `borrador` sem toque há 30 dias expurga dado parcial de hóspede; estadia confirmada nunca expira por essa regra.
21. **Versão otimista**: edição de estadia exige `draft_version`/versão esperada; escrita com versão velha falha com conflito tipado, sem sobrescrita.
22. **Mutação offline idempotente**: `client_mutation_id` único por ator; reenvio do lote offline não duplica estadia, evento nem notificação.
23. **Fato de portería vence**: check-in/out registrado não é revertido por edição/importação/cancelamento remoto; divergência vira ocorrência/evento.
24. **Edição pós-check-in restrita**: após `en_curso`, datas de início e identidade do principal são imutáveis pelo anfitrião; extensão de check-out revalida teto/sobreposição/duração.
25. **Cache offline mínimo**: projeção da portería só inclui estadia `completa_para_acceso` (detalhe) ou pendência sem identidade; documento completo e índice cego nunca descem ao aparelho.
26. **Notificação de link só com opt-in** quando enviada pela plataforma (Baileys D6); sem opt-in, estado `suprimida_sin_optin` registrado e entrega fica com o anfitrião.
27. **Telemetria sem pessoa**: `stay_registration_session` não guarda nome, documento, telefone nem texto livre; agregação é por fonte/dispositivo/período.
28. **RLS regra C em tudo**: tabela nova sem policy `TO gestiaph_app` falha no teste de regra C; leitura de residente/anfitrião exige escopo de unidade/mandato, hóspede pelo link não tem GUC nem sessão.

### 4.3 Contratos Zod (26) — `packages/contracts/src/ocupacion-registro.ts`

Reusa contratos do 04c (`ShortStayCreate/Update/Detail`, hóspede, credencial) e erros tipados; novos erros: `stay_incomplete_for_access`, `guest_document_missing`, `completion_link_expired/revoked`, `reuse_consent_missing/expired`, `import_source_error`, `import_conflict`, `bulk_row_invalid`, `draft_version_conflict`, `offline_mutation_conflict`.

1. `CompletenessStatus` · 2. `CompletenessReport` (o que falta, por campo/pessoa, es-CO) · 3. `EssentialStayCreate` (9 campos do §1.1) · 4. `StayDraftSave` · 5. `StayDraftListItem` · 6. `ImportSourceConnect` (iCal/API) · 7. `ImportSourceDetail` (sem segredo) · 8. `ImportSyncResult` · 9. `ImportReviewItem` · 10. `ImportReviewComplete` · 11. `GuestReuseSearch` · 12. `GuestReuseCandidate` (máscara) · 13. `GuestReuseApply` · 14. `ReuseConsentGrant/Revoke` · 15. `CompletionLinkCreate` · 16. `CompletionLinkPublicView` (sem dado de terceiro) · 17. `CompletionLinkSubmit` · 18. `GuestSelfData` · 19. `BulkImportUpload` · 20. `BulkImportPreview` · 21. `BulkImportRowResult` · 22. `StayEditWindow` (o que pode editar agora) · 23. `OfflineMutationBatch` · 24. `SyncConflict` · 25. `RegistrationTimingEvent` · 26. `RegistrationTimingReport` (p50/p95 por fonte).

### 4.4 Rotas (30)

Base `/v1/coproperties/:copropertyId/ocupacion/corta` (04c §5), exceto link público. Escopo `P-REG-*` + RLS.

| # | Rota | Quem |
|---|---|---|
| 1 | `POST /estadias/esencial` (cadastro <2 min, 1 chamada) · 2 `GET /estadias/:id/completitud` | Anfitrião/gestor da unidade |
| 3 | `PUT /estadias/:id/borrador` (autosave versionado) · 4 `GET /borradores` · 5 `DELETE /borradores/:id` | Anfitrião/gestor |
| 6 | `POST /importaciones/fuentes` · 7 `GET /importaciones/fuentes` · 8 `DELETE /importaciones/fuentes/:id` (revogar + expurgar segredo) | Anfitrião/gestor |
| 9 | `POST /importaciones/fuentes/:id/sincronizar` · 10 `GET /importaciones/pendientes` · 11 `POST /importaciones/pendientes/:itemId/completar` | Anfitrião/gestor |
| 12 | `GET /huespedes/frecuentes?buscar=` (máscara, escopo do anfitrião) · 13 `POST /estadias/:id/huespedes/reutilizar` | Anfitrião |
| 14 | `POST /huespedes/frecuentes/:refId/revocar-consentimiento` | Anfitrião a pedido / gestor |
| 15 | `POST /estadias/:id/enlace-huesped` (criar/reemitir) · 16 `DELETE /estadias/:id/enlace-huesped/:linkId` | Anfitrião/gestor |
| 17 | `GET /publico/enlace/:token` · 18 `POST /publico/enlace/:token/datos` · 19 `POST /publico/enlace/:token/consentimientos` | Hóspede sem conta (rate-limit, resposta genérica) |
| 20 | `POST /lote` (upload + dry-run) · 21 `GET /lote/:id/previa` · 22 `POST /lote/:id/confirmar` · 23 `GET /lote/:id/filas` | Operador com mandato |
| 24 | `GET /plantilla-lote.csv` | Anfitrião/gestor |
| 25 | `PATCH /estadias/:id` (edição até check-in, versão obrigatória) — estende rota 11 do 04c | Anfitrião/gestor |
| 26 | `POST /sincronizar-mutaciones` (fila offline do anfitrião, idempotente) | Anfitrião |
| 27 | `GET /pendientes` (fila única: rascunhos, importações, incompletas, conflitos) | Anfitrião/gestor/administradora no escopo |
| 28 | `POST /estadias/:id/duplicar` | Anfitrião |
| 29 | `GET /metricas/tiempo-registro` (agregado p50/p95, sem pessoa) | Gestor/administradora/plataforma agregada |
| 30 | `POST /telemetria/registro` (evento de sessão de cadastro) | App/web do anfitrião |

Credencial e chave continuam nas rotas do 04c/04d — o delta só adiciona o gate que elas passam a respeitar.

### 4.5 Templates de notificação novos (6, es-CO; transporte M74/Baileys opt-in)

| Código | Gatilho | Destinatário | Texto base es-CO |
|---|---|---|---|
| N-REG-01 | Link de dados criado (só com opt-in do hóspede; senão o anfitrião compartilha) | Hóspede | "Hola {nombre}: completa tus datos para tu estancia en {conjunto} ({unidad}) aquí: {enlace}. Vence el {fecha}. No necesitas crear cuenta." |
| N-REG-02 | Estadia incompleta a 48 h / 12 h do check-in | Anfitrião | "Tu estancia en {unidad} aún no está completa para el acceso. Falta: {faltantes}. Complétala o envía el enlace a tu huésped." |
| N-REG-03 | Hóspede completou pelo link / estadia completa para acesso | Anfitrião | "Datos completos: la estancia en {unidad} ya puede generar el acceso de tu huésped." |
| N-REG-04 | Importação trouxe reserva nova/alterada/cancelada ou erro de fonte | Anfitrião | "Importación {fuente}: {resumen}. Revisa y completa los datos en la app." |
| N-REG-05 | Rascunho vencendo (30 dias) | Anfitrião (opt-in) | "Tienes un borrador de estancia en {unidad} que vencerá el {fecha}. Retómalo o descártalo." |
| N-REG-06 | Conflito de sincronização/sobreposição a resolver | Anfitrião/gestor | "Hay un conflicto en la estancia de {unidad} ({fechas}): {motivo}. Elige cuál vale desde la app." |

Nenhum template carrega documento, código de acesso junto do link de dados, preço ou nome de vizinho. Cobrança continua fora daqui e sob Ley 2300 (04c §7.2).

### 4.6 Telas por contexto (11 novas/estendidas; hóspede só link)

| Contexto | Telas |
|---|---|
| Proprietário/arrendatario/gestor anfitrião — app+web (5) | T-REG-RES-01 nova estadia essencial (1 tela, 3 blocos, barra de completude) · T-REG-RES-02 pendências e rascunhos (fila única) · T-REG-RES-03 fontes de importação e revisão do importado · T-REG-RES-04 hóspedes frequentes (máscara, consentimento, revogar) · T-REG-RES-05 lote CSV/planilha (modelo, prévia, erros por linha) |
| Gestor / administrador da PH (2) | T-REG-CON-01 fila de incompletas/conflitos/importações com erro · T-REG-CON-02 métricas de tempo e completude do conjunto (agregado) |
| Portería (1 estendida) | T-REG-POR-01 chegadas de hoje com estado de completude (completa = credencial/chave; pendente = contato do anfitrião, sem detalhe) |
| Administradora multi-conjunto (1) | T-REG-ADM-01 pendências e lotes por conjunto (só link ativo/mandato) |
| Consejo (0 novas) | Agregado de completude entra na tela de política do 04c; sem nome de hóspede |
| **Hóspede (1 página pública, 0 contas)** | T-REG-HUE-01 link de dados: regras, próprios dados, acompanhantes (se principal), consentimentos separados, idioma es/en/pt |

---

## 5. Seed es-CO (16 cenários, "Conjunto Mirador del Parque", sobre o seed do 04c)

1. Cadastro essencial manual completo em 1 tela (principal + 1 acompanhante identificado, sem veículo) → `completa_para_acceso`, QR emitido. 2. Essencial com acompanhante adulto pendente → confirmada, **sem QR** até completar; pendência nomeada. 3. Importação iCal Airbnb: datas sem identidade → rascunho pendente, revisão "completar 3 datos". 4. Importação API (fixture de parceria) com nome do principal, sem documento → pendente de documento de todos. 5. Reserva importada cancelada na fonte → estadia cancelada por evento, credencial revogada. 6. Sobreposição importada × direta → conflito para humano. 7. Hóspede recorrente com consentimento ativo → reuso em 1 toque, documento nunca exibido. 8. Consentimento de reuso revogado/expirado → reuso bloqueado, pede dado de novo. 9. Link do hóspede completado em inglês (`guest_locale=en`), com opt-in e consentimento de reuso separados. 10. Link vencido/revogado/token inválido → resposta genérica, sem vazar estadia. 11. Rascunho retomado em outro aparelho; rascunho de 30 dias expirando com aviso. 12. Edição de datas antes do check-in com reemissão de credencial; edição proibida após check-in. 13. Lote CSV de 20 linhas/3 unidades: 16 válidas, 2 pendentes, 2 erros (sobreposição e capacidade), sucesso parcial. 14. Offline do anfitrião: rascunho + confirmação provisória sincronizando; conflito de datas com diff. 15. Portería offline com estadia completa (check-in + chave) e estadia pendente sem detalhe. 16. Sessões de cadastro cronometradas do seed (§6.1): manual, importação, reuso e link com tempos dentro da meta.

## 6. Testes (64) e medição do <2 min

**Matriz, gate e completude (18):** REG-T01 anfitrião cadastra só na sua unidade/mandato · T02 proprietário não anfitrião não vê documento · T03 gestor delegado fora do mandato negado · T04 hóspede pelo link só toca o próprio escopo · T05 gestor resolve conflito com registro · T06 portería vê mínimo e pendência sem identidade · T07 administradora sem link negada · T08 consejo só agregado · T09 limpeza sem nome/documento · T10 telemetria sem dado pessoal. *(matriz §2)* — mais: T11 credencial com estadia incompleta falha **no banco** · T12 chave a hóspede incompleto falha no banco · T13 acompanhante sem documento bloqueia QR mas não a confirmação essencial · T14 menor sem responsável bloqueia completude; menor com responsável completa sem documento próprio · T15 capacidade/sobreposição/teto valem em manual, importação e lote · T16 documento repetido na mesma estadia sinaliza erro · T17 completar o último dado emite QR/PIN e libera chave · T18 edição pós-check-in restrita; extensão revalida.

**Importação (10):** T19 iCal cria rascunho sem identidade e sem credencial · T20 API fixture traz nome sem documento e fica pendente · T21 reimportar não duplica; alteração de datas gera evento e reemite credencial · T22 cancelamento externo revoga credencial; com check-in feito vira conflito · T23 fonte revogada para de sincronizar e expurga segredo · T24 URL iCal morta mostra erro e última sincronização · T25 anúncio sem mapeamento vai à fila, não a unidade chutada · T26 descrição de evento iCal não é persistida nem vira identidade · T27 nenhuma tela/rota pede senha de plataforma (teste de copy/contrato) · T28 sobreposição importada × direta pendente para humano.

**Reuso e privacidade (8):** T29 reuso só mesmo tenant+anfitrião com consentimento ativo · T30 outro anfitrião não busca nem descobre estadia anterior · T31 documento completo ausente de tela, API, log, cache e CSV de revisão · T32 revogar consentimento bloqueia reuso futuro na hora · T33 expiração 12 meses apaga referência e mantém agregado · T34 confirmação de últimos 3 dígitos exigida no reuso · T35 índice cego casa duplicidade sem ler documento · T36 cross-tenant invisível (RLS) e policy sem `TO gestiaph_app` falha.

**Link do hóspede (8):** T37 link completa dados sem conta e registra aceite/opt-in/reuso separados · T38 token vencido/revogado/reemitido não escreve e não vaza existência · T39 escopo do link não alcança outra estadia/pessoa (IDOR) · T40 rate-limit e resposta genérica sob enumeração · T41 idioma es/en/pt persiste na estadia · T42 envio pela plataforma só com opt-in (Baileys); sem opt-in, suprimida registrada · T43 link não mostra documento de terceiro nem código de acesso · T44 correção pelo link até check-in + 2 h, depois só via anfitrião/gestor.

**Rascunho, lote e offline (10):** T45 autosave e retomada cross-device sem perda · T46 rascunho 30 dias expira com aviso e expurgo · T47 lote dry-run não grava; prévia mascara documento · T48 lote sucesso parcial com erro por linha corrigível · T49 lote reenviado idempotente; arquivo expurga em 24 h · T50 lote fora do mandato negado por linha · T51 mutação offline reenviada não duplica · T52 conflito de datas mostra diff e não sobrescreve · T53 fato de portería vence cancelamento remoto · T54 cache offline só completa/mínimo, sem documento.

**Acessibilidade e tempo (10):** T55 fluxo essencial só com teclado, foco visível e ordem lógica · T56 leitor de tela anuncia pendências e completude · T57 contraste AA e alvo ≥44 px nas telas de cadastro/link · T58 erro ligado ao campo + resumo com foco · T59 link do hóspede em conexão lenta e aparelho modesto completa sem timeout · T60 **tempo manual essencial p95 < 120 s** no E2E do seed · T61 tempo revisão de importação p95 < 60 s · T62 tempo reuso p95 < 90 s · T63 tempo link do hóspede p95 < 180 s (meta própria, fora do <2 min do anfitrião) · T64 regressão de tempo: PR que estoure p95 do seed falha no CI de performance.

### 6.1 Como medir o <2 min (definição fechada)

- **Relógio**: `t0` = primeiro toque/clique em "Nueva estancia" (manual), abertura da revisão (importação), seleção do hóspede frequente (reuso) ou abertura do link (hóspede); `t1` = confirmação do servidor de `esencial_completa` (anfitrião) ou submissão aceita (link). Fora do relógio: login, cadastro de autorização/RNT, espera de sincronização iCal, espera do hóspede completar pelo link, e tempo com app em segundo plano >30 s (sessão marcada como interrompida e excluída do p95, contada à parte).
- **No seed/E2E**: scripts cronometrados sobre os cenários 1/3/7/9 do seed, em aparelho de referência modesto (perfil Android intermediário, rede 4G limitada no harness), com digitação simulada em ritmo humano declarado no script (não colar instantâneo): metas **manual p50 ≤ 75 s e p95 < 120 s; importação p50 ≤ 30 s e p95 < 60 s; reuso p50 ≤ 45 s e p95 < 90 s**. Resultado publicado no relatório do PR; estouro reprova como defeito.
- **No piloto real**: `stay_registration_session` agrega p50/p95 por fonte/dispositivo/semana, sem dado pessoal; meta de aceite do piloto = p95 manual < 120 s em ≥30 cadastros reais de anfitriões distintos, com leitura qualitativa das sessões interrompidas. Número é de produto, não de vigilância de proprietário: nenhum ranking individual de anfitrião por velocidade.

---

## 7. Épicos E-REG, estimativa e corte vendável

Estimativa em **sem-equipe** (semana de time completo da disciplina dona, com testes/seed/docs), **incremental sobre E-AIR-02/03** do 04c (estadia/hóspede/credencial e check-in/notificações) — o cadastro básico já está estimado lá; aqui entra só a camada de simplicidade e o gate. Não somar E-REG integral ao total do 04c sem deduplicar o cadastro básico de E-AIR-02.

| Épico | Conteúdo | Dono C | Sem-equipe |
|---|---|---|---|
| E-REG-01 Essencial 1 tela + rascunho + gate de completude | Níveis §1.2, invariantes 1–9, telas RES-01/02, telemetria de tempo | Architect (+DB) | 1,5 |
| E-REG-02 Link seguro do hóspede | Token/escopo/expiração, T-REG-HUE-01, idiomas, N-REG-01..03, Baileys opt-in | Integrations/API (+Security via FDE) | 1,0 |
| E-REG-03 Importação iCal/manual + revisão (API oficial = expansão condicionada a parceria) | Fontes/itens, dedupe, conflito, T-REG-RES-03 | Integrations/API | 1,5 |
| E-REG-04 Reuso de hóspede recorrente cifrado | Referência/consentimento/expiração, T-REG-RES-04 | Database (+Architect) | 1,0 |
| E-REG-05 Lote CSV/planilha multi-unidade | Modelo, dry-run, sucesso parcial, expurgo, T-REG-RES-05 | Design Patterns | 1,0 |
| E-REG-06 Offline do anfitrião, conflitos, acessibilidade e endurecimento | Fila de mutações, diff, WCAG 2.2 AA, testes de tempo no CI | Architect (+FDE) | 1,0 |
| **Total delta** | | | **7,0** |

**Corte vendável do delta = 3,5 sem-equipe**: E-REG-01 + E-REG-02 + metade de E-REG-03 (iCal + manual assistida, sem API oficial). É a promessa do Julio operável: proprietário cadastra todos em <2 min o essencial, hóspede completa o resto pelo link sem conta, e QR/PIN/chave só nascem de cadastro completo. Reuso, lote e offline avançado entram logo depois sem mudar contrato nem gate.

## 8. Migration em fatias na fila viva (sem slot prometido)

Cada fatia é um turno da fila viva; snapshot regenerado a partir da segunda; migration fora do journal até seu turno; feature flag por copropiedad desligada por padrão, ligada junto da política de curta do 04c.

1. **F-REG-1** Campos de completude em `short_stay`/`short_stay_guest` + função de completude + gate em `access_credential`/`key_loan` + RLS regra C. Depende de F-AIR-2 (estadia/hóspede) e F-AIR-4 (chaves) do 04c.
2. **F-REG-2** `guest_completion_link` + templates N-REG-01..03. Depende de F-REG-1 e M74 para envio com opt-in (sem M74, share pelo anfitrião).
3. **F-REG-3** `short_stay_import_source` + `short_stay_import_item` (iCal/manual; API oficial quando houver parceria). Depende de F-REG-1.
4. **F-REG-4** `guest_identity_ref` + `guest_reuse_consent` (cofre M16 + índice cego). Depende de F-REG-2 (consentimento nasce no link).
5. **F-REG-5** `stay_bulk_import` + `stay_bulk_import_row` + `stay_registration_session` + campos de política de cadastro. Depende de F-REG-1; telemetria pode antecipar para medir o piloto desde F-REG-1.

Backfill: nenhum dado de hóspede inventado; estadia existente do 04c nasce com completude calculada pela função (incompleta fica pendente nomeada, credencial já emitida não é revogada retroativamente por migration — divergência vira fila do gestor).

**Gate jurídico (herdado, sem pergunta nova):** campos obrigatórios por adulto, registro de menor, TRA/SIRE e retenção seguem as perguntas Q2/Q11/Q12 do 04c §12.2; se a resposta exigir campo a mais, ele entra na tabela de 14 campos do 04b e no nível `completa_para_acceso` — o orçamento de <2 min é remediado por link/reuso/importação, não por afrouxar o gate.

---

## Números crus

| Item | Número |
|---|---|
| Campos digitados no cadastro essencial manual | 9 (1 tela · 3 blocos) |
| Tempo essencial orçado / meta | 75 s típico · p50 ≤ 75 s · **p95 < 120 s** |
| Níveis de completude | 3 (`borrador` · `esencial_completa` · `completa_para_acceso`) |
| Vias de importação | 3 (API oficial condicionada · iCal · manual/lote) · scraping 0 |
| Tabelas novas / estendidas (delta sobre 04c) | 8 novas · 6 estendidas |
| Invariantes de banco | 28 (gate QR/PIN/chave = invariantes 1–3) |
| Contratos Zod | 26 |
| Rotas | 30 (3 públicas do link, hóspede 0 contas) |
| Telas por contexto | 11 (anfitrião 5 · gestor 2 · portería 1 · administradora 1 · consejo 0 novas · hóspede 1 link) |
| Templates de notificação novos es-CO | 6 (N-REG-01..06, Baileys só com opt-in) |
| Cenários de seed es-CO | 16 |
| Testes | 64 (incl. 5 de tempo/acessibilidade cronometrada) |
| Épicos E-REG | 6 · 7,0 sem-equipe incremental sobre E-AIR-02/03 |
| Corte vendável do delta | 3,5 sem-equipe (essencial + link + iCal/manual) |
| Fatias de migration | 5, na fila viva, sem slot prometido |
| Contas para hóspede / sanções automáticas / documento em claro | 0 / 0 / 0 |

*Fim da entrega 05c. Nenhum outro arquivo foi alterado.*
