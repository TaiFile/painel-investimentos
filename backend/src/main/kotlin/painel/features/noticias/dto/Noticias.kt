package painel.features.noticias.dto

import com.fasterxml.jackson.annotation.JsonValue
import java.time.Instant

enum class Tema(@get:JsonValue val texto: String) { BRASIL("brasil"), BITCOIN("bitcoin") }
/** [ativos]: quais ativos da carteira o título cita. É calculado a cada pedido, não guardado. */
data class Noticia(val titulo: String, val url: String, val publicadaEm: Instant, val fonte: String, val tema: Tema, val ativos: List<String> = emptyList())
data class Noticias(val noticias: List<Noticia>, val falhas: List<String>)
