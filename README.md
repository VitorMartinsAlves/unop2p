# UNOP2P

Jogo de cartas no navegador, com partidas para duas pessoas contra o bot ou no mesmo dispositivo, e para duas a quatro pessoas online por conexão P2P.

Salas públicas são anunciadas entre navegadores via Trystero e relays públicos; a disponibilidade depende desses serviços e da conectividade WebRTC. O anfitrião deve manter a sala aberta. Quem entrar durante uma rodada assiste sem acesso às mãos e, se houver vaga, os jogadores podem votar para reiniciar e incluí-lo. Em mesa cheia, espectadores aguardam a rodada seguinte.

A mesa utiliza interface 2D com suporte a teclado, dispositivos móveis e preferência por movimento reduzido. O áudio sintético é opcional e possui controles de volume geral, ambiente e efeitos.

## Desenvolvimento

Instale as dependências com `npm install` e inicie o servidor com `npm run dev`. Para verificar o projeto, use `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e `npm run test:e2e`.

Consulte [as regras](docs/rules.md) e [o protocolo](docs/protocol.md) para mais detalhes.
