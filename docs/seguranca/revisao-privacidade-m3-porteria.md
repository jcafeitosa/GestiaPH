---
title: Revisão de privacidade — leitura de documento na portería (M3)
date: 2026-12-10
status: ativa
autor: CISO
---

# Revisão de privacidade: leitura de documento na portería (M3)

Pedido da F2 (PR #219). Escopo: cadastro de visitante lendo a cédula 100% no dispositivo (PDF417 da cédula amarela, MRZ, QR da cédula digital).

**Marca jurídica:** tudo abaixo é [RESOLVIDO-PROVISÓRIO, revisão jurídica pendente]. Fonte oficial confirmada: Guía de videovigilancia da SIC (retenção "estritamente necesaria", sem prazo numérico; autorização por conduta inequívoca com aviso visível; conteúdo mínimo do aviso). Não consegui abrir a Ley 1581 nem o Decreto 1074 de 2015 nos sites oficiais (bloqueio de robôs); os números de artigo abaixo são **a confirmar**. Não achei fonte oficial sobre leitura do PDF417 da cédula nem prazo oficial para registro de visitantes. Os prazos propostos são critério de segurança e minimização, não prazo legal.

## Achado principal (P1)

**O payload bruto nunca pode sair do dispositivo.** O PDF417 da cédula amarela traz tipo sanguíneo/RH e minúcias de impressão digital (dado sensível, Ley 1581 art. 5, a confirmar). A spec diz que o parser roda no cliente e no servidor. Se o cliente enviar o texto bruto, ele passa por proxy, logs de acesso, APM, corpo de erro e outbox. Regras:
1. O cliente faz o parse e envia só os campos mínimos. A API rejeita (400) qualquer campo fora do esquema, em especial `raw`, `rh`, `minutiae`, `birth_date`.
2. O parser do servidor só serve para fixtures e para validar a digitação manual do número (formato), nunca para payload de leitura.
3. O tipo de retorno do parser não tem campos para RH nem minúcias: o parser **pula** esses bytes, então não há como vazar por construção.
4. Teste canário: processar um payload sintético com RH e minúcias reconhecíveis e afirmar que nada disso aparece no banco, nos logs, no outbox nem na resposta.

## (1) Campos persistidos e retenção

| Campo | Persistir? | Nota |
|---|---|---|
| `visitor_document_type` e `visitor_document_number` | sim | obrigatórios (RN-1); número cifrado, ver (2) |
| `visitor_name` (nomes e sobrenomes) | sim | |
| unidade visitada, `kind`, status, `checked_in_at`, `checked_out_at`, porteiro, `client_event_id`, `country_code` | sim | |
| tipo sanguíneo/RH, minúcias, foto ou cópia da cédula, sexo, payload bruto | **não** | descartados em memória, nunca em log |
| data de nascimento | **não** por padrão | se a política de menores exigir, calcular `is_minor` no dispositivo e enviar só o booleano (RN-11 aberta) |

**Retenção proposta (RN-9, D-7):** padrão de **90 dias após o check-out** para nome e documento, configurável por copropiedad entre 30 e 180 dias via `jurisdiction_rule` (RN-12), nunca constante no código. Vencido o prazo, um job anula `visitor_name`, documento cifrado e blind index e mantém a linha anônima (unidade, horários) para estatística. Visita ligada a incidente de M21 fica retida enquanto o incidente estiver aberto. Backups cifrados com retenção máxima de 35 dias, para o expurgo se propagar. Justificativa: critério de necessidade e proporcionalidade da SIC; não é prazo legal.

Controles associados: papéis que veem o número completo só na tela de detalhe, com registro de auditoria da consulta; nas listas, mostrar só os últimos 4 dígitos; exportação continua restrita a `admin_ph` (matriz da spec). O evento `VisitorArrived` segue sem nome nem documento (já na spec); adicionar teste.

## (2) Cifragem em repouso do número do documento

- Cifragem na aplicação com AES-256-GCM, chave de dados por tenant embrulhada por uma chave mestra fora do banco (cofre ou variável de ambiente, nunca no repositório), coluna `key_version` para rotação.
- Usar `coproperty_id`, o id da linha e o nome da coluna como AAD, para que um texto cifrado de outro tenant ou linha não seja aceito.
- Para busca, duplicidade e lista negra, usar **blind index** com HMAC-SHA256 e chave própria por tenant. Hash sem chave não serve: números de cédula têm poucos dígitos e se enumeram em segundos.
- Cifra e blind index entram na retenção do item (1). Cifragem em disco do Postgres é complemento, não substitui.
- Adicionar `visitor_name`, `visitor_document_number`, `bloodType`, `rh`, `birthDate`, `dateOfBirth`, `minutiae`, `fingerprint`, `rawPayload`, `barcode` e `mrz` às chaves de `redactForLog` (feito neste PR, com teste). Antes disso, `visitor_document_number` **não** era mascarado, porque a comparação é por nome exato.

## (3) Texto do aviso de privacidade na portería (es-CO, rascunho)

> **Aviso de privacidad – registro de visitantes**
> [Nombre de la copropiedad] (NIT [___]), responsable del tratamiento, registra su nombre y número de documento para controlar el ingreso y garantizar la seguridad de la copropiedad. Usamos el lector del documento solo en este dispositivo: **no almacenamos su tipo de sangre, huellas, fotografía ni copia del documento**. Conservamos sus datos [90] días y luego los eliminamos. Usted puede conocer, actualizar, rectificar o solicitar la supresión de sus datos y revocar su autorización escribiendo a [correo] o en [enlace/QR a la política completa]. La lectura del documento es opcional: puede pedir que el portero digite sus datos. Al entregar su documento después de leer este aviso, usted autoriza este tratamiento.

Notas: ficar visível na portería e também como texto curto na tela do tablet antes de ler; a administradora ou a copropiedad é responsable, e GestiaPH atua como encargado (cláusula de transmissão de dados no contrato). O conteúdo mínimo e o prazo [90] vêm do item (1) e devem ser confirmados no gestor normativo. Verificar se a copropiedad ou a administradora deve registrar a base no RNBD (critério por ativos, a confirmar).

## (4) Leitura por câmera no navegador

**Aceitável**, se a imagem nunca sair do dispositivo e estas condições valerem:
- Só em contexto seguro (HTTPS), após ação do porteiro, com permissão de câmera do navegador; `Permissions-Policy: camera=(self)` nessa rota e `camera=()` nas demais.
- Decodificar o quadro em memória (worker) e parar as faixas da câmera ao terminar ou após timeout. Nunca `toDataURL`, `Blob`, `MediaRecorder`, captura de tela, nem enviar o quadro.
- Decodificador empacotado localmente, sem serviço externo. CSP da rota com `connect-src` só para a API própria, para que um script comprometido não consiga exfiltrar.
- O payload bruto não entra em estado de React/Redux, em breadcrumbs de erro, em telemetria nem em cache do service worker. Manter a vida da string o mais curta possível.
- **Fila offline (US-10):** o IndexedDB guarda só os campos mínimos, cifrados com chave WebCrypto não extraível, com TTL (24 a 72 h) e limpeza após a sincronização. É dado pessoal no aparelho: o tablet deve ser dedicado, com bloqueio de tela.
- QR da cédula digital e MRZ são entrada não confiável: limite de tamanho e de caracteres, testes com fuzz, e tratar como conveniência de digitação, nunca como prova de identidade (o porteiro confere o documento).
- Fixtures sempre sintéticas; um teste de CI falha se aparecer número de cédula ou payload real no repositório.

## Decisões que sobem ao CEO

1. Retenção padrão de 90 dias (30 a 180 configurável) para nome e documento.
2. Leitura opcional, com digitação manual como alternativa.
3. Não guardar data de nascimento (usar `is_minor` só se M3 precisar).
4. Responsable = copropiedad/administradora e encargado = GestiaPH, com cláusula contratual.
