---
title: Mapeamento dos componentes Aceternity para o GestiaPH
status: draft
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Mapeamento dos componentes Aceternity

Fonte: https://ui.aceternity.com/components, lida no Chrome pelo DevTools em 2026-12-10. Foram 114 componentes, nas categorias de fundo, cartão, texto, navegação, botão, formulário, carregamento, dados e 3D.

Este mapeamento decide **o que usar, onde e com que limite**. Não instala nada. Cada componente precisa de duas verificações antes de entrar no código: a licença (o site diz "free", mas a página de licença é a do plano Pro) e a versão das dependências (`motion` latest 15.0.2, registrado no stack-catalog).

## Critérios

- **Governança e dados primeiro.** Consejo, administração e portería são ferramentas de trabalho. Efeito decorativo não entra no dashboard.
- **Movimento com moderação.** Toda animação respeita `prefers-reduced-motion`.
- **Sem WebGL, shaders ou texto animado no produto.** Custo de desempenho e risco de acessibilidade.
- **Sem dados que não temos.** Depoimentos, logos e carrosséis dependem de autorização que ainda não existe.

## Decisões

### Usar no produto (Consejo, Admin, Portería, acesso)

| Componente | Uso no GestiaPH | Observação |
| --- | --- | --- |
| Tabs | Seções do Consejo: aprobaciones, obligaciones, cierre de mes | Substitui os links do subnav |
| Animated Modal | Referência para a confirmação do voto | Implementar com o `<dialog>` nativo, com foco preso e Escape |
| Stateful Button | Estados de carregando e confirmado em votar e registrar | Padrão de ação, sem o efeito visual |
| Timeline | Histórico de decisões e votos | Dados reais da API |
| Expandable Card | Detalhe expansível dentro de uma lista | Alternativa ao painel lateral |
| Signup Form | Referência para login e cadastro | Sem o efeito decorativo |
| File Upload | Anexar actas e documentos | Entra quando o módulo de documentos existir |
| Notch e Resizable Navbar | Referência para o menu do celular | |
| Tooltip Card e Animated Tooltip | Explicar termos como quórum | Usar o tooltip simples do shadcn |

### Usar só na landing, com moderação

| Componente | Uso |
| --- | --- |
| Bento Grid, Layout Grid, Feature Sections Free, Hero Sections Free, Cards Sections Free | Estrutura das seções |
| Container Scroll Animation e Sticky Scroll Reveal | Mostrar o produto ao rolar |
| Hero Highlight e Text Generate Effect | Só no título principal |
| Tracing Beam | Passo a passo de "Cómo funciona" |
| Background Lines e Grid and Dot Backgrounds | Fundo sutil da hero |

### Não usar agora

| Grupo | Componentes | Motivo |
| --- | --- | --- |
| Carrosséis, depoimentos e logos | Infinite Moving Cards, Animated Testimonials, Apple Cards Carousel, Images Slider, Carousel | Sem dados autorizados |
| Efeitos de fundo e luz | Aurora, Meteors, Vortex, Spotlight, Lamp, Wavy, Shooting Stars, Glowing Stars, Liquid Glass, Cloud Shader, Dither Shader, Noise, Background Beams, Background Boxes, Background Cubes Grid, Background Ripple, Dotted Glow, Glowing Effect, Sparkles | Pesados e distraem numa ferramenta de governança |
| Globos, mapas e shaders 3D | 3D Globe, GitHub Globe, World Map, 3D Pin, 3D Marquee, Google Gemini Effect, Canvas Reveal, SVG Mask, Chromatic Image, Scales | Sem função no produto |
| Efeitos de texto decorativos | Encrypted Text, Squiggly Text, Colourful Text, Flip Words, Text Flipping Board, Layout Text Flip, Container Text Flip, Typewriter, Text Hover, Text Reveal Card, Canvas Text | Não servem para dado |
| Efeitos de cursor e hover | Following Pointer, Pointer Highlight, Lens, Magnetic Button, Direction Aware Hover, Moving Border, Hover Border Gradient, Link Preview | Ruído e risco de acessibilidade |
| Cards decorativos | 3D Card Effect, Evervault Card, Wobble Card, Glare Card, Comet Card, Card Stack, Draggable Card, Focus Cards, Card Spotlight, Card Hover Effect, Tooltip Card | Para dado, o cartão precisa ser sóbrio |
| Campos com efeito | Placeholders and Vanish Input, Gooey Input | Piora a leitura de formulários |
| Utilitários sem função agora | Terminal, Keyboard, ASCII Art, Pixelated Canvas, Webcam Pixel Grid, Image Generation Loader, Multi Step Loader, Loader, Images Badge, Parallax Hero Images, Container Cover, Compare, Following Pointer | Sem caso de uso nesta fase |
| Código | Code Block | Exige react-syntax-highlighter. Entra quando houver documentação de integração |

## Limitações

- **Licença:** a página diz "free", mas a licença é a do plano Pro. Antes de copiar qualquer componente, é preciso confirmar, por componente, o que é gratuito. Ainda não verificado.
- **Templates:** a análise dos templates (`/templates`) não foi feita. O conteúdo fica num iframe de outro domínio, e a leitura automática só alcança a navegação do site. Exige prints ou outra forma de leitura.
- **Labs:** a seção Labs da página não foi analisada.

## Próximos passos

1. Confirmar a licença de cada componente marcado como "usar".
2. Implementar o diálogo de voto e o Stateful Button na tela do Consejo, com o contrato de design.
3. Revisar a landing com o padrão de seções de Bento Grid e Feature Sections.

## Relação com outros documentos

- Direção visual aprovada: [direcao-visual-saas.md](direcao-visual-saas.md).
- Contrato de reescrita e regras de execução: registrados na sessão de design de 2026-12-10.
