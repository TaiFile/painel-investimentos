package painel.features.carteira.service

import painel.common.ErroDePedido
import painel.common.paraReais
import painel.features.carteira.dto.Painel
import painel.features.carteira.dto.PontoHistorico
import painel.features.carteira.dto.Posicao
import painel.features.carteira.repository.Dados
import painel.features.carteira.repository.LinhaCotacao
import java.time.LocalDate

private fun pct(parte: Double, base: Double) = if (base > 0) parte / base * 100 else 0.0

/** Função pura: recebe o que está no banco e devolve o painel pronto. */
fun montarPainel(dados: Dados, dataPedida: LocalDate? = null): Painel {
    val datas = dados.fechamentos.map { it.data }
    if (dataPedida != null && dataPedida !in datas) throw ErroDePedido("Não há relatório gravado em $dataPedida.")
    val data = dataPedida ?: datas.lastOrNull()
    val limite = data ?: LocalDate.MAX
    // No relatório mais recente, operações posteriores a ele também contam.
    val limiteOperacoes = if (dataPedida != null && dataPedida != datas.last()) dataPedida else LocalDate.MAX

    val porTicker = dados.ativos.associateBy { it.ticker }
    val (saldos, lucroRealizado) = calcularSaldos(dados.operacoes.filter { it.data <= limiteOperacoes })
    val ultima = dados.cotacoes.filter { it.data <= limite }.associateBy { it.ticker } // a última de cada um vence

    var valor = 0.0; var investido = 0.0; var dia = 0.0; var baseDia = 0.0
    val semPrecoDoDia = mutableListOf<String>()

    val posicoes = saldos.filterValues { it.quantidade > 0 }.map { (ticker, s) ->
        val c = ultima[ticker]
        val doDia = c != null && c.data == data
        val anterior = c?.centavosAnterior?.takeIf { doDia }
        val v = c?.let { it.centavos * s.quantidade }
        val d = anterior?.let { (c.centavos - it) * s.quantidade }
        if (!doDia) semPrecoDoDia += ticker
        // Sem preço nenhum, o ativo fica fora do valor e do investido, para o resultado não mentir.
        if (v != null) { valor += v; investido += s.custo }
        if (d != null) { dia += d; baseDia += anterior * s.quantidade }
        val a = porTicker.getValue(ticker)
        Posicao(
            ticker, a.nome, a.classe, s.quantidade,
            custo = paraReais(s.custo),
            precoMedio = paraReais(s.custo / s.quantidade),
            preco = c?.let { paraReais(it.centavos) },
            dataPreco = c?.data,
            precoAntigo = c != null && !doDia,
            valor = v?.let(::paraReais),
            diaValor = d?.let(::paraReais),
            diaPct = anterior?.let { pct((c.centavos - it).toDouble(), it.toDouble()) },
            resultado = v?.let { paraReais(it - s.custo) },
            resultadoPct = v?.let { pct(it - s.custo, s.custo) },
        )
    }.sortedByDescending { it.valor ?: 0.0 }

    val fechamento = dados.fechamentos.find { it.data == data }
    return Painel(
        data, datas,
        valor = paraReais(valor),
        investido = paraReais(investido),
        resultado = paraReais(valor - investido),
        resultadoPct = pct(valor - investido, investido),
        diaValor = if (baseDia > 0) paraReais(dia) else null,
        diaPct = if (baseDia > 0) pct(dia, baseDia) else null,
        ibovespaPct = fechamento?.ibovespaPct,
        semPrecoDoDia,
        lucroRealizado = paraReais(lucroRealizado),
        proventos = paraReais(dados.proventos.filter { it.data <= limiteOperacoes }.sumOf { it.centavos }),
        posicoes,
        resumo = fechamento?.resumo,
        historico = montarHistorico(dados),
        desligados = dados.desligados,
    )
}

private fun montarHistorico(dados: Dados): List<PontoHistorico> {
    val precos = mutableMapOf<String, LinhaCotacao>()
    var i = 0
    return dados.fechamentos.map { (data, ibovespaPct) ->
        while (i < dados.cotacoes.size && dados.cotacoes[i].data <= data) dados.cotacoes[i++].let { precos[it.ticker] = it }
        var valor = 0.0; var investido = 0.0; var dia = 0.0; var baseDia = 0.0
        for ((ticker, s) in calcularSaldos(dados.operacoes.filter { it.data <= data }).porTicker) {
            val p = precos[ticker]
            if (p == null || s.quantidade == 0.0) continue
            valor += p.centavos * s.quantidade
            investido += s.custo
            if (p.data == data && p.centavosAnterior != null) {
                dia += (p.centavos - p.centavosAnterior) * s.quantidade
                baseDia += p.centavosAnterior * s.quantidade
            }
        }
        PontoHistorico(data, paraReais(valor), paraReais(investido), if (baseDia > 0) pct(dia, baseDia) else null, ibovespaPct)
    }
}
