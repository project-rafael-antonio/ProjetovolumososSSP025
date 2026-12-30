# O que mudou, e por quê

O registro oficial do Projeto Volumoso, a partir da versão final. Cada mudança entra no alto, com a data, o motivo e o que muda no uso.

## 30/12/2026 · Versão final

A primeira versão oficial, com:

- **Painel:** o galpão em três dimensões, ao vivo, com lados, ruas, rotas, busca, Expedição, Vagas, Ver tudo, planilha do Excel e aparelhos conectados.
- **Coletor:** Stage, Saída e Chegada, no Zebra, no Honeywell ou no celular. Sem rede, ele guarda os bips e envia depois.
- **Script da planilha:** versão 3.14, em `servidor/Codigo.gs`.

O que entrou por último nesta versão:

| Mudança | Por quê | O que muda no uso |
|---|---|---|
| O coletor lê o QR original da gaiola | A operação já cola essa etiqueta: não é preciso imprimir nem digitar nada | Bipou a etiqueta, a rota aparece. Precisa do script 3.13 ou mais novo |
| Etiqueta rasgada: digitar só a rota | A gaiola não podia parar por causa de uma etiqueta ruim | Em **Digitar**, escreva `I2` |
| A saída bipada no coletor não tem mais animação no mapa | Com várias pessoas expedindo ao mesmo tempo, dos dois lados, o mapa precisa mostrar a verdade na hora, sem fila e sem peso | A gaiola some do lugar quando o painel se atualiza. A saída dada no painel continua com a animação |
| Cada bip ocupa a planilha por menos tempo (script 3.14) | Com vários coletores juntos, um esperava pelo outro | A espera entre os coletores tende a ser menor. O ganho no Google ainda não foi medido |
