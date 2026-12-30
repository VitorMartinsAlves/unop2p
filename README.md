# UNOP2P

Jogo de cartas inspirado no clássico, com arte própria, React, TypeScript e WebRTC. Hospedagem estática pelo GitHub Pages. Sem backend proprietário.

## Executar

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

## Como jogar

- **Bot:** partida com adversário local.
- **Local:** duas pessoas no mesmo navegador, alternando as mãos com tela de privacidade.
- **P2P:** anfitrião cria uma sala, copia o link e envia ao convidado. O convidado abre o link, informa o nome e entra. A sinalização é automática pelo PeerJS Cloud; quando os dois estão conectados, o anfitrião inicia a partida.
- Combine cor/número/ação, compre quando necessário e declare UNO ao ficar com uma carta.

## Arquitetura

- `src/game/engine.ts`: motor de regras isolado, cópia de estado por ação.
- `src/game/bot.ts`: decisão do adversário local.
- `src/network/peer.ts`: WebRTC DataChannel via PeerJS, com sinalização automática e convites aleatórios de 80 bits.
- `src/App.tsx`: interface, estado e orquestração de partidas.
- `src/ui/Card.tsx`: cartas originais baseadas em CSS.

## Privacidade e limitações

O anfitrião valida ações e envia somente o estado filtrado de cada cliente. Não é um sistema antitrapaça contra o próprio anfitrião. STUN público não substitui TURN; NATs restritivos podem impedir conexão. PeerJS Cloud é um serviço público e gratuito de sinalização, sem garantia de disponibilidade; a lógica da partida não roda nele. O convite funciona enquanto o anfitrião mantém a sala aberta. A reconexão ao mesmo link é possível enquanto o anfitrião mantém o estado em memória. Não existe armazenamento de partidas em servidor.

## TURN opcional (redes restritivas)

A sinalização do PeerJS Cloud não inclui TURN gratuito. A partida funciona por STUN quando as redes conseguem estabelecer o canal direto. Para ampliar a conectividade sem hospedar um servidor, crie uma credencial no plano gratuito do [Open Relay](https://www.metered.ca/tools/openrelay/). Acesse Settings → Secrets and variables → Actions → Variables no GitHub e configure:

- `VITE_METERED_APP`: subdomínio da aplicação Metered (sem `.metered.live`).
- `VITE_METERED_TURN_KEY`: somente a API key da credencial TURN, destinada ao uso no frontend, gerada em TURN → Get credential → Show API Key. **Nunca use a Secret Key administrativa.** Essa chave fica visível no bundle estático; monitore a franquia, limite o uso e rotacione a credencial se necessário.

Execute a workflow Pages novamente. A aplicação obtém STUN/TURN no momento de abrir a conexão; se a configuração estiver ausente ou indisponível, usa STUN. O relay, quando necessário, encaminha tráfego WebRTC criptografado. O plano gratuito, seus limites e a disponibilidade são definidos pelo provedor. Veja a [documentação](https://www.metered.ca/docs/turn-server-service/quickstart/).

## Publicação

Configure GitHub Pages com **GitHub Actions** como origem. A workflow em `.github/workflows/deploy.yml` publica `dist` sob `/unop2p/` a cada push em main.

## Testes

`npm test` executa Vitest. `npm run test:e2e` usa Playwright e um PeerServer local exclusivo de testes para validar a conexão WebRTC entre dois navegadores sem depender do serviço público. A conectividade entre redes reais precisa ser validada separadamente.

## Roadmap

- Reconexão assistida e retomada persistente.
- Salas para três e quatro jogadores em topologia P2P.
- Estatísticas persistentes no dispositivo.
- Histórico e revanche sincronizada entre pares.

## Nota legal

Este é um jogo independente, não afiliado nem endossado pelos titulares da marca UNO. As artes foram criadas para o projeto.

## Cenário 3D de boteco

Cenário original procedural com mesa redonda, cadeiras de plástico, geladeiras, balcão, copos, azulejos e rua ao entardecer. Renderização isolada em Three.js/WebGL 2; interface e regras permanecem em React.

- Slope masking pela normal do terreno, materiais PBR e emissivos, shadow mapping PCF, iluminação por ambiente PMREM.
- Atmosfera analítica Sky, iluminação volumétrica aproximada por raymarching limitado pela profundidade, reflexos planares do piso.
- Partículas atualizadas na GPU e motion blur de câmera por reprojeção de profundidade (não é blur por objeto).
- Auto/Alto/Leve/Off, resolução limitada e redução do movimento conforme preferência do dispositivo. WebGL indisponível: fallback CSS. A aba invisível pausa a renderização. Não requer API ou servidor adicional.
