import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
for (const file of ['index.html', 'styles.css', 'script.js']) {
  assert(existsSync(join(root, file)), `Missing root application file: ${file}`);
}
const chromePath = [
  process.env.CHROME_BIN,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  process.env.PROGRAMFILES && join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
].find(path => path && existsSync(path));
assert(chromePath, 'Install Chrome/Chromium or set CHROME_BIN to its executable.');

const files = { '/': 'index.html', '/index.html': 'index.html', '/styles.css': 'styles.css', '/script.js': 'script.js', '/extras.js': 'extras.js', '/typing-test.js': 'typing-test.js', '/cat-game.js': 'cat-game.js', '/cat-runner.mjs': 'cat-runner.mjs' };
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript' };
const server = createServer(async (request, response) => {
  const file = files[new URL(request.url, 'http://localhost').pathname];
  if (!file) { response.writeHead(404).end(); return; }
  try {
    const content = await readFile(join(root, file));
    response.writeHead(200, { 'Content-Type': `${types[file.split('.').pop()]}; charset=utf-8` }).end(content);
  } catch { response.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}/`;
const profile = await mkdtemp(join(tmpdir(), 'portfolio-sidebar-test-'));
const chrome = spawn(chromePath, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--mute-audio', '--hide-scrollbars',
  '--window-size=1360,900', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { stdio: 'ignore' });
let socket;
let passed = 0;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

try {
  let port;
  for (let i = 0; i < 100; i++) {
    try { port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; }
    catch { await sleep(100); }
  }
  assert(port, 'Chrome debugging endpoint started');
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  socket = new WebSocket(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await once(socket, 'open');
  const pending = new Map();
  let sequence = 0;
  const exceptions = [];
  const ipRequests = [];
  const heldRequests = [];
  let ipFallbackReply = {code:503,body:{error:true}};
  let ipReply = {code:200,body:{ip:'203.0.113.42',network:'203.0.113.0/24',version:'IPv4',city:'Example City',region:'Example Region',region_code:'EX',country:'EX',country_name:'Example Country',country_code:'EX',country_code_iso3:'EXP',country_capital:'Example City',country_tld:'.example',continent_code:'EU',in_eu:false,postal:'00000',latitude:1,longitude:2,timezone:'Etc/UTC',utc_offset:'+0000',country_calling_code:'+00',currency:'XXX',currency_name:'Example currency',languages:'en',country_area:1,country_population:1,asn:'AS65536',org:'Example Network'}};
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Fetch.requestPaused') {
      ipRequests.push(message.params.request);
      const reply = message.params.request.url.startsWith('https://api.ipify.org') ? ipFallbackReply : ipReply;
      if (reply.hold) { heldRequests.push(message.params.requestId); return; }
      send('Fetch.fulfillRequest',{requestId:message.params.requestId,responseCode:reply.code,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(JSON.stringify(reply.body)).toString('base64')}).catch(() => {});
      return;
    }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text);
    const entry = pending.get(message.id);
    if (entry) {
      pending.delete(message.id); clearTimeout(entry.timer);
      message.error ? entry.reject(Error(message.error.message)) : entry.resolve(message.result);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(Error(`Timed out: ${method}`)); }, 15000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    assert(!result.exceptionDetails, JSON.stringify(result.exceptionDetails));
    return result.result.value;
  };
  const check = async (name, test) => { await test(); console.log(`PASS ${name}`); passed++; };
  const waitForPage = async () => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate("document.readyState === 'complete' && !!document.querySelector('[data-theme-toggle]')")) break;
      await sleep(100);
    }
    await evaluate('document.fonts.ready.then(() => true)');
  };
  const click = async selector => {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);
    await sleep(350);
  };
  const key = async (name, code, modifiers = 0) => {
    const physical = name.length === 1 ? `Key${name.toUpperCase()}` : name;
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: physical, windowsVirtualKeyCode: code, modifiers, text: name === 'Enter' ? '\r' : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: physical, windowsVirtualKeyCode: code, modifiers });
    await sleep(80);
  };
  const away = async () => {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1300, y: 850 }); await sleep(350);
  };
  const hover = async selector => {
    const point = await evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)});
      element.scrollIntoView({block:'nearest'});
      const r = element.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};
    })()`);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point }); await sleep(350);
  };
  const style = (selector, property) => evaluate(`getComputedStyle(document.querySelector(${JSON.stringify(selector)}))[${JSON.stringify(property)}]`);
  const assertAskCentered = async () => {
    await sleep(350);
    const layout = await evaluate(`(()=>{
      const r=document.querySelector('#ask-dialog .ask-content').getBoundingClientRect();
      const h=document.querySelector('.ask-heading').getBoundingClientRect();
      const caret=document.querySelector('.ask-caret').getBoundingClientRect();
      return {x:r.x+r.width/2-innerWidth/2,y:r.y+r.height/2-innerHeight/2,
        heading:h.x+h.width/2-innerWidth/2,caret:caret.x+caret.width/2-innerWidth/2,
        fits:r.left>=0&&r.right<=innerWidth,paragraph:!!document.getElementById('ask-privacy'),
        buttons:[...document.querySelectorAll('#ask-dialog button')].filter(b=>b.checkVisibility()).length};
    })()`);
    assert(Math.abs(layout.x)<1&&Math.abs(layout.y)<1, `Ask must be centered in the viewport: ${JSON.stringify(layout)}`);
    assert(Math.abs(layout.heading)<1&&Math.abs(layout.caret)<2, 'The heading and empty input caret must also be centered');
    assert(layout.fits); assert.equal(layout.paragraph,false,'The long footer paragraph must be removed');
    assert.equal(layout.buttons,2,'Keep only the existing close and submit controls; do not add an info icon');
  };
  const screenshot = async name => {
    if (!process.env.SCREENSHOT_DIR) return;
    const directory = resolve(process.env.SCREENSHOT_DIR); await mkdir(directory, { recursive: true });
    const image = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(directory, `${name}.png`), Buffer.from(image.data, 'base64'));
  };
  const waitUntil = async (expression, timeout = 6500) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      if (await evaluate(expression)) return;
      await sleep(25);
    }
    assert.fail(`Timed out waiting for ${expression}`);
  };
  const closeCat = async () => {
    await key('Escape', 27);
    await waitUntil("!document.getElementById('cat-game').open");
  };
  const navigate = async () => { await send('Page.navigate', { url }); await waitForPage(); };
  const setViewport = async (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const advanceTime = async milliseconds => {
    const expired = new Promise((resolve, reject) => {
      const listener = event => {
        if (JSON.parse(event.data).method !== 'Emulation.virtualTimeBudgetExpired') return;
        clearTimeout(timer); socket.removeEventListener('message', listener); resolve();
      };
      const timer = setTimeout(() => { socket.removeEventListener('message', listener); reject(Error('Virtual clock did not finish')); }, 15000);
      socket.addEventListener('message', listener);
    });
    await send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: milliseconds });
    await expired;
  };
  const typeText = async text => {
    await evaluate("document.getElementById('typing-input').focus()");
    await send('Input.insertText', { text });
  };
  const typingStats = () => evaluate(`(() => ({
    time:document.getElementById('typing-time').textContent,
    wpm:document.getElementById('typing-wpm').textContent,
    accuracy:document.getElementById('typing-accuracy').textContent,
    finished:!document.getElementById('typing-results').hidden
  }))()`);
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Fetch.enable',{patterns:[{urlPattern:'https://ipapi.co/json/*',requestStage:'Request'},{urlPattern:'https://api.ipify.org/*',requestStage:'Request'}]});
  await setViewport(1360, 900);
  await navigate();

  await check('complete document, local assets, approved name and navigation', async () => {
    const result = await evaluate(`(() => ({
      document: !!document.doctype && document.documentElement.lang === 'en',
      title: document.title, name: document.querySelector('.v4-name').textContent,
      css: [...document.styleSheets].some(s => s.href?.endsWith('/styles.css')),
      script: !!document.querySelector('script[src="script.js"][defer]'),
      inlineEvents: document.querySelectorAll('[onclick]').length,
      links: [...document.querySelectorAll('.v4-nav a')].map(a => a.textContent.trim()),
      initialArrows: document.querySelectorAll('.is-arrow-active').length,
      initialView: document.querySelector('.content-section:not([hidden])').id
    }))()`);
    assert(result.document && result.css && result.script); assert.equal(result.name, 'Theo Ermino');
    assert(result.title.includes('Theo Ermino')); assert.equal(result.inlineEvents, 0);
    assert.deepEqual(result.links, ['Projects', 'Achievements', 'Education', 'Stack', 'GitHub', 'Blog', 'More about me']);
    assert.equal(result.initialArrows, 0); assert.equal(result.initialView, 'projects');
  });

  await check('lower sidebar keeps Ask and Typing together, followed by Cat Run then Pokes',async()=>{
    const layout=await evaluate(`(()=>{
      const nav=document.querySelector('.v4-nav'),labels=[...nav.querySelectorAll('.v4-nav-label')];
      const tools=[...nav.querySelectorAll('.v4-tools > button')];
      return {labels:labels.map(label=>label.textContent.trim()),
        first:labels[0].nextElementSibling.getAttribute('href'),
        second:labels[1].nextElementSibling.getAttribute('href'),
        tools:tools.map(button=>button.dataset.extraTarget),
        order:tools.every((button,i)=>!i||tools[i-1].getBoundingClientRect().bottom<=button.getBoundingClientRect().top),
        pokeGap:document.querySelector('.v4-poke-row').getBoundingClientRect().top-tools.at(-1).getBoundingClientRect().bottom};
    })()`);
    assert.deepEqual(layout.labels,['Portfolio','Explore']);
    assert.equal(layout.first,'#projects'); assert.equal(layout.second,'#about');
    assert.deepEqual(layout.tools,['ask-dialog','typing-dialog','cat-game']); assert(layout.order);
    assert(layout.pokeGap>=0&&layout.pokeGap<=32,`The tools group must stay near Pokes, gap was ${layout.pokeGap}px`);
  });

  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await click('[data-theme-toggle]');
    await away();
    await check(`${theme}: typography and button palette`, async () => {
      const result = await evaluate(`(() => {
        const q=s=>document.querySelector(s),font=s=>{const c=getComputedStyle(q(s));return[c.fontFamily,c.fontSize,c.fontWeight]};
        const n=q('.v4-name').getBoundingClientRect(),c=q('.v4-collapse').getBoundingClientRect();
        const p=q('.v4-poke').getBoundingClientRect(),l=q('.v4-counter-label').getBoundingClientRect();
        return {name:font('.v4-name'),stroke:getComputedStyle(q('.v4-name')).webkitTextStrokeWidth,
          nav:font('.v4-link'),contact:font('.v4-contact'),poke:font('.v4-poke'),fits:n.right<c.left&&l.right<p.left,
          selected:getComputedStyle(q('.v4-arrow-target.current')).backgroundColor,
          selectedImage:getComputedStyle(q('.v4-arrow-target.current')).backgroundImage,
          sidebarImage:getComputedStyle(q('.v4-sidebar')).backgroundImage,
          contactFill:getComputedStyle(q('.v4-contact')).backgroundColor,
          contactImage:getComputedStyle(q('.v4-contact')).backgroundImage,
          aboutFill:getComputedStyle(q('.v4-about-link')).backgroundColor,
          aboutImage:getComputedStyle(q('.v4-about-link')).backgroundImage,
          contactInk:getComputedStyle(q('.v4-contact')).color,
          aboutInk:getComputedStyle(q('.v4-about-link')).color,
          contactIcon:getComputedStyle(q('.v4-contact svg')).color,
          aboutIcon:getComputedStyle(q('.v4-about-link svg')).color,
          contactBorder:getComputedStyle(q('.v4-contact')).borderTopColor,
          aboutBorder:getComputedStyle(q('.v4-about-link')).borderTopColor,
          utilityBorder:getComputedStyle(q('.v4-collapse')).borderTopColor,
          mutedInk:getComputedStyle(q('.v4-link[href="#achievements"]')).color,
          selectedInk:getComputedStyle(q('.v4-arrow-target.current')).color,
          contactSheen:getComputedStyle(q('.v4-contact'),'::before').backgroundImage,
          aboutSheen:getComputedStyle(q('.v4-about-link'),'::before').backgroundImage,
          grain:getComputedStyle(q('.v4-inner')).backgroundImage,
          pressed:q('[data-theme-toggle]').getAttribute('aria-pressed')};
      })()`);
      assert(result.name[0].includes('Geist Pixel')); assert.equal(result.name[1], '16px');
      assert.equal(result.name[2], '700'); assert.equal(result.stroke, '0px');
      assert(result.nav[0].includes('Geist Mono')); assert.equal(result.nav[1], '13px');
      assert.deepEqual(result.contact, result.nav); assert.deepEqual(result.poke, result.nav); assert(result.fits);
      assert(result.grain.includes("opacity='.24'")); assert.equal(result.pressed, String(theme === 'dark'));
      if (theme === 'light') {
        assert.equal(result.selected, 'rgb(223, 223, 219)');
        assert.equal(result.selectedImage, 'none');
        assert(result.contactImage.includes('rgb(255, 255, 255)'));
        assert.equal(result.aboutImage, result.contactImage);
      }
      if (theme === 'dark') {
        assert.equal(result.contactFill, 'rgb(54, 54, 57)', 'Contact takes the previous selected Explore fill');
        assert.equal(result.aboutFill, result.contactFill);
        assert.equal(result.contactInk, result.mutedInk, 'Contact should not retain the dominant bright label');
        assert.equal(result.aboutInk, result.mutedInk);
        assert.notEqual(result.selectedInk, result.contactInk, 'Selected Explore has stronger text contrast');
        assert.equal(result.contactIcon, result.contactInk); assert.equal(result.aboutIcon, result.aboutInk);
        assert.equal(result.contactBorder, result.utilityBorder); assert.equal(result.aboutBorder, result.utilityBorder);
        assert.equal(result.contactSheen, 'none'); assert.equal(result.aboutSheen, 'none');
        assert.equal(result.contactImage, 'none'); assert.equal(result.aboutImage, 'none');
        assert(result.selectedImage.startsWith('linear-gradient(165deg'), 'Selected Explore takes the previous CTA gradient');
        assert(result.sidebarImage.startsWith(`${result.selectedImage}, `), 'Sidebar rim shares the selected Explore fill');
        const image = (await send('Page.captureScreenshot', { format: 'png' })).data;
        const pixels = await evaluate(`(async()=>{const image=new Image();image.src='data:image/png;base64,${image}';await image.decode();const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const c=canvas.getContext('2d');c.drawImage(image,0,0);const s=document.querySelector('.v4-sidebar').getBoundingClientRect(),n=document.querySelector('.v4-arrow-target.current').getBoundingClientRect();const at=(x,y)=>[...c.getImageData(Math.round(x),Math.round(y),1,1).data].slice(0,3);const sample=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return at(r.right-20,r.y+r.height/2)};return{rim:at(s.x+3,n.y+n.height/2),selected:at(n.right-20,n.y+n.height/2),contact:sample('.v4-contact'),about:sample('.v4-about-link')}})()`);
        assert.deepEqual(pixels.contact, [54, 54, 57]); assert.deepEqual(pixels.about, [54, 54, 57]);
        assert(pixels.selected[0] >= 46 && pixels.selected[0] <= 50, 'Selected gradient is subtly darker than the CTAs');
        assert(pixels.rim[0] >= 46 && pixels.rim[0] <= 50, 'Rim uses the selected charcoal tone');
        assert(pixels.rim.every((channel, i) => Math.abs(channel - pixels.selected[i]) <= 3), 'Shared gradient stays visually matched across different element shapes');
      }
      await screenshot(`sidebar-${theme}`);
    });

    await check(`${theme}: original hover, exclusive selection and click-only navigation arrows`, async () => {
      const selected = await style('.v4-arrow-target.current', 'backgroundColor');
      const selectedImage = await style('.v4-arrow-target.current', 'backgroundImage');
      await hover('.v4-arrow-target.current');
      assert.equal(await style('.v4-arrow-target.current', 'backgroundColor'), selected);
      assert.equal(await style('.v4-arrow-target.current', 'backgroundImage'), selectedImage);
      await hover('.v4-link[href="#achievements"]'); assert.equal(await style('.v4-link[href="#achievements"] .v4-arrow', 'width'), '0px');
      for (const destination of ['achievements', 'education', 'stack', 'github', 'blog', 'projects']) {
        await click(`.v4-link[href="#${destination}"]`);
        assert.equal(await evaluate("document.querySelectorAll('.v4-nav .current').length"), 1);
        assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"), destination);
        assert.equal(await style('.v4-link.current .v4-arrow', 'width'), '16px');
        assert.equal(await style('.v4-link.current', 'backgroundImage'), selectedImage);
        assert.equal(await evaluate("document.querySelector('.v4-link.current').getAttribute('aria-current')"), 'page');
      }
      await click('.v4-about-link');
      assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"), 'about');
      assert.equal(await evaluate("document.querySelectorAll('.is-arrow-active').length"), 0);
      assert.equal(await evaluate("document.querySelector('.v4-about-link .v4-arrow')"), null);
      if (theme === 'dark') assert.equal(await style('.v4-about-link', 'backgroundColor'), 'rgb(54, 54, 57)');
      await click('.v4-link[href="#projects"]');
    });

    await check(`${theme}: CTA and utility hover depth without icon glow`, async () => {
      for (const selector of ['.v4-contact', '.v4-about-link', '.v4-poke']) {
        await away(); assert.equal(await style(selector, 'boxShadow'), 'none');
        await hover(selector); assert.notEqual(await style(selector, 'boxShadow'), 'none');
      }
      for (const selector of ['.v4-icon', '.v4-collapse']) {
        await away(); const idle = await style(`${selector} svg`, 'color');
        assert.equal(await style(selector, 'boxShadow'), 'none');
        await hover(selector); assert.notEqual(await style(`${selector} svg`, 'color'), idle);
        assert.equal(await style(`${selector} svg`, 'filter'), 'none');
        assert((await style(selector, 'boxShadow')).includes('0px 2px 6px'));
      }
      await away();
    });

    await check(`${theme}: Ask opens a pixel overlay without changing the selected page`, async () => {
      await click('[data-extra-target="ask-dialog"]');
      assert.equal(await evaluate("document.getElementById('ask-dialog').open"), true);
      assert.equal(await evaluate("document.activeElement.id"), 'ask-input');
      assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"), 'projects');
      assert((await style('#ask-title','fontFamily')).includes('Geist Pixel'));
      assert.equal(await evaluate("getComputedStyle(document.getElementById('ask-dialog'),'::backdrop').backdropFilter"),'blur(12px)');
      assert.equal(ipRequests.length,0,'Opening or typing must not run IP lookup');
      await assertAskCentered();
      await screenshot(`ask-${theme}`);
      await key('Escape',27);
      assert.equal(await evaluate("document.getElementById('ask-dialog').open"),false);
      assert.equal(await evaluate("document.activeElement.dataset.extraTarget"),'ask-dialog');
      assert.equal(await evaluate("document.documentElement.style.overflow"),'');
      await key('k',75,4); assert.equal(await evaluate("document.getElementById('ask-dialog').open"),true);
      await key('Escape',27);
    });

    await check(theme + ': Typing opens pixel words, next-key keyboard and elapsed metrics', async () => {
      await click('[data-extra-target="typing-dialog"]');
      assert.equal(await evaluate("document.getElementById('typing-dialog').open"),true);
      assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"),'projects');
      assert.deepEqual(await typingStats(),{time:'0',wpm:'0',accuracy:'100',finished:false});
      assert.equal(await evaluate("document.querySelectorAll('#typing-words .tt-word').length"),26);
      assert.equal(await evaluate("document.querySelectorAll('#typing-keyboard .tt-key').length"),27);
      assert((await style('#typing-words','fontFamily')).includes('Geist Pixel'));
      assert.equal(await style('#typing-input','fontSize'),'16px');
      assert.equal(await evaluate("document.activeElement.id"),'typing-input');
      const first=await evaluate("document.querySelector('#typing-words .tt-word').textContent[0]");
      assert.equal(await evaluate("document.querySelector('#typing-keyboard .next').dataset.key"),first);
      const sound=await evaluate("document.getElementById('typing-sound').getAttribute('aria-pressed')");
      await click('#typing-sound');
      assert.notEqual(await evaluate("document.getElementById('typing-sound').getAttribute('aria-pressed')"),sound);
      await screenshot('typing-'+theme);
      await typeText(first); await sleep(250);
      const remaining=await evaluate("document.getElementById('typing-source').textContent.slice(1)");
      await typeText(remaining); await sleep(850);
      assert(Number((await typingStats()).wpm)>0);
      assert.equal(await evaluate("document.getElementById('typing-result-wpm').textContent"),(await typingStats()).wpm,'Real-frame result animation must reach the final score');
      await screenshot('typing-results-'+theme);
      await key('Escape',27);
      assert.equal(await evaluate("document.getElementById('typing-dialog').open"),false);
      await key('j',74,1); assert.equal(await evaluate("document.getElementById('typing-dialog').open"),true);
      await key('Escape',27);
    });

    await check(`${theme}: Cat Run expands fullscreen, hides the sidebar and returns focus`, async () => {
      assert.equal(await evaluate("document.getElementById('cat-launcher').disabled"), false);
      await click('#cat-launcher');
      await sleep(250);
      assert.equal(await evaluate("document.getElementById('cat-game').open"), true);
      assert.equal(await evaluate("document.activeElement.id"), 'run-start');
      assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"), 'projects');
      assert.equal(await style('.v4-sidebar', 'opacity'), '0');
      assert.equal(await style('.v4-main', 'opacity'), '0');
      assert.equal(await style('#cat-game', 'backgroundColor'), theme === 'dark' ? 'rgb(21, 21, 23)' : 'rgb(252, 252, 251)');
      assert.equal(await evaluate("getComputedStyle(document.getElementById('cat-game'),'::backdrop').backdropFilter"), 'none');
      assert.deepEqual(await evaluate("(()=>{const c=document.getElementById('runner-canvas');return [c.width,c.height]})()"), [600,150]);
      assert.equal(await evaluate("document.documentElement.style.overflow"), 'hidden');
      await screenshot(`cat-${theme}`);
      for (let i=0;i<2;i++) {
        await click('#run-theme');
        assert.equal(await evaluate("document.body.classList.contains('is-dark')"), i === 0 ? theme === 'light' : theme === 'dark');
      }
      assert.equal(await evaluate("document.body.classList.contains('is-dark')"), theme === 'dark');
      assert.deepEqual(await evaluate("Array.from(document.getElementById('runner-canvas').getContext('2d').getImageData(78,94,1,1).data).slice(0,3)"), theme === 'dark' ? [198,198,203] : [91,91,96]);
      await key('Escape', 27);
      assert.equal(await evaluate("document.getElementById('cat-game').open"), true, 'Animated return keeps the native modal until shrinking finishes');
      await waitUntil("!document.getElementById('cat-game').open");
      assert.equal(await evaluate("document.activeElement.id"), 'cat-launcher');
      assert.equal(await evaluate("document.documentElement.style.overflow"), '');
      assert.equal(await style('.v4-sidebar', 'opacity'), '1');
    });
  }

  await check('Cat Run draws real jumping/crouching sprites, collides, scores and restarts', async () => {
    const catTop = () => evaluate(`(()=>{
      const pixels=document.getElementById('runner-canvas').getContext('2d').getImageData(48,0,46,127).data;
      const rgb=getComputedStyle(document.querySelector('.runner-scoreboard')).color.match(/\\d+/g).map(Number);
      for(let i=0;i<pixels.length;i+=4)if(rgb.every((value,j)=>pixels[i+j]===value))return Math.floor(i/4/46);
      return -1;
    })()`);
    await click('#cat-launcher');
    assert.equal(await catTop(), 93);
    await click('#run-start');
    assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'running');
    const airborne = await catTop();
    assert(airborne >= 0 && airborne < 90, `The cat must visibly jump, top was ${airborne}`);
    await key('r', 82);
    assert.equal(await catTop(), 93);
    await send('Input.dispatchKeyEvent', {type:'keyDown',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
    await sleep(100);
    assert((await catTop()) > 100, 'Down must visibly lower the cat');
    await send('Input.dispatchKeyEvent', {type:'keyUp',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});
    await sleep(50);
    assert.equal(await catTop(), 93);
    await waitUntil("document.getElementById('runner-stage').dataset.state==='over'");
    const best = await evaluate("document.getElementById('run-best').textContent");
    assert(Number(best) > 0);
    assert.equal(await evaluate("document.getElementById('run-score').textContent"), best);
    assert.equal(await evaluate("document.activeElement.id"), 'run-restart');
    await screenshot('cat-game-over');
    await click('#run-restart');
    assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'running');
    assert(Number(await evaluate("document.getElementById('run-score').textContent")) < Number(best));
    await key('r', 82);
    await closeCat();
    await click('#cat-launcher');
    assert.equal(await evaluate("document.getElementById('run-best').textContent"), best);
    assert.equal(await evaluate("document.getElementById('run-score').textContent"), '00000');
    await closeCat();
  });

  await check('Cat Run pauses on blur/hidden tabs, freezes rendering and resumes without a time jump', async () => {
    await click('#cat-launcher'); await click('#run-start');
    await evaluate("window.dispatchEvent(new Event('blur'))");
    assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'paused');
    const paused = await evaluate("[document.getElementById('run-score').textContent,document.getElementById('runner-canvas').toDataURL()]");
    await sleep(300);
    assert.deepEqual(await evaluate("[document.getElementById('run-score').textContent,document.getElementById('runner-canvas').toDataURL()]"), paused);
    await click('#run-resume');
    assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'running');
    assert(Number(await evaluate("document.getElementById('run-score').textContent")) - Number(paused[0]) < 20);
    const otherTab = await send('Target.createTarget', {url:'about:blank'});
    try {
      await send('Target.activateTarget', {targetId:otherTab.targetId});
      await waitUntil("document.hidden&&document.getElementById('runner-stage').dataset.state==='paused'");
      await send('Target.activateTarget', {targetId:pages.find(page=>page.type==='page').id});
      await waitUntil('!document.hidden');
      assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'paused');
    } finally { await send('Target.closeTarget', {targetId:otherTab.targetId}); }
    await click('#run-resume');
    assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'running');
    await closeCat();
  });

  await check('Cat Run cancels stale animations on rapid close, reopen and tool switching', async () => {
    await evaluate("document.getElementById('cat-launcher').click();document.getElementById('run-close').click();document.querySelector('[data-extra-target=ask-dialog]').click()");
    await sleep(650);
    assert.equal(await evaluate("document.getElementById('ask-dialog').open"), true);
    assert.equal(await evaluate("document.activeElement.id"), 'ask-input');
    assert.equal(await evaluate("document.body.classList.contains('cat-active')"), false);
    assert.equal(await evaluate("document.documentElement.style.overflow"), 'hidden');
    await key('Escape', 27);
    await evaluate("document.getElementById('cat-launcher').click();document.getElementById('cat-game').close();document.getElementById('cat-launcher').click()");
    await sleep(650);
    assert.equal(await evaluate("document.getElementById('cat-game').open&&document.body.classList.contains('cat-active')"), true);
    await evaluate("document.getElementById('run-close').focus()");
    for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent', {type,key:' ',code:'Space',windowsVirtualKeyCode:32});
    await waitUntil("!document.getElementById('cat-game').open");
    assert.equal(await evaluate("document.activeElement.id"), 'cat-launcher');
    assert.equal(await evaluate("document.documentElement.style.overflow"), '');
    await click('#cat-launcher');
    await key('j', 74, 1); await sleep(450);
    assert.equal(await evaluate("document.getElementById('typing-dialog').open&&!document.getElementById('cat-game').open"), true);
    assert.equal(await evaluate("document.activeElement.id"), 'typing-input');
    assert.equal(await style('.v4-sidebar', 'opacity'), '1');
    await key('Escape', 27);
  });

  await check('Ask animates title changes and blurs the question before centered details', async () => {
    await click('[data-extra-target="ask-dialog"]');
    await send('Input.insertText', {text:'first animated question'}); await key('Enter',13);
    assert.equal(await evaluate("document.getElementById('ask-title').classList.contains('is-changing')"),true,'The old heading must fade before replacement');
    assert(Number(await style('#ask-title','opacity'))<1);
    assert.notEqual(await style('#ask-title','transform'),'none');
    assert.equal(await style('#ask-bubble','animationDuration'),'0.35s');
    await evaluate("document.getElementById('ask-dialog').close();document.querySelector('[data-extra-target=ask-dialog]').click()");
    await sleep(700);
    assert.equal(await evaluate("document.getElementById('ask-title').textContent"),'what do you want to ask?','An interrupted fade must not overwrite a reopened Ask');
    assert.equal(await evaluate("document.getElementById('ask-title').classList.contains('is-changing')"),false);
    assert.equal(await evaluate("document.getElementById('ask-loader').hidden"),true);
    assert.equal(await evaluate("document.activeElement.id"),'ask-input');
    await send('Input.insertText', {text:'a slower animated reveal'}); await key('Enter',13);
    await waitUntil("document.getElementById('ask-title').textContent==='thinking...'&&getComputedStyle(document.getElementById('ask-title')).opacity==='1'&&getComputedStyle(document.getElementById('ask-title')).transform==='none'");
    await waitUntil("document.getElementById('ask-bubble').classList.contains('is-leaving')",10000);
    await sleep(100);
    assert(Number(await style('#ask-bubble','opacity'))<1);
    assert.notEqual(await style('#ask-bubble','filter'),'none');
    await waitUntil("document.getElementById('ask-title').textContent==='before i answer'&&getComputedStyle(document.getElementById('ask-title')).opacity==='1'");
    assert.equal(await evaluate("document.getElementById('ask-bubble').hidden"),true);
    const center=await evaluate("(()=>{const r=document.querySelector('#ask-dialog .ask-content').getBoundingClientRect();return{x:r.x+r.width/2-innerWidth/2,y:r.y+r.height/2-innerHeight/2}})()");
    assert(Math.abs(center.x)<1&&Math.abs(center.y)<1);
    await screenshot('ask-centered-reveal');
    await key('Escape',27);
  });

  await check('Poke increments once per click and resets after reload', async () => {
    await click('.v4-poke'); await click('.v4-poke');
    assert.equal(await evaluate("document.querySelector('.v4-counter-value').textContent"), '2');
    await send('Page.reload', { ignoreCache: true }); await waitForPage();
    assert.equal(await evaluate("document.querySelector('.v4-counter-value').textContent"), '0');
    await click('.v4-poke'); assert.equal(await evaluate("document.querySelector('.v4-counter-value').textContent"), '1');
  });

  await check('keyboard focus, collapse/expand states and focus transfer', async () => {
    await key('Tab', 9);
    await evaluate("document.querySelector('.v4-collapse').focus()");
    assert.equal(await style('.v4-collapse', 'outlineWidth'), '2px');
    await key('Enter', 13);
    assert.equal(await evaluate("document.activeElement.classList.contains('v4-expand')"), true);
    assert.equal(await evaluate("document.getElementById('sidebar').hidden"), true);
    assert.equal(await evaluate("document.querySelector('.v4-expand').getAttribute('aria-expanded')"), 'false');
    await key('Enter', 13);
    assert.equal(await evaluate("document.activeElement.classList.contains('v4-collapse')"), true);
    assert.equal(await evaluate("document.getElementById('sidebar').hidden"), false);
    assert.equal(await evaluate("document.querySelector('.v4-collapse').getAttribute('aria-expanded')"), 'true');
  });

  await check('pending contact/social buttons explain missing details without fake URLs', async () => {
    assert.equal(await evaluate("[...document.querySelectorAll('.v4-sidebar a')].every(a=>a.getAttribute('href').startsWith('#'))"), true);
    for (const selector of ['.v4-contact', '[data-pending="LinkedIn"]', '[data-pending="Gmail"]']) {
      await click(selector);
      assert.equal(await evaluate("document.getElementById('pending-dialog').open"), true);
      assert((await evaluate("document.getElementById('pending-message').textContent")).includes('not been added'));
      await key('Escape', 27);
      assert.equal(await evaluate("document.getElementById('pending-dialog').open"), false);
    }
    await evaluate("location.hash='#unknown'"); await sleep(200);
    assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"), 'projects');
  });

  for (const [width, height] of [[375, 812], [812, 375]]) {
    await setViewport(width, height); await navigate();
    await check(`${width}×${height}: viewport fit, scrolling navigation and reachable footer`, async () => {
      const layout = await evaluate(`(() => {const s=document.querySelector('.v4-sidebar').getBoundingClientRect(),f=document.querySelector('.v4-footer').getBoundingClientRect(),n=document.querySelector('.v4-nav');return{overflow:document.documentElement.scrollWidth>innerWidth,left:s.left,right:s.right,bottom:s.bottom,footer:f.bottom,height:innerHeight,nav:n.clientHeight}})()`);
      assert(!layout.overflow); assert(layout.left >= 0 && layout.right <= width && layout.bottom <= height);
      assert(layout.footer <= height && layout.nav > 30);
      await evaluate("document.querySelector('.v4-about-link').scrollIntoView({block:'nearest'})");
      assert.equal(await evaluate("(()=>{const a=document.querySelector('.v4-about-link').getBoundingClientRect(),n=document.querySelector('.v4-nav').getBoundingClientRect();return a.bottom<=n.bottom+1})()"), true);
      await screenshot(`sidebar-${width}x${height}`);
      await evaluate("document.querySelector('[data-extra-target=typing-dialog]').scrollIntoView({block:'nearest'})");
      assert.equal(await evaluate("(()=>{const a=document.querySelector('[data-extra-target=typing-dialog]').getBoundingClientRect(),n=document.querySelector('.v4-nav').getBoundingClientRect();return a.bottom<=n.bottom+1})()"), true);
      if (width === 375) {
        await click('.v4-about-link'); assert.equal(await evaluate("document.getElementById('sidebar').hidden"), true);
        assert.equal(await style('.v4-main', 'visibility'), 'visible');
        await click('.v4-expand'); assert.equal(await evaluate("document.getElementById('sidebar').hidden"), false);
        await evaluate("document.querySelector('.skip-link').focus()"); await key('Enter', 13);
        assert.equal(await evaluate("document.activeElement.id"), 'main-content');
        assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"), 'about', 'Skipping navigation must preserve the selected section');
      }
    });
    await check(`${width}×${height}: Extras work in both themes without overflow`, async () => {
      for (const theme of ['light', 'dark']) {
        if (await evaluate("document.getElementById('sidebar').hidden")) await click('.v4-expand');
        if ((await evaluate("document.body.classList.contains('is-dark')")) !== (theme === 'dark')) await click('[data-theme-toggle]');
        await click('[data-extra-target="ask-dialog"]');
        assert.equal(await evaluate("document.getElementById('ask-dialog').open"),true);
        assert.equal(await evaluate("(()=>{const d=document.getElementById('ask-dialog');return d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth})()"),true);
        await assertAskCentered();
        await screenshot(`ask-${theme}-${width}x${height}`);
        await send('Input.insertText',{text:'a'.repeat(280)});
        assert.equal(await evaluate("(()=>{const d=document.getElementById('ask-dialog'),c=d.querySelector('.ask-content').getBoundingClientRect(),f=d.querySelector('.ask-field').getBoundingClientRect();return d.scrollWidth<=d.clientWidth&&f.left>=0&&f.right<=innerWidth&&c.top>=d.querySelector('[data-extra-close]').getBoundingClientRect().bottom})()"),true,'Long input must wrap without horizontal overflow or overlapping the close control');
        await key('Escape',27);
        await click('[data-extra-target="typing-dialog"]');
        assert.equal(await evaluate("document.getElementById('typing-dialog').open"),true);
        const fit=await evaluate("(()=>{const d=document.getElementById('typing-dialog'),r=document.getElementById('typing-keyboard').getBoundingClientRect();return d.scrollWidth<=d.clientWidth&&r.left>=0&&r.right<=innerWidth})()");
        assert(fit); assert.equal(await style('#typing-input','fontSize'),'16px');
        const first=await evaluate("document.querySelector('#typing-words .tt-word').textContent[0]");
        await typeText(first);
        assert.equal((await typingStats()).accuracy,'100');
        assert.equal(await evaluate("document.querySelectorAll('#typing-words .correct').length"),1);
        await evaluate("document.getElementById('typing-restart').scrollIntoView({block:'nearest'})");
        await click('#typing-restart'); assert.equal(await evaluate("document.getElementById('typing-confirmation').hidden"),false);
        await click('#typing-confirm'); assert.deepEqual(await typingStats(),{time:'0',wpm:'0',accuracy:'100',finished:false});
        await evaluate("document.getElementById('typing-dialog').scrollTop=0");
        await screenshot('typing-'+theme+'-'+width+'x'+height);
        await key('Escape',27);
        await evaluate("document.getElementById('cat-launcher').scrollIntoView({block:'nearest'})");
        assert.equal(await evaluate("(()=>{const c=document.getElementById('cat-launcher').getBoundingClientRect(),n=document.querySelector('.v4-nav').getBoundingClientRect();return c.top>=n.top&&c.bottom<=n.bottom+1})()"), true);
        await click('#cat-launcher'); await sleep(250);
        assert.equal(await evaluate("(()=>{const d=document.getElementById('cat-game'),r=document.getElementById('runner-canvas').getBoundingClientRect();return d.open&&d.scrollWidth<=d.clientWidth&&r.left>=0&&r.right<=innerWidth})()"), true);
        await screenshot('cat-'+theme+'-'+width+'x'+height);
        if (width === 375) {
          const rect = await evaluate("document.getElementById('runner-canvas').getBoundingClientRect().toJSON()");
          const floor = await send('Page.captureScreenshot', {format:'png',clip:{x:rect.x,y:rect.y+rect.height*127/150-2,width:rect.width,height:5,scale:1}});
          const floorWidth = await evaluate(`new Promise((resolve,reject)=>{
            const image=new Image();image.onerror=()=>reject(Error('Floor screenshot did not decode'));
            image.onload=()=>{const c=document.createElement('canvas');c.width=image.width;c.height=image.height;
              const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const p=ctx.getImageData(0,0,c.width,c.height).data;
              let widest=0;for(let y=0;y<c.height;y++){let count=0;for(let x=0;x<c.width;x++){const value=p[(y*c.width+x)*4];if(${theme === 'dark' ? 'value>100' : 'value<200'})count++;}widest=Math.max(widest,count);}resolve(widest);};
            image.src=${JSON.stringify('data:image/png;base64,'+floor.data)};
          })`);
          assert(floorWidth >= rect.width*.9, `The ground must remain visible after phone downscaling; only ${floorWidth}px were visible`);
          assert.equal(await evaluate("[...document.querySelectorAll('.runner-mobile button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44})"), true);
          await click('#mobile-jump');
          assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'running');
          await evaluate("document.getElementById('mobile-duck').focus()");
          await send('Input.dispatchKeyEvent', {type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
          await send('Input.dispatchKeyEvent', {type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
          if (theme === 'light') {
            await key('r', 82);
            const point=await evaluate("(()=>{const r=document.getElementById('mobile-duck').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()");
            await send('Emulation.setTouchEmulationEnabled', {enabled:true,maxTouchPoints:1});
            try {
              await send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point]}); await sleep(100);
              assert.equal(await evaluate("document.getElementById('runner-stage').dataset.state"), 'running');
              const crouching = await evaluate("Array.from(document.getElementById('runner-canvas').getContext('2d').getImageData(78,110,1,1).data).slice(0,3)");
              assert(crouching.every((channel,i)=>Math.abs(channel-[91,91,96][i])<=1), 'A real held touch must draw the crouching cat; fractional pixels allow one-byte raster rounding');
              await send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]}); await sleep(50);
              assert.deepEqual(await evaluate("Array.from(document.getElementById('runner-canvas').getContext('2d').getImageData(78,94,1,1).data).slice(0,3)"), [91,91,96]);
            } finally { await send('Emulation.setTouchEmulationEnabled', {enabled:false}); }
          }
        }
        await closeCat();
      }
    });
  }

  await setViewport(1360, 900); await navigate();
  await check('reduced motion and transparency keep controls usable', async () => {
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-reduced-transparency', value: 'reduce' }] });
    for (const selector of ['.v4-arrow', '.v4-main', '.v4-contact', '.v4-collapse', '.v4-icon svg']) {
      assert.equal(await style(selector, 'transitionDuration'), '0s');
    }
    assert.equal(await style('.v4-inner', 'backdropFilter'), 'none');
    assert.equal(await style('.v4-inner', 'backgroundImage'), 'none');
    await click('[data-theme-toggle]');
    assert.equal(await style('.v4-inner', 'backgroundImage'), 'none');
    assert.equal(await style('.v4-contact', 'backgroundColor'), 'rgb(54, 54, 57)');
    assert.equal(await style('.v4-about-link', 'backgroundColor'), 'rgb(54, 54, 57)');
    assert.equal(await style('.v4-arrow-target.current', 'backgroundImage'), 'none');
    const reducedFill = await style('.v4-arrow-target.current', 'backgroundColor');
    assert((await style('.v4-sidebar', 'backgroundImage')).startsWith(`linear-gradient(${reducedFill}, ${reducedFill})`), 'Reduced-transparency rim matches the flattened selection fill');
    await click('#cat-launcher');
    assert.equal(await evaluate("document.getElementById('cat-game').open"), true);
    assert.equal(await evaluate("document.getElementById('runner-stage').getAnimations().length"), 0);
    assert.equal(await style('.cat-launch-art', 'transitionDuration'), '0s');
    assert.equal(await style('.v4-sidebar', 'transitionDuration'), '0s');
    await closeCat();
    await send('Emulation.setEmulatedMedia', { features: [] });
  });

  await check('missing remote fonts retain readable fallbacks and layout', async () => {
    await send('Network.setBlockedURLs', { urls: ['*fonts.googleapis.com*', '*fonts.gstatic.com*', '*cdn.jsdelivr.net*'] });
    await send('Network.clearBrowserCache');
    await send('Page.reload', { ignoreCache: true }); await waitForPage();
    const fit = await evaluate("(()=>{const n=document.querySelector('.v4-name').getBoundingClientRect(),c=document.querySelector('.v4-collapse').getBoundingClientRect(),l=document.querySelector('.v4-counter-label').getBoundingClientRect(),p=document.querySelector('.v4-poke').getBoundingClientRect();return n.right<c.left&&l.right<p.left&&document.documentElement.scrollWidth<=innerWidth})()");
    assert(fit); assert.equal(await evaluate("document.querySelector('.v4-name').textContent"), 'Theo Ermino');
    assert.deepEqual(exceptions, [], 'No application JavaScript exceptions');
  });
  await check('existing preview deep links open overlays after all feature scripts load',async()=>{
    await send('Page.navigate',{url:url+'#typing-test'}); await waitForPage(); await sleep(100);
    assert.equal(await evaluate("document.getElementById('typing-dialog').open"),true);
    assert.equal(await evaluate("document.querySelectorAll('#typing-words .tt-word').length"),26);
    await key('Escape',27);
    await send('Page.navigate',{url:url+'#ask-theo'}); await waitForPage(); await sleep(100);
    assert.equal(await evaluate("document.getElementById('ask-dialog').open"),true);
    await key('Escape',27);
    await send('Page.navigate',{url:url+'#cat-run'}); await waitForPage();
    assert.equal(await evaluate("document.getElementById('cat-game').open&&document.getElementById('runner-stage').dataset.state==='ready'"), true);
    await closeCat();
    await evaluate("history.replaceState(null,'',location.pathname)");
  });

  await check('typing starts on input and scores corrections without erasing mistakes',async()=>{
    await evaluate('Math.random=()=>0');
    await click('[data-extra-target="typing-dialog"]');
    // Animation is checked above with real frames; virtual time can pause the compositor.
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await send('Emulation.setVirtualTimePolicy',{policy:'pause'});
    await advanceTime(5000);
    assert.deepEqual(await typingStats(),{time:'0',wpm:'0',accuracy:'100',finished:false},'Opening must not start elapsed time');
    assert.equal(await evaluate("document.querySelector('#typing-words .tt-word').textContent"),'the');
    await typeText('t'); await advanceTime(6510);
    assert.deepEqual(await typingStats(),{time:'6',wpm:'2',accuracy:'100',finished:false});
    assert.equal(await evaluate("document.querySelector('#typing-keyboard .next').dataset.key"),'h');
    await typeText('x'); assert.equal((await typingStats()).accuracy,'50');
    assert.equal(await evaluate("document.querySelectorAll('#typing-words .incorrect').length"),1);
    await key('Backspace',8); await typeText('h');
    assert.equal((await typingStats()).accuracy,'67'); assert.equal((await typingStats()).wpm,'4');
    assert.equal(await evaluate("document.querySelectorAll('#typing-words .incorrect').length"),0);
    assert.equal(await evaluate("document.querySelector('#typing-keyboard .next').dataset.key"),'e');
  });

  await check('finishing 26 words freezes net/raw WPM, accuracy and elapsed results',async()=>{
    await typeText('e '+Array(25).fill('the').join(' '));
    assert.equal((await typingStats()).finished,true);
    await advanceTime(800);
    assert.equal(await evaluate("document.getElementById('typing-result-wpm').textContent"),'144');
    assert.equal(await evaluate("document.getElementById('typing-result-raw').textContent"),'146');
    assert.equal(await evaluate("document.getElementById('typing-result-accuracy').textContent"),'99');
    assert.equal(await evaluate("document.getElementById('typing-result-time').textContent"),'6.5');
    const frozen=await typingStats();
    await typeText('x'); await advanceTime(5000); assert.deepEqual(await typingStats(),frozen);
    await click('#typing-again');
    assert.deepEqual(await typingStats(),{time:'0',wpm:'0',accuracy:'100',finished:false});
    assert.equal(await evaluate("document.activeElement.id"),'typing-input');
  });

  await check('typing caps extra letters and supports backspace across word boundaries',async()=>{
    await typeText('thexxxxxxxxxxxxxxxxxxxx');
    assert.equal(await evaluate("document.querySelectorAll('#typing-words .extra').length"),8);
    await key('Backspace',8);
    assert.equal(await evaluate("document.querySelectorAll('#typing-words .extra').length"),7);
    await typeText(' ');
    assert.equal(await evaluate("document.querySelector('#typing-keyboard .next').dataset.key"),'t');
    await key('Backspace',8);
    assert.equal(await evaluate("document.querySelectorAll('#typing-words .extra').length"),7);
    await key('Backspace',8);
    assert.equal(await evaluate("document.querySelectorAll('#typing-words .extra').length"),6);
    await key('Escape',27); await advanceTime(1);
    await click('[data-extra-target="typing-dialog"]');
    await typeText('the'); await advanceTime(6510);
    assert.equal((await typingStats()).wpm,'6');
    await key('Backspace',8); await typeText('e');
    assert.equal((await typingStats()).wpm,'6','Retyping a correct letter cannot inflate net WPM');
  });

  await check('Tab restart asks for confirmation and Escape cancels before closing',async()=>{
    await key('Tab',9);
    assert.equal(await evaluate("document.getElementById('typing-confirmation').hidden"),false);
    await key('Escape',27);
    assert.equal(await evaluate("document.getElementById('typing-confirmation').hidden"),true);
    assert.equal(await evaluate("document.getElementById('typing-dialog').open"),true);
    await key('Tab',9); await key('Enter',13);
    assert.deepEqual(await typingStats(),{time:'0',wpm:'0',accuracy:'100',finished:false});
    await typeText('t'); await key('Escape',27); await advanceTime(1);
    await advanceTime(5000); await click('[data-extra-target="typing-dialog"]');
    assert.deepEqual(await typingStats(),{time:'0',wpm:'0',accuracy:'100',finished:false});
    await key('k',75,4);
    assert.equal(await evaluate("document.getElementById('typing-dialog').open"),false);
    assert.equal(await evaluate("document.getElementById('ask-dialog').open"),true);
    await key('Escape',27); await advanceTime(1);
  });

  await check('typing blocks paste/drop, safely ignores nonletters and remains finite at zero elapsed time',async()=>{
    await click('[data-extra-target="typing-dialog"]');
    const prevented=await evaluate("(()=>['paste','drop'].map(type=>{const event=new Event(type,{bubbles:true,cancelable:true});document.getElementById('typing-input').dispatchEvent(event);return event.defaultPrevented}))()");
    assert.deepEqual(prevented,[true,true]);
    await typeText('<img src=x>');
    assert.equal(await evaluate("document.querySelectorAll('#typing-dialog img').length"),0);
    await key('Escape',27); await advanceTime(1);
    await click('[data-extra-target="typing-dialog"]');
    await typeText(Array(26).fill('the').join(' ')); await advanceTime(800);
    assert.equal((await typingStats()).finished,true);
    assert.equal(await evaluate("Number.isFinite(Number(document.getElementById('typing-result-wpm').textContent))"),true);
    await key('Escape',27); await advanceTime(1);
    assert.equal(await evaluate("document.documentElement.style.overflow"),'');
  });
  const advanceUntil = async expression => {
    for (let i=0;i<100;i++) {
      if (await evaluate(expression)) return;
      await advanceTime(500);
    }
    assert.fail(`State did not become true: ${expression}`);
  };
  await check('Ask gives every message a three-second reading pause with reduced motion', async () => {
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await click('[data-extra-target="ask-dialog"]');
    await evaluate(`(()=>{
      window.__askMessages=[];
      const title=document.getElementById('ask-title');
      window.__askObserver=new MutationObserver(()=>{const text=title.textContent;if(text&&text!==window.__askMessages.at(-1)?.text)window.__askMessages.push({text,time:performance.now()});});
      window.__askObserver.observe(title,{childList:true,characterData:true,subtree:true});
    })()`);
    await send('Input.insertText',{text:'three seconds per detail'}); await key('Enter',13);
    await advanceTime(2800);
    assert.equal(await evaluate("document.getElementById('ask-title').textContent"),'thinking...','Do not skip the three-second reading pause');
    await advanceUntil("window.__askMessages.length>=5");
    const messages=await evaluate('window.__askMessages.slice(0,5)');
    assert.deepEqual(messages.map(item=>item.text),['thinking...','analyzing...','before i answer','your public ip address is 203.0.113.42','your approximate location is Example City, Example Region, Example Country']);
    for(let i=1;i<messages.length;i++)assert(Math.abs(messages[i].time-messages[i-1].time-3000)<=10,`Message ${i} did not hold for three seconds`);
    assert.equal(await evaluate("document.getElementById('ask-bubble').hidden"),true);
    assert.equal(await style('#ask-title','opacity'),'1');
    assert.equal(await style('#ask-title','transform'),'none');
    assert.equal(await style('#ask-title','transitionDuration'),'0s');
    await evaluate('window.__askObserver.disconnect()');
    await click('#ask-dialog [data-extra-close]'); await advanceTime(1);
  });

  await check('closing during Ask blur cannot corrupt or navigate a reopened session', async () => {
    await send('Emulation.setEmulatedMedia',{features:[]});
    await click('[data-extra-target="ask-dialog"]');
    await evaluate("window.__interruptedSearches=[];window.open=(url)=>{window.__interruptedSearches.push(String(url));return null}");
    await send('Input.insertText',{text:'cancel during the blur'}); await key('Enter',13);
    await advanceUntil("document.getElementById('ask-bubble').classList.contains('is-leaving')");
    await evaluate("document.getElementById('ask-dialog').close();document.querySelector('[data-extra-target=ask-dialog]').click()");
    await advanceTime(90000);
    assert.equal(await evaluate("document.getElementById('ask-title').textContent"),'what do you want to ask?');
    assert.equal(await evaluate("document.querySelectorAll('#ask-dialog .is-changing,#ask-dialog .is-leaving,#ask-dialog .is-loading').length"),0);
    assert.equal(await evaluate("document.getElementById('ask-bubble').hidden&&document.getElementById('ask-loader').hidden"),true);
    assert.deepEqual(await evaluate('window.__interruptedSearches'),[]);
    await click('#ask-dialog [data-extra-close]'); await advanceTime(1);
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  });

  await check('Ask reveals fixture IP only after submit and offers an encoded search fallback', async () => {
    await click('[data-extra-target="ask-dialog"]');
    await evaluate("window.__openedSearches=[];window.open=(url)=>{window.__openedSearches.push(String(url));return null}");
    const count=ipRequests.length;
    await send('Input.insertText',{text:'   '}); await key('Enter',13); await advanceTime(1);
    assert.equal(ipRequests.length,count,'Whitespace must not trigger lookup');
    await evaluate("document.getElementById('ask-input').value=''");
    await send('Input.insertText',{text:'how does this work?'}); assert.equal(ipRequests.length,count);
    await key('Enter',13);
    await advanceUntil("document.getElementById('ask-title').textContent.includes('203.0.113.42')");
    assert.equal(ipRequests.at(-1).url,'https://ipapi.co/json/');
    assert(!Object.keys(ipRequests.at(-1).headers).some(key=>key.toLowerCase()==='referer'));
    assert.equal(await evaluate("document.getElementById('ask-bubble').textContent"),'how does this work?');
    await screenshot('ask-ip-reveal');
    await advanceUntil("!document.getElementById('ask-search').hidden");
    assert.equal(await evaluate("document.getElementById('ask-search').href"),'https://www.google.com/search?q=how+does+this+work%3F');
    assert.deepEqual(await evaluate('window.__openedSearches'),['https://www.google.com/search?q=how+does+this+work%3F']);
    await click('#ask-dialog [data-extra-close]'); await advanceTime(1);
    assert.equal(await evaluate("document.getElementById('ask-input').value"),'');
  });

  await check('Ask still reveals the real response IP when geolocation fails',async()=>{
    ipReply={code:503,body:{error:true}};
    ipFallbackReply={code:200,body:{ip:'203.0.113.43'}};
    await click('[data-extra-target="ask-dialog"]');
    await send('Input.insertText',{text:'fallback lookup'}); await key('Enter',13);
    await advanceUntil("document.getElementById('ask-title').textContent.includes('203.0.113.43')");
    assert.equal(ipRequests.at(-1).url,'https://api.ipify.org/?format=json');
    await click('#ask-dialog [data-extra-close]'); await advanceTime(1);
    ipFallbackReply={code:503,body:{error:true}};
  });

  await check('Ask handles rate limits, malformed data and timeout without inventing IPs', async () => {
    for(const reply of [{code:429,body:{error:true,reason:'Rate limited'}},{code:200,body:{ip:{invalid:true},city:'<img src=x>'}},{code:200,hold:true}]) {
      ipReply=reply;
      await click('[data-extra-target="ask-dialog"]');
      await send('Input.insertText',{text:'<img src=x>'}); await key('Enter',13);
      await advanceUntil("document.getElementById('ask-title').textContent.toLowerCase().includes('ip lookup is unavailable')");
      assert.equal(await evaluate("document.querySelectorAll('#ask-dialog img').length"),0);
      assert.equal(await evaluate("document.getElementById('ask-bubble').textContent"),'<img src=x>');
      await click('#ask-dialog [data-extra-close]'); await advanceTime(1);
      for(const requestId of heldRequests.splice(0)) await send('Fetch.failRequest',{requestId,errorReason:'Aborted'}).catch(()=>{});
    }
  });

  await check('closing Ask cancels the old reveal and prevents delayed search navigation', async () => {
    ipReply={code:200,hold:true};
    const before=ipRequests.length;
    await click('[data-extra-target="ask-dialog"]');
    await send('Input.insertText',{text:'cancel this question'}); await key('Enter',13);
    await click('#ask-dialog [data-extra-close]'); await advanceTime(1);
    await advanceTime(90000);
    assert(ipRequests.length<=before+1,'Aborting a lookup must not start an unnecessary fallback request');
    assert.equal(await evaluate("window.__openedSearches.length"),1);
    for(const requestId of heldRequests.splice(0)) await send('Fetch.failRequest',{requestId,errorReason:'Aborted'}).catch(()=>{});
    await click('[data-extra-target="ask-dialog"]');
    assert.equal(await evaluate("document.getElementById('ask-input').value"),'');
    assert.equal(await evaluate("document.getElementById('ask-title').textContent"),'what do you want to ask?');
    assert.equal(await evaluate("document.getElementById('ask-bubble').hidden"),true);
    assert.equal(await evaluate("window.__openedSearches.length"),1);
    await click('#ask-dialog [data-extra-close]'); await advanceTime(1);
    assert.deepEqual(exceptions,[],'No application JavaScript exceptions');
  });
  console.log(`\n${passed} browser checks passed.`);
} finally {
  socket?.close();
  const closed = once(chrome, 'close'); chrome.kill();
  await Promise.race([closed, sleep(2000)]);
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  await rm(profile, { recursive: true, force: true });
}
