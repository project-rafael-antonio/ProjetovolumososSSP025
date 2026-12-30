# O que mudou, e por quê

O registro oficial do Projeto Volumoso, a partir da versão final. Cada mudança entra no alto, com a data, o motivo e o que muda no uso.

## 30/12/2026 · Coletor: menos calor e sem travar

| Mudança | Por quê | O que muda no uso |
|---|---|---|
| A câmera descansa entre uma leitura e outra | O celular e o tablet esquentavam em uns 15 minutos. Quanto mais lento o aparelho ficava, mais a página se ocupava só de ler, até travar | No aparelho rápido, nada. No aparelho quente, a leitura fica mais espaçada, e a tela continua respondendo ao toque |
| A câmera que cai volta sozinha | Com o aparelho quente, o sistema pode desligar a câmera. A imagem ficava parada para sempre | Aparece "A câmera parou. Ligando de novo…" e ela volta |
| Se o leitor de QR do aparelho parar de responder, outro assume | A câmera ficava ligada, mas não lia mais nada | A leitura volta em segundos |
| A mesma etiqueta parada na frente conta uma vez só, mesmo no aparelho lento | Com a leitura muito lenta, ela podia contar de novo sozinha | Nenhuma contagem a mais |
| Depois de 30 segundos sem uso, a linha amarela do visor some | Ela fazia a tela ser redesenhada o tempo todo, à toa | Volta no primeiro toque ou bip |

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
