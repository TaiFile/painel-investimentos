package painel.features.fechamentos.ferramentas

import org.springframework.stereotype.Component
import painel.features.carteira.ferramentas.PainelResumido
import painel.features.carteira.service.CarteiraService
import painel.features.fechamentos.dto.NovoFechamento
import painel.features.fechamentos.service.FechamentosService
import painel.mcp.Ferramentas
import painel.mcp.data
import painel.mcp.ferramenta
import painel.mcp.lista
import painel.mcp.numero
import painel.mcp.objeto
import painel.mcp.texto

@Component
class FechamentosFerramentas(private val fechamentos: FechamentosService, private val carteira: CarteiraService) : Ferramentas {
    override fun lista() = listOf(
        ferramenta<NovoFechamento>(
            "registrar_fechamento",
            "Grava preços e resumo de um pregão. Chame ver_carteira antes, para saber quais ativos precisam de preço. " +
                "Use somente preços de fechamento com data confirmada; nunca estime. Repetir a data substitui o relatório daquele dia.",
            soLe = false, apaga = true,
            "data" to data("Dia do pregão, AAAA-MM-DD"),
            "cotacoes" to lista(objeto(
                "ticker" to texto("Código na B3, como PETR4"),
                "preco" to numero("Preço de fechamento do dia"),
                "precoAnterior" to numero("Fechamento do pregão anterior. Omita se não tiver certeza.").opcional(),
            )),
            "ibovespaPct" to numero("Variação do Ibovespa no dia, em %").opcional(),
            "resumo" to objeto(
                "destaques" to lista(objeto("titulo" to texto("Até 80 letras"), "texto" to texto("Até 400 letras")), "Até 6"),
                "fiqueDeOlho" to lista(texto("Até 300 letras"), "Até 6").opcional(),
                "fontes" to lista(objeto("titulo" to texto("Até 120 letras"), "url" to texto("Começa com https://")), "Até 20").opcional(),
                descricao = "O que mexeu com a carteira, em linguagem simples",
            ).opcional(),
        ) { fechamentos.registrar(it); PainelResumido(carteira.ver(it.data)) },
    )
}
