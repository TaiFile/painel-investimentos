package painel.features.comparativo.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import painel.features.comparativo.service.ComparativoService
import java.time.LocalDate

@RestController
class ComparativoController(private val comparativo: ComparativoService) {
    /** Sem [desde], um ano. */
    @GetMapping("/comparativo")
    fun ver(@RequestParam desde: LocalDate?) = comparativo.desde(desde)
}
