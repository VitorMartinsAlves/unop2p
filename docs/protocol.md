# Protocolo P2P

A sala é host-authoritative: o convidado envia `{kind:'action',id,action}`; o anfitrião valida com o motor e envia `{kind:'state',id,view}` contendo somente a mão autorizada para o convidado. Identificadores monotônicos eliminam duplicatas recebidas na sessão. Mensagens malformadas são rejeitadas. O canal WebRTC é ordenado e confiável.

A sinalização inicial é manual: o anfitrião exporta a oferta SDP após coleta ICE completa, o convidado responde com SDP e o anfitrião importa a resposta. O DataChannel precisa estar realmente aberto para enviar dados.

## Limites

Não há TURN, reconexão transparente, snapshot persistente ou recuperação automática se o anfitrião cair. O host pode inspecionar o baralho; o protocolo não garante justiça criptográfica. Regras e verificação antitrapaça avançadas são melhorias futuras.
