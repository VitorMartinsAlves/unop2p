undefined
## Mesa imersiva em primeira pessoa

- Cartas com espessura e frente/verso texturizados, leque em espaço 3D, seleção por raycasting e trajetórias de compra/jogada pela diferença entre estados autorizados. Só as cartas próprias e a quantidade do oponente chegam ao renderizador.
- Dois humanoides GLB com esqueleto e dedos por Quaternius (CC0). Poses de assento e IK analítica de braços, respiração com AnimationMixer e reações simples. Veja [créditos](public/assets/licenses/ASSETS.md).
- HUD compacto, indicadores projetados no espaço, controles 2D acessíveis com foco do teclado e fallback integral caso WebGL ou modelos falhem. Modo automático, Ultra/Alto/Médio/Baixo/Off, pausa em aba oculta, redução de movimento, carregamento sob demanda e limites de resolução.
- Novos azulejos instanciados, normal map procedural, MSAA em render target nos perfis altos, mobiliário e objetos. Os efeitos existentes de atmosfera, reflexo planar, raymarch volumétrico, PMREM, partículas e motion blur por câmera continuam ativos.
- Limites: não há captura facial, rig facial para piscar, animações dedicadas de dedos para cada carta, SSAO ou lightmap dedicado. O pó e a iluminação volumétrica são aproximações e a posição da mão é controlada por IK. Não há medição de FPS em GPU física. A versão mantém 2 jogadores; não introduz backend.

- Perfil automático ajusta a resolução com base no intervalo de frames observado. Contornos das cartas válidas e sombras de contato aproximadas; blending de respiração e reação por AnimationMixer.
- Áudio sintético original opcional: ruído suave de ambiente, cartas e feedback de eventos; controles de volume geral, ambiente e efeitos. Não contém gravações externas ou música.
