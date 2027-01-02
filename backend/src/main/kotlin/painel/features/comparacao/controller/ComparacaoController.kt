package painel.features.comparacao.controller

import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import painel.features.comparacao.dto.RespostaComparacao
import painel.features.comparacao.service.ComparacaoService
import java.time.LocalDate

@RestController
class ComparacaoController(private val servico: ComparacaoService) {
    @GetMapping("/comparacao")
    fun comparar(@RequestParam data: LocalDate?) = RespostaComparacao(servico.comparar(data))
}
