import {test,expect} from '@playwright/test';
test('descobre sala pública usando relays reais',async({browser})=>{
  test.skip(process.env.TEST_PUBLIC_RELAYS!=='1','Requer acesso aos relays públicos.');
  test.setTimeout(120000);
  const [host,guest,watcher]=await Promise.all([browser.newPage(),browser.newPage(),browser.newPage()]);
  try{
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();
    await host.getByLabel('Seu nome').fill('Mesa teste');
    await host.getByLabel('Mostrar sala publicamente').check();
    await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    await expect(host.getByLabel('Link da sala')).toBeVisible({timeout:15000});
    await guest.goto('/unop2p/');await guest.getByRole('button',{name:'Jogar com amigos'}).click();
    const listing=guest.locator('.public-room').filter({hasText:'Sala de Mesa teste'});
    await expect(listing).toBeVisible({timeout:90000});
    await listing.getByRole('button',{name:'Entrar'}).click();
    await expect(guest.getByText('Aguardando o anfitrião',{exact:false})).toBeVisible({timeout:20000});
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await watcher.goto('/unop2p/');await watcher.getByRole('button',{name:'Jogar com amigos'}).click();
    const live=watcher.locator('.public-room').filter({hasText:'Sala de Mesa teste'});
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
      await guests[i].goto(invite);await guests[i].getByLabel('Seu nome').fill(`Pessoa ${i+1}`);
      await guests[i].getByRole('button',{name:'Entrar na sala',exact:true}).click();
      await expect(host.getByText(`Pessoa ${i+1}`,{exact:true})).toBeVisible({timeout:20000});
    }
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    for(const page of pages){
      await expect(page.getByText('RODADA 1')).toBeVisible({timeout:15000});
      await expect(page.locator('.hand-cards .game-card')).toHaveCount(7);
      await expect(page.locator('[data-opponent]')).toHaveCount(3);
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
    await host.goto('/unop2p/');await host.getByRole('button',{name:'Jogar com amigos'}).click();await host.getByLabel('Seu nome').fill('Anfitriao');await host.getByRole('button',{name:'Criar sala',exact:true}).click();
    const link=await host.getByLabel('Link da sala').inputValue({timeout:15000});await guest.goto(link);await guest.getByLabel('Seu nome').fill('Convidada');await guest.getByRole('button',{name:'Entrar na sala',exact:true}).click();
    await expect(host.getByText('Sala pronta!')).toBeVisible({timeout:30000});await expect(host.getByText('Convidada',{exact:true})).toBeVisible();await expect(guest.getByText('Aguardando o anfitrião',{exact:false})).toBeVisible({timeout:25000});
    await host.getByRole('button',{name:'Iniciar partida'}).click();
    await expect(guest.getByText('RODADA 1')).toBeVisible({timeout:15000});await expect(guest.locator('.hand-cards .game-card')).toHaveCount(7);await expect(host.locator('.hand-cards .game-card')).toHaveCount(7);
    await host.locator('.board-cards .game-card.back').click();await expect(guest.locator('.turn-banner')).toHaveText('Sua vez',{timeout:15000});
  }finally{await host.close();await guest.close();}
});

test('invalid invitation is rejected before connecting',async({page})=>{
  await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar com amigos'}).click();await page.getByRole('button',{name:'Entrar',exact:true}).click();await page.getByLabel('Convite ou código da sala').fill('123');await expect(page.getByRole('button',{name:'Entrar na sala',exact:true})).toBeDisabled();
});

test('mobile hand scrolls without horizontal page overflow and preserves controls',async({page})=>{await page.setViewportSize({width:360,height:740});await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar contra o bot'}).click();await page.getByRole('button',{name:'Começar partida'}).click();const hand=page.locator('.hand-cards');await expect(hand.locator('.game-card')).toHaveCount(7);await expect(page.locator('.turn-banner')).toHaveText('Sua vez');expect(await hand.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await hand.evaluate(el=>{el.scrollLeft=el.scrollWidth});await expect(hand.locator('.game-card').last()).toBeInViewport();await expect(page.locator('.motion-layer')).toBeHidden();});

test('local privacy keeps the hand out of the interface until confirmed',async({page})=>{await page.goto('/unop2p/');await page.getByRole('button',{name:'Dois jogadores no mesmo dispositivo'}).click();await page.getByRole('button',{name:'Começar partida'}).click();await expect(page.getByRole('dialog',{name:'Passe o dispositivo'})).toBeVisible();await expect(page.locator('.hand-cards .game-card')).toHaveCount(0);await page.getByRole('button',{name:'Estou pronto para jogar'}).click();await expect(page.locator('.hand-cards .game-card')).toHaveCount(7);});


test('room links expose social preview without JavaScript',async({request})=>{
  for(const route of ['/unop2p/','/unop2p/?room=0123456789abcdef0123']){
    const response=await request.get(route);expect(response.ok()).toBe(true);const html=await response.text();
    expect(html).toContain('property="og:title"');expect(html).toContain('property="og:description"');expect(html).toContain('property="og:image" content="https://vitormartinsalves.github.io/unop2p/social-preview-v1.jpg"');
  }
  const artwork=await request.get('/unop2p/social-preview-v1.jpg');expect(artwork.ok()).toBe(true);expect(artwork.headers()['content-type']).toContain('image/jpeg');const bytes=await artwork.body();expect(bytes[0]).toBe(255);expect(bytes[1]).toBe(216);expect(bytes.length).toBeLessThan(300000);
});
