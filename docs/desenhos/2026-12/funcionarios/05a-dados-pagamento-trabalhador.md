# GestiaPH — Funcionários e diaristas dos residentes · 05a Dados de pagamento do trabalhador (M72)

**Time:** System Designer C + FDE C (assinando) · **Coordenação:** Lume (centro) · **Data:** 2026-12-12
**Base obrigatória lida:** relatório-mestre `gestiaph-funcionarios-diaristas-relatorio.md` e a versão anterior deste anexo (configuração por condomínio + modo desabilitado), da qual se aproveita todo o conteúdo válido sobre perfil de recebimento, QR validado, ratificação, anti-fraude, mascaramento, pagamento externo + comprovante + ack, matriz, exceções e textos es-CO. Desenho/documentação pronto para desenvolvimento, **não implementação**. Produto es-CO, conversa pt-BR, código/identificadores em inglês. Migration em fatia na fila viva, **sem slot prometido**.

## 0. Decisão revista — regra da plataforma

**Decisão do Julio (2026-12-12 15:04 -05), que revê a decisão de 15:01 do mesmo dia:**

> **Não vamos ter a opção de pagar serviços de terceiros pelo app.** Fica só o campo para o trabalhador informar os dados de pagamento (Nequi, Daviplata, Bre-B, conta, QR, espécie); o residente paga fora do app, registra o comprovante e o trabalhador confirma.

**Alcance da regra:**

1. **Pagamento a terceiro nunca pelo app.** Vale para todo serviço de terceiro contratado pelo residente no âmbito do M72 (diarista, funcionário da unidade, agência/empresa recebedora do vínculo): a plataforma não orquestra a intenção, não inicia a transferência, não integra trilho Bre-B/PSP para esse fim, não custodia, não retém, não compensa e não cobra percentual sobre a diária.
2. **Não há modo nem configuração.** Não existe modo habilitado, modo desabilitado nem "ambos"; não existe configuração por condomínio, por unidade ou por vínculo, nem governança de troca de modo (proposta, aprovação em consejo/assembleia, ata, vigência, carência). O comportamento é único para todos os tenants, definido pelo produto — nenhum condomínio pode ligar o que a regra desliga, e nenhum precisa desligar nada.
3. **A cuota do condomínio pelo app é fluxo distinto e não é afetada.** Pagar a cuota/administração da copropiedad pelo app (dinheiro do residente para o condomínio, via os módulos financeiros próprios) continua como desenhado nos seus módulos. A regra trata só do pagamento do residente ao trabalhador/terceiro do vínculo M72; confundir os dois fluxos — por exemplo, lançar a diária no estado de cuenta da unidade — continua proibido (§1).

**O que a regra torna impossível no produto (recusa estrutural, não aviso):** não existe campo, tabela, rota, tela, contrato, evento ou integração para (a) pagar trabalhador/agência pelo app, em qualquer tenant, plano ou piloto; (b) configurar essa possibilidade por condomínio/unidade/vínculo; (c) intenção de pagamento a terceiro, trilho Bre-B/PSP para diária, saldo/custódia/retenção/comissão sobre diária; (d) pré-preencher valor ou abrir o Nequi/banco do residente a partir do app para pagar o trabalhador — isso já seria orquestração; (e) gerar QR de cobrança da plataforma para a diária. Quem quiser reabrir o tema precisa de decisão nova do Julio que revogue esta regra; não há flag escondida para ligar.

**Fronteiras invioláveis (valem em cada linha):** condomínio nunca empregador/coempregador; plataforma nunca custodia dinheiro do vínculo (sem saldo, sem retenção, sem compensação, sem % sobre diária); dado laboral/financeiro é **classe B**, visível só ao par residente empregador ↔ trabalhador (administração, consejo, portería, vizinho: **0 linhas**, nem mascarado, nem sessão de suporte); sem score/lista negra; **0 sanções automáticas**; RLS regra C `TO gestiaph_app` + `FORCE RLS` desde a primeira linha.

## 1. Números crus

```
Dados de pagamento do trabalhador (05a)   ████████████████████  6 formas · 10 exceções · matriz 11 partes
Código hoje                                ░░░░░░░░░░░░░░░░░░░░  0% (M72 inteiro é spec)
```

| Item | Este anexo |
|---|---|
| Formas de recebimento | **6** (Nequi · Daviplata · chave Bre-B · conta bancária · QR de recebimento · efectivo, §2.2) |
| Partes na matriz vê/decide/paga/contesta | **11** (§4) |
| Exceções com dono humano | **10** (X-P01..X-P10, §5) |
| Invariantes testáveis | **8** (P-INV-01..08, §6.1) |
| Tabelas | **3 novas + 2 estendidas** (§6.2), RLS regra C — sem tabela de configuração, sem tabela de intenção |
| Contratos Zod / rotas | **7 / 8** (§6.3) — sem contratos/rotas de configuração |
| Telas | **0 novas** + 3 seções em telas existentes (§6.4) |
| Eventos M73 | **5**, sem conteúdo classe B (§6.5) |
| Testes nomeados | **18** (`FUN3-T01..T18`, §6.6) |
| Estimativa | **1,5 sem-equipe** (perfil/QR/anti-fraude/pagamento externo+ack), épico E-FUN-08; embarcável junto do E-FUN-03 (pagamento+ack da base), **sem depender de trilho algum** |

Redução frente à versão anterior deste anexo (configuração + modo desabilitado, 2,0 sem-equipe): saem os 3 modos, a configuração por condomínio e sua governança (0,5 sem-equipe, 1 tabela, 3 contratos, 4 rotas, 1 tela, 1 evento, 2 exceções e os testes de troca de modo). Nada do caminho do par se perde: o que o residente e o trabalhador fazem é exatamente o que já estava desenhado para o antigo modo desabilitado — agora como único caminho.

**Tese em 3 frases.** (1) A plataforma guarda e exibe ao residente empregador os dados de pagamento que o **trabalhador** informa, e nada além disso: quem paga é o residente, fora do app, direto ao trabalhador; quem confirma o recebimento é o trabalhador. (2) O campo de dados é do trabalhador (ele informa, ele ratifica, ele troca), classe B do par, com QR decodificado e conferido contra o dado digitado e troca de destino tratada como evento anti-fraude de primeira classe — porque é exatamente aí que o golpe mora. (3) Sem modo para trocar, nada precisa de governança coletiva: administração e consejo não decidem, não aprovam e não veem nada deste fluxo — a ausência deles é o desenho, não uma lacuna.

**O que este fluxo nunca pode fazer** (invariantes testáveis em §6.1): condicionar acesso, credencial, PIN ou entrada na portería; virar cobrança, taxa, comissão ou linha no estado de cuenta da unidade; reter percentual da diária para condomínio/plataforma; exigir comprovante de pagamento para o trabalhador entrar; obrigar trabalhador a abrir Nequi/conta/chave Bre-B; obrigar residente a pagar por um canal específico; bloquear espécie; gerar mora, multa, sanção ou marca no trabalhador/residente; expor dado de pagamento, valor ou canal a administração/consejo/portería/vizinho; aparecer em agregado nominal; ser critério de avaliação de ninguém. Qualquer um desses efeitos **não tem campo, rota nem tela** — a recusa é estrutural.

## 2. Campo de dados de pagamento do trabalhador

O objeto é o **perfil de recebimento** do trabalhador: conjunto de formas de recebimento que ele declara, versionado, classe B do par.

### 2.1 Quem informa, quem ratifica, quem confirma

- **Quem informa é o trabalhador**, pelo link sem conta (mesmo padrão do 02 §1.7: token de finalidade única `payment_details`, hash no banco, expiração, rate-limit, página pública mínima) ou com conta opcional se ele tiver. O residente envia/renova o link; enviar link não dá ao residente leitura do que o trabalhador digitar além do que o vínculo já lhe mostra (§2.4).
- **Residente não digita pelo trabalhador como dado ativo.** Se o trabalhador não tem smartphone ou pede ajuda, o residente pode digitar em modo assistido, mas o dado nasce `declared_by_employer_pending_ratification`: **não é exibido para cópia/pagamento** até o trabalhador ratificar pelo link ou presencialmente com o PIN próprio dele em tela que só mostra "confirmar dados de pagamento" — a portería nunca vê o destino digitado para "conferir". Sem ratificação em 7 dias, o rascunho expira e é apagado, com aviso ao residente. Ratificação é do trabalhador, sempre; residente não ratifica o que ele mesmo digitou.
- **Agência/empresa recebedora**: quem informa é o representante da empresa (conta da empresa, NIT como titular), no vínculo regime `empresa`. A pessoa nomeada que entra pela portería **não** é a recebedora e não informa dado pessoal de pagamento nesse vínculo — misturar os dois é o erro que o desenho impede estruturalmente (perfil do vínculo `empresa` só aceita titular empresa).
- **Quem confirma o quê** (honestidade de estado): a plataforma **não certifica** que a conta é do trabalhador — sem trilho, não há verificação de titularidade possível, e selo "conta verificada" sem verificação real está recusado (§7). O estado exibido é `declarado_por_el_trabajador` (ou ratificado, acima) com data. Quem confirma **recebimento** é o trabalhador, por pagamento, via ack da base (§2.6). Quem confirma **ciência de troca** é o residente (§2.5). Ninguém "aprova" o dado do trabalhador — administração/consejo não têm nem a rota.

### 2.2 As 6 formas de recebimento

Um perfil tem **1..N formas**, uma marcada `preferred`, ordenáveis pelo trabalhador. Cada forma: tipo, identificador, nome do titular, documento do titular (tipo + número, mascarado fora do cofre), relação do titular com o trabalhador (`self` / `agency` / `third_party_declared`), estado e versão.

| Forma (`method_type`) | Identificador | Validação de formato (sem inventar checksum) |
|---|---|---|
| `nequi` | Celular de 10 dígitos | 10 dígitos, começa em 3; normaliza `+57`/espacios. Titular declarado pelo trabalhador |
| `daviplata` | Celular de 10 dígitos | Idem Nequi |
| `breb_key` | Chave Bre-B (llave): celular, documento, correo ou alfanumérica, conforme o tipo de llave declarado | Formato por tipo de llave; a plataforma valida sintaxe, não existência no sistema Bre-B (não consulta trilho algum para pagamento a terceiro, §0) |
| `bank_account` | Banco (catálogo), tipo `ahorros`/`corriente`, número de conta | Número só dígitos, comprimento por banco quando o catálogo o conhece; sem dígito verificador inventado |
| `qr_receiving` | Imagem de QR de recebimento + payload decodificado | Pipeline completo em §2.3; o QR **representa** uma das formas acima — não é destino solto |
| `cash` | Nenhum identificador | Só preferência declarada ("prefiero efectivo"); residente registra pagamento em espécie com ack |

**Titular terceiro declarado** (conta da mãe, da esposa, de um familiar) é permitido e rotulado: o trabalhador declara a relação, a tela do residente mostra o aviso "titular distinto al trabajador" antes de revelar/copiar, e nada é bloqueado — bloquear empurraria o arranjo real para fora do registro, onde ninguém vê o risco. O que **não** existe é titular terceiro escondido: nome do titular é campo obrigatório em toda forma eletrônica.

### 2.3 QR de recebimento: decodificar, conferir, rejeitar o que não bate

Upload de imagem (JPG/PNG, limite de tamanho, EXIF removido, original no cofre cifrado classe B). Pipeline server-side, nesta ordem, com motivo de rejeição nomeado e **sem guardar imagem rejeitada** (descarta após o processamento; só o evento com o código do motivo fica):

1. **Decodificar**: lê o payload do QR (padrão EMVCo / QR interoperável colombiano). Ilegível, borrado, cortado ou não-QR → rejeita `qr_unreadable`, com orientação de foto nova (luz, sem reflexo, QR inteiro). Nunca "aceita e confere depois".
2. **Integridade do payload**: CRC do EMV confere; payload truncado/adulterado → `qr_payload_invalid`.
3. **QR estático de recebimento**: QR dinâmico com valor fixo embutido → rejeita `qr_dynamic_amount` para o perfil (a diária varia; QR com valor congela o valor errado e vira disputa). QR de cobrança de terceiro com conceito embutido idem.
4. **Conferência com o dado digitado**: o identificador do payload (celular/llave/conta) precisa ser **igual, normalizado**, ao identificador de uma forma já declarada no perfil, e o nome do titular do payload precisa casar com o titular declarado daquela forma (normalização de maiúsculas/acentos + sobreposição de tokens do nome; divergência total → rejeita). QR de outra pessoa colado por engano ou golpe → `qr_payload_mismatch` / `qr_holder_mismatch`, rejeitado, imagem descartada. Para receber por QR de titular terceiro legítimo, o caminho é declarar primeiro a forma com aquele titular (§2.2) e então subir o QR que bate com ela — o rótulo de titular distinto aparece igual.
5. **Aceito**: guarda imagem no cofre + payload decodificado estruturado (identificador, titular, forma vinculada) como versão do perfil. O residente vê a imagem do QR ativo (§2.4) e pode escanear com o app do banco/Nequi dele; a plataforma não gera QR próprio nem reemite o QR do trabalhador (gerar QR seria virar parte do trilho sem trilho).

Rejeição não é sanção nem marca: não conta para nada, não aparece para outro residente, não limita tentativas além de rate-limit anti-abuso do upload.

### 2.4 Visibilidade e mascaramento por parte

| Parte | O que vê do perfil de recebimento |
|---|---|
| Trabalhador (dono) | Tudo, próprio, com histórico de versões e registro de acessos ao próprio dado (Ley 1581) |
| Residente empregador do vínculo | Formas ativas do vínculo: lista **mascarada** (Nequi/Daviplata `•••1234`, conta `•••6789`, llave Bre-B mascarada no meio, titular com documento mascarado); identificador completo e imagem do QR só em **revelar com toque** (`reveal`), auditado em M34, com rate-limit. Titular distinto sempre sinalizado antes do revelar |
| Outro residente (mesmo trabalhador, outra unidade) | Só o que o vínculo dele mostra (§2.7); 0 linhas do vínculo alheio |
| Agência/empresa | O perfil da empresa nos vínculos dela; 0 do perfil pessoal da pessoa nomeada |
| Administração, consejo, administradora, portería, vizinho | **0 linhas** — nem mascarado, nem "existe perfil: sim/não", nem agregado por pessoa. Agregado classe C do módulo não inclui forma de recebimento |
| Profissional classe R (contador/abogado do residente) | Fora do grant por padrão; só com escopo explícito `payment_details` no grant, prazo e auditoria por leitura (padrão da base) |
| Plataforma/suporte | 0 conteúdo; metadado operacional sem identificador (contagem de perfis ativos por tenant para capacidade, sem pessoa) |

Copiar identificador é ação do residente no aparelho dele, com o aviso anti-golpe junto (§3): conferir o nome do titular que o app do banco/Nequi mostra **antes** de enviar. A plataforma não abre o Nequi/banco do residente nem pré-preenche valor em app de terceiro (§0) — o residente paga fora do app, pelo canal dele.

### 2.5 Alteração de dados: alerta anti-fraude, carência, histórico versionado

Troca de destino é o vetor clássico de golpe (link vazado, celular roubado, "mudei meu Nequi" por WhatsApp falso). Desenho:

- **Versionado, nunca editado**: toda alteração cria versão nova do perfil/forma; versão anterior fica no histórico do par (mascarada), com quem alterou (trabalhador via link/conta, representante da agência), quando e por qual canal. Nada é sobrescrito.
- **Troca de destino = evento de risco**: mudar identificador (número Nequi/Daviplata, llave, conta), titular ou QR vinculado dispara **alerta imediato** ao residente empregador (app + M74 opt-in) e ao próprio trabalhador pelo canal já conhecido (confirmação de que foi ele). Os dados novos entram **mascarados e não reveláveis** para aquele vínculo até o residente confirmar ciência com um toque ("vi el cambio") — confirmar ciência não é aprovar o trabalhador, é o residente dizer "sei que o destino mudou" antes de pagar para ele. Sem confirmação, o dado anterior continua visível rotulado "anterior" com o aviso de troca pendente; o sistema nunca decide sozinho qual destino vale, e pagamento registrado nesse intervalo exige o residente escolher explicitamente qual versão usou (snapshot no registro, §2.6). Não há prazo que libere sozinho: carência aqui é **confirmação humana**, não relógio — liberar por tempo premiaria o golpe paciente. Troca cosmética (ordem das formas, `preferred`, apelido) não dispara alerta nem trava.
- **Primeiro cadastro** não tem carência (não há destino anterior para proteger), mas gera aviso ao residente "dados de pagamento cadastrados" com o titular declarado, para ele estranhar cedo se algo estiver errado.
- **Congelamento por suspeita**: trabalhador ou residente pode marcar `disputed_destination` ("no reconozco este cambio" / "me pidieron pagar a otra cuenta"): o perfil some da tela de pagamento do vínculo (mostra só o estado congelado e o caminho de resolução), alerta vai aos dois lados, e só o trabalhador, reautenticado pelo link novo enviado ao canal conhecido ou presencialmente com PIN, descongela cadastrando/ratificando o destino. Administração/consejo não descongela, não vê o dado congelado, não julga — dono da resolução é o par (X-P04).
- **Link de alteração** é o mesmo link de finalidade única com expiração curta para troca de destino; link antigo não altera nada depois de usado/expirado. Troca feita com conta opcional exige reautenticação. Todo alerta diz, em es-CO, para **não** pagar para dado novo recebido por fora do app (WhatsApp, papel na portería) sem conferir no app — o app é a fonte, o recado não.

### 2.6 Residente paga fora do app, registra comprovante, trabalhador confirma

Fluxo único, sobre o `unit_worker_payment` da base (E-FUN-03), sem tabela paralela:

1. Residente vê o dado (§2.4), paga **fora do app** pelo canal dele (Nequi, Daviplata, Bre-B, transferência, espécie) ou entrega em espécie.
2. Residente registra: valor, conceito (`diaria`, `salario`, `prima`, `transporte`, `reembolso`, `otro` — catálogo da base), data do pagamento, forma usada (vinculada à versão do perfil quando eletrônica; `cash` quando espécie), comprovante opcional (foto/PDF no cofre, EXIF removido). O registro grava snapshot mascarado do destino usado — se o perfil mudar depois, o registro continua dizendo para onde foi pago na época.
3. Trabalhador recebe aviso (opt-in/link) e **confirma o recebimento (ack)**, contesta ou não responde. Sem ack, o registro fica `sin_confirmar` para sempre visível aos dois — nunca confirma por prazo (base T37), nunca vira dívida automática, nunca bloqueia acesso nem próximo pagamento.
4. **Divergência/contestação dos dois lados**, categorias nomeadas: `no_recibido`, `valor_distinto`, `recibido_parcial`, `cuenta_equivocada`, `concepto_distinto`, `duplicado`. Contestar congela o registro (não apaga, não edita); cada lado anexa evidência ao cofre e nota; resolução é registro novo vinculado (pagamento complementar, correção, anulação acordada com aceite dos dois) — original intacto. Mérito é N1 empregador↔trabalhador (base §2.7); consejo/administração não julga pagamento, plataforma não reembolsa nem compensa. Registro duplicado provável (mesmo vínculo/valor/data/forma) gera aviso ao residente antes de salvar, sem bloquear — diária igual em dias seguidos é legítima.
5. Comprovante com dado de terceiro (print com saldo, outra conta) é responsabilidade de quem sobe; a tela orienta recortar e o cofre mantém classe B do par — comprovante nunca vai para administração "para conferir".

### 2.7 Trabalhador com várias unidades; agência como recebedora

- **Padrão: dado por vínculo.** Cada engagement tem seu vínculo com o perfil; residente A não sabe que existe residente B, não vê forma que o trabalhador só declarou para B, não recebe alerta de troca feita só no vínculo de B. Encerrar um vínculo congela o acesso daquele residente ao perfil na hora (histórico de pagamentos do par permanece para os dois, dado de destino some da tela do ex-empregador).
- **Compartilhado só com consentimento**: o trabalhador pode optar por compartilhar o mesmo perfil entre os vínculos dele **no mesmo condomínio** (escopo de consentimento novo, separado dos 4 da base: `payment_details_share`, revogável). Compartilhar significa: troca de destino vale para todos os vínculos compartilhados e alerta cada residente separadamente, sem revelar quantos são nem quem são. Revogar congela cópias por vínculo no estado atual e volta ao padrão por vínculo. Cross-tenant não compartilha nunca (RLS; outro condomínio é outro cadastro, outro consentimento — padrão 02 §1.6).
- **Troca de residente da unidade** (venda/arrendamento): vínculo não herda (X-04 da base) e dado de pagamento muito menos — novo ocupante só vê perfil se o trabalhador cadastrar/consentir para o vínculo novo dele.
- **Agência/empresa**: perfil da empresa por vínculo `empresa` (§2.1); troca de conta da empresa segue o mesmo anti-fraude (§2.5) com alerta ao residente; substituição da pessoa nomeada não muda o recebedor (continua a empresa) e não expõe dado pessoal de quem saiu nem de quem entrou. Residente que também contrata a mesma pessoa direto, fora da agência, tem vínculo e perfil separados — o sistema não cruza os dois nem avisa a agência.

## 3. Textos es-CO principais

**Campo de dados do trabalhador (link sem conta):**
> **¿Cómo quiere recibir su pago?**
> Registre los datos donde la unidad [___] le pagará. Solo los verá la persona de esa unidad que lo contrató: la administración, el consejo y la portería no pueden verlos. El pago se lo hacen por fuera de la aplicación, directamente a estos datos o en efectivo.
> [Nequi] [Daviplata] [Llave Bre-B] [Cuenta bancaria] [Código QR] [Efectivo]
> Número de celular Nequi: [__________] · Nombre del titular: [__________]
> Si la cuenta es de otra persona, dígalo aquí: [es mía / de un familiar / de la empresa]. No pasa nada, pero debe quedar claro para quien paga.
> **Subir mi código QR de recibo** — Debe ser el QR de la misma cuenta que registró arriba. Si el QR es de otra cuenta u otra persona, no lo aceptaremos.
> Guardar. Podrá cambiar estos datos cuando quiera; cada cambio avisará a la unidad antes de que le paguen a la cuenta nueva.

**Dados do trabalhador na tela do residente:**
> **Datos de pago de [nombre]** — Pague por fuera de la aplicación, desde su banco o Nequi, y luego registre el comprobante aquí para que [nombre] confirme el recibo. La plataforma no recibe ni mueve este dinero, y la copropiedad no paga salarios ni retiene dinero.
> Nequi •••1234 · Titular: [nombre] [Mostrar] [Copiar]
> Antes de enviar, verifique en su aplicación del banco o Nequi que el nombre del titular coincide.

**Alerta de troca de destino (residente):**
> **Cambiaron los datos de pago de [nombre]**
> El [fecha/hora] se registró un cambio de cuenta/Nequi/QR para este trabajador. Por seguridad, los datos nuevos están ocultos hasta que usted confirme que vio este aviso.
> Antes de pagar a una cuenta nueva, verifique en su aplicación del banco o Nequi que el nombre del titular coincide. Nunca pague a datos que le envíen por WhatsApp o en un papel sin confirmarlos aquí.
> [Vi el cambio, mostrar datos nuevos] [No reconozco este cambio]

**Ratificação (trabalhador, dado digitado pelo residente):**
> La unidad registró estos datos de pago por usted. Revíselos: si son correctos, confirme; si no, corríjalos. Hasta que usted confirme, nadie podrá pagarle a estos datos. [Confirmo que son mis datos] [Corregir]

**Registro e ack (residente / trabalhador):**
> Residente: **Registrar pago realizado por fuera de la aplicación** — Valor, concepto, fecha, medio usado y comprobante (opcional). Esto no es nómina: no liquida PILA ni prima.
> Trabalhador: **¿Recibió este pago?** [Sí, lo recibí] [No lo recibí] [Recibí un valor distinto]

## 4. Matriz de partes (vê / decide / paga / contesta)

| # | Parte | Vê | Decide | Paga | Contesta |
|---|---|---|---|---|---|
| 1 | Residente empregador | Perfil do seu vínculo mascarado/revelar auditado; seus registros/comprovantes/acks | Quando/como pagar fora do app; ciência de troca; congelar destino suspeito | **O trabalhador/agência, direto, fora da plataforma** | Registro, ack, troca de destino (N1) |
| 2 | Trabalhador/diarista | Próprio perfil completo + histórico + acessos; pagamentos/acks dos vínculos dele | Suas formas de recebimento, titular terceiro declarado, compartilhar entre vínculos, ratificar, congelar | Nada | Dado errado, pagamento não recebido/valor, troca que não fez |
| 3 | Agência/empresa recebedora | Perfil da empresa nos vínculos dela; pagamentos à empresa | Conta da empresa, troca com alerta | Nada (recebe) | Pagamento à empresa, troca não reconhecida |
| 4 | Administrador (`admin_ph`) | **0 de classe B**; nenhum dado, agregado ou estado deste fluxo | Nada neste fluxo (não há configuração para decidir) | Nada do vínculo | Nada neste fluxo |
| 5 | Consejo de administración | **0 de classe B** | Nada neste fluxo | Nada | Nada neste fluxo |
| 6 | Administradora (empresa) | **0 de classe B**, mesmo no papel delegado | Nada neste fluxo | Nada | Nada neste fluxo |
| 7 | Portería/vigilância | **Nada desta parte** (nem dado, nem pagamento) | Nada | Nada | Nada (ocorrência de acesso é da base) |
| 8 | Vizinho / outro residente | 0 do vínculo alheio | Nada | Nada | Nada neste fluxo |
| 9 | Profissional classe R (contador/abogado do residente) | Classe B só com grant; dado de pagamento só com escopo `payment_details` explícito | Orientação ao cliente | Nada | Ao empregador cliente |
| 10 | Plataforma GestiaPH | Metadado sem conteúdo | A regra do produto (§0): pagamento a terceiro nunca pelo app, igual para todos os tenants | Infra | Via contrato |
| 11 | Banco/Nequi/Daviplata das partes | A transferência externa entre as contas deles | Regras da conta | Executa a ordem do residente fora do app | Pelos canais do banco (conta errada, golpe: X-P05) |

Não há provedor de trilho (Bre-B/PSP) nesta matriz: sem pagamento pelo app, ele não existe neste fluxo. O Bre-B aparece só como llave que o trabalhador declara e o residente usa no banco dele.

## 5. Exceções com dono humano

| # | Exceção | Desenho | Dono humano |
|---|---|---|---|
| X-P01 | Trabalhador sem smartphone, sem conta, sem Nequi | Forma `cash` declarada ou dado assistido com ratificação presencial por PIN (§2.1); espécie registrada com ack presencial da base. Acesso nunca depende de ter conta | Residente empregador + trabalhador |
| X-P02 | QR ilegível / borrado / de outra pessoa | Rejeição nomeada (§2.3), imagem descartada, orientação de nova foto ou digitar o dado. Sem marca, sem limite punitivo | Trabalhador (reenvia) |
| X-P03 | Titular terceiro (família) | Permitido declarado e rotulado (§2.2); QR precisa bater com a forma declarada daquele titular | Trabalhador declara; residente decide pagar |
| X-P04 | Troca suspeita / celular roubado / golpe do "mudei meu Nequi" | Congelamento `disputed_destination` por qualquer lado do par; descongela só o trabalhador reautenticado em canal conhecido (§2.5) | Trabalhador + residente (par); admin/consejo fora |
| X-P05 | Residente pagou para conta antiga/errada | Plataforma não estorna (não custodiou); registro fica contestado `cuenta_equivocada`, evidências no cofre, recuperação é entre as partes e os bancos delas. Alerta prévio e snapshot existem para prevenir e provar | Residente + trabalhador + bancos deles |
| X-P06 | Agência troca a conta da empresa / troca a pessoa nomeada | Troca de conta = anti-fraude §2.5 com alerta; troca de pessoa não muda recebedor nem expõe dado pessoal (§2.7) | Representante da agência + residente |
| X-P07 | Trabalhador com várias unidades e dados diferentes por casa | Padrão por vínculo; compartilhado só com consentimento revogável (§2.7); nenhum residente descobre o outro | Trabalhador |
| X-P08 | Trabalhador recusa informar dados de pagamento | Sem perfil, sem problema: espécie/registro manual, acesso intacto, nenhuma marca. Recusa não aparece para outro residente | Trabalhador |
| X-P09 | Menor de idade / estrangeiro sem conta bancária (PPT etc.) | `cash` ou titular terceiro declarado do responsável, rotulado; nenhuma exigência de conta para trabalhar/entrar; enquadramento laboral segue gate da base (01 §6) | Residente + trabalhador/responsável |
| X-P10 | Comprovante com dado sensível de terceiro / EXIF com localização | EXIF removido sempre; tela orienta recortar; comprovante é classe B do par no cofre, nunca vai à administração | Quem sobe (residente) |

## 6. Spec delta executável

### 6.1 Invariantes P-INV (testáveis)

| # | Invariante | Verifica |
|---|---|---|
| P-INV-01 | Pagamento a terceiro nunca pelo app (§0): não existe campo/tabela/rota/tela/contrato de configuração, intenção, trilho, custódia, taxa, comissão, mora ou sanção sobre a diária — em nenhum tenant | FUN3-T01, T02 |
| P-INV-02 | Este fluxo nunca condiciona acesso/credencial/PIN nem gera linha no estado de cuenta da unidade; espécie sempre registrável | FUN3-T02, T03 |
| P-INV-03 | Administração/consejo/portería/vizinho têm 0 linhas em perfil/forma/QR/pagamento — nem mascarado, nem existência | FUN3-T04 |
| P-INV-04 | Dado digitado pelo residente nunca fica ativo sem ratificação do trabalhador; expira e apaga sem ela | FUN3-T05, T06 |
| P-INV-05 | QR só entra decodificado, íntegro, estático e batendo com forma declarada (identificador + titular); rejeitado não é guardado | FUN3-T07..T10 |
| P-INV-06 | Troca de destino alerta o par e fica não revelável ao vínculo até ciência humana do residente; sem liberação por relógio | FUN3-T11, T12 |
| P-INV-07 | Perfil por vínculo por padrão; compartilhado só com consentimento revogável no mesmo tenant; residente não descobre outro | FUN3-T13, T14 |
| P-INV-08 | Pagamento externo registrado sem ack nunca confirma por prazo; contestação congela sem apagar; correção é registro novo vinculado; evento/log/notificação sem identificador, valor, titular nem QR | FUN3-T15..T18 |

### 6.2 Tabelas (3 novas + 2 estendidas)

Regra geral da base: `coproperty_id` obrigatório, `ENABLE + FORCE RLS`, policy **`TO gestiaph_app`** (regra C), FK composta `(id, coproperty_id)`, classe B com policy mais estreita que o tenant (par empregador↔trabalhador ou grant escopado), append-only onde indicado, hash-chain M34. **Não há tabela de configuração por condomínio nem de intenção de pagamento** — a regra do §0 é do produto, não dado do tenant.

| Tabela | Classe | Conteúdo |
|---|---|---|
| `unit_worker_payment_profile` (nova) | B | Dono (`worker_person_id` ou empresa), estado (`active`/`disputed_destination`/`frozen`), versão vigente, origem (`declared_by_worker`/`declared_by_employer_pending_ratification`/`agency`), ratificado em/quem |
| `unit_worker_payment_method` (nova, versionada) | B | `profile_id`, `method_type`, identificador (cifrado em repouso, mascarado fora do revelar), titular nome/documento, `holder_relation`, `preferred`, ordem, QR: imagem ref. cofre + payload estruturado, `supersedes_id`, estado |
| `unit_worker_payment_profile_link` (nova) | B | Engagement ↔ perfil, consentimento de compartilhamento ref., versão ativa para o vínculo, ciência de troca do residente (`change_acknowledged_at/by`), congelamento por vínculo |
| `unit_worker_payment` (estendida, base) | B | + `payment_profile_version_id`, `payment_method_id`, snapshot mascarado do destino, `external_receipt_ref` (cofre), `contest_category`, `corrects_payment_id` |
| `worker_consent_record` (estendida, base) | B | + escopo `payment_details_share` (compartilhar perfil entre vínculos do tenant), revogável |

### 6.3 Contratos (7) e rotas (8)

Contratos Zod em `packages/contracts/src/trabajadores-unidad.ts` (seção 05a): `PaymentProfileUpsert`, `PaymentMethodUpsert`, `PaymentQrValidate`, `PaymentProfileRatify`, `PaymentProfileShareConsent`, `PaymentChangeAcknowledge`, `ExternalPaymentRegister`. Erros nomeados: `qr_unreadable`, `qr_payload_invalid`, `qr_dynamic_amount`, `qr_payload_mismatch`, `qr_holder_mismatch`, `ratification_pending`, `destination_disputed`. **Sem contratos de configuração/aprovação e sem erro de trilho** — não há o que configurar nem trilho para indisponibilidade.

Rotas sob a base do 03 (`/v1/coproperties/:copropertyId/trabajadores-unidad`): `POST /enlace-trabajador/datos-pago` (link sem conta: criar/alterar perfil) · `PUT /enlace-trabajador/datos-pago/metodos/:id` · `POST /enlace-trabajador/datos-pago/qr` (upload+validação §2.3) · `POST /enlace-trabajador/datos-pago/ratificar` · `POST /enlace-trabajador/datos-pago/compartir` (consentimento §2.7) · `GET /vinculos-laborales/:id/datos-pago` (residente: mascarado; `?reveal=1` auditado) · `POST /vinculos-laborales/:id/datos-pago/confirmar-cambio` (ciência §2.5) · `POST /vinculos-laborales/:id/datos-pago/congelar` (qualquer lado do par, X-P04). Registro de pagamento externo e ack reusam as rotas da base (E-FUN-03) com os campos novos do contrato. **Nenhuma rota de configuração de pagamento existe para admin/consejo/plataforma** — ausência de rota, não permissão negada.

### 6.4 Telas

**0 telas novas.** **Seções**: tela de pagamento do vínculo do residente (TW-RES-08 da base) ganha os dados do trabalhador mascarados/revelar, registrar pagamento externo com comprovante e alerta de troca; link do trabalhador (TF-TRA-01) ganha a seção "¿Cómo quiere recibir su pago?" + ratificação; TW-TRA-02 ganha perfil próprio, histórico de versões e acessos. Administração/consejo: **0 telas, 0 seções** (não há configuração para mostrar). Portería: **0 telas, 0 seções**.

### 6.5 Eventos M73 (5, sem conteúdo classe B)

`unit_worker.payment_profile.registered.v1` · `unit_worker.payment_profile.destination_changed.v1` · `unit_worker.payment_profile.destination_disputed.v1` · `unit_worker.payment.external_registered.v1` · `unit_worker.payment.contested.v1` — payload só IDs + classe + timestamps (P-INV-08); consumidor de evento não vira leitor de classe B.

### 6.6 Testes FUN3-T01..T18

**Regra da plataforma e privacidade (T01..T04, T16..T18):** T01 nenhum campo/tabela/rota/tela/contrato de configuração de modo, intenção de pagamento a terceiro, trilho ou custódia existe (varredura de schema/rotas), em tenant novo ou existente · T02 nenhum campo/rota de taxa/comissão/mora sobre diária nem linha no estado de cuenta existe; espécie registrável sempre · T03 perfil/pagamento/ack não alteram credencial/PIN/entrada na portería · T04 admin/consejo/portería/vizinho: 0 linhas em perfil/método/QR/pagamento, nem existência · T16 evento/log/notificação sem identificador, valor, titular ou QR · T17 revelar identificador/QR gera auditoria M34 e respeita rate-limit; lista sempre mascarada · T18 grant classe R sem escopo `payment_details` lê 0 do perfil; com escopo, leitura auditada.
**Perfil e QR (T05..T14):** T05 dado digitado pelo residente não é revelável/copiável antes da ratificação · T06 sem ratificação em 7 dias, rascunho some e residente é avisado · T07 QR ilegível rejeitado e imagem não guardada · T08 QR com CRC/payload inválido rejeitado · T09 QR dinâmico com valor rejeitado para o perfil · T10 QR de terceiro (identificador ou titular divergente da forma declarada) rejeitado; QR que bate entra vinculado à forma · T11 troca de destino alerta par e bloqueia revelar até ciência do residente; 72h sem ciência continua bloqueado (sem liberação por relógio) · T12 troca cosmética (ordem/preferred) não alerta nem bloqueia · T13 perfil por vínculo: residente A não vê forma/alertas do vínculo B; encerrar vínculo corta acesso ao perfil na hora · T14 compartilhado só com consentimento, revogar congela cópias, cross-tenant 0 linhas.
**Pagamento externo (T15):** T15 registro externo sem ack fica `sin_confirmar` indefinidamente; ack confirma; contestação congela sem apagar; correção é registro novo vinculado, original intacto, snapshot do destino preservado após troca de perfil.

**Aceite verificável:** diarista cadastra Nequi + QR pelo link (QR de outra conta é rejeitado na hora); residente revela, paga fora do app, registra com comprovante, diarista confirma; troca do Nequi alerta o residente e só revela após ciência dele; administração, consejo e portería consultam tudo e recebem 0 linhas de classe B; nenhuma tela, rota ou configuração em nenhum tenant oferece pagar o trabalhador pelo app.

### 6.7 Estimativa e encaixe

**1,5 sem-equipe** no épico E-FUN-08 (perfil/versionamento/QR/anti-fraude/pagamento externo+ack). Encaixe: pode embarcar **junto do E-FUN-03** (pagamento+ack da base, primeiro incremento pós-corte) porque não depende de trilho algum — é, na prática, o que torna o registro de pagamento usável no dia a dia (dado certo + comprovante + ack). Não há incremento posterior de "habilitar pelo app" a planejar: pela regra do §0, esse caminho não existe no produto. Seed es-CO adicional (sobre os 12 cenários da base): diarista com Nequi+QR válido e um QR rejeitado; troca de destino pendente de ciência; titular terceiro declarado; agência com conta da empresa; diarista em 3 unidades com perfil compartilhado por consentimento e um vínculo sem compartilhar.

## 7. Brainstorm curto (ideias, com veredito)

| Ideia | Veredito | Motivo |
|---|---|---|
| Decodificar QR e conferir payload × dado digitado (§2.3) | **Entra** | É a única verificação real disponível sem trilho; mata o QR trocado/golpe |
| Ciência humana do residente para revelar destino novo (§2.5) | **Entra** | Carência por relógio libera golpe paciente; confirmação do par é o controle |
| Perfil compartilhado entre vínculos com consentimento (§2.7) | **Entra** | Diarista de 3 casas não recadastra 3 vezes; padrão continua por vínculo |
| Revelar auditado + trabalhador vê acessos ao próprio dado | **Entra** | Ley 1581 na prática; dissuade curiosidade de quem tem acesso legítimo |
| Pagar serviços de terceiros pelo app (qualquer modo/configuração) | **Recusado por decisão do Julio (2026-12-12 15:04 -05)** | Regra da plataforma, §0; reabrir exige decisão nova que a revogue |
| Selo "cuenta verificada" | **Recusado** | Sem trilho não há verificação de titularidade; selo mentiroso vira confiança falsa e passivo |
| Microdepósito de verificação (penny drop) | **Recusado** | Exige trilho/custódia transitória — contradiz a regra do §0 |
| OCR do comprovante sugerindo valor/data ao registrar | **Expansão** | Conveniência real, mas registro manual já funciona; OCR só sugere, humano confirma (padrão M48) |
| Agendar pagamento recorrente | **Recusado** | Sem trilho não há débito para agendar; o que existe é lembrete ao empregador (base/F5), não promessa de pagamento |
| Dividir pagamento entre agência e trabalhador no app | **Recusado** | Plataforma repartindo dinheiro do vínculo = parte do pagamento; cada recebedor é vínculo/perfil próprio |

## 8. Decisões que restam ao Julio (nenhuma trava este anexo)

1. Ciência do residente como única liberação do destino novo (§2.5), sem prazo máximo — manter, ou teto longo (ex.: 30 dias) com reaviso reforçado antes de liberar.

As decisões anteriores sobre carência de troca restritiva de modo e padrão de implantação por condomínio **caíram com a revisão de 15:04** — sem modos, não há o que decidir nelas.
