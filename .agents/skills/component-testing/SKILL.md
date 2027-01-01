---
name: component-testing
description: Use ao criar, alterar ou corrigir teste em frontend/tests/ ou e2e/ (Vitest, Testing Library, MSW ou Playwright), ao escolher entre teste de tela e de navegador, e quando um teste do front falha ou é intermitente.
---

# Testar o front

Quando testar e o que é obrigatório: `docs/TESTES.md`.

## Qual teste usar

| O que verificar | Onde | Modelo |
|---|---|---|
| Conta, filtro ou formatação | `frontend/tests/unit/` | `regras.test.ts`, `calculadoras.test.ts` |
| Componente isolado, com propriedades | `frontend/tests/unit/` | `componentes.test.tsx` |
| Página, navegação, formulário e falha da API | `frontend/tests/integration/` | `app.test.tsx`, `mercado.test.tsx` |
| Todo fluxo que a pessoa faz na tela e largura no celular | `e2e/fluxos/` | `operacoes.spec.ts` |

Comece pelo mais simples que pegaria o erro. Fluxo novo ou alterado também ganha um teste no navegador: o caminho que dá certo e a recusa mais importante. Combinações de valores ficam nos unitários.

## Tela com a API simulada

O teste abre o aplicativo inteiro, com a rede simulada pelo MSW:

```tsx
test('ganhos: avisa quando a API falha', async () => {
  servidor.use(http.get(`${A}/ganhos`, () => HttpResponse.json({ erro: 'Tente mais tarde.' }, { status: 500 })))
  await abrir('#/ativos')
  expect(await screen.findByText('Tente mais tarde.')).toBeInTheDocument()
})
```

- `setupServer`, no topo do arquivo, tem as respostas padrão. `servidor.use` troca uma só naquele teste.
- Página que passa a chamar uma rota nova precisa dela no `setupServer` dos arquivos que a abrem. Se aparecer "O servidor do painel não respondeu", falta uma.
- `abrir(rota)` abre a página e devolve o `userEvent`.
- `painel()` e `posicao()`, em `tests/apoio/exemplos.ts`, montam dados inventados: passe só o que importa para o caso.
- O `Intl` põe espaço inseparável depois de `R$`. Compare com `limpo(...)`.
- Encontre pelo papel e pelo nome, como a pessoa: `getByRole('button', { name: 'Registrar operação' })`.
- Espere com `findBy` ou `waitFor`, nunca com tempo fixo.
- Ativos abre em cartões. Os testes gravam `painel:ver-ativos` para abrir em lista; o de cartões desfaz isso.

O `jsdom` não aplica o CSS nem calcula layout. `tests/apoio/preparar.ts` completa o que falta nele, como `showModal`. Largura, quebra e gráfico ajustado se testam no navegador.

## Navegador

- Rode só por `./testar.sh e2e`: os testes apagam o banco, e a trava em `e2e/apoio/painel.ts` só aceita o `painel_teste`.
- Use o `test` de `e2e/apoio/painel.ts`, não o do Playwright. Ele limpa o banco antes de cada teste e oferece `mcp`, para gravar como o Claude.
- `importarExtrato`, `registrar`, `linha` e `cartao` já existem lá. `sql` grava direto no banco de teste o que não dá para criar pela tela.
- Gastos e Renda fixa vêm do banco da pessoa. Use `gravarGastos` e `gravarRendaFixa`, de `e2e/apoio/extrato-do-banco.ts`, que gravam um extrato inventado.
- Preço, índice, taxa e notícia vêm da internet: simule a resposta com `page.route`, como em `mercado.spec.ts`. O resto usa o backend real.
- Use `await expect(...)`, que espera. Medida lida uma vez, como a largura, só depois que a página terminou de carregar.
- Falhou? O relatório fica em `e2e/resultado/relatorio/index.html`.

## O teste serve?

Quebre de propósito a linha que ele protege e veja-o falhar. Se continuar passando, ele não testa o que diz. Desfaça a quebra depois.

## Comandos

```bash
cd frontend
npm ci                                         # só na primeira vez
npm test                                       # unitários e telas
npx vitest run tests/unit/regras.test.ts       # um arquivo
npx vitest run -t 'excluir só acontece'        # um teste
```

Da raiz, `./testar.sh unit`, `integracao` e `e2e` rodam no Docker.
