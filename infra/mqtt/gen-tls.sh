#!/usr/bin/env bash
# Cria a CA e o certificado do broker Mosquitto (TLS na 8883, G-TENANT / ADR-004).
# Saída: infra/mqtt/secrets/tls/ (ignorado pelo git). Uso local e em CI; não é a CA de produção.
# A chave do broker sai com 644 para o usuário do container ler o bind mount; o diretório secrets/ continua 700.
set -euo pipefail

dir="$(cd "$(dirname "$0")" && pwd)"
secrets="$dir/secrets"
out="$secrets/tls"
mkdir -p "$out"
chmod 700 "$secrets" "$out"

ext="$(mktemp)"
trap 'rm -f "$ext"' EXIT
printf 'subjectAltName=DNS:mqtt,DNS:localhost,IP:127.0.0.1\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n' > "$ext"

openssl req -x509 -newkey rsa:2048 -nodes -keyout "$out/ca.key" -out "$out/ca.crt" -days 825 \
  -subj "/CN=gestiaph-mqtt-ca" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout "$out/server.key" -out "$out/server.csr" -subj "/CN=mqtt" 2>/dev/null
openssl x509 -req -in "$out/server.csr" -CA "$out/ca.crt" -CAkey "$out/ca.key" -CAcreateserial \
  -out "$out/server.crt" -days 825 -extfile "$ext" 2>/dev/null

rm -f "$out/server.csr" "$out/ca.key" "$out/ca.srl"
chmod 644 "$out/ca.crt" "$out/server.crt" "$out/server.key"
echo "tls: $out (ca.crt, server.crt, server.key)"
