package painel.features.detalheativo.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RestController
import painel.features.detalheativo.service.DetalheAtivoService

@RestController
class DetalheAtivoController(private val detalhe: DetalheAtivoService) {
    @GetMapping("/ativos/{ticker}")
    fun ver(@PathVariable ticker: String) = detalhe.ver(ticker)
}
