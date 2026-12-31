// Sign-in from a framed chat with the real Element Web, in a real browser (Chrome, headless).
// Not part of `npm test`: it needs an unpacked Element Web release, which is not in this
// repository.
//
//     npm run test:element -- /path/to/element-v1.12.37 [blocked|old|tab]
//
// What is real: Element Web as released, the BUILT module (dist/index.js) loaded the way a
// site loads it, the browser's pop-up rules (the button is pressed with a real mouse click),
// and the frame's sandbox. What stands in: the map page and the homeserver, which answers
// only what Element asks before and during a sign-in and refuses to be framed.
//
// It ends when the framed chat redeems the one-time code, which proves the whole path:
// the button was found, a window was allowed, the frame stayed, the window handed the
// answer back and closed, and Element in the frame still had its half of the handshake.
//
// With "blocked" the button is pressed by script, which no browser allows a window for;
// with "old" the browser is made to look like one without the Navigation API. Both must
// end with the frame where it was, a notice in it, and no sign-in started. With "tab" the
// chat is not framed at all: signing in there must go as it does without the module.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const [element, mode = 'signs in'] = process.argv.slice(2);
if (!element || !fs.existsSync(path.join(element, 'index.html')) || !['signs in', 'blocked', 'old', 'tab'].includes(mode)) {
    console.error('usage: node test/browser/element.mjs <folder of an unpacked Element Web release> [blocked|old|tab]');
    process.exit(2);
}

const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const WAIT_MS = 45000;

const events = [];
let finished;
const done = new Promise((resolve) => { finished = resolve; });

function serve(handler) {
    return new Promise((resolve) => {
        const server = http.createServer(handler);
        server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
    });
}
const json = (response, status, body, headers = {}) => {
    response.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', ...headers });
    response.end(JSON.stringify(body));
};
const read = (request) => new Promise((resolve) => {
    let body = '';
    request.on('data', (chunk) => { body += chunk; });
    request.on('end', () => resolve(body));
});

// The homeserver: sign-in is delegated (OAuth 2.0), as on a server with Matrix Authentication Service
let chat;
const homeserver = await serve(async (request, response) => {
    const url = new URL(request.url, homeserver.origin);
    const at = (suffix) => url.pathname.endsWith(suffix);
    if (request.method === 'OPTIONS') return json(response, 204, {}, { 'access-control-allow-methods': '*' });

    if (at('/_matrix/client/versions')) return json(response, 200, { versions: ['v1.11', 'v1.12', 'v1.13', 'v1.14', 'v1.15'], unstable_features: {} });
    if (at('/auth_metadata')) {
        return json(response, 200, {
            issuer: `${homeserver.origin}/`,
            authorization_endpoint: `${homeserver.origin}/authorize`,
            token_endpoint: `${homeserver.origin}/token`,
            registration_endpoint: `${homeserver.origin}/register`,
            revocation_endpoint: `${homeserver.origin}/revoke`,
            jwks_uri: `${homeserver.origin}/jwks`,
            response_types_supported: ['code'],
            response_modes_supported: ['query', 'fragment'],
            grant_types_supported: ['authorization_code', 'refresh_token'],
            code_challenge_methods_supported: ['S256']
        });
    }
    if (at('/jwks')) return json(response, 200, { keys: [] });
    if (at('/register')) return json(response, 201, { client_id: 'chat-client' });
    if (at('/authorize')) {
        events.push(`sign-in page asked for as ${request.headers['sec-fetch-dest']}`);
        const back = new URL(url.searchParams.get('redirect_uri'));
        assert.equal(back.origin, chat.origin);
        back.hash = `state=${encodeURIComponent(url.searchParams.get('state'))}&code=one-time`;
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'x-frame-options': 'DENY' });
        return response.end(`<!doctype html><script>setTimeout(() => { location.href = ${JSON.stringify(back.href)}; }, 100);</script>`);
    }
    if (at('/token')) {
        const sent = new URLSearchParams(await read(request));
        redeemed = { code: sent.get('code'), verifier: sent.get('code_verifier') };
        setTimeout(finished, 300);      // long enough for the browser to report whose request it was
        return json(response, 400, { error: 'invalid_grant', error_description: 'this stand-in gives no sessions' });
    }
    return json(response, 404, { errcode: 'M_UNRECOGNIZED', error: 'not part of this stand-in' });
});
let redeemed = null;

// The chat: Element Web as released, with its configuration and the module put in place
chat = await serve((request, response) => {
    const { pathname } = new URL(request.url, 'http://x');
    if (pathname === '/config.json') {
        return json(response, 200, {
            default_server_config: { 'm.homeserver': { base_url: homeserver.origin } },
            disable_guests: true,
            modules: ['/modules/map-links/index.js'],
            // any https address will do: the module only reports to it, and nothing here listens
            cloudtak_map_links: { map_origins: ['https://map.example.org'] }
        });
    }
    const file = pathname === '/modules/map-links/index.js'
        ? new URL('../../dist/index.js', import.meta.url)
        : path.join(element, path.normalize(pathname === '/' ? '/index.html' : pathname));
    fs.readFile(file, (error, content) => {
        if (error) return response.writeHead(404).end();
        response.writeHead(200, { 'content-type': TYPES[path.extname(pathname).slice(1) || 'html'] ?? 'application/octet-stream' });
        response.end(content);
    });
});

const map = await serve((request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(`<!doctype html><body style="margin: 0"><iframe sandbox="${SANDBOX}" src="${chat.origin}/#/login" style="position: fixed; inset: 0; width: 100vw; height: 100vh; border: 0"></iframe>`);
});

// A minimal client for Chrome's debugging protocol: commands, and events as they come
function debugging(url) {
    const socket = new WebSocket(url);
    const waiting = new Map();
    const listeners = [];
    let last = 0;
    socket.addEventListener('message', (message) => {
        const data = JSON.parse(message.data);
        if (!data.id) return listeners.forEach((listener) => listener(data.method, data.params));
        const { resolve, reject } = waiting.get(data.id);
        waiting.delete(data.id);
        if (data.error) reject(new Error(data.error.message));
        else resolve(data.result);
    });
    return new Promise((resolve) => socket.addEventListener('open', () => resolve({
        send: (method, params = {}) => new Promise((resolve, reject) => {
            waiting.set(++last, { resolve, reject });
            socket.send(JSON.stringify({ id: last, method, params }));
        }),
        on: (listener) => listeners.push(listener),
        close: () => socket.close()
    })));
}
const until = async (what, look) => {
    for (const end = Date.now() + WAIT_MS; Date.now() < end; await new Promise((resolve) => setTimeout(resolve, 200))) {
        const found = await look();
        if (found) return found;
    }
    throw new Error(`timed out waiting for ${what}`);
};

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'signin-element-'));
const chrome = spawn(process.env.CHROME ?? 'google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--window-size=1000,800',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'
], { stdio: 'ignore' });

let failure = null;
try {
    const port = await until('the browser', () => {
        try { return fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch { return null; }
    });
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    const first = targets.find((target) => target.type === 'page');

    // Windows that come and go, seen from the browser as a whole
    const browser = await debugging(version.webSocketDebuggerUrl);
    const windows = new Set();
    browser.on((method, params) => {
        if (method === 'Target.targetCreated' && params.targetInfo.type === 'page' && params.targetInfo.targetId !== first.id) {
            windows.add(params.targetInfo.targetId);
            events.push('window opened');
        }
        if (method === 'Target.targetDestroyed' && windows.has(params.targetId)) events.push('window closed');
    });
    await browser.send('Target.setDiscoverTargets', { discover: true });

    // The map page and the chat framed in it
    const page = await debugging(first.webSocketDebuggerUrl);
    const contexts = new Map();         // of the framed chat: context id -> frame id
    let exchangedBy = null;
    page.on((method, params) => {
        if (method === 'Runtime.executionContextCreated' && params.context.origin === chat.origin && params.context.auxData?.isDefault) {
            contexts.set(params.context.id, params.context.auxData.frameId);
        }
        if (method === 'Runtime.executionContextDestroyed') contexts.delete(params.executionContextId);
        if (method === 'Runtime.executionContextsCleared') contexts.clear();
        if (method === 'Network.requestWillBeSent' && params.request.method === 'POST' && params.request.url === `${homeserver.origin}/token`) {
            exchangedBy = params.frameId;
        }
    });
    await page.send('Runtime.enable');
    await page.send('Network.enable');
    await page.send('Page.enable');
    if (mode === 'old') await page.send('Page.addScriptToEvaluateOnNewDocument', { source: 'Object.defineProperty(window, "navigation", { value: undefined });' });
    await page.send('Page.navigate', { url: mode === 'tab' ? `${chat.origin}/#/login` : `${map.origin}/` });

    let frame = null;
    let context = null;
    const button = await until('Element\'s sign-in button', async () => {
        for (const [contextId, frameId] of contexts) {
            const { result } = await page.send('Runtime.evaluate', {
                contextId, returnByValue: true,
                expression: `(() => {
                    const button = document.querySelector('.mx_Login_fullWidthButton');
                    if (!button || button.disabled || (window.parent === window) !== ${mode === 'tab'}) return null;
                    const box = button.getBoundingClientRect();
                    return { x: box.x + box.width / 2, y: box.y + box.height / 2, text: button.textContent };
                })()`
            }).catch(() => ({ result: {} }));
            if (result.value) { frame = frameId; context = contextId; return result.value; }
        }
        return null;
    });
    const where = mode === 'tab' ? 'tab' : 'frame';
    events.push(`${where}: Element shows "${button.text}"`);

    if (mode === 'blocked') {
        // A click no person made: the browser allows it no window
        await page.send('Runtime.evaluate', { contextId: context, expression: 'document.querySelector(".mx_Login_fullWidthButton").click()' });
    } else {
        // A real click: the browser decides about the window as it would for a person
        for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
            await page.send('Input.dispatchMouseEvent', { type, x: button.x, y: button.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
        }
    }

    if (mode === 'signs in' || mode === 'tab') {
        const timeout = setTimeout(finished, WAIT_MS);
        await done;
        clearTimeout(timeout);
    } else {
        await new Promise((resolve) => setTimeout(resolve, 3000));      // time for a sign-in to start, if one wrongly did
        const { result } = await page.send('Runtime.evaluate', {
            contextId: context, returnByValue: true,
            expression: `(document.querySelector('[data-role="cloudtak-signin-notice"]')?.textContent ?? 'nothing') + ' | button still there: ' + Boolean(document.querySelector('.mx_Login_fullWidthButton'))`
        });
        events.push(`frame: ${result.value}`);
    }
    if (redeemed) events.push(`code "${redeemed.code}" redeemed by ${exchangedBy === frame ? `the ${where}` : 'something else'}, ${redeemed.verifier ? 'with' : 'WITHOUT'} its stored half`);

    browser.close();
    page.close();
} catch (error) {
    failure = error;
}

const gone = new Promise((resolve) => chrome.once('exit', resolve));
chrome.kill();
await gone;
for (const { server } of [homeserver, chat, map]) server.close();
try {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
} catch {
    // Chrome's helpers may still be writing there; a leftover folder under the temp directory harms nothing
}

console.log(events.map((event) => `  ${event}`).join('\n'));
if (failure) throw failure;
const LINK = 'Open the chat in its own tab';
assert.deepEqual(events.slice(1), {
    'signs in': [
        'window opened',                            // at the click, allowed by the browser
        'sign-in page asked for as document',       // at top level, in the window: never inside the frame
        'window closed',                            // it handed the answer back; Element never started there
        'code "one-time" redeemed by the frame, with its stored half'
    ],
    'tab': [
        'sign-in page asked for as document',       // in the tab itself, and no window
        'code "one-time" redeemed by the tab, with its stored half'
    ],
    'blocked': [`frame: The browser blocked the sign-in window. Allow pop-ups for this page and press the button again. ${LINK} | button still there: true`],
    'old': [`frame: In this browser, sign-in cannot be shown inside the map. ${LINK} | button still there: true`]
}[mode]);
console.log(`ok: Element Web, ${{
    'signs in': 'framed: signed in through a window of its own',
    'tab': 'in a tab: signed in as it does without the module',
    'blocked': 'framed, window blocked: the frame stays, with a notice',
    'old': 'framed, no Navigation API: the frame stays, with a notice'
}[mode]}`);
