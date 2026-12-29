package painel

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication
import painel.mcp.incluirPainel
import painel.mcp.servirClaude

@SpringBootApplication
class Painel

/** Sem argumento, liga a API. Os outros modos são usados pelo Claude e pelo conectar-claude.command. */
fun main(args: Array<String>) {
    when (args.firstOrNull()) {
        "mcp" -> servirClaude()
        "config-claude" -> println(incluirPainel(System.`in`.reader().readText(), docker = args[1], container = args[2]))
        else -> runApplication<Painel>(*args)
    }
}
