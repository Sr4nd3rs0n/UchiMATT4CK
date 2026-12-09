#!/bin/bash
# Genera certificados autofirmados para desarrollo local
# Uso: bash certs/generate-dev-certs.sh

set -e
CERT_DIR="$(cd "$(dirname "$0")" && pwd)"

openssl req -x509 -nodes -days 365 \
  -newkey rsa:2048 \
  -keyout "$CERT_DIR/server.key" \
  -out "$CERT_DIR/server.crt" \
  -subj "/CN=localhost" \
  -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"

echo "Certificados generados en $CERT_DIR/"
echo "  server.crt  (certificado)"
echo "  server.key  (clave privada)"
echo ""
echo "Para que el navegador confíe en ellos, importa server.crt como CA de confianza."
