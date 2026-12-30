# Protocolo P2P

O anfitrião registra o código da sala no PeerJS e recebe conexões individuais de convidados. Ele mantém o estado autoritativo, atribui até quatro posições e valida ações usando a identidade da conexão, não uma identidade fornecida na mensagem. Para cada convidado, envia uma visão própria com apenas sua mão; espectadores recebem uma visão sem mãos ou baralho.

Pessoas que entram durante uma rodada assistem. Quando há vaga, os jogadores ativos podem aprovar o reinício por maioria simples. Cada conexão tem no máximo um voto; espectadores não votam. Na mesa cheia, espectadores aguardam o fim da rodada e têm prioridade na próxima. A saída de um jogador ativo também abre votação para reiniciar com quem permanece.

O diretório público usa uma sala Trystero separada e anúncios temporários entre navegadores, sem publicar cartas. A sala desaparece após a desconexão ou expiração do anúncio. Esse mecanismo depende de relays públicos e conexões WebRTC; pode haver atraso ou falha de descoberta, e o convite direto continua disponível.

## Limites

O anfitrião precisa permanecer conectado e pode inspecionar o baralho; não há garantia de jogo justo contra um anfitrião malicioso. Não há migração de anfitrião nem recuperação persistente da partida. A detecção de fechamento abrupto depende da rede e pode demorar. Redes restritivas podem exigir TURN configurado.
