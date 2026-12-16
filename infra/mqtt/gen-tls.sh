#!/usr/bin/env bash
# Cria a CA e o certificado do broker Mosquitto (TLS na 8883, G-TENANT / ADR-004).
# Saída: infra/mqtt/secrets/tls/ (ignorado pelo git). Uso local e em CI; não é a CA de produção.
# O bind mount é resolvido pelo daemon, mas o processo do Mosquitto roda como outro usuário dentro do
# container: o diretório tls/ precisa de 755 (x para atravessar) para ele ler ca.crt/server.crt.
# Com tls/ em 700 o broker falha com "Unable to load CA certificates ... Permission denied".
# A chave do broker fica 600 no host (RF-176): o entrypoint copia tls/server.key para
# /mosquitto/data/server.key (dono mosquitto, 600) antes de baixar privilégios; ver mosquitto.conf.
# O diretório secrets/ continua 700.
# mTLS (#257): o broker exige certificado de cliente (require_certificate true). Esta CA de CI também emite um
# certificado de cliente (client.crt/client.key, EKU clientAuth) usado pelos testes; em produção cada device
# recebe o seu da CA de produção.
set -euo pipefail

dir="$(cd "$(dirname "$0")" && pwd)"
secrets="$dir/secrets"
out="$secrets/tls"
mkdir -p "$out"
chmod 700 "$secrets"
chmod 755 "$out"

ext="$(mktemp)"
trap 'rm -f "$ext"' EXIT
printf 'subjectAltName=DNS:mqtt,DNS:localhost,IP:127.0.0.1\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n' > "$ext"

openssl req -x509 -newkey rsa:2048 -nodes -keyout "$out/ca.key" -out "$out/ca.crt" -days 825 \
  -subj "/CN=gestiaph-mqtt-ca" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout "$out/server.key" -out "$out/server.csr" -subj "/CN=mqtt" 2>/dev/null
openssl x509 -req -in "$out/server.csr" -CA "$out/ca.crt" -CAkey "$out/ca.key" -CAcreateserial \
  -out "$out/server.crt" -days 825 -extfile "$ext" 2>/dev/null

cext="$(mktemp)"
trap 'rm -f "$ext" "$cext"' EXIT
printf 'basicConstraints=CA:FALSE\nkeyUsage=digitalSignature\nextendedKeyUsage=clientAuth\n' > "$cext"
openssl req -newkey rsa:2048 -nodes -keyout "$out/client.key" -out "$out/client.csr" -subj "/CN=gestiaph-mqtt-test-client" 2>/dev/null
openssl x509 -req -in "$out/client.csr" -CA "$out/ca.crt" -CAkey "$out/ca.key" -CAcreateserial \
  -out "$out/client.crt" -days 825 -extfile "$cext" 2>/dev/null

rm -f "$out/server.csr" "$out/client.csr" "$out/ca.key" "$out/ca.srl"
chmod 644 "$out/ca.crt" "$out/server.crt" "$out/client.crt"
chmod 600 "$out/server.key" "$out/client.key"
echo "tls: $out (ca.crt, server.crt, server.key, client.crt, client.key)"
