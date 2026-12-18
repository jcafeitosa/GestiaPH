# Edge stack (dev)

Serviços do appliance de borda (ADR-031, M71 P4) ficam no `compose.yaml` com `profiles: ["edge"]`, então não sobem no
`docker compose up` padrão nem no CI.

```
docker compose --profile edge up -d edge-mqtt edge-mediamtx edge-camera-sim edge-frigate
```

- `edge-camera-sim`: câmera RTSP falsa (padrão de teste e áudio) publicando em `edge-mediamtx` no caminho `fake`.
- `edge-mediamtx`: RTSP para o Frigate e WebRTC sob demanda em `127.0.0.1:8889`.
- `edge-frigate`: detecção e snapshots, UI em `127.0.0.1:5000`. Eventos saem pelo `edge-mqtt`.
- `edge-mqtt`: broker local só de dev, sem porta publicada no host.

Imagens fixadas com [VERIFICAR] antes do merge: `bluenviron/mediamtx:1.21.3` (tag da release latest vista em
2026-10-27), `ghcr.io/blakeblackshear/frigate:0.18.3` (release latest vista em 2026-11-25), `jrottenberg/ffmpeg:6.1-ubuntu`.

O agente de borda (enrolamento zero-touch, M71 §1.2) entra na P2.
