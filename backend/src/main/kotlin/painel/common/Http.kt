package painel.common

import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.slf4j.LoggerFactory
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.stereotype.Component
import org.springframework.web.HttpMediaTypeNotSupportedException
import org.springframework.web.HttpRequestMethodNotSupportedException
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.filter.OncePerRequestFilter
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException
import org.springframework.web.servlet.NoHandlerFoundException
import org.springframework.web.servlet.resource.NoResourceFoundException
import tools.jackson.core.JacksonException

data class Erro(val erro: String)
data class Criado(val id: Int)

private const val LIMITE_JSON = 200 * 1024L
const val LIMITE_ARQUIVO = 10 * 1024 * 1024L

/**
 * Ainda não há login. Só aceita acesso feito neste computador e recusa pedidos
 * que outro site tente disparar pelo navegador. Troque por autenticação antes do deploy.
 */
@Component
class Porteiro : OncePerRequestFilter() {
    private val local = Regex("""(localhost|127\.0\.0\.1)(:\d+)?""")

    override fun doFilterInternal(pedido: HttpServletRequest, resposta: HttpServletResponse, cadeia: FilterChain) {
        val origem = pedido.getHeader("Origin")?.replace(Regex("^https?://"), "")
        val limite = if (pedido.servletPath == "/importacao-b3") LIMITE_ARQUIVO else LIMITE_JSON
        when {
            !local.matches(pedido.getHeader("Host").orEmpty()) || (origem != null && !local.matches(origem)) ->
                recusar(resposta, HttpStatus.FORBIDDEN, "Acesso permitido apenas neste computador.")
            pedido.contentLengthLong > limite -> recusar(resposta, HttpStatus.CONTENT_TOO_LARGE, "O arquivo é grande demais.")
            // Sem o tamanho declarado, não há como aplicar o limite antes de ler.
            pedido.getHeader("Transfer-Encoding") != null -> recusar(resposta, HttpStatus.LENGTH_REQUIRED, "Informe o tamanho do conteúdo.")
            else -> cadeia.doFilter(pedido, resposta)
        }
    }

    private fun recusar(resposta: HttpServletResponse, status: HttpStatus, motivo: String) {
        resposta.status = status.value()
        resposta.contentType = "application/json;charset=UTF-8"
        resposta.writer.write("""{"erro":"$motivo"}""")
    }
}

@RestControllerAdvice
class TratadorDeErros {
    private val log = LoggerFactory.getLogger(javaClass)

    private fun pedidoRuim(motivo: String) = ResponseEntity.badRequest().body(Erro(motivo))

    @ExceptionHandler
    fun pedido(e: ErroDePedido) = pedidoRuim(e.message!!)

    @ExceptionHandler
    fun campos(e: MethodArgumentNotValidException) = pedidoRuim(explicar(e.bindingResult.fieldErrors.map { it.field to it.defaultMessage.orEmpty() }))

    @ExceptionHandler
    fun corpo(e: HttpMessageNotReadableException) = pedidoRuim((e.cause as? JacksonException)?.let(::explicar) ?: "Envie os dados em JSON.")

    @ExceptionHandler(HttpMediaTypeNotSupportedException::class)
    fun formato() = pedidoRuim("Envie os dados em JSON.")

    @ExceptionHandler
    fun parametro(e: MethodArgumentTypeMismatchException) = pedidoRuim("${e.name}: Valor inválido.")

    @ExceptionHandler(NoResourceFoundException::class, NoHandlerFoundException::class, HttpRequestMethodNotSupportedException::class)
    fun endereco() = ResponseEntity.status(HttpStatus.NOT_FOUND).body(Erro("Endereço não encontrado."))

    @ExceptionHandler
    fun resto(e: Exception): ResponseEntity<Erro> {
        log.error("Falha não prevista", e)
        return ResponseEntity.internalServerError().body(Erro("Algo falhou no servidor. Veja os logs do backend."))
    }
}
