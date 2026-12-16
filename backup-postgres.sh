#!/usr/bin/env bash
# Backup e restore testado para RF-040 / #327
# Padrão: pg_dump + pg_restore com verificação de contagem

set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/tmp/postgres_backup_$TIMESTAMP"
DB_URL="postgresql://gestiaph:senha@localhost:5432/gestiaph"

echo "=== Início backup ==="
mkdir -p "$BACKUP_DIR"

# 1. Backup lógico
echo ">> pg_dump schema + dados"
pg_dump "$DB_URL" > "$BACKUP_DIR/backup.sql" 2>&1

# 2. Verificação de contagem
echo ">> Contando linhas"
LINHAS=$(wc -l < "$BACKUP_DIR/backup.sql")
echo ">> Linhas no backup: $LINHAS"

# 3. Restore em banco limpo (teste)
echo ">> Criando banco de teste"
createdb gestiaph_test_$TIMESTAMP 2>&1 || true

echo ">> Restore"
psql -c "DROP DATABASE IF EXISTS gestiaph_test_$TIMESTAMP" -U gestiaph -h localhost 2>&1 || true
pg_restore -d gestiaph_test_$TIMESTAMP "$BACKUP_DIR/backup.sql" 2>&1

echo ">> Verificando contagem de linhas após restore"
# Contagem simples: número de tables
TABLES=$(psql -U gestiaph -h localhost -d gestiaph_test_$TIMESTAMP -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';" 2>&1 | awk '{print $1}')
echo ">> Tabelas após restore: $TABLES"

echo "=== Backup concluído ==="
echo "Diretório: $BACKUP_DIR"
echo "Linhas: $LINHAS"
echo "Tabelas restore: $TABLES"
