# Protocolo P2P

O anfitrião registra o código da sala no PeerJS e recebe conexões individuais de convidados. Ele mantém o estado autoritativo, atribui até quatro posições e valida ações usando a identidade da conexão, não uma identidade fornecida na mensagem. Para cada convidado, envia uma visão própria com apenas sua mão; espectadores recebem uma visão sem mãos ou baralho.

Pessoas que entram durante uma rodada assistem. Quando há vaga, os jogadores ativos podem aprovar o reinício por maioria simples. Espectadores não votam. A saída de um jogador ativo também abre votação para reiniciar com quem permanece. Ao fim de uma rodada, a revanche começa quando todos os jogadores da partida estiverem presentes e confirmarem. Quem está na fila tem prioridade na rodada seguinte em partidas livres ou após o fim de uma série.

O convidado guarda na aba uma credencial aleatória por sala. Ao perder a conexão, pode voltar pelo mesmo convite e retomar o assento e a mão enquanto o anfitrião mantiver aquela composição de jogadores. O anfitrião vincula a nova conexão à credencial e não divulga essa credencial na lista de participantes.

A lista da sala inclui avatares, regras, formato e confirmações da revanche. O estado público inclui o placar da série e até seis ações recentes, sem revelar cartas compradas. Reações usam uma lista fixa de emojis e são encaminhadas pelo anfitrião com limite por jogador.

O diretório público usa uma sala Trystero separada e anúncios temporários entre navegadores, sem publicar cartas. A sala desaparece após a desconexão ou expiração do anúncio. Esse mecanismo depende de relays públicos e conexões WebRTC; pode haver atraso ou falha de descoberta, e o convite direto continua disponível.

## Limites

O anfitrião precisa manter a página aberta e pode inspecionar o baralho; não há garantia de jogo justo contra um anfitrião malicioso. Não há migração de anfitrião nem recuperação após fechar a sala. A detecção de fechamento abrupto depende da rede e pode demorar. Redes restritivas podem exigir TURN configurado.
