---
title: Ingeniería — apps iOS (Swift) y Android (Kotlin)
status: accepted
last_verified: 2026-12-08
---

# Mobile nativo — estructura y stacks

**Mandato:** consultar documentación oficial en [stack-catalog.md](stack-catalog.md) antes de fijar versiones SDK.

## Layout monorepo (objetivo post gate 4)

```text
apps/
  api/                 # Bun — única API negocio
  web/                 # Portal admin / director / contador
  ios-resident/        # Swift — GestiaPH Residente
  ios-field/           # Swift — GestiaPH Campo
  android-resident/    # Kotlin — GestiaPH Residente
  android-field/       # Kotlin — GestiaPH Campo
```

Nombres en código inglés; strings UI en **Localizable** / **strings.xml** es-CO.

## iOS (Swift)

| Tema | Elección |
| --- | --- |
| UI | **SwiftUI** (iOS 17+ baseline a verificar en App Store stats CO) |
| Red | `URLSession` + async/await; modelos generados o `Codable` desde OpenAPI |
| Auth | Tokens OAuth/Bearer según Better Auth; **Keychain** |
| Pagos | **PassKit** + Apple Pay + SDK pasarela ([modulo-pagos-residente.md](../product/modulo-pagos-residente.md)) |
| Push | APNs |
| QR / cámara | AVFoundation |
| Doc oficial | https://developer.apple.com/documentation/swiftui/ |

## Android (Kotlin)

| Tema | Elección |
| --- | --- |
| UI | **Jetpack Compose** |
| Arquitectura | UI + ViewModel; coroutines |
| Red | OkHttp / Ktor Client |
| Auth | Encrypted storage |
| Pagos | **Google Pay API** + SDK pasarela |
| Push | FCM |
| Doc oficial | https://developer.android.com/develop/ui/compose |

**No** Kotlin Multiplatform en v1 (CEO): equipos y store pipelines separados; comparten solo contrato API.

## CI y entregas (doc)

- Firmas: Apple Developer + Play App Signing.
- Tracks: internal → closed testers (administradoras piloto) → production.
- Versiones alineadas a [ops/versioning-and-updates.md](../ops/versioning-and-updates.md).

## Seguridad

- Certificate pinning opcional en Campo.
- Sin secretos Wompi en binario; solo claves públicas / merchant id según Wompi.
- RLS siempre en servidor.

## Relación con PWA

- PWAs actuales en docs = **prototipo demo web** hasta primer release tienda.
- Tras GA nativo, PWA residente **deprecated** en marketing (redirect a tienda).

## Referencias

- [Módulo apps móviles](../product/modulo-apps-moviles-nativas.md)
- [ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md) — tenant en API, no en app