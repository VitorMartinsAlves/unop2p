import {test,expect} from '@playwright/test';
test.beforeEach(async({context})=>{await context.addInitScript(()=>localStorage.setItem('unop2p_visual_quality','off'));});
test('home to bot match',async({page})=>{await page.goto('/unop2p/');await expect(page.getByRole('heading',{name:/A mesa é sua/})).toBeVisible();await page.getByRole('button',{name:'Jogar contra o bot'}).click();await page.getByRole('button',{name:'Começar partida'}).click();await expect(page.getByText('RODADA 1')).toBeVisible();await expect(page.getByText('Descarte',{exact:true})).toBeVisible();});test('a room creates a shareable short invitation',async({page})=>{
  await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar com amigos'}).click();await page.getByRole('button',{name:'Criar sala',exact:true}).click();
  const link=page.getByLabel('Link da sala');await expect(link).toBeVisible({timeout:15000});
  const invite=new URL(await link.inputValue());expect(invite.pathname).toBe('/unop2p/');expect(invite.searchParams.get('room')).toMatch(/^[a-f0-9]{20}$/);
  await expect(page.getByText('Aguardando jogador…')).toBeVisible();
  await expect(page.getByRole('button',{name:'Copiar link'})).toBeEnabled();
});

test('two browsers join by invitation and synchronize real WebRTC game',async({browser})=>{
  test.setTimeout(90000);const host=await browser.newPage();const guest=await browser.newPage();await host.addInitScript(()=>localStorage.setItem('unop2p_visual_quality','off'));await guest.addInitScript(()=>localStorage.setItem('unop2p_visual_quality','off'));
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

test('3D boteco renders with reduced motion and can be disabled',async({page})=>{
  test.setTimeout(60000);const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().includes('THREE.WebGLProgram'))errors.push(m.text());});
  await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/unop2p/');
  await page.getByLabel('Qualidade do cenário 3D').selectOption('low');
  await expect(page.locator('.bar-scene')).toHaveAttribute('data-scene-status','ready',{timeout:40000});
  const canvas=page.locator('.bar-scene canvas');await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('data-street-ready','true');
  const exterior=await page.screenshot({type:'jpeg',quality:50,path:'test-results/3d-exterior.jpg'});console.log('UNOP2P_EXTERIOR_JPEG:'+exterior.toString('base64'));
  await page.getByLabel('Qualidade do cenário 3D').selectOption('off');
  await expect(page.locator('.bar-scene canvas')).toHaveCount(0);expect(errors).toEqual([]);
});

test('immersive table loads both rigged avatars and accepts spatial deck input',async({page})=>{
  test.setTimeout(120000);const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('unop2p_sound','off');let seed=42;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};});
  await page.setViewportSize({width:960,height:540});await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar contra o bot'}).click();
  await page.getByRole('button',{name:'Começar partida'}).click();await page.getByLabel('Qualidade do cenário 3D').selectOption('low');
  await expect(page.locator('.bar-scene--game')).toHaveAttribute('data-scene-status','ready',{timeout:60000});
  await expect(page.locator('.bar-scene--game')).toHaveAttribute('data-models-ready','true');
  const canvas=page.locator('.bar-scene-canvas');await expect(canvas).toBeVisible();await expect(canvas).toHaveAttribute('data-props-ready','true');
  const screen=await page.screenshot({type:'jpeg',quality:35,path:'test-results/3d-preview.jpg'});
  console.log('UNOP2P_PREVIEW_JPEG:'+screen.toString('base64'));
  const rect=await canvas.boundingBox();expect(rect).not.toBeNull();
  const id=await canvas.getAttribute('data-card-id');expect(id).toBeTruthy();
  const cx=Number(await canvas.getAttribute('data-card-x')),cy=Number(await canvas.getAttribute('data-card-y'));
  await page.mouse.click(rect!.x+rect!.width*cx/100,rect!.y+rect!.height*cy/100);
  await expect(page.locator('.hand-cards .game-card')).toHaveCount(6,{timeout:15000});
  await expect(page.locator('.turn-banner')).toHaveText('Sua vez',{timeout:20000});
  const x=Number(await canvas.getAttribute('data-deck-x')),y=Number(await canvas.getAttribute('data-deck-y'));
  expect(x).toBeGreaterThan(0);expect(x).toBeLessThan(100);expect(y).toBeGreaterThan(0);expect(y).toBeLessThan(100);
  const count=await page.locator('.spatial-buy').innerText();
  await page.mouse.click(rect!.x+rect!.width*x/100,rect!.y+rect!.height*y/100);
  await expect(page.locator('.spatial-buy')).not.toHaveText(count,{timeout:15000});
  await page.getByLabel('Qualidade do cenário 3D').selectOption('high');
  await expect(page.locator('.bar-scene--game')).toHaveAttribute('data-scene-status','ready',{timeout:60000});
  const high=await page.screenshot({type:'jpeg',quality:45,path:'test-results/3d-high.jpg'});console.log('UNOP2P_HIGH_JPEG:'+high.toString('base64'));
  await page.getByLabel('Qualidade do cenário 3D').selectOption('off');await expect(page.locator('.hand-cards')).toBeVisible();
  expect(errors).toEqual([]);
});

test('immersive mode on portrait touch viewport keeps the hand pages and viewport accessible',async({page})=>{
  test.setTimeout(120000);
  await page.setViewportSize({width:390,height:780});await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar contra o bot'}).click();await page.getByRole('button',{name:'Começar partida'}).click();
  await page.getByLabel('Qualidade do cenário 3D').selectOption('low');
  await expect(page.locator('.bar-scene--game')).toHaveAttribute('data-scene-status','ready',{timeout:60000});
  const next=page.getByLabel('Próximas cartas');await expect(next).toBeEnabled();await next.click();
  await expect(page.locator('.spatial-pages')).toContainText('2/2');await expect(page.getByLabel('Cartas anteriores')).toBeEnabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.screenshot({type:'jpeg',quality:45,path:'test-results/3d-mobile.jpg'});
});

test('special draw four launches a real WebGL effect after color choice',async({page})=>{
  test.setTimeout(120000);
  const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&m.text().includes('THREE.WebGLProgram'))errors.push(m.text());});
  await page.setViewportSize({width:960,height:540});await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto('/unop2p/');await page.getByRole('button',{name:'Jogar contra o bot'}).click();
  await page.evaluate(()=>{document.addEventListener('click',()=>{let seed=5;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};},{capture:true,once:true});});
  await page.getByRole('button',{name:'Começar partida'}).click();await page.getByLabel('Qualidade do cenário 3D').selectOption('low');
  await expect(page.locator('.bar-scene--game')).toHaveAttribute('data-scene-status','ready',{timeout:60000});
  const canvas=page.locator('.bar-scene-canvas');const rect=await canvas.boundingBox();expect(rect).not.toBeNull();
  const x=Number(await canvas.getAttribute('data-card-x')),y=Number(await canvas.getAttribute('data-card-y'));
  await page.mouse.click(rect!.x+rect!.width*x/100,rect!.y+rect!.height*y/100);
  await expect(page.getByRole('dialog',{name:'Escolha uma cor'})).toBeVisible({timeout:10000});
  await page.getByRole('button',{name:'Escolher Vermelho'}).click();
  await expect(canvas).toHaveAttribute('data-special-effect','draw4',{timeout:15000});
  await page.waitForTimeout(250);
  const special=await page.screenshot({type:'jpeg',quality:40,path:'test-results/3d-special.jpg'});console.log('UNOP2P_SPECIAL_JPEG:'+special.toString('base64'));
  expect(errors).toEqual([]);
});
