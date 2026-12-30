# Projeto Volumoso

> **© 2026 Rafael Antônio. Todos os direitos reservados.**
>
> O código está à vista, mas **não é de uso livre**. É proibido copiar, replicar, usar, modificar ou publicar este projeto, inteiro ou em partes, sem autorização por escrito de Rafael Antônio. Tudo aqui é protegido pela Lei do Software (nº 9.609/1998), pela Lei de Direitos Autorais (nº 9.610/1998), pela LGPD (nº 13.709/2018) e pelas demais leis citadas no **[aviso completo](LICENSE.md)**.
>
> Quer contribuir? Só com o conhecimento e a aprovação dele, **antes** do envio. *Pull request* sem aprovação será desconsiderado: veja [como contribuir](CONTRIBUTING.md).

## Sobre este repositório

Repositório **oficial** do **Projeto Volumoso**, público e já na **versão final**. Ela substitui a versão beta.

A partir de agora, tudo o que for implementado é documentado aqui: o que mudou, quando e por quê. O registro está em [MUDANCAS.md](MUDANCAS.md) e serve para apresentar o projeto e justificar cada alteração.

O desenvolvimento da fase beta fica num repositório privado, porque guarda dados pessoais e internos e as etapas de teste. São mais de 170 commits, que não aparecem aqui. Por isso o histórico daqui começa nesta versão, também nos *pull requests* e nas publicações.

## O que é

Stage zones das gaiolas do volumoso, com saída para a vaga e chegada.

Três telas, sem nada instalado, sem custo e sem login:

- **Painel**: o galpão em três dimensões, ao vivo, no computador do gestor.
- **Coletor**: Zebra, Honeywell ou celular.
- **Teste**: confere a rede e o aparelho.

As telas ficam no GitHub Pages. Os dados ficam numa planilha Google, e um script da planilha responde ao site (sem tela).

O coletor lê o QR original da gaiola, a etiqueta que a operação já usa. O QR da expedição e os 600 QR próprios, para gaiola sem etiqueta (`qr/gaiolas.pdf`, 2 por folha A4), ficam na pasta `qr/`.

- Site: `https://project-rafael-antonio.github.io/ProjetovolumososSSP025/`
- Ativar e usar: [COMO-ATIVAR.md](COMO-ATIVAR.md)
- O que mudou, e por quê: [MUDANCAS.md](MUDANCAS.md)
- Mudar alguma coisa: [ONDE-MEXER.md](ONDE-MEXER.md)
- Galpão 4D, o mapa em três dimensões. É o mapa do painel; em `galpao/`, sozinho, é uma maquete com dados de exemplo: [galpao/LEIA-ME.md](galpao/LEIA-ME.md). A planta de antes ficou de reserva: entra sozinha se o 4D não abrir, ou com `?mapa=2d` no fim do endereço
- Quem faz o quê no Galpão 4D: [equipe/PROTOCOLO.md](equipe/PROTOCOLO.md)
