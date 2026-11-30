# Contraprova · Auditor de manchetes econômicas

Prova de conceito de engenharia de prompt. Três títulos publicados no Brasil, duas instruções e um modelo escolhido por quem roda o experimento. A interface permite abrir a publicação original, examinar uma síntese da fonte primária e comparar seu julgamento ao gabarito proposto.

## Abrir a demo

Na pasta do projeto, execute `python3 -m http.server 8000 --bind 127.0.0.1` e abra http://127.0.0.1:8000. A interface usa HTML, CSS e JavaScript nativos. Os casos e as instruções ficam em arquivos JSON versionáveis. Links de fontes abrem em outra aba.

## Comparar os prompts

Com Ollama em execução local e um modelo já instalado, use `ollama list` para consultar o nome. Execute `python3 scripts/avaliar.py --modelo NOME_DO_MODELO`. Importe o arquivo gerado, `resultados.json`, no laboratório da demo. O script realiza seis chamadas ao modelo local, com temperatura zero, seed 42 e o mesmo formato de resposta nos dois prompts. Os campos de entrada são manchete, data e sínteses numeradas. O gabarito fica fora das chamadas.

A comparação conta acertos de rótulo por versão. Confira separadamente se a justificativa usa bem a evidência selecionada. Três casos de desenvolvimento permitem inspecionar o comportamento do modelo. Uma estimativa de desempenho requer casos reservados e revisão independente das anotações. Para replicar resultados, registre também versão do Ollama e digest do modelo. A distribuição inicial vem sem resultados de inferência.

## Critério editorial

O objeto da análise é o título publicado em relação à ficha fornecida. Os gabaritos são propostas interpretativas e as fichas são paráfrases. Cada caso inclui dois links para conferência. O título do ministério é comunicação institucional. As datas indicam publicação original; as páginas dos veículos podem receber atualizações.

- **Sustentada** quando a evidência cobre todas as alegações materiais.
- **Escopo ampliado** quando a leitura literal extrapola a população ou o período documentado.
- **Evidência insuficiente** quando falta informação para avaliar uma alegação material, inclusive uma atribuição causal.
- **Contradita** quando um dado explícito é incompatível com a ficha. O conjunto inicial não tem caso dessa classe.

Em um título composto, uma alegação causal sem suporte torna a evidência insuficiente para o conjunto. A justificativa deve preservar as partes verificadas. O caso sobre desemprego ilustra uma ambiguidade de linguagem: a própria reportagem informa o início da série. O caso sobre fome conserva a interpretação da FAO e explicita os limites de identificação causal da ficha.

## Estrutura

- `dados/casos.json` reúne títulos, datas, proveniência, sínteses e critérios.
- `dados/prompts.json` armazena as instruções que variam entre V1 e V2. O contrato de saída comum está em `scripts/avaliar.py`.
- `scripts/avaliar.py` executa o experimento com a biblioteca padrão do Python 3.
- `index.html`, `app.js` e `style.css` formam a interface estática.
