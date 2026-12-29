package painel.features.focus

import org.springframework.stereotype.Service
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.common.emParalelo
import painel.infrastructure.Fontes
import tools.jackson.databind.json.JsonMapper
import tools.jackson.databind.node.NullNode
import java.time.Duration

/** Mediana do mercado para o fim de cada ano, em %. */
data class ProjecaoAnual(val ano: Int, val valor: Double)
data class Coleta(val data: String, val projecoes: List<ProjecaoAnual>)
data class Projecoes(val data: String, val selic: List<ProjecaoAnual>, val ipca: List<ProjecaoAnual>)
data class Focus(val data: String, val selic: List<ProjecaoAnual>, val ipca: List<ProjecaoAnual>, val antigo: Boolean)

/** API de Expectativas do Banco Central, de onde sai o Relatório Focus. */
private fun endereco(indicador: String) =
    "https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais" +
        // baseCalculo 0 é a que o relatório publica: respostas dos últimos 30 dias.
        "?\$filter=Indicador%20eq%20'$indicador'%20and%20baseCalculo%20eq%200&\$orderby=Data%20desc&\$top=20&\$format=json&\$select=Data,DataReferencia,Mediana"

/** A resposta traz vários dias. Fica só com o mais recente. */
fun lerExpectativas(texto: String): Coleta {
    val linhas = JsonMapper().readTree(texto).path("value").toList()
    val data = linhas.maxOfOrNull { it.path("Data").asString() }
    val projecoes = linhas.filter { it.path("Data").asString() == data && it.path("Mediana").isNumber && Regex("\\d{4}").matches(it.path("DataReferencia").asString()) }
        .map { ProjecaoAnual(it.path("DataReferencia").asString().toInt(), it.path("Mediana").asDouble()) }.sortedBy { it.ano }
    check(data != null && projecoes.isNotEmpty()) { "a resposta veio sem projeções" }
    return Coleta(data, projecoes)
}

@Service
class FocusService(private val fontes: Fontes) {
    /** [agora] ignora a validade do cache; o backend usa ao ligar. */
    fun ler(agora: Boolean = false): Focus? {
        val g = fontes.comCache<Projecoes>("focus", if (agora) Duration.ZERO else Duration.ofHours(6)) {
            val (selic, ipca) = listOf("Selic", "IPCA").emParalelo { lerExpectativas(fontes.baixar(endereco(it))) }
            Projecoes(minOf(selic.data, ipca.data), selic.projecoes, ipca.projecoes)
        }
        return g?.let { (p, antigo) -> Focus(p.data, p.selic, p.ipca, antigo) }
    }
}

@RestController
class FocusController(private val focus: FocusService) {
    /** O JSON é null quando o Banco Central não respondeu e nunca respondeu antes. */
    @GetMapping("/focus")
    fun ler(): Any = focus.ler() ?: NullNode.instance
}
