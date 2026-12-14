---
title: Marca — GestiaPH
status: adopted
decided: 2026-12-07
mercado_inicial: Colombia
---

# GestiaPH

Marca comercial adoptada para la plataforma SaaS de **propiedad horizontal** (mercado inicial **Colombia**).

| Ámbito | Valor |
| --- | --- |
| Marca de exposición | **GestiaPH** |
| Dominio canónico | `gestiaph.co` (sitio `gestiaph.co`, app `app.gestiaph.co`, API `api.gestiaph.co`) |
| Dominios activos (alias) | `gestiaph.com`, `gestiaph.com.co` (mismo producto; destino de redirección a `gestiaph.co`, por confirmar) |
| npm / paquetes | `@gestiaph/api`, raíz `gestiaph` |
| Imágenes GHCR | `ghcr.io/jcafeitosa/gestiaph-api`, `gestiaph-web` |
| Issues / PR | prefijo `GPH-*` |

**Tagline (es-CO):** *Gestión inteligente para su copropiedad.*
**Propuesta ampliada (es-CO, interina):** *Portería, PQRS con radicado, reservas y paquetería para administradoras con uno o varios conjuntos.*

Tratamiento: **usted** en todo el material B2B (sitio, correos, propuestas). La tagline y el copy del sitio usan la misma persona. No se prometen contabilidad, facturación electrónica ni estados financieros hasta que el producto y el dictamen legal lo permitan: ver [copy interino](copy-marketing-interino-es-co.md) y el gate G-LEGAL-MKT. La versión anterior de la propuesta ampliada citaba «facturación DIAN y estados NIIF» y quedó retirada (2026-12-14) por ser una promesa que el producto no sostiene hoy.

Investigación y alternativas: [marca-neutra-dominios.md](marca-neutra-dominios.md).

## Identidad canónica (obligatorio en repo)

**Única marca de producto:** **GestiaPH**. El codinome interno **MyCondo** / **MyCondoPH** quedó **retirado** (2026-12); no usarlo en código, docs versionados, Docker, npm, URLs, issues ni copy al cliente.

| Ámbito | Usar | No usar (legado) |
| --- | --- | --- |
| Marca / UI | GestiaPH | MyCondo, MyCondoPH |
| Paquetes npm | `gestiaph`, `@gestiaph/*` | `@mycondo/*`, `mycondo` |
| Compose / DB / usuario Postgres | `gestiaph` | `mycondo` |
| Imágenes | `gestiaph-api`, `gestiaph-web` | `mycondo-*` |
| Issues / ADR | `GPH-*` | prefijos del codinome anterior |
| Dominios de producto | `gestiaph.co` (canónico), `gestiaph.com`, `gestiaph.com.co` | `mycondoph.*`, `mycondo-ph.*` |

**Agentes:** si encuentran el codinome legado en un PR o worktree, sustituir por la fila «Usar» y enlazar este archivo.

**Pendiente (humano):** registro SIC, dominios, redes `@gestiaph`.