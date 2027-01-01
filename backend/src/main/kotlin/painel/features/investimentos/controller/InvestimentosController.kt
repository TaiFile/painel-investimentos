package painel.features.investimentos.controller

import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import painel.features.investimentos.dto.EscolhaDeInvestimento
import painel.features.investimentos.service.InvestimentosService

@RestController
@RequestMapping("/investimentos")
class InvestimentosController(private val investimentos: InvestimentosService) {
    @GetMapping
    fun listar() = investimentos.listar()

    /** Desligado, o investimento sai de todas as contas do painel. Nada é apagado. */
    @PostMapping("/escolhas")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun escolher(@Valid @RequestBody e: EscolhaDeInvestimento) { investimentos.escolher(e) }
}
