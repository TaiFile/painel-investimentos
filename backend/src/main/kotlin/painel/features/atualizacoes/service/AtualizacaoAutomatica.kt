package painel.features.atualizacoes.service

import org.slf4j.LoggerFactory
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.annotation.Configuration
import org.springframework.context.event.EventListener
import org.springframework.scheduling.annotation.EnableScheduling
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.features.atualizacoes.dto.Tarefa
import painel.features.atualizacoes.repository.AtualizacoesRepository
import painel.features.corretora.service.CorretoraService
import painel.features.gastos.service.GastosService
import painel.features.rendafixa.service.RendaFixaService
import painel.infrastructure.Banco
import java.time.Clock
import java.time.DayOfWeek
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

@Service
class AtualizacaoAutomatica(
    private val precos: PrecosAutomaticos, private val banco: Banco,
    private val rendimentos: RendimentosDoBanco, private val rendaFixa: RendaFixaService, private val gastos: GastosService, private val corretora: CorretoraService, private val anotacoes: AtualizacoesRepository, private val relogio: Clock,
) {
    private val log = LoggerFactory.getLogger(javaClass)
    private val vez = ReentrantLock()

    private val tentativas = ConcurrentHashMap<Tarefa, Tentativa>()

    /** Uma parte que falha não impede a outra. */
    fun rodar(aoLigar: Boolean = false) = vez.withLock {
        // O banco vem antes: pode trazer uma compra ou um título que ainda não tem preço.
        if (banco.ligado && (aoLigar || !leuHaPouco())) lerBanco()
        tentar(Tarefa.PRECOS) { precos.atualizar() }
        tentar(Tarefa.TESOURO) { rendaFixa.atualizarTesouro() }
    }

    /** Só o que passou da hora. Vale também para o horário perdido enquanto o computador dormia. */
    fun oQueVenceu() = vez.withLock {
        val agora = LocalDateTime.now(relogio)
        val doBanco = banco.ligado && venceu(Tarefa.RENDIMENTOS, ultimoHorario(agora, HORARIOS_DO_BANCO, soDiasUteis = false))
        val osPrecos = venceu(Tarefa.PRECOS, ultimoHorario(agora, HORARIOS_DOS_PRECOS, soDiasUteis = true))
        if (doBanco) lerBanco()
        if (doBanco || osPrecos) tentar(Tarefa.PRECOS) { precos.atualizar() }
        if (doBanco || osPrecos) tentar(Tarefa.TESOURO) { rendaFixa.atualizarTesouro() }
    }

    private fun lerBanco() = tentar(Tarefa.RENDIMENTOS) {
        // Um ano, para achar os depósitos antigos dos cofrinhos.
        val desde = LocalDate.now(relogio).minusYears(1)
        val dados = banco.ler(desde)
        // Antes dos rendimentos, que só entram em ativo cadastrado.
        log.info("Compras e vendas novas na corretora: {}.", corretora.gravar(dados))
        log.info("Rendimentos novos no extrato: {}.", rendimentos.gravar(dados))
        rendaFixa.gravar(dados)
        gastos.gravar(dados, desde)
        true
    }

    private fun leuHaPouco() = anotacoes.ver(Tarefa.RENDIMENTOS)?.let { it.erro == null && it.em != null && it.em > relogio.instant() - Duration.ofHours(6) } ?: false

    /** O que falhou não espera o próximo horário: tenta de novo em meia hora. */
    private fun venceu(tarefa: Tarefa, horario: LocalDateTime): Boolean {
        val t = tentativas[tarefa] ?: return true
        return t.em < horario || (t.falhou && t.em < LocalDateTime.now(relogio).minusMinutes(30))
    }

    private fun tentar(tarefa: Tarefa, fazer: () -> Boolean) {
        try {
            if (fazer()) anotacoes.deuCerto(tarefa)
            tentativas[tarefa] = Tentativa(LocalDateTime.now(relogio), falhou = false)
        } catch (e: Exception) {
            if (e is ErroDePedido) log.warn("Atualização de {}: {}", tarefa.texto, e.message) else log.error("Atualização de {} falhou", tarefa.texto, e)
            anotacoes.falhou(tarefa, (e as? ErroDePedido)?.message ?: "Algo falhou no servidor. Veja os logs do backend.")
            tentativas[tarefa] = Tentativa(LocalDateTime.now(relogio), falhou = true)
        }
    }
}

private class Tentativa(val em: LocalDateTime, val falhou: Boolean)

/** De hora em hora no pregão. Às 10h30 já há preço, e às 18h30 o do fechamento. */
private val HORARIOS_DOS_PRECOS = (10..18).map { LocalTime.of(it, 30) }
/** A Pluggy renova os dados uma vez por dia, em uma hora que varia. Todos os dias, porque gasto acontece também no fim de semana. */
private val HORARIOS_DO_BANCO = (7..22 step 3).map { LocalTime.of(it, 0) }

/** Função pura: o horário mais recente que já passou. */
fun ultimoHorario(agora: LocalDateTime, horarios: List<LocalTime>, soDiasUteis: Boolean): LocalDateTime =
    generateSequence(agora.toLocalDate()) { it.minusDays(1) }.filter { !soDiasUteis || it.dayOfWeek < DayOfWeek.SATURDAY }
        .flatMap { dia -> horarios.sortedDescending().map { dia.atTime(it) } }.first { it <= agora }

/** Tudo ao ligar e, depois, o que for vencendo. Conferir de 5 em 5 minutos não busca nada se nada venceu. */
@Component
@ConditionalOnProperty("painel.atualizar-ao-ligar")
class Agenda(private val atualizacao: AtualizacaoAutomatica) {
    @Scheduled(fixedDelay = 5, initialDelay = 5, timeUnit = TimeUnit.MINUTES)
    fun conferir() = atualizacao.oQueVenceu()

    @EventListener(ApplicationReadyEvent::class)
    fun aoLigar() { Thread.startVirtualThread { atualizacao.rodar(aoLigar = true) } }
}

@Configuration
@EnableScheduling
@ConditionalOnProperty("painel.atualizar-ao-ligar")
class LigarAgenda
