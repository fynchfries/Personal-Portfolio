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

const files = { '/': 'index.html', '/index.html': 'index.html', '/styles.css': 'styles.css', '/script.js': 'script.js' };
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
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
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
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
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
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
  const key = async (name, code) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: name, code: name, windowsVirtualKeyCode: code, text: name === 'Enter' ? '\r' : undefined });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code: name, windowsVirtualKeyCode: code });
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
  const screenshot = async name => {
    if (!process.env.SCREENSHOT_DIR) return;
    const directory = resolve(process.env.SCREENSHOT_DIR); await mkdir(directory, { recursive: true });
    const image = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(directory, `${name}.png`), Buffer.from(image.data, 'base64'));
  };
  const navigate = async () => { await send('Page.navigate', { url }); await waitForPage(); };
  const setViewport = async (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Runtime.enable');
  await send('Network.enable');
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

    await check(`${theme}: original hover, exclusive click selection, arrows only on Explore`, async () => {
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
  }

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
      if (width === 375) {
        await click('.v4-about-link'); assert.equal(await evaluate("document.getElementById('sidebar').hidden"), true);
        assert.equal(await style('.v4-main', 'visibility'), 'visible');
        await click('.v4-expand'); assert.equal(await evaluate("document.getElementById('sidebar').hidden"), false);
        await evaluate("document.querySelector('.skip-link').focus()"); await key('Enter', 13);
        assert.equal(await evaluate("document.activeElement.id"), 'main-content');
        assert.equal(await evaluate("document.querySelector('.content-section:not([hidden])').id"), 'about', 'Skipping navigation must preserve the selected section');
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
  console.log(`\n${passed} browser checks passed.`);
} finally {
  socket?.close();
  const closed = once(chrome, 'close'); chrome.kill();
  await Promise.race([closed, sleep(2000)]);
  server.closeAllConnections(); await new Promise(resolve => server.close(resolve));
  await rm(profile, { recursive: true, force: true });
}
