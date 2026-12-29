package painel.mcp

import tools.jackson.databind.json.JsonMapper
import tools.jackson.databind.node.ObjectNode

/** Acrescenta o painel à configuração do Claude Desktop, sem mexer no que já existe nela. */
fun incluirPainel(config: String, docker: String, container: String): String {
    val json = JsonMapper()
    val raiz = json.readTree(config) as? ObjectNode ?: error("A configuração não é um objeto JSON.")
    val servidores = raiz.get("mcpServers") as? ObjectNode ?: raiz.putObject("mcpServers")
    servidores.putObject("painel-investimentos").put("command", docker)
        .putArray("args").add("exec").add("-i").add(container).add("/app/mcp")
    return json.writerWithDefaultPrettyPrinter().writeValueAsString(raiz)
}
