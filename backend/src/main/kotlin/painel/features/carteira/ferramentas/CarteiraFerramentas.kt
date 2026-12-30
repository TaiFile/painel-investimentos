package painel.features.carteira.ferramentas

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.fasterxml.jackson.annotation.JsonUnwrapped
import org.springframework.stereotype.Component
import painel.features.carteira.dto.Painel
import painel.features.carteira.service.CarteiraService
import painel.mcp.Ferramentas
import painel.mcp.data
import painel.mcp.ferramenta
import java.time.LocalDate

/** O histórico é longo e só serve ao gráfico, então o Claude não o recebe. */
class PainelResumido(@get:JsonUnwrapped @get:JsonIgnoreProperties("historico") val painel: Painel)

@Component
class CarteiraFerramentas(private val carteira: CarteiraService) : Ferramentas {
    data class Filtro(val data: LocalDate? = null)

    override fun lista() = listOf(
        ferramenta<Filtro>(
            "ver_carteira", "Mostra posições, preço médio, totais e o relatório gravado. Sem data, usa o mais recente.",
            soLe = true, "data" to data("AAAA-MM-DD").opcional(),
        ) { PainelResumido(carteira.ver(it.data)) },
    )
}
