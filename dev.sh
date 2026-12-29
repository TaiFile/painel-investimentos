#!/usr/bin/env bash
# Para programar: liga banco, back e front juntos e atualiza a cada mudança no código.
# Usa um banco à parte (painel_dev), com a carteira fictícia. Para usar o painel de verdade: ./painel.command
set -uo pipefail
cd "$(dirname "$0")"

parar() { printf '\n❌ %s\n\n' "$1"; exit 1; }
do_env() { sed -n "s/^$1=//p" .env | tail -n 1; }

falta="Para programar, instale: brew install openjdk@21 maven node. Sem isso, use o ./painel.command"
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' 2>/dev/null || parar "Precisa do Node 22 ou mais novo. $falta"
java_do_maven=$(mvn -v 2>/dev/null | sed -n 's/^Java version: \([0-9]*\).*/\1/p')
[ "${java_do_maven:-0}" -ge 21 ] || parar "Precisa do Maven com Java 21 ou mais novo. $falta"
docker info >/dev/null 2>&1 || { command -v colima >/dev/null && colima start; }
docker info >/dev/null 2>&1 || parar "O Docker está desligado. Abra o Docker Desktop ou rode: colima start"
[ -f .env ] || parar "Falta o arquivo .env. Rode o ./painel.command uma vez: ele cria."
for porta in 3333 5173; do
  (exec 3<>"/dev/tcp/127.0.0.1/$porta") 2>/dev/null && parar "A porta $porta já está em uso. O dev.sh já está aberto em outro Terminal?"
done

docker compose --progress quiet up -d --wait banco || parar "O banco não subiu. Veja: docker compose logs banco"
if [ -z "$(docker compose exec -T banco psql -U painel -d painel -tAc "SELECT 1 FROM pg_database WHERE datname = 'painel_dev'")" ]; then
  docker compose exec -T banco createdb -U painel painel_dev || parar "Não consegui criar o banco de desenvolvimento."
fi

# Instala só na primeira vez ou quando as dependências mudam.
if [ ! frontend/node_modules/.package-lock.json -nt frontend/package-lock.json ]; then
  echo "Instalando o frontend..."
  (cd frontend && npm ci --no-audit --no-fund --loglevel=error) || parar "Não consegui instalar o frontend."
fi

porta_banco=$(do_env PORTA_BANCO)
export SPRING_DATASOURCE_URL="jdbc:postgresql://127.0.0.1:${porta_banco:-5433}/painel_dev"
export SPRING_DATASOURCE_USERNAME=painel SPRING_DATASOURCE_PASSWORD="$(do_env POSTGRES_PASSWORD)"
export SEED=carteira.exemplo.json PORTA=3333 HOST=127.0.0.1

(cd backend && exec mvn -q -B -ntp spring-boot:run) & back=$!
(cd frontend && exec node_modules/.bin/vite --clearScreen false --strictPort) & front=$!
trap 'trap - EXIT; kill $back $front 2>/dev/null; wait 2>/dev/null; echo "Back e front desligados."' EXIT
trap 'exit 0' INT TERM

pronto=''
marca=$(mktemp)
while kill -0 $back 2>/dev/null && kill -0 $front 2>/dev/null; do
  if [ -z "$pronto" ] && curl -fs http://127.0.0.1:5173/api/saude >/dev/null 2>&1; then
    pronto=sim
    printf '\n✅ Pronto: http://localhost:5173  (Ctrl+C desliga)\n\n'
    [ "$(uname)" = Darwin ] && open http://localhost:5173
  fi
  # Código novo: compila, e o devtools do Spring reinicia o backend sozinho.
  if [ -n "$(find backend/src/main -type f -newer "$marca" | head -n 1)" ]; then
    touch "$marca"
    echo "Compilando o backend..."
    (cd backend && mvn -q -B -o compile)
  fi
  sleep 1
done
parar "O back ou o front parou. O motivo está nas linhas acima."
