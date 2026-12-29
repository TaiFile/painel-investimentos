#!/usr/bin/env bash
# Conecta o painel ao aplicativo Claude deste Mac. Dois cliques, uma vez só.
# Mantém o que já existe na configuração do Claude e guarda uma cópia antes de mexer.
set -uo pipefail
cd "$(dirname "$0")"
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin"

parar() { printf '\n❌ %s\n\n' "$1"; exit 1; }

backend=painel-investimentos-backend-1
config="$HOME/Library/Application Support/Claude/claude_desktop_config.json"

docker=$(command -v docker) || parar "Docker não encontrado. Abra primeiro o painel.command."
[ "$(docker inspect -f '{{.State.Running}}' "$backend" 2>/dev/null)" = true ] ||
  parar "O painel está desligado. Abra o painel.command e depois este arquivo de novo."

echo "Conferindo se o painel responde ao Claude..."
pedido='{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"conectar","version":"1"}}}'
resposta=$(echo "$pedido" | docker exec -i "$backend" node dist/mcp.js 2>/dev/null)
[[ "$resposta" == *'"serverInfo"'* ]] || parar "O painel não respondeu. Rode ./testar.sh smoke para ver onde está o problema."

# Aberto, o Claude pode regravar o arquivo por cima da mudança.
if [ "$(uname)" = Darwin ] && pgrep -x Claude >/dev/null; then
  echo "Feche o Claude por completo: clique nele e aperte Cmd+Q. Estou esperando..."
  while pgrep -x Claude >/dev/null; do sleep 1; done
fi

mkdir -p "$(dirname "$config")"
[ -s "$config" ] || echo '{}' > "$config"
novo=$(docker exec -i -e DOCKER="$docker" -e BACKEND="$backend" "$backend" node -e '
  const c = JSON.parse(require("fs").readFileSync(0, "utf8"))
  if (typeof c !== "object" || c === null || Array.isArray(c)) process.exit(1)
  c.mcpServers = { ...c.mcpServers, "painel-investimentos": {
    command: process.env.DOCKER, args: ["exec", "-i", process.env.BACKEND, "node", "dist/mcp.js"] } }
  console.log(JSON.stringify(c, null, 2))' < "$config" 2>/dev/null) && [ -n "$novo" ] ||
  parar "Não entendi a configuração atual do Claude, então não mexi nela: $config"

copia="$config.antes-do-painel"
[ -e "$copia" ] || cp -p "$config" "$copia" || parar "Não consegui guardar a cópia de segurança. Nada foi alterado."
printf '%s\n' "$novo" > "$config" || parar "Não consegui gravar. A cópia está em: $copia"

printf '\n✅ Conectado. Abra o Claude e pergunte: "Como está meu painel de investimentos?"\n\n'
[ "$(uname)" = Darwin ] && open -a Claude
exit 0
