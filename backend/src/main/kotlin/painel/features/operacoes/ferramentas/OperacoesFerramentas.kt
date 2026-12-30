package painel.features.operacoes.ferramentas

import org.springframework.stereotype.Component
import painel.common.Classe
import painel.common.Criado
import painel.features.operacoes.dto.NovaOperacao
import painel.features.operacoes.dto.TipoOperacao
import painel.features.operacoes.service.OperacoesService
import painel.mcp.Ferramentas
import painel.mcp.Numero
import painel.mcp.SemDados
import painel.mcp.data
import painel.mcp.ferramenta
import painel.mcp.logico
import painel.mcp.numero
import painel.mcp.texto

@Component
class OperacoesFerramentas(private val operacoes: OperacoesService) : Ferramentas {
    override fun lista() = listOf(
        ferramenta<SemDados>("listar_operacoes", "Lista compras e vendas, com o número de cada uma.", soLe = true) { operacoes.listar() },

        ferramenta<NovaOperacao>(
            "registrar_operacao", "Registra uma compra ou venda que a pessoa informou. Não executa nada na corretora.", soLe = false,
            "data" to data("Data da operação, AAAA-MM-DD"),
            "ticker" to texto("Código na B3, como PETR4"),
            "tipo" to texto(opcoes = TipoOperacao.entries.map { it.texto }),
            "quantidade" to numero(),
            "precoUnitario" to numero("Preço por unidade, em reais"),
            "nome" to texto("Obrigatório só para ativo que ainda não existe no painel").opcional(),
            "classe" to texto(opcoes = Classe.entries.map { it.texto }).opcional(),
            "permitirRepetida" to logico("Use true só se a pessoa confirmou que fez duas operações iguais").opcional(),
        ) { Criado(operacoes.registrar(it)) },

        ferramenta<Numero>(
            "excluir_operacao", "Apaga uma compra ou venda lançada por engano. Confirme com a pessoa antes.", soLe = false, apaga = true,
            "id" to numero(),
        ) { operacoes.excluir(it.id); mapOf("excluida" to it.id) },
    )
}
