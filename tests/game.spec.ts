import {test,expect,type Locator,type Page} from '@playwright/test';

async function startSeededRound(trigger:Locator,seed:number){
  await trigger.evaluate((button,initialSeed)=>{
    let value=initialSeed;
    const random=Math.random;
    Math.random=()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/2**32);
    try{button.click();}finally{Math.random=random;}
  },seed);
}

async function startSeededBotMatch(page:Page,seed:number){
  await page.goto('/unop2p/');
  await page.getByRole('button',{name:'Jogar contra o bot'}).click();
  await startSeededRound(page.getByRole('button',{name:'Começar partida'}),seed);
}
test('descobre sala pública usando relays reais',async({browser})=>{
  test.skip(process.env.TEST_PUBLIC_RELAYS!=='1','Requer acesso aos relays públicos.');
  test.setTimeout(120000);
  const [host,guest,watcher]=await Promise.all([browser.newPage(),browser.newPage(),browser.newPage()]);
  try{
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByLabel('Seu nome').fill('Mesa teste');
    await host.getByLabel('Nome da sala (opcional)').fill('Baralho de quarta');
    await host.getByLabel('Mostrar sala publicamente').check();
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    await expect(host.getByLabel('Link da sala')).toBeVisible({timeout:15000});
    await guest.goto('/unop2p/');await guest.getByRole('button',{name:'Jogar com amigos'}).click();
    const listing=guest.locator('.public-room').filter({hasText:'Baralho de quarta'});
    await expect(listing).toBeVisible({timeout:90000});
    await listing.getByRole('button',{name:'Entrar'}).click();
    await expect(guest.getByText('Aguardando o anfitrião',{exact:false})).toBeVisible({timeout:20000});
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await watcher.goto('/unop2p/');await watcher.getByRole('button',{name:'Jogar com amigos'}).click();
    const live=watcher.locator('.public-room').filter({hasText:'Baralho de quarta'});
    await expect(live.getByText('Partida em andamento · assistir')).toBeVisible({timeout:90000});
    await live.getByRole('button',{name:'Entrar'}).click();
    await expect(watcher.getByText('Você está assistindo')).toBeVisible({timeout:20000});
  }finally{await Promise.all([host.close(),guest.close(),watcher.close()]);}
});
test('saída de jogador permite votar por nova rodada',async({browser})=>{
  test.setTimeout(90000);
  const pages=await Promise.all(Array.from({length:3},()=>browser.newPage()));
  try{
    const [host,first,second]=pages;
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    const invite=await host.getByLabel('Link da sala').inputValue({timeout:15000});
    for(const [page,name] of [[first,'Primeiro'],[second,'Segundo']] as const){
      await page.goto(invite);await page.getByLabel('Seu nome').fill(name);
      await page.getByRole('button',{name:'Entrar na sala',exact:true}).click();
      await expect(host.getByText(name,{exact:true})).toBeVisible({timeout:20000});
    }
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await expect(first.locator('.hand-cards .game-card')).toHaveCount(7);
    await second.getByRole('button',{name:'Voltar ao menu'}).click();
    await expect(host.getByRole('button',{name:'Votar para reiniciar'})).toBeVisible({timeout:15000});
    await host.getByRole('button',{name:'Votar para reiniciar'}).click();
    await first.getByRole('button',{name:'Votar para reiniciar'}).click();
    await expect(host.locator('[data-opponent]')).toHaveCount(1,{timeout:15000});
  }finally{await Promise.all(pages.map(page=>page.close()));}
});
test('mesa cheia permite assistir sem propor reinício sem vaga',async({browser})=>{
  test.setTimeout(90000);
  const pages=await Promise.all(Array.from({length:5},()=>browser.newPage()));
  try{
    const [host,...others]=pages;
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    const invite=await host.getByLabel('Link da sala').inputValue({timeout:15000});
    for(let i=0;i<3;i++){
      await others[i].goto(invite);await others[i].getByLabel('Seu nome').fill(`Pessoa ${i+1}`);
      await others[i].getByRole('button',{name:'Entrar na sala',exact:true}).click();
      await expect(host.getByText(`Pessoa ${i+1}`,{exact:true})).toBeVisible({timeout:20000});
    }
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await others[3].goto(invite);await others[3].getByLabel('Seu nome').fill('Na fila');
    await others[3].getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await expect(others[3].getByText('Você está assistindo')).toBeVisible({timeout:20000});
    await expect(others[3].locator('.hand-cards .game-card')).toHaveCount(0);
    await expect(others[3].locator('[data-seat="south"]')).toBeVisible();
    await expect(host.getByRole('button',{name:'Votar para reiniciar'})).toHaveCount(0);
  }finally{await Promise.all(pages.map(page=>page.close()));}
});
test('quem chega durante a partida assiste e entra após votação',async({browser})=>{
  test.setTimeout(90000);
  const [host,guest,spectator]=await Promise.all([browser.newPage(),browser.newPage(),browser.newPage()]);
  try{
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    const invite=await host.getByLabel('Link da sala').inputValue({timeout:15000});
    await guest.goto(invite);await guest.getByLabel('Seu nome').fill('Primeira pessoa');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await expect(host.getByText('Primeira pessoa',{exact:true})).toBeVisible({timeout:20000});
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await expect(guest.locator('.hand-cards .game-card')).toHaveCount(7);
    await spectator.goto(invite);await spectator.getByLabel('Seu nome').fill('Nova pessoa');
    await spectator.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await expect(spectator.getByText('Você está assistindo')).toBeVisible({timeout:20000});
    await expect(spectator.locator('.hand-cards .game-card')).toHaveCount(0);
    await expect(host.getByText('Reiniciar para incluir quem está aguardando? 0/2 votos')).toBeVisible();
    await host.getByRole('button',{name:'Votar para reiniciar'}).click();
    await expect(guest.getByText('Reiniciar para incluir quem está aguardando? 1/2 votos')).toBeVisible();
    await guest.getByRole('button',{name:'Votar para reiniciar'}).click();
    await expect(spectator.locator('.hand-cards .game-card')).toHaveCount(7,{timeout:15000});
    await expect(spectator.locator('[data-opponent]')).toHaveCount(2);
    await expect(spectator.locator('[data-seat="west"], [data-seat="east"]')).toHaveCount(2);
  }finally{await Promise.all([host.close(),guest.close(),spectator.close()]);}
});
test('quatro pessoas entram na mesma sala e recebem apenas suas cartas',async({browser})=>{
  test.setTimeout(90000);
  const pages=await Promise.all(Array.from({length:4},()=>browser.newPage()));
  try{
    const [host,...guests]=pages;
    await host.setViewportSize({width:360,height:740});
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByLabel('Seu nome').fill('Anfitrião');await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    const invite=await host.getByLabel('Link da sala').inputValue({timeout:15000});
    for(let i=0;i<guests.length;i++){
      await guests[i].goto(invite);await guests[i].getByLabel('Seu nome').fill(i===0?'Anfitrião':`Pessoa ${i+1}`);
      await guests[i].getByRole('button',{name:'Entrar na sala',exact:true}).click();
      await expect(host.locator('.lobby-person')).toHaveCount(i+2,{timeout:20000});
    }
    const rosterAvatars=await host.locator('.lobby-person [data-avatar]').evaluateAll(avatars=>avatars.map(avatar=>avatar.getAttribute('data-avatar')));
    expect(new Set(rosterAvatars).size).toBe(4);
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    for(const page of pages){
      await expect(page.getByText('RODADA 1')).toBeVisible({timeout:15000});
      await expect(page.locator('.hand-cards .game-card')).toHaveCount(7);
      await expect(page.locator('[data-opponent]')).toHaveCount(3);
      const tableAvatars=await page.locator('[data-table] [data-avatar]').evaluateAll(avatars=>avatars.map(avatar=>avatar.getAttribute('data-avatar')));
      expect(tableAvatars.sort()).toEqual([...rosterAvatars].sort());
      const west=page.locator('[data-seat="west"]');
      const east=page.locator('[data-seat="east"]');
      const north=page.locator('[data-seat="north"]');
      const piles=(await page.locator('.board-cards').boundingBox())!;
      const compact=page===host;
      if(compact){
        for(const seat of [west,north,east]){
          const bounds=(await seat.boundingBox())!;
          expect(bounds.y+bounds.height).toBeLessThan(piles.y);
        }
      }else{
        const left=(await west.boundingBox())!;
        expect(left.x+left.width).toBeLessThan(piles.x);
        expect((await east.boundingBox())!.x).toBeGreaterThan(piles.x+piles.width);
        expect((await north.boundingBox())!.y).toBeLessThan(piles.y);
      }
      await expect(west.locator('.opponent-cards .game-card.back')).toHaveCount(7);
      const angles=await west.locator('.opponent-card').evaluateAll(cards=>cards.map(card=>getComputedStyle(card).transform));
      expect(new Set(angles).size).toBe(7);
      expect(await west.evaluate(seat=>getComputedStyle(seat).getPropertyValue('--seat-angle'))).toBe(compact?'19deg':'53deg');
      expect(await east.evaluate(seat=>getComputedStyle(seat).getPropertyValue('--seat-angle'))).toBe(compact?'-19deg':'-53deg');
      expect(await north.evaluate(seat=>getComputedStyle(seat).getPropertyValue('--seat-angle'))).toBe('0deg');
    }
    expect(await host.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
    await host.locator('.board-cards .game-card.back').click();
    await expect(guests[0].locator('.turn-banner')).toHaveText('Sua vez',{timeout:15000});
    await guests[0].locator('.board-cards .game-card.back').click();
    await expect(guests[1].locator('.turn-banner')).toHaveText('Sua vez',{timeout:15000});
  }finally{await Promise.all(pages.map(page=>page.close()));}
});
test('mesa permanece 2D mesmo com preferência antiga de cenário',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('unop2p_visual_quality','ultra'));
  await page.goto('/unop2p/');
  await expect(page.getByLabel('Qualidade do cenário 3D')).toHaveCount(0);
  await page.getByRole('button',{name:'Jogar contra o bot'}).click();
  await page.getByRole('button',{name:'Começar partida'}).click();
  await expect(page.locator('.hand-cards .game-card')).toHaveCount(7);
  await expect(page.locator('.board-cards .game-card.back')).toBeEnabled();
  await expect(page.locator('.bar-scene, canvas')).toHaveCount(0);
});
test('home to bot match',async({page})=>{await page.goto('/unop2p/');await expect(page.getByRole('heading',{name:/A mesa é sua/})).toBeVisible();await page.getByRole('button',{name:'Jogar contra o bot'}).click();await page.getByRole('button',{name:'Começar partida'}).click();await expect(page.getByText('RODADA 1')).toBeVisible();await expect(page.getByText('Descarte',{exact:true})).toBeVisible();});test('a room creates a shareable short invitation',async({page})=>{
  await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar com amigos'}).click();await page.getByRole('button',{name:'Criar sala',exact:true}).click();
  const link=page.getByLabel('Link da sala');await expect(link).toBeVisible({timeout:15000});
  const invite=new URL(await link.inputValue());expect(invite.pathname).toBe('/unop2p/');expect(invite.searchParams.get('room')).toMatch(/^[a-f0-9]{20}$/);
  await expect(page.getByText('Aguardando jogador…')).toBeVisible();
  await expect(page.getByRole('button',{name:'Copiar link'})).toBeEnabled();
});

test('two browsers join by invitation and synchronize real WebRTC game',async({browser})=>{
  test.setTimeout(90000);const host=await browser.newPage();const guest=await browser.newPage();
  try{
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();await host.getByLabel('Seu nome').fill('Anfitriao');await host.getByLabel('Nome da sala (opcional)').fill('Cartas de sexta');await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    const link=await host.getByLabel('Link da sala').inputValue({timeout:15000});await guest.goto(link);await guest.getByLabel('Seu nome').fill('Convidada');await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await expect(host.getByText('Sala pronta!')).toBeVisible({timeout:30000});await expect(host.getByText('Convidada',{exact:true})).toBeVisible();await expect(guest.getByText('Aguardando o anfitrião',{exact:false})).toBeVisible({timeout:25000});
    for(const page of [host,guest])await expect(page.getByText('Cartas de sexta',{exact:true})).toBeVisible();
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await expect(guest.getByText('RODADA 1')).toBeVisible({timeout:15000});await expect(guest.locator('.hand-cards .game-card')).toHaveCount(7);await expect(host.locator('.hand-cards .game-card')).toHaveCount(7);
    await expect(guest.locator('[data-flight]')).toHaveCount(0);
    await host.locator('.board-cards .game-card.back').click();
    await expect(guest.locator('[data-opponent="p0"] [data-reaction="draw"]')).toBeVisible();
    await expect(guest.locator('.turn-banner')).toHaveText('Sua vez',{timeout:15000});
    await expect(host.locator('.your-badge [data-reaction="draw"]')).toBeVisible();
  }finally{await host.close();await guest.close();}
});

test('invalid invitation is rejected before connecting',async({page})=>{
  await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar com amigos'}).click();await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByLabel('Convite ou código da sala').fill('123');await expect(page.getByRole('button',{name:'Entrar na sala',exact:true})).toBeDisabled();
});

test('mobile hand scrolls with buttons and keeps a full-width action dock',async({page})=>{
  await page.setViewportSize({width:320,height:800});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/unop2p/');
  await page.getByRole('button',{name:'Jogar contra o bot'}).click();
  await page.getByRole('button',{name:'Começar partida'}).click();
  const hand=page.locator('.hand-cards');
  await expect(hand.locator('.game-card')).toHaveCount(7);
  await expect(page.locator('.turn-banner')).toHaveText('Sua vez');
  const dock=(await page.locator('.hand-area').boundingBox())!;
  expect(dock.x).toBe(0);
  expect(dock.width).toBe(320);
  expect(dock.y+dock.height).toBe(800);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Próximas cartas'}).click();
  await expect(hand.locator('.game-card').last()).toBeInViewport({ratio:.9});
  await page.getByRole('button',{name:'Cartas anteriores'}).click();
  await expect(hand.locator('.game-card').first()).toBeInViewport({ratio:.9});
  await expect(page.locator('.motion-layer')).toBeHidden();
  await page.getByRole('button',{name:'Comprar',exact:true}).click();
  await expect(hand.locator('.game-card')).toHaveCount(8);
});

test('cartas da home entram e flutuam brevemente sem controles de reprodução',async({page})=>{
  await page.goto('/unop2p/');
  const entry=page.locator('.floating-card').first();
  const drift=entry.locator('.hero-card-drift');
  await expect(entry).toHaveCSS('animation-name','hero-deal');
  await expect(drift).toHaveCSS('animation-name','hero-idle');
  await expect(drift).toHaveCSS('animation-iteration-count','2');
  await expect(page.getByRole('button',{name:/pausar|retomar animação/i})).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(drift).toHaveCSS('animation-name','none');
});

test('cada carta especial dispara seu efeito no descarte',async({page})=>{
  await page.setViewportSize({width:360,height:740});
  const specials=[
    {kind:'draw2',label:'Comprar duas',seed:2,mark:'+2'},
    {kind:'draw4',label:'Coringa comprar quatro',seed:2,mark:'+4',color:true},
    {kind:'skip',label:'Bloqueio',seed:14,mark:'⊘'},
    {kind:'reverse',label:'Inversão',seed:9,mark:'⇄'},
    {kind:'wild',label:'Coringa',seed:7,mark:'✦',color:true},
  ];
  for(const {kind,label,seed,mark,color} of specials){
    await startSeededBotMatch(page,seed);
    await page.locator('.hand-slot.playable').getByRole('button',{name:new RegExp(`^Carta ${label}(,|$)`)}).first().click();
    if(color)await page.getByRole('button',{name:'Escolher Azul'}).click();
    const impact=page.locator(`[data-discard][data-impact="${kind}"]`);
    await expect(impact.locator('.impact-mark')).toHaveText(mark);
  }
});

test('jogar outro bloqueio durante o efeito mantém o descarte do tamanho de uma carta',async({page})=>{
  await startSeededBotMatch(page,81);
  const discard=page.locator('[data-discard]');
  const initialHeight=await discard.evaluate(element=>element.offsetHeight);
  const hand=page.locator('.hand-cards');
  await hand.getByRole('button',{name:'Carta Bloqueio, Vermelho'}).click();
  await expect(discard.locator('.discard-impact')).toBeVisible();
  await hand.getByRole('button',{name:'Carta Bloqueio, Verde'}).evaluate(button=>button.click());
  await expect(discard.getByRole('button',{name:'Carta Bloqueio, Verde'})).toBeVisible();
  await expect(discard.locator('.game-card')).toHaveCount(1);
  expect(await discard.evaluate(element=>element.offsetHeight)).toBe(initialHeight);
});

test('local privacy keeps the hand out of the interface until confirmed',async({page})=>{await page.goto('/unop2p/');await page.getByRole('button',{name:'Dois jogadores no mesmo dispositivo'}).click();await page.getByRole('button',{name:'Começar partida'}).click();await expect(page.getByRole('dialog',{name:'Passe o dispositivo'})).toBeVisible();await expect(page.locator('.hand-cards .game-card')).toHaveCount(0);await page.getByRole('button',{name:'Estou pronto para jogar'}).click();await expect(page.locator('.hand-cards .game-card')).toHaveCount(7);});

test('salva o nome, o personagem e a cor ao recarregar',async({page})=>{
  await page.goto('/unop2p/');
  await page.getByRole('button',{name:'Jogar contra o bot'}).click();
  await page.getByLabel('Seu nome').fill('Marina');
  await page.getByText('Seu avatar',{exact:true}).click();
  await page.getByLabel('Personagem').selectOption({label:'Fantasma'});
  await page.getByLabel('Cor do avatar').selectOption({label:'Rosa'});
  await page.reload();
  await page.getByRole('button',{name:'Jogar contra o bot'}).click();
  await expect(page.getByLabel('Seu nome')).toHaveValue('Marina');
  await expect(page.getByText('Fantasma · Rosa')).toBeVisible();
  await page.getByRole('button',{name:'Começar partida'}).click();
  await expect(page.locator('.your-badge [data-avatar]')).toHaveAttribute('data-avatar','19');
});

test('mostra as regras, sincroniza reações e devolve a mesma mão após recarregar',async({browser})=>{
  const [host,guest]=await Promise.all([browser.newPage(),browser.newPage()]);
  try{
    await host.goto('/unop2p/');
    await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByRole('button',{name:'Caos',exact:true}).click();
    await host.getByLabel('Formato da partida').selectOption('5');
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    await guest.goto(await host.getByLabel('Link da sala').inputValue());
    await guest.getByLabel('Seu nome').fill('Marina');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await expect(guest.getByRole('region',{name:'Regras da sala'})).toContainText('Caos · Melhor de 5');
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await expect(guest.locator('.hand-cards .game-card')).toHaveCount(7);
    const cardIds=()=>guest.locator('[data-card-id]').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('data-card-id')));
    const original=await cardIds();
    await guest.locator('[aria-label="Reagir com emoji"]').click();
    await guest.getByRole('button',{name:'Aplaudir'}).click();
    await expect(host.locator('[data-opponent="p1"] .avatar-emoji')).toHaveText('👏');
    await host.getByRole('button',{name:'Comprar',exact:true}).click();
    await guest.reload();
    await expect(guest.getByLabel('Seu nome')).toHaveValue('Marina');
    await guest.getByRole('button',{name:'Voltar à sala'}).click();
    await expect(guest.locator('.hand-cards .game-card')).toHaveCount(7);
    expect(await cardIds()).toEqual(original);
    await expect(guest.locator('.last-action')).toContainText('comprou uma carta');
    await guest.getByText('Histórico',{exact:true}).click();
    await expect(guest.locator('.table-history li').first()).toContainText('comprou uma carta');
    await expect(host.locator('[data-opponent]')).toHaveCount(1);
  }finally{await Promise.all([host.close(),guest.close()]);}
});

test('os dois jogadores confirmam a revanche e o placar segue para a segunda rodada',async({browser})=>{
  test.setTimeout(60000);
  const [host,guest]=await Promise.all([browser.newPage(),browser.newPage()]);
  try{
    await host.goto('/unop2p/');
    await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByRole('button',{name:'Rápido',exact:true}).click();
    await host.getByLabel('Formato da partida').selectOption('3');
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    await guest.goto(await host.getByLabel('Link da sala').inputValue());
    await guest.getByLabel('Seu nome').fill('Bia');
    await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    const start=host.getByRole('button',{name:'Iniciar partida'});
    await expect(start).toBeVisible();
    await startSeededRound(start,33);
    for(const player of [host,guest,host,guest,host,guest,guest,host,guest,host,guest,host,guest]){
      await expect(player.locator('.turn-banner')).toHaveText('Sua vez');
      const hand=player.locator('.hand-cards .game-card');
      const count=await hand.count();
      const playable=player.locator('.hand-slot.playable .game-card').first();
      if(await playable.count()){
        const wild=await playable.evaluate(card=>card.classList.contains('wild'));
        await playable.evaluate(card=>card.click());
        if(wild)await player.getByRole('button',{name:'Escolher Azul'}).click();
        await expect(hand).toHaveCount(count-1);
      }else{
        await player.getByRole('button',{name:'Comprar',exact:true}).click();
        await expect(hand).toHaveCount(count+1);
      }
    }
    await expect(host.getByRole('heading',{name:'Bia venceu!'})).toBeVisible();
    await host.getByRole('button',{name:'Pronto pra revanche'}).click();
    await expect(guest.getByText('1/2 prontos pra revanche.')).toBeVisible();
    await guest.getByRole('button',{name:'Pronto pra revanche'}).click();
    await expect(host.getByText('RODADA 2')).toBeVisible();
    await expect(guest.getByText('Melhor de 3 · 0–1')).toBeVisible();
  }finally{await Promise.all([host.close(),guest.close()]);}
});

test('room links expose social preview without JavaScript',async({request})=>{
  for(const route of ['/unop2p/','/unop2p/?room=0123456789abcdef0123']){
    const response=await request.get(route);expect(response.ok()).toBe(true);const html=await response.text();
    expect(html).toContain('property="og:title"');expect(html).toContain('property="og:description"');expect(html).toContain('property="og:image" content="https://vitormartinsalves.github.io/unop2p/social-preview-v1.jpg"');
  }
  const artwork=await request.get('/unop2p/social-preview-v1.jpg');expect(artwork.ok()).toBe(true);expect(artwork.headers()['content-type']).toContain('image/jpeg');const bytes=await artwork.body();expect(bytes[0]).toBe(255);expect(bytes[1]).toBe(216);expect(bytes.length).toBeLessThan(300000);
});

test('uma mesa rápida abre no cliente e os emotes têm animações próprias',async({page})=>{
  await page.goto('/unop2p/');
  await expect(page.locator('.landing .presence-count')).toHaveText(/^\d+ online$/);
  await page.getByRole('button',{name:'Jogar com amigos'}).click();
  const localRooms=page.locator('[data-practice-room]');
  await expect(localRooms).toHaveCount(4);
  const titles=await localRooms.locator('strong').allTextContents();
  expect(new Set(titles).size).toBe(4);
  expect(titles.every(title=>!title.startsWith('Mesa de '))).toBe(true);
  await page.locator('[data-practice-room][data-room-capacity="4"]').first().getByRole('button',{name:/Entrar em/}).click();
  await expect(page.locator('[data-opponent]')).toHaveCount(3);
  await page.locator('[aria-label="Reagir com emoji"]').click();
  await page.getByRole('button',{name:'De olho'}).click();
  await expect(page.locator('.your-badge .emote-blink')).toHaveCSS('animation-name','emote-blink');
  await page.getByRole('button',{name:'Comprar',exact:true}).click();
  await expect(page.locator('.turn-banner')).toContainText('Vez de');
  await expect(page.locator('.last-action')).not.toHaveText('Jogador 1 comprou uma carta.',{timeout:6000});
});
