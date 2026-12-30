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
- **P2P:** anfitrião cria oferta; convidado cola oferta e gera resposta; anfitrião cola resposta. Quando o DataChannel abre, o anfitrião inicia a partida.
- Combine cor/número/ação, compre quando necessário e declare UNO ao ficar com uma carta.

## Arquitetura

- `src/game/engine.ts`: motor de regras isolado, cópia de estado por ação.
- `src/game/bot.ts`: decisão do adversário local.
- `src/network/peer.ts`: WebRTC com sinalização manual e coleta ICE.
- `src/App.tsx`: interface, estado e orquestração de partidas.
- `src/ui/Card.tsx`: cartas originais baseadas em CSS.

## Privacidade e limitações

O anfitrião valida ações e envia somente o estado filtrado de cada cliente. Não é um sistema antitrapaça contra o próprio anfitrião. STUN público não substitui TURN; NATs restritivos podem impedir conexão. As trocas de oferta/resposta são manuais, e redes desconectadas exigem nova negociação. Não existe armazenamento em servidor.

## Publicação

Configure GitHub Pages com **GitHub Actions** como origem. A workflow em `.github/workflows/deploy.yml` publica `dist` sob `/unop2p/` a cada push em main.

## Testes

`npm test` executa Vitest. Testes de dois navegadores e ICE em redes reais exigem ambiente com conectividade de ponta a ponta.

## Roadmap

- Reconexão assistida e retomada persistente.
- Salas para três e quatro jogadores em topologia P2P.
- Estatísticas persistentes no dispositivo.
- Histórico e revanche sincronizada entre pares.

## Nota legal

Este é um jogo independente, não afiliado nem endossado pelos titulares da marca UNO. As artes foram criadas para o projeto.
