# Contraprova · Auditor de manchetes econômicas

Prova de conceito de engenharia de prompt. Três títulos publicados no Brasil, duas instruções e um modelo escolhido por quem roda o experimento. A interface permite abrir a publicação original, examinar uma síntese da fonte primária e comparar seu julgamento ao gabarito proposto.

## Abrir a demo

Na pasta do projeto, execute:

```bash
npx --yes http-server . -a 127.0.0.1 -p 8000 -c-1
```

Abra [a demo local](http://127.0.0.1:8000/). Se preferir usar a biblioteca padrão do Python, execute `python3 -m http.server 8000 --bind 127.0.0.1`. A interface usa módulos JavaScript nativos e lê os arquivos JSON pelo mesmo servidor.

## Explorar a redação

- **Auditor de manchetes** reúne as três publicações originais, seu indicador, as evidências e o gabarito editorial. O navegador guarda seu último veredito para cada caso.
- **Mesa de edição** oferece quatro títulos de exercício por ficha. Troque um trecho para examinar o indicador, o período, a população ou uma alegação causal. Cada versão tem um parecer e aponta a evidência decisiva. Os títulos editados são exemplos autorais.
- **Plantão às cegas** sorteia seis títulos de exercício, dois por ficha, com os quatro tipos de veredito representados. A cada voto, registre a confiança entre 25% e 100%. O fechamento mostra acertos, confiança média e permite baixar um parecer em Markdown com as fontes. A rodada pode ser retomada no mesmo navegador e endereço.
- **Laboratório de prompts** mostra como um mesmo placar pode esconder conclusões opostas por caso. O botão **Explorar exemplo** usa seis respostas escritas à mão. Para examinar uma execução real, importe o JSON do avaliador.

## Rodar um experimento

Com Ollama em execução e um modelo instalado, use `ollama list` para consultar seu nome. Substitua `MODELO` em:

```bash
python3 scripts/avaliar.py --modelo MODELO
```

Para testar uma hipótese própria, escreva a V3 na oficina, inspecione as mensagens e baixe `prompt-v3.txt`. Com o arquivo na pasta do projeto, execute:

```bash
python3 scripts/avaliar.py --modelo MODELO --prompt-extra prompt-v3.txt
```

Importe `resultados.json` no Laboratório. O modo padrão produz seis respostas no formato 1, compatível com os relatórios anteriores. Com V3, o formato 2 registra as três instruções, as opções do modelo e nove respostas. Para guardar várias execuções, use `--saida caminho.json`. O arquivo final é escrito após a última resposta válida. A interface lê os arquivos importados no navegador.

As versões recebem as mesmas evidências, o mesmo contrato de saída, temperatura zero e seed 42. O gabarito fica fora das mensagens. Três fichas permitem estudar erros concretos. Para estimar desempenho fora do piloto, use casos reservados e revisão independente das anotações. Para replicar uma execução, registre a versão do Ollama e o digest do modelo.

## Critério editorial

O objeto da análise é o título publicado em relação à ficha fornecida. Os gabaritos são propostas interpretativas e as fichas são paráfrases. Cada caso inclui dois links para conferência. O título do ministério é comunicação institucional. As datas indicam publicação original; as páginas dos veículos podem receber atualizações.

- **Sustentada** quando a evidência cobre todas as alegações materiais.
- **Escopo ampliado** quando a leitura literal extrapola a população ou o período documentado.
- **Evidência insuficiente** quando falta informação para avaliar uma alegação material, inclusive uma atribuição causal.
- **Contradita** quando um dado explícito é incompatível com a ficha. Esse rótulo aparece nos exercícios da Mesa e do Plantão.

Em um título composto, uma alegação causal sem suporte torna a evidência insuficiente para o conjunto. A justificativa deve preservar as partes verificadas. O caso sobre desemprego ilustra uma ambiguidade de linguagem: a própria reportagem informa o início da série. O caso sobre fome conserva a interpretação da FAO e explicita os limites de identificação causal da ficha.

## Estrutura

- `dados/casos.json` reúne títulos, datas, proveniência, sínteses e critérios.
- `dados/prompts.json` armazena as instruções que variam entre V1 e V2. O contrato de saída comum está em `scripts/avaliar.py`.
- `scripts/avaliar.py` executa o experimento com a biblioteca padrão do Python 3.
- `dados/edicao.json` guarda as variações editoriais, `dados/exemplo.json` traz a comparação didática e `dados/contrato.json` define as instruções comuns do experimento.
- `index.html`, `style.css`, `app.js` e os módulos em `js/` formam a interface estática.
