# 04 · Fluxo Airbnb autorizado: cadastro, check-in/check-out, notificações e chaves

**Ideia do Julio (2026-12-12 14:40 -05):** quando um condomínio autoriza
Airbnb e outros, os proprietários podem cadastrar os inquilinos
temporários e o sistema pode notificá-los quando fizerem check-in e
check-out no imóvel. **Acréscimo (14:42 -05):** entra nesse módulo o
controle de chaves. Princípios: matriz de todas as partes do ecossistema;
tudo não coberto passa do brainstorm à documentação pronta para
desenvolvimento. Times sob a Lume (System Designer, Architect, Database,
Design Patterns, Security, Integrations/API, FDE — C assinando).
É desenho/documentação pronto para codar, não implementação.

**Peças deste anexo:**
[04a · Fluxo ponta a ponta](04a-fluxo-ponta-a-ponta.md) ·
[04b · Exceções, privacidade e matriz](04b-excecoes-privacidade-matriz.md) ·
[04c · Spec delta](04c-spec-delta.md) ·
[04d · Controle de chaves](04d-controle-chaves.md).
Base: [relatório-mestre](README.md),
anexos 01–03 (dois ramos proprietários/inquilinos, locação curta <30 dias
= vivienda turística, ≥30 dias Ley 820, proibição só com regulamento
registrado, RNT/TRA/SIRE do anfitrião), M74 notificações com WhatsApp via
Baileys (D6, opt-in), portería/check-points QR/NFC só pelo app.

## O fluxo em uma linha

Condomínio ativa a política de locação curta com fonte do regulamento →
proprietário (ou inquilino longo prazo autorizado, ou gestor delegado)
cadastra a estadia e os inquilinos temporários → validação e QR/PIN
temporário → portería registra o check-in e entrega as chaves →
**sistema notifica check-in e check-out** a proprietário, gestor, hóspede,
portería, administrador e consejo (agregado) → durante a estadia, regras,
zonas comuns, emergências e PQRS sem conta → check-out com conferência
de chaves, expiração automática de todos os acessos, ocorrência/avaliação,
limpeza com chave própria e gate da próxima estadia.

## Decisões de desenho que valem para todo o anexo

- **Quem confirma o fato é a portería no app** (check-in/check-out e
  entrega/devolução de chaves); divergência registra e escala, nunca
  negativa automática. **0 sanções automáticas**; agente sinaliza, humano
  decide cobrança, multa e troca de fechadura.
- **Hóspede tem 0 contas e 0 telas**: QR assinado sem dado pessoal + PIN
  de 6 dígitos (só hash), janela configurável, offline na portería.
- **Notificação transacional no fato** (check-in/out, chave) por app,
  WhatsApp Baileys com opt-in por finalidade (número da administradora,
  fallback) e email; cobrança é fluxo separado sob Ley 2300. Catálogo
  canônico: 18 templates es-CO (04c), dos quais 15 com texto completo no
  fluxo (04a). Confirmação de leitura só quando importa; ack ≠ leitura.
- **Importação sem scraping**: API oficial (OAuth/webhook), iCal (cria
  estadia pendente de dados, sem identidade) ou manual/direta; nunca
  pedir senha da plataforma do anfitrião.
- **Chave = custódia registrada derivada do vínculo/estadia**: inventário
  de 12 classes (física, PIN, tag NFC, controle de garagem, zonas comuns,
  salas técnicas, emergência lacrada, mestra com limites duros), código
  opaco sem número da unidade, entrega/devolução append-only com
  quem/quando/qual vínculo, contagem na troca de turno, emergência
  lacrada com abertura a dois e notificação, cópia só autorizada e
  rastreável, digital revoga na hora e física perdida vira decisão humana
  de troca de fechadura com custo por ramo. Chave não devolvida no
  check-out: acesso expira mesmo assim, prazo de graça, ocorrência e
  decisão contestável — nunca reter documento ou bagagem. Spec canônica
  de chaves é o 04d (10 tabelas); as 4 tabelas de chaves do 04c são o
  subconjunto do corte vendável, não somar os dois.
- **Privacidade Ley 1581**: 14 campos mínimos do hóspede, documento
  mascarado, menor só como contagem, retenção/expurgo por categoria,
  12 proibições com controle técnico (documento retido, foto de
  documento, facial, scraping, lista pública, score por nacionalidade).

## Exceções e matriz

15 exceções completas (04b): não cadastrado na portería, madrugada,
acompanhantes/menores, veículo/mascota, extensão cruzando 30 dias, saída
antecipada, no-show, dano/ruído, proprietário inadimplente com estadia
ativa, revogação da autorização com estadias futuras (transição), estrangeiro
sem documento local, QR vazado, overstay sem despejo pelo software,
emergência, offline. Matriz de 12 partes no fluxo (04b) e 19 no controle
de chaves (04d), cada linha virando permissão, tela ou teste.

## Spec e estimativa (delta sobre o anexo 03)

11 tabelas novas + 4 estendidas (04c) e subdomínio de chaves com 10
tabelas novas + 4 estendidas (04d), RLS regra C `TO gestiaph_app`,
invariantes de banco, contratos Zod, rotas, telas por contexto (hóspede
0), seed es-CO, testes por parte/expiração/offline/Ley 2300/Baileys/
chaves. Épicos E-AIR 10,5 sem-equipe incremental com corte vendável do
delta de 6,5 (política + autorização + estadia + check-in/out +
notificações + chaves básico); controle de chaves completo 9,0
sem-equipe com corte de 4,5 — deduplicar o básico de chaves ao publicar,
não somar. Migration em fatias na fila viva, sem slot prometido, feature
flag desligada por padrão. Gate jurídico CO antes de ativar consequência
real (RNT/TRA/SIRE, 70% do regulamento, taxa, Fontur, depósito de chave,
Ley 2300, Baileys, lacre, cobrança de perda).

## Números crus

4 modos de política · 9 limites · 7 variantes de cadastro · 11 validações
· 13 estados da estadia · 15 exceções · 12 classes de chave · 18 templates
es-CO · 3 canais · 6 destinatários de notificação · matriz 12 partes
(fluxo) + 19 (chaves) · 0 contas para hóspede · 0 scraping · 0 sanções
automáticas · delta E-AIR 10,5 sem-equipe, corte 6,5 · chaves completas
9,0, corte 4,5 (deduplicar básico).
