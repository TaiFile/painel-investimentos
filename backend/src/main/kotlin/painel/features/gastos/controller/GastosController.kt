package painel.features.gastos.controller

import jakarta.validation.Valid
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import painel.features.gastos.dto.EscolhaDeCategoria
import painel.features.gastos.dto.NovoLimite
import painel.features.gastos.service.GastosService
import java.time.YearMonth

@RestController
@RequestMapping("/gastos")
class GastosController(private val gastos: GastosService) {
    @GetMapping
    fun ver(@RequestParam @DateTimeFormat(pattern = "yyyy-MM") mes: YearMonth?) = gastos.ver(mes)

    /** Vale para este lançamento e para os outros do mesmo lugar, inclusive os próximos. */
    @PostMapping("/categorias")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun escolher(@Valid @RequestBody e: EscolhaDeCategoria) { gastos.escolher(e) }

    @PostMapping("/limites")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun limitar(@Valid @RequestBody l: NovoLimite) { gastos.limitar(l) }
}
