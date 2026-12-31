// Sign-in from a framed chat, in a real browser (Chrome, headless). Not part of `npm test`:
//
//     npm run test:browser
//
// Three stand-in sites on three local ports, so three origins:
//   map      frames the chat, in the sandbox the plugin uses
//   chat     behaves like Element Web around a sign-in: a button, the stored half of the
//            handshake, leaving for the sign-in address, completing on the way back.
//            It loads the BUILT module (dist/index.js).
//   sign-in  refuses to be framed, then sends the browser back to the chat with a code
// Every page reports what happens to this script, which checks the order of events.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals';
const events = [];
let finished;
const done = new Promise((resolve) => { finished = resolve; });

function serve(handler) {
    return new Promise((resolve) => {
        const server = http.createServer(handler);
        server.listen(0, '127.0.0.1', () => resolve({ server, origin: `http://127.0.0.1:${server.address().port}` }));
    });
}
const html = (response, body, headers = {}) => { response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', ...headers }); response.end(`<!doctype html><meta charset="utf-8">${body}`); };

const log = await serve((request, response) => {
    const said = decodeURIComponent(new URL(request.url, 'http://x').search.slice(1));
    events.push(said);
    if (said === 'frame: signed in' || said.startsWith('frame: sign-in failed')) finished();
    response.writeHead(204, { 'access-control-allow-origin': '*' });
    response.end();
});
const say = `const say = (text) => fetch(${JSON.stringify(log.origin)} + '/?' + encodeURIComponent(text), { mode: 'no-cors' });`;

const signIn = await serve((request, response) => {
    const url = new URL(request.url, 'http://x');
    if (url.pathname !== '/authorize') return response.writeHead(404).end();       // the browser also asks for an icon
    events.push(`sign-in page asked for as ${request.headers['sec-fetch-dest']}`);
    const back = `${chat.origin}/#state=${encodeURIComponent(url.searchParams.get('state'))}&code=one-time`;
    html(response, `<script>setTimeout(() => { location.href = ${JSON.stringify(back)}; }, 100);</script>`, { 'x-frame-options': 'DENY' });
});

let chat;
const map = await serve((request, response) => html(response, `<iframe sandbox="${SANDBOX}" src="${chat.origin}/" style="width: 600px; height: 400px"></iframe>`));

chat = await serve((request, response) => {
    if (request.url === '/module.js') {
        response.writeHead(200, { 'content-type': 'text/javascript' });
        return response.end(fs.readFileSync(new URL('../../dist/index.js', import.meta.url)));
    }
    html(response, `<body><script type="module">
        ${say}
        const where = window.parent === window ? (window.opener ? 'window' : 'tab') : 'frame';
        window.React = { Fragment: 'f', createElement: () => ({}) };
        const api = {
            // any https address will do: the module only reports to it, and nothing here listens
            config: { get: () => ({ map_origins: ['https://map.example.org'] }) },
            i18n: { language: 'en' },
            customComponents: { registerMessageRenderer() {} }
        };
        const Module = (await import('/module.js')).default;
        await new Module(api).load();

        // From here on: what the chat itself does once its modules have loaded
        const answer = new URLSearchParams(location.hash.slice(1));
        if (answer.get('code')) {
            const kept = JSON.parse(sessionStorage.getItem('mx_oauth_state'));
            say(where + (kept?.state === answer.get('state') ? ': signed in' : ': sign-in failed, no stored half for ' + answer.get('state')));
        } else {
            say(where + ': asks to sign in');
            const button = document.createElement('button');
            button.className = 'mx_Login_fullWidthButton';
            button.textContent = 'Continue';
            button.addEventListener('click', async () => {
                const state = 's' + Math.random().toString(36).slice(2);
                sessionStorage.setItem('mx_oauth_state', JSON.stringify({ state }));
                await new Promise((resolve) => setTimeout(resolve, 50));        // the chat prepares its request
                window.location.href = ${JSON.stringify(signIn.origin)} + '/authorize?state=' + state;
            });
            document.body.append(button);
            if (where === 'frame') button.click();
        }
    </script></body>`);
});

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'signin-browser-'));
const chrome = spawn(process.env.CHROME ?? 'google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-popup-blocking', '--no-first-run',
    `--user-data-dir=${profile}`, `${map.origin}/`
], { stdio: 'ignore' });

const timeout = setTimeout(finished, 20000);
await done;
clearTimeout(timeout);
await new Promise((resolve) => setTimeout(resolve, 500));       // anything a stray window would still report
const gone = new Promise((resolve) => chrome.once('exit', resolve));
chrome.kill();
await gone;
for (const { server } of [log, signIn, map, chat]) server.close();
try {
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
} catch {
    // Chrome's helpers may still be writing there; a leftover folder under the temp directory harms nothing
}

console.log(events.map((event) => `  ${event}`).join('\n'));
assert.deepEqual(events, [
    'frame: asks to sign in',
    'sign-in page asked for as document',       // at top level, in the window: never inside the frame
    'frame: signed in'                          // and the window's copy of the chat never started
]);
console.log('ok: the framed chat signed in through a window of its own');
