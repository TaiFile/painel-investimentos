package painel.features.meudia

import com.fasterxml.jackson.annotation.JsonValue
import org.springframework.stereotype.Service
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.features.carteira.CarteiraRepository
import painel.features.carteira.calcularSaldos
import painel.features.indices.IndicesService
import painel.features.indices.Ponto
import painel.features.indices.nivelEm
import java.time.LocalDate

data class AtivoNoDia(val ticker: String, val variacaoPct: Double, val variacao: Double)
enum class TipoDePonto(@get:JsonValue val texto: String) { QUEDA_NO_MES("queda-no-mes"), ALTA_NO_MES("alta-no-mes"), LONGE_DA_MAXIMA("longe-da-maxima"), CONCENTRACAO("concentracao") }
/** Um fato que merece o olhar da pessoa. Não diz o que fazer. */
data class PontoDeAtencao(val ticker: String, val tipo: TipoDePonto, val pct: Double)

data class MeuDia(
    val data: LocalDate?,
    val variacao: Double?,
    val variacaoPct: Double?,
    val ibovespaPct: Double?,
    /** Do que mais mexeu, em reais, ao que menos mexeu. */
    val ativos: List<AtivoNoDia>,
    val pontos: List<PontoDeAtencao>,
    /** Ativos sem preço nesse dia, que ficaram fora da conta. */
    val semPreco: List<String>,
)

private const val MUDOU_NO_MES = 10.0
private const val LONGE_DA_MAXIMA = 20.0
private const val CONCENTRADO = 40.0

private fun variacao(de: Double, para: Double) = (para / de - 1) * 100

/** Função pura: quantidade de cada ativo e os preços diários dele. */
fun montarMeuDia(quantidades: Map<String, Double>, precos: Map<String, List<Ponto>>, ibovespa: List<Ponto>?): MeuDia {
    val data = precos.values.maxOfOrNull { it.last().data }
    val doDia = precos.filterValues { it.last().data == data && it.size > 1 }
    val ativos = doDia.map { (ticker, p) ->
        val (antes, agora) = p.takeLast(2).map { it.nivel }
        AtivoNoDia(ticker, variacao(antes, agora), (agora - antes) * quantidades.getValue(ticker))
    }.sortedByDescending { kotlin.math.abs(it.variacao) }
    val antes = doDia.entries.sumOf { (ticker, p) -> p[p.size - 2].nivel * quantidades.getValue(ticker) }
    val soma = ativos.sumOf { it.variacao }
    val ibovDoDia = ibovespa?.takeIf { it.size > 1 && it.last().data == data }?.takeLast(2)?.let { (a, b) -> variacao(a.nivel, b.nivel) }
    return MeuDia(
        data,
        variacao = soma.takeIf { ativos.isNotEmpty() },
        variacaoPct = if (antes > 0) soma / antes * 100 else null,
        ibovespaPct = ibovDoDia,
        ativos,
        pontos = pontosDeAtencao(quantidades, precos),
        semPreco = (quantidades.keys - doDia.keys).sorted(),
    )
}

private fun pontosDeAtencao(quantidades: Map<String, Double>, precos: Map<String, List<Ponto>>): List<PontoDeAtencao> {
    val valores = precos.mapValues { (ticker, p) -> p.last().nivel * quantidades.getValue(ticker) }
    val total = valores.values.sum()
    // Com um ativo só, ou faltando preço de algum, o peso não diz nada.
    val concentracao = if (valores.size < 2 || valores.size < quantidades.size) null else valores.maxBy { it.value }
        .let { (ticker, v) -> PontoDeAtencao(ticker, TipoDePonto.CONCENTRACAO, v / total * 100) }.takeIf { it.pct >= CONCENTRADO }

    val dosPrecos = precos.mapNotNull { (ticker, p) ->
        val (hoje, atual) = p.last()
        val noMes = p.nivelEm(hoje.minusMonths(1))?.let { variacao(it, atual) } ?: return@mapNotNull null
        val daMaxima = variacao(p.filter { it.data > hoje.minusMonths(12) }.maxOf { it.nivel }, atual)
        when { // um aviso por ativo, o mais forte
            noMes <= -MUDOU_NO_MES -> PontoDeAtencao(ticker, TipoDePonto.QUEDA_NO_MES, noMes)
            daMaxima <= -LONGE_DA_MAXIMA -> PontoDeAtencao(ticker, TipoDePonto.LONGE_DA_MAXIMA, daMaxima)
            noMes >= MUDOU_NO_MES -> PontoDeAtencao(ticker, TipoDePonto.ALTA_NO_MES, noMes)
            else -> null
        }
    }.sortedBy { it.pct }
    return listOfNotNull(concentracao) + dosPrecos
}

@Service
class MeuDiaService(private val carteira: CarteiraRepository, private val indices: IndicesService) {
    /** Usa os preços da internet, então não depende de alguém gravar o fechamento. */
    fun ver(): MeuDia {
        val quantidades = calcularSaldos(carteira.operacoes()).porTicker.mapValues { it.value.quantidade }.filterValues { it > 0 }
        val tickers = quantidades.keys.toList()
        val respostas = indices.pontos(tickers.map { indices.doAtivo(it) } + indices.ibovespa)
        val precos = tickers.zip(respostas).mapNotNull { (t, g) -> g?.let { t to it.dados } }.toMap()
        return montarMeuDia(quantidades, precos, respostas.last()?.dados)
    }
}

@RestController
class MeuDiaController(private val meuDia: MeuDiaService) {
    @GetMapping("/meu-dia")
    fun ver() = meuDia.ver()
}
