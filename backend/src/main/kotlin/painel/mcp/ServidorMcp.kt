package painel.mcp

import io.modelcontextprotocol.json.jackson3.JacksonMcpJsonMapper
import io.modelcontextprotocol.server.McpServer
import io.modelcontextprotocol.server.McpServerFeatures.SyncToolSpecification
import io.modelcontextprotocol.server.McpSyncServer
import io.modelcontextprotocol.server.transport.StdioServerTransportProvider
import io.modelcontextprotocol.spec.McpSchema.CallToolResult
import io.modelcontextprotocol.spec.McpSchema.ServerCapabilities
import io.modelcontextprotocol.spec.McpSchema.Tool
import io.modelcontextprotocol.spec.McpSchema.ToolAnnotations
import io.modelcontextprotocol.spec.McpServerTransportProvider
import org.slf4j.LoggerFactory
import org.springframework.boot.builder.SpringApplicationBuilder
import org.springframework.stereotype.Component
import painel.Painel
import painel.common.Entrada
import painel.common.ErroDePedido
import painel.features.atualizacoes.repository.AtualizacoesRepository
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.io.FilterInputStream
import java.io.InputStream
import java.util.concurrent.CountDownLatch

/** Deixa o Claude ler e atualizar o painel. Não escolhe o transporte: serve ao stdio de hoje, aos testes e a HTTP no futuro. */
@Component
class ServidorMcp(private val fatias: List<Ferramentas>, private val entrada: Entrada, private val atualizacoes: AtualizacoesRepository) {
    private val log = LoggerFactory.getLogger(javaClass)

    fun ligar(transporte: McpServerTransportProvider): McpSyncServer = McpServer.sync(transporte)
        .serverInfo("painel-investimentos", "0.2.0")
        .capabilities(ServerCapabilities.builder().tools(false).build())
        .validateToolInputs(false) // a Entrada valida e explica em português
        .tools(fatias.flatMap { it.lista() }.map(::publicar))
        .build()

    private fun publicar(f: Ferramenta<*>) = SyncToolSpecification(
        Tool.builder(f.nome, f.parametros.esquema).description(f.descricao)
            .annotations(ToolAnnotations.builder().readOnlyHint(f.soLe).destructiveHint(f.apaga).build()).build(),
    ) { _, pedido -> chamar(f, entrada.json.valueToTree(pedido.arguments() ?: emptyMap<String, Any>())) }

    fun <T : Any> chamar(f: Ferramenta<T>, dados: JsonNode): CallToolResult = try {
        val resposta = f.responder(entrada.ler(dados, f.tipo))
        if (!f.soLe) marcarAtualizacao(f.nome)
        CallToolResult.builder().addTextContent(entrada.json.writerWithDefaultPrettyPrinter().writeValueAsString(resposta)).isError(false).build()
    } catch (e: Exception) {
        if (e !is ErroDePedido) log.error("Falha em {}", f.nome, e)
        CallToolResult.builder().addTextContent((e as? ErroDePedido)?.message ?: "Falha interna ao acessar o painel.").isError(true).build()
    }

    /** O dado já foi gravado: uma falha aqui não pode fazer o Claude achar que precisa gravar de novo. */
    private fun marcarAtualizacao(ferramenta: String) =
        try { atualizacoes.marcar(ferramenta) } catch (e: Exception) { log.error("Não anotei a atualização feita por {}", ferramenta, e) }
}

/** Atende pelo stdin e stdout até o Claude fechar a conversa. */
fun servirClaude() {
    // O stdout é só do protocolo: qualquer outra coisa impressa vai para o stderr.
    val saida = System.out
    System.setOut(System.err)
    val fim = CountDownLatch(1)
    val spring = SpringApplicationBuilder(Painel::class.java).profiles("mcp").run()
    val servidor = spring.getBean(ServidorMcp::class.java)
        .ligar(StdioServerTransportProvider(JacksonMcpJsonMapper(JsonMapper()), AvisaNoFim(System.`in`, fim), saida))
    fim.await()
    servidor.closeGracefully()
    spring.close()
    System.exit(0)
}

private class AvisaNoFim(entrada: InputStream, private val fim: CountDownLatch) : FilterInputStream(entrada) {
    override fun read() = super.read().also { if (it < 0) fim.countDown() }
    override fun read(b: ByteArray, inicio: Int, tamanho: Int) = super.read(b, inicio, tamanho).also { if (it < 0) fim.countDown() }
}
