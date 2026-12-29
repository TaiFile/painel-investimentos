package painel.mcp

/** Cada fatia que o Claude pode usar tem um componente destes. */
interface Ferramentas { fun lista(): List<Ferramenta<*>> }

class Ferramenta<T : Any>(
    val nome: String,
    val descricao: String,
    val soLe: Boolean,
    val apaga: Boolean,
    val parametros: Campo,
    val tipo: Class<T>,
    val responder: (T) -> Any,
)

inline fun <reified T : Any> ferramenta(
    nome: String, descricao: String, soLe: Boolean, apaga: Boolean, vararg campos: Pair<String, Campo>, noinline responder: (T) -> Any,
) = Ferramenta(nome, descricao, soLe, apaga, objeto(*campos), T::class.java, responder)

inline fun <reified T : Any> ferramenta(
    nome: String, descricao: String, soLe: Boolean, vararg campos: Pair<String, Campo>, noinline responder: (T) -> Any,
) = ferramenta(nome, descricao, soLe, apaga = false, *campos, responder = responder)

class SemDados
data class Numero(val id: Int)

/**
 * Descreve os dados para o Claude (JSON Schema). Os limites não se repetem aqui:
 * quem confere é a validação das classes, que devolve o motivo em português.
 */
class Campo(val esquema: Map<String, Any>, val obrigatorio: Boolean = true) {
    fun opcional() = Campo(esquema, obrigatorio = false)
}

private fun campo(tipo: String, descricao: String?, vararg extras: Pair<String, Any>) =
    Campo(mapOf("type" to tipo) + (descricao?.let { mapOf("description" to it) } ?: emptyMap()) + extras)

fun texto(descricao: String? = null, opcoes: List<String>? = null) =
    if (opcoes == null) campo("string", descricao) else campo("string", descricao, "enum" to opcoes)
fun data(descricao: String) = campo("string", descricao, "format" to "date")
fun numero(descricao: String? = null) = campo("number", descricao)
fun logico(descricao: String) = campo("boolean", descricao)
fun lista(itens: Campo, descricao: String? = null) = campo("array", descricao, "items" to itens.esquema)
fun objeto(vararg campos: Pair<String, Campo>, descricao: String? = null) = campo(
    "object", descricao,
    "properties" to campos.associate { (nome, c) -> nome to c.esquema },
    "required" to campos.filter { it.second.obrigatorio }.map { it.first },
)
