package painel.common

import jakarta.validation.Validator
import org.springframework.boot.validation.autoconfigure.ValidationConfigurationCustomizer
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.context.i18n.LocaleContextHolder
import org.springframework.stereotype.Component
import tools.jackson.core.JacksonException
import tools.jackson.databind.JsonNode
import tools.jackson.databind.exc.InvalidFormatException
import tools.jackson.databind.json.JsonMapper
import java.time.Clock
import java.time.LocalDate
import java.time.ZoneId
import java.util.Locale

@Configuration
class Regionais {
    init { LocaleContextHolder.setDefaultLocale(Locale.of("pt", "BR")) }

    /** "Hoje" é sempre o dia no Brasil, mesmo com o servidor em outro fuso. */
    @Bean fun relogio(): Clock = Clock.system(ZoneId.of("America/Sao_Paulo"))
    @Bean fun validacao(relogio: Clock) = ValidationConfigurationCustomizer { it.clockProvider { relogio } }
}

/** Lê e valida o que não chega por HTTP (seed e MCP), com as mesmas regras e mensagens da API. */
@Component
class Entrada(val json: JsonMapper, private val validador: Validator) {
    fun <T : Any> ler(dados: JsonNode, tipo: Class<T>): T {
        val lido = try { json.treeToValue(dados, tipo) } catch (e: JacksonException) { throw ErroDePedido(explicar(e)) }
        val falhas = validador.validate(lido)
        if (falhas.isNotEmpty()) throw ErroDePedido(falhas.map { it.propertyPath.toString() to it.message }.let(::explicar))
        return lido
    }
}

fun explicar(falhas: List<Pair<String, String>>) = falhas.sortedBy { it.first }.joinToString(" ") { (campo, erro) -> "$campo: $erro" }

fun explicar(e: JacksonException): String {
    val campo = e.path.joinToString("") { if (it.propertyName != null) ".${it.propertyName}" else "[${it.index}]" }.removePrefix(".")
    if (campo.isEmpty()) return "O corpo do pedido não é um JSON válido."
    return "$campo: " + when {
        e is InvalidFormatException && e.targetType == LocalDate::class.java -> "Use a data no formato AAAA-MM-DD."
        else -> "Entrada inválida ou em falta."
    }
}
