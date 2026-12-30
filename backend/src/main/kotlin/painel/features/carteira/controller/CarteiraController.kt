package painel.features.carteira.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import painel.features.carteira.service.CarteiraService
import java.time.LocalDate

@RestController
class CarteiraController(private val carteira: CarteiraService) {
    @GetMapping("/painel")
    fun ver(@RequestParam data: LocalDate?) = carteira.ver(data)
}
