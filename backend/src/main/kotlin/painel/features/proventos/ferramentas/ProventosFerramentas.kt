package painel.features.proventos.ferramentas

import org.springframework.stereotype.Component
import painel.common.Criado
import painel.features.proventos.dto.NovoProvento
import painel.features.proventos.dto.TipoProvento
import painel.features.proventos.service.ProventosService
import painel.mcp.Ferramentas
import painel.mcp.SemDados
import painel.mcp.data
import painel.mcp.ferramenta
import painel.mcp.numero
import painel.mcp.texto

@Component
class ProventosFerramentas(private val proventos: ProventosService) : Ferramentas {
    override fun lista() = listOf(
        ferramenta<SemDados>("listar_proventos", "Lista rendimentos, dividendos e JCP recebidos.", soLe = true) { proventos.listar() },

        ferramenta<NovoProvento>(
            "registrar_provento", "Registra um rendimento, dividendo ou JCP que já caiu na conta.", soLe = false,
            "data" to data("Data do pagamento, AAAA-MM-DD"),
            "ticker" to texto("Código na B3, como PETR4"),
            "tipo" to texto(opcoes = TipoProvento.entries.map { it.texto }),
            "valor" to numero("Total recebido, em reais"),
        ) { Criado(proventos.registrar(it)) },
    )
}
