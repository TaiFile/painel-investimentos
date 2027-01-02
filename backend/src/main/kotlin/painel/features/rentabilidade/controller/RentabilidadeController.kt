package painel.features.rentabilidade.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RestController
import painel.features.rentabilidade.service.RentabilidadeService

@RestController
class RentabilidadeController(private val rentabilidade: RentabilidadeService) {
    /** Dos últimos 12 meses, ou desde o primeiro investimento conhecido. */
    @GetMapping("/rentabilidade")
    fun ver() = rentabilidade.ver()
}
