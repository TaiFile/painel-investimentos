---
name: mutation-services
description: Use ao criar ou alterar formulário, registro, exclusão, escolha que grava ou importação de arquivo no frontend/, e quando um envio duplica, perde o que foi digitado, grava valor errado ou falha sem avisar.
---

# Enviar dados

A chamada fica em `painel.api.ts`, com `enviar(corpo)` para `POST`:

```ts
registrarProvento: (p: NovoProvento) => pedir<{ id: number }>('/proventos', enviar(p)),
```

`pedir` cuida do endereço, do JSON, da resposta 204 e da mensagem de erro que veio da API. Não use `fetch` direto.

## Atualizar a tela depois

| O que mudou | Como |
|---|---|
| Algo que mexe na carteira ou em mais de uma página | ação em `acoes`, de `usePainel`, com `comRecarga` |
| Algo de uma página só | o hook da página grava e chama `repetir()`, como `useGastos` |

O componente recebe a ação por propriedade e não sabe da API.

## O formulário

Use `Dialogo`. Ele abre, envia, desativa o botão, mostra o erro sem perder o que foi digitado e fecha no sucesso. Modelos: `NovoRendimento`, o mais simples, e `NovaOperacao`, que reage enquanto a pessoa digita.

1. Campos com `name` e `defaultValue`, lidos do `FormData`. Só use estado se a tela reage à digitação.
2. Cada campo dentro do próprio `label`, em `.campos`.
3. Número é texto com `inputMode="decimal"`, convertido por `lerNumero`, que entende `1.000,50`.
4. Data com `max={hojeEmSaoPaulo()}`.
5. `required` e limites ajudam a pessoa, mas quem valida é a API.

## Casos que dão errado

- **`lerNumero` devolve `NaN`** para texto inválido, e `NaN` vira `null` no JSON. Em campo obrigatório a API recusa; em campo que aceita `null`, o erro passa como "vazio". Confira antes de enviar.
- **Repetição**: a API recusa operação igual. `NovaOperacao` mostra a confirmação e só então manda `permitirRepetida`.
- **Exclusão**: `confirm` com o nome do item e a data, como em `ListaLancamentos`.
- **Gravação fora do `Dialogo`** (chave, seletor): trate a falha você mesmo, com `role="alert"`, e limpe o aviso quando der certo. Veja `Configuracoes` e `ListaDeMovimentos`.
- **Arquivo**: siga `ImportarB3`, que limpa o campo no fim para aceitar o mesmo arquivo de novo.
- **Valor calculado**, como total ou preço médio: não envie. O backend calcula.

## Validação

Teste o corpo exato enviado, a recusa da API com os campos preservados e, em exclusão, que nada é enviado sem confirmar. Modelos em `app.test.tsx`: `registrar operação envia números certos e atualiza a tela` e `excluir só acontece depois de confirmar`.

Para testar à mão, só no `./dev.sh`, nunca no painel de verdade.
