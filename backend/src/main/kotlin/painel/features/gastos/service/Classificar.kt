package painel.features.gastos.service

import painel.features.gastos.dto.Categoria
import painel.features.gastos.dto.TipoMovimento
import painel.features.gastos.repository.LinhaConta
import painel.features.gastos.repository.LinhaDoBanco
import java.time.temporal.ChronoUnit
import kotlin.math.abs

/** [centavos]: positivo quando soma no tipo. Uma retirada do cofrinho é GUARDADO negativo. */
data class Classificado(val linha: LinhaDoBanco, val tipo: TipoMovimento, val centavos: Long, val categoria: Categoria?)

private const val INVESTIMENTOS = "03"
private const val RENDIMENTOS = "0306"
private const val MESMA_PESSOA = "04"
private const val TRANSFERENCIAS = "05"
private const val MESMO_BANCO = "0506"
private const val CARTAO = "0510"
private val COFRINHO = Regex("dinheiro (reservado|retirado) cofrinho .+", RegexOption.IGNORE_CASE)
private val PIX = Regex("""pix (?:recebido|enviado)(?: de| para)? (.+)""", RegexOption.IGNORE_CASE)

val LinhaDoBanco.transferencia get() = categoria.startsWith(MESMA_PESSOA) || categoria.startsWith(TRANSFERENCIAS)

/**
 * Função pura. Tudo o que chega nas contas do dia a dia é ganho, mesmo vindo de outro banco da própria pessoa.
 * O que não é ganho, gasto nem guardado fica de fora: troca entre contas conhecidas, pagamento da própria fatura e compra devolvida por inteiro.
 */
fun classificar(linhas: List<LinhaDoBanco>, contas: List<LinhaConta>, escolhidas: Map<String, Categoria>): List<Classificado> {
    val conta = contas.associateBy { it.id }
    val comCartao = contas.filter { it.cartao }.map { it.instituicao }.toSet()
    val doDiaADia = linhas.filter { !conta.getValue(it.conta).guarda }
    // Às vezes o banco não percebe que a transferência é da própria pessoa: o nome dela nas outras entrega.
    val nomes = doDiaADia.filter { it.categoria.startsWith(MESMA_PESSOA) }.mapNotNull { it.pessoa() }.toSet()
    fun LinhaDoBanco.daPropriaPessoa() = !COFRINHO.matches(descricao) && (categoria.startsWith(MESMA_PESSOA) || (categoria.startsWith(TRANSFERENCIAS) && pessoa()?.let { it in nomes } == true))
    // "Pagamento com Pix Loja X" é uma compra, mesmo quando a Pluggy diz que é pagamento de cartão.
    fun LinhaDoBanco.ehFatura() = "fatura" in descricao.lowercase() || categoria.startsWith(MESMO_BANCO) || (categoria.startsWith(CARTAO) && !descricao.startsWith("Pagamento com", ignoreCase = true))

    val dentroDaCorretora = casar(linhas.filter { conta.getValue(it.conta).guarda }) { a, b -> a.conta != b.conta }.keys
    val pares = casar(linhas.filter { it.id !in dentroDaCorretora }.filter { it.daPropriaPessoa() || (conta.getValue(it.conta).guarda && it.transferencia) }) { a, b -> a.conta != b.conta }
    val devolvidas = casar(doDiaADia.filter { !it.daPropriaPessoa() && !it.ehFatura() && !COFRINHO.matches(it.descricao) }) { a, b ->
        a.conta == b.conta && (if (a.centavos > 0) a else b).descricao.startsWith("Reembolso", ignoreCase = true)
    }

    // O mesmo lugar às vezes vem com categoria no cartão e sem categoria na conta.
    val dosLugares = doDiaADia.filter { it.centavos < 0 }.groupBy { lugar(it.descricao) }
        .mapValues { (_, l) -> l.map { categoriaDe(it.categoria, it.descricao) }.filter { it != Categoria.OUTROS }.groupingBy { it }.eachCount().maxByOrNull { it.value }?.key }
    fun categoriaDoGasto(l: LinhaDoBanco): Categoria {
        val lugar = lugar(l.descricao)
        return escolhidas[lugar] ?: categoriaDe(l.categoria, l.descricao).takeIf { it != Categoria.OUTROS } ?: dosLugares[lugar] ?: Categoria.OUTROS
    }

    return doDiaADia.mapNotNull { l ->
        val c = conta.getValue(l.conta)
        val saiu = l.centavos < 0
        fun gasto() = Classificado(l, TipoMovimento.GASTO, -l.centavos, categoriaDoGasto(l))
        when {
            l.id in devolvidas -> null
            // A compra no cartão já é o gasto. A fatura de um cartão que o painel não vê é o único sinal do que foi gasto nele.
            l.ehFatura() && (c.cartao || c.instituicao in comCartao || l.categoria.startsWith(MESMO_BANCO)) -> null
            c.cartao -> gasto()
            COFRINHO.matches(l.descricao) -> Classificado(l, TipoMovimento.GUARDADO, -l.centavos, null)
            l.daPropriaPessoa() -> when (pares[l.id]?.let { conta.getValue(it.conta).guarda }) {
                true -> Classificado(l, TipoMovimento.GUARDADO, -l.centavos, null)
                false -> null
                // Foi ou veio de um banco que o painel não vê.
                null -> Classificado(l, TipoMovimento.ENTRADA, l.centavos, null)
            }
            l.categoria.startsWith(INVESTIMENTOS) && !l.categoria.startsWith(RENDIMENTOS) -> Classificado(l, TipoMovimento.GUARDADO, -l.centavos, null)
            saiu -> gasto()
            l.descricao.startsWith("Reembolso", ignoreCase = true) || l.descricao.startsWith("Estorno", ignoreCase = true) -> gasto()
            else -> Classificado(l, TipoMovimento.ENTRADA, l.centavos, null)
        }
    }
}

/** Junta cada saída com a entrada do mesmo valor, com até dois dias de diferença. */
private fun casar(linhas: List<LinhaDoBanco>, combina: (LinhaDoBanco, LinhaDoBanco) -> Boolean): Map<String, LinhaDoBanco> {
    val pares = mutableMapOf<String, LinhaDoBanco>()
    val entradas = linhas.filter { it.centavos > 0 }.groupBy { it.centavos }
    for (saida in linhas.filter { it.centavos < 0 }) {
        fun distancia(e: LinhaDoBanco) = abs(ChronoUnit.DAYS.between(saida.data, e.data))
        val entrada = entradas[-saida.centavos].orEmpty().filter { it.id !in pares && distancia(it) <= 2 && combina(saida, it) }.minByOrNull(::distancia) ?: continue
        pares[saida.id] = entrada
        pares[entrada.id] = saida
    }
    return pares
}

private fun LinhaDoBanco.pessoa() = PIX.matchEntire(descricao)?.groupValues?.get(1)?.trim()?.lowercase()

/** "Pagamento com Pix Padaria X 123" e "Pagamento Padaria X" são o mesmo lugar. */
fun lugar(descricao: String) = descricao.lowercase()
    .replace(Regex("""^(pagamento com qr pix|pagamento com pix|pagamento de|pagamento|pix enviado para|pix enviado|reembolso de pagamento com pix|estorno de|estorno)\s+"""), "")
    .replace(Regex("""\s*(parc\w*\s*)?\d+\s*/\s*\d+\s*$"""), "").replace(Regex("""\d{3,}"""), "").replace(Regex("\\s+"), " ").trim().ifEmpty { descricao.lowercase() }

private val CATEGORIAS = mapOf(
    "10" to Categoria.MERCADO, "11" to Categoria.RESTAURANTES, "1102" to Categoria.DELIVERY, "19" to Categoria.TRANSPORTE, "17" to Categoria.CASA, "0701" to Categoria.CASA,
    "08" to Categoria.COMPRAS, "09" to Categoria.DIGITAIS, "18" to Categoria.SAUDE, "0703" to Categoria.SAUDE, "21" to Categoria.LAZER, "0704" to Categoria.LAZER, "14" to Categoria.LAZER,
    "12" to Categoria.VIAGEM, "0702" to Categoria.EDUCACAO, "0203" to Categoria.CASA, "02" to Categoria.TAXAS, "06" to Categoria.TAXAS, "15" to Categoria.TAXAS, "16" to Categoria.TAXAS,
    "0507" to Categoria.PESSOAS, "0509" to Categoria.PESSOAS, "07" to Categoria.SERVICOS, "20" to Categoria.SERVICOS)

private val ENTREGA = Regex("99\\s?food|ifood|rappi", RegexOption.IGNORE_CASE)
private val LOJA = Regex("mercado li[vb]re|ebazar", RegexOption.IGNORE_CASE)

/** O código da Pluggy vai do geral ao detalhe, de dois em dois dígitos. A descrição corrige o que ela costuma errar. */
fun categoriaDe(codigo: String, descricao: String = "") = when {
    ENTREGA.containsMatchIn(descricao) -> Categoria.DELIVERY
    LOJA.containsMatchIn(descricao) -> Categoria.COMPRAS
    "empréstimo" in descricao.lowercase() -> Categoria.TAXAS
    codigo.startsWith(TRANSFERENCIAS) && descricao.startsWith("Pix enviado", ignoreCase = true) -> Categoria.PESSOAS
    else -> pelo(codigo)
}
private fun pelo(codigo: String) = CATEGORIAS[codigo.take(4)] ?: CATEGORIAS[codigo.take(2)] ?: Categoria.OUTROS
