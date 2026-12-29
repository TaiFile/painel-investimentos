package painel.common

import com.fasterxml.jackson.annotation.JsonValue
import jakarta.validation.Constraint
import jakarta.validation.Payload
import jakarta.validation.ReportAsSingleViolation
import jakarta.validation.constraints.DecimalMax
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Pattern
import tools.jackson.core.JsonParser
import tools.jackson.databind.DeserializationContext
import tools.jackson.databind.deser.std.StdScalarDeserializer
import kotlin.annotation.AnnotationTarget.ANNOTATION_CLASS
import kotlin.annotation.AnnotationTarget.FIELD
import kotlin.reflect.KClass

enum class Classe(@get:JsonValue val texto: String) {
    ACAO("Ação"), ETF("ETF"), FUNDO_IMOBILIARIO("Fundo imobiliário");

    companion object { fun de(texto: String) = entries.first { it.texto == texto } }
}

@Pattern(regexp = "^[A-Z][A-Z0-9]{3}\\d{1,2}$")
@Constraint(validatedBy = [])
@ReportAsSingleViolation
@Target(FIELD, ANNOTATION_CLASS)
annotation class Ticker(
    val message: String = "Código inválido. Exemplo: PETR4.",
    val groups: Array<KClass<*>> = [],
    val payload: Array<KClass<out Payload>> = [],
)

@DecimalMin("0.01")
@DecimalMax("1000000000")
@Constraint(validatedBy = [])
@ReportAsSingleViolation
@Target(FIELD, ANNOTATION_CLASS)
annotation class Dinheiro(
    val message: String = "Informe um valor entre 0,01 e 1 bilhão.",
    val groups: Array<KClass<*>> = [],
    val payload: Array<KClass<out Payload>> = [],
)

/** Limpa o texto antes de validar, para " petr4 " valer como PETR4. */
class EmMaiusculas : StdScalarDeserializer<String>(String::class.java) {
    override fun deserialize(p: JsonParser, c: DeserializationContext) = p.valueAsString?.trim()?.uppercase()
}
class SemEspacos : StdScalarDeserializer<String>(String::class.java) {
    override fun deserialize(p: JsonParser, c: DeserializationContext) = p.valueAsString?.trim()
}
