---
title: Respostas do CEO — decisões da onda 1
status: accepted
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Respostas do CEO — onda 1 (2026-12-10)

Respostas ao [questionário](questionario-ceo-onda1-2026-12-10.md), dadas pelo CEO em sessão. Cada resposta foi registrada na linha da decisão na spec do módulo. Onde a decisão tem co-dono, está registrada **a posição do CEO** e a decisão continua pendente do co-dono. O estado do G-TENANT foi atualizado no registro de gates.

## 1. Decisões registradas

| Módulo | Decisão | Resposta do CEO | Estado |
| --- | --- | --- | --- |
| M1 D-1, M2 D-1 | Estado canônico do G-TENANT | `en progreso` | **Aceita** (gate atualizado, seção 3) |
| M1 D-4 | Vigência por data dos coeficientes | Entra agora (E0) | Aceita |
| M1 D-5 | Nome do "Directorio" (M1 contra M28) | Renomear o M1 | Aceita; **o novo nome não foi escolhido** |
| M1 D-6 | Quem exporta o diretório | Administrador e consejo, com registro em log de auditoria | Aceita; o limite legal segue com o asesor |
| M2 D-2 | MFA/2FA | Entra no M2 | Posição do CEO; **pendente CTO** |
| M2 D-4 | Papéis de plataforma | `superadmin` mais `platform_support`, `platform_finance` e `platform_compliance` | Posição do CEO; **pendente CPO** (e a matriz de permissões do dono) |
| M2 D-7 | SSO corporativo (SAML/OIDC) | Entra no M2 | Aceita |
| M44 D-1 | Quem fecha obrigação | `admin_ph` e consejo (quando exige assinatura) | Aceita |
| M44 D-4 | Leitura por período e papel `director` | Os dois | Aceita |
| M44 D-7 | Documentos fiscais | Emissão e envio **entram** no M44 | Posição do CEO; **pendente revisor fiscal** |
| M43 D-1 | Rota pública | Plural (`vendor-bids`) | Aceita |
| M43 D-3 | Abertura de propostas | Dois papéis distintos (presidente e secretario) | Posição do CEO; **pendente asesor** |
| M43 D-7 | Login de proveedor | Login e portal autenticado **entram** no M43 | Aceita |
| M7 D-1 | Depósito ou multa de reserva | Entra na cartera como cargo; regra de cobro a definir | Posição do CEO; **pendente CFO** |
| M7 D-2 | Limite de reservas ativas por unidade | Parametrizável por copropriedade | Aceita |
| M7 D-3 | Aprovação manual por zona | Todas automáticas | Aceita (a checagem de aforo continua no código) |
| M7 D-4 | Duração máxima de reserva | Parametrizável por zona | Aceita |
| M7 D-5 | Doc `modulo-reservas.md` "Completo" | Marcar como duplicata e apontar para a spec técnica | Aceita |
| M7 D-8 | App nativo, marketplace e calendários externos | **Todos entram no escopo** | Aceita |

Total: 20 decisões do CEO em 19 perguntas. **Aceitas: 15. Com posição do CEO e pendentes de co-dono: 5.**

## 2. O que as respostas abrem (trabalho novo; decisão sua conhecer)

Algumas respostas **ampliam o escopo** dos módulos que a onda 1 queria fechar rápido. Isso não invalida as respostas, mas tende a adiar o `pronto` desses módulos, e as specs ainda não descrevem o que foi decidido.

| Resposta | O que muda |
| --- | --- |
| **M2 D-2 e D-7** (MFA e SSO dentro do M2) | O M2 deixa de ser um módulo "quase pronto". Faltam requisitos, regras, API e testes de MFA e de SSO nas specs, e a escolha de bibliotecas, que exige linha no [stack-catalog.md](../../../engineering/stack-catalog.md) antes do uso. O CTO ainda não opinou sobre o MFA. |
| **M43 D-7** (login de proveedor entra) | Contraria a premissa atual da spec ("só token e sobre cerrado"). Exige modelo de identidade do proveedor, ciclo de vida de conta, tratamento de dados pessoais do proveedor (Ley 1581) e relação com os papéis do M2. Hoje o M43 só tinha 3 decisões; este item cria novas. |
| **M44 D-7** (documentos fiscais entram) | Sobrepõe o M13 (fiscal/contabilidade), cujo gate **G-FISC** está aberto. O M44 deixa de ser leve e passa a depender de integração fiscal. Pendente o revisor fiscal. |
| **M7 D-8** (app nativo, marketplace e calendários externos entram) | Equivale a três frentes grandes: app nativo do residente (hoje um módulo próprio, [modulo-apps-moviles-nativas.md](../../../product/modulo-apps-moviles-nativas.md)), marketplace (M27–M30, com G-MARKETPLACE) e sincronização de calendário. O M7 deixa de ser da onda 1 em termos de esforço. A D-7 do M7 (reserva por linguagem natural) continua fora. |
| **M7 D-1** (cobro de reserva entra na cartera) | A spec do M8 (cartera) **não contempla** cobros de reserva; o M8 tem 4 decisões pendentes e depende de G-PAY e G-LEGAL-COBRANZA. A regra de cobro depende do CFO. |
| **M1 D-5** (renomear o M1) | Falta o novo nome. Interage com a [marca](../../../product/marca-gestiaph.md) e com o glossário es-CO. |

## 3. Alterações no registro de gates

- `gates/decisoes-autonomas.md` (linha G-TENANT): `abierto` → `en progreso`, com motivo e evidência atualizados.
- `critico-consolidado.md` (linha 21): `abierto` → `en progreso`.
- `gates/README.md`: o conflito do G-TENANT consta como resolvido.
- **Ficou de fora:** dezenas de specs de módulo listam o G-TENANT como `abierto` na própria tabela de Bloqueios. O registro canônico prevalece; atualizar cada spec é um passo mecânico a fazer à parte. **A mudança de estado não libera nenhum módulo sozinha** (ver o [pedido](pedido-reavaliacao-g-tenant-2026-12-10.md)).

## 4. O que continua pendente na onda 1

| Dono | Itens |
| --- | --- |
| Asesor jurídico (6 perguntas) | M1 D-2, M1 D-3, M44 D-3, M44 D-6, M43 D-3 (parte legal). [Questionário](questionario-asesor-onda1-2026-12-10.md) |
| Co-donos | M2 D-2 (CTO), M2 D-4 (CPO), M7 D-1 (CFO), M44 D-7 (revisor fiscal) |
| Decisões novas | As que a seção 2 abre (MFA, SSO, login de proveedor, documentos fiscais, app nativo, marketplace, cobro de reserva, nome do M1) |
