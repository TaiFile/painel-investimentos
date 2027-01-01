package painel.features.evolucao.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import painel.common.ErroDePedido
import painel.features.evolucao.dto.RespostaPrecos
import painel.features.evolucao.service.EvolucaoService
import painel.features.indices.service.Periodo

private const val TUDO = "tudo"

@RestController
class EvolucaoController(private val evolucao: EvolucaoService) {
    @GetMapping("/evolucao")
    fun evoluir(@RequestParam(defaultValue = TUDO) periodo: String, @RequestParam ticker: String?, @RequestParam comparar: String?) =
        evolucao.evoluir(ler(periodo), ticker, comparar)

    @GetMapping("/ganhos")
    fun ganhos(@RequestParam ticker: String?) = evolucao.ganhos(ticker)

    @GetMapping("/ativos/{ticker}/precos")
    fun precos(@PathVariable ticker: String, @RequestParam(defaultValue = "1a") periodo: String) = RespostaPrecos(evolucao.precos(ticker, ler(periodo)))

    private fun ler(periodo: String) = if (periodo == TUDO) null
        else Periodo.de(periodo) ?: throw ErroDePedido("periodo: Use ${Periodo.entries.joinToString { it.codigo }} ou $TUDO.")
}
