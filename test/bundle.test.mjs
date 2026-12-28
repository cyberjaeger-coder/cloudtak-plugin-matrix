// Loads the BUILT bundle the way CloudTAK does: shared modules come from
// globalThis.__CLOUDTAK__, the plugin talks only to the PluginAPI it is given.
// Run `npm run build` first. With EXPECT_EMBEDDED=<file> the bundle is expected
// to carry that configuration (a site build); otherwise it must carry none.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { JSDOM } from 'jsdom';

const EMBEDDED = process.env.EXPECT_EMBEDDED ? JSON.parse(fs.readFileSync(process.env.EXPECT_EMBEDDED, 'utf8')) : null;
const SAMPLE = fs.readFileSync('configs/example.json', 'utf8');

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://map.example.org/' });
for (const key of ['window', 'document', 'history', 'location', 'Element', 'HTMLElement', 'SVGElement', 'Node', 'Event', 'MessageEvent', 'MutationObserver', 'getComputedStyle', 'localStorage', 'Blob', 'File']) {
    Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true, writable: true });
}
let clipboard = '';
Object.defineProperty(globalThis, 'navigator', {
    value: { language: 'en-GB', userAgent: 'node', clipboard: { writeText: async (text) => { clipboard = text; } } },
    configurable: true
});
const downloads = [];
URL.createObjectURL = (blob) => { downloads.push(blob); return 'blob:test'; };
URL.revokeObjectURL = () => {};

const Vue = await import('vue');
const VueRouter = await import('vue-router');
globalThis.__CLOUDTAK__ = { 'vue': Vue, 'vue-router': VueRouter };

const code = fs.readFileSync('dist/index.js', 'utf8');
let generation = 0;

/** A fresh copy of the plugin (and its module state), like a fresh page load */
async function fresh() {
    localStorage.clear();
    document.body.innerHTML = '<div id="panel"></div><div id="float"></div><div id="bar"></div>';
    const file = `dist/.test-${process.pid}-${generation++}.mjs`;
    fs.writeFileSync(file, code);
    try {
        return (await import(`../${file}`)).default;
    } finally {
        fs.unlinkSync(file);
    }
}

function fakeApi({ settings } = {}) {
    const calls = { routes: [], menu: new Map(), bar: new Map(), floats: new Map(), menuAdds: 0, flights: [], marks: new Map() };
    const api = {
        calls,
        routes: { add: (route, parent) => calls.routes.push({ route, parent }) },
        menu: { add: (item) => { calls.menuAdds++; calls.menu.set(item.key, item); }, remove: (key) => calls.menu.delete(key) },
        bottomBar: { add: (item) => calls.bar.set(item.key, item), remove: (key) => calls.bar.delete(key) },
        float: {
            add: (opts) => { calls.floats.set(opts.uid, opts); return opts; },
            remove: (uid) => calls.floats.delete(uid),
            has: (uid) => calls.floats.has(uid)
        },
        // the part of the MapLibre map the plugin uses
        map: {
            getCenter: () => ({ lat: 48.8583701, lng: 2.2944813 }),
            getZoom: () => 9,
            flyTo: (options) => calls.flights.push(options),
            addSource: (id, source) => calls.marks.set(id, source),
            addLayer: (layer) => calls.marks.set(`layer:${layer.id}`, layer),
            getSource: (id) => calls.marks.get(id),
            getLayer: (id) => calls.marks.get(`layer:${id}`),
            removeSource: (id) => calls.marks.delete(id),
            removeLayer: (id) => calls.marks.delete(`layer:${id}`)
        }
    };
    if (settings) api.settings = settings;
    return api;
}

/** CloudTAK 14.7+ per-plugin settings: everyone reads, only admins write */
function serverSettings({ admin, initial } = {}) {
    const data = new Map(initial ? [['config', initial]] : []);
    const refuse = () => Promise.reject(Object.assign(new Error('Forbidden'), { status: 403 }));
    return {
        data,
        get: async (key) => data.get(key),
        set: (key, value) => admin ? (data.set(key, value), Promise.resolve()) : refuse(),
        delete: (key) => admin ? (data.delete(key), Promise.resolve()) : refuse()
    };
}

function mount(component, selector, props) {
    const router = VueRouter.createRouter({
        history: VueRouter.createMemoryHistory(),
        routes: [{ path: '/', component: { render: () => null } }]
    });
    const app = Vue.createApp(component, props);
    app.use(router);
    app.mount(document.querySelector(selector));
    return app;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 15));
const $ = (selector) => document.querySelector(selector);
const menuLabel = (api) => [...api.calls.menu.values()][0]?.label;

async function start(options) {
    const Plugin = await fresh();
    const api = fakeApi(options);
    const plugin = await Plugin.install({}, api);
    await plugin.enable();
    const panel = mount(api.calls.routes[0].route.component, '#panel');
    await tick();
    return { api, plugin, panel };
}

async function upload(text, name = 'config.json') {
    const input = $('#panel input[type=file]');
    Object.defineProperty(input, 'files', { value: [new File([text], name, { type: 'application/json' })], configurable: true });
    input.dispatchEvent(new Event('change'));
    await tick();
}

test('archive holds exactly manifest.json and index.js, and the manifest passes CloudTAK 14.2.0 limits', () => {
    const archive = fs.readdirSync('dist').find((name) => name.endsWith('.tar.gz'));
    assert.ok(archive, 'bundle archive exists');

    const names = execFileSync('tar', ['-tzf', `dist/${archive}`]).toString().trim().split('\n').map((n) => n.replace(/^\.\//, '')).sort();
    assert.deepEqual(names, ['index.js', 'manifest.json']);

    const manifest = JSON.parse(execFileSync('tar', ['-xzOf', `dist/${archive}`, 'manifest.json']).toString());
    const index = execFileSync('tar', ['-xzOf', `dist/${archive}`, 'index.js']);
    assert.equal(manifest.sha256, createHash('sha256').update(index).digest('hex'));
    assert.equal(manifest.name, 'Matrix Chat');
    assert.equal(manifest.api_version, 1);
    assert.equal(manifest.license, 'AGPL-3.0-only');
    assert.match(manifest.homepage, /^https:\/\//, 'CloudTAK shows this link: it is where the source is');
    assert.match(manifest.version, /^[a-zA-Z0-9][a-zA-Z0-9._+-]*$/);
    assert.match(manifest.logo, /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/);
});

test('bundle takes only vue and vue-router from the host, makes no network calls of its own and never evaluates text as code', () => {
    const wanted = new Set(Array.from(code.matchAll(/CloudTAK host does not provide ([^"]+)"/g), (m) => m[1]));
    assert.deepEqual([...wanted].sort(), ['vue', 'vue-router']);
    for (const banned of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'eval(', 'new Function', 'innerHTML', 'document.write', 'importScripts']) {
        assert.ok(!code.includes(banned), `bundle must not contain ${banned}`);
    }
});

test('generic build carries no site: no address of any deployment is inside it', { skip: EMBEDDED !== null }, () => {
        assert.ok(!/https:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(code.replace(/http:\/\/www\.w3\.org\/\S+/g, '')), 'no hard-coded https address');
});

test('not configured: menu entry is generic, no window button, panel asks for a file and shows no frame', { skip: EMBEDDED !== null }, async () => {
    const { api, plugin, panel } = await start();

    assert.equal(menuLabel(api), 'Chat');
    assert.equal(api.calls.bar.size, 0);
    assert.equal($('#panel iframe'), null);
    assert.match($('#panel [data-role=setup]').textContent, /kept in this browser only/);

    plugin.openWindow();
    assert.equal(api.calls.floats.size, 0, 'no window without a configuration');
    panel.unmount();
});

test('upload on CloudTAK without server settings: confirm step, then kept in this browser and used at once', { skip: EMBEDDED !== null }, async () => {
    const { api, panel } = await start();

    await upload(SAMPLE);
    assert.equal(localStorage.length, 0, 'nothing is stored before the person confirms');
    assert.equal($('#panel iframe'), null);
    assert.match($('#panel [data-role=address]').textContent, /^element\.example\.org$/);
    assert.match($('#panel').textContent, /Continue only if you trust it/);

    $('#panel [data-action=apply]').click();
    await tick();

    assert.equal(JSON.parse(localStorage.getItem('cloudtak-plugin-matrix-chat:config')).chatUrl, 'https://element.example.org/');
    assert.equal(menuLabel(api), 'Team Chat', 'menu entry follows the configured name');
    assert.equal(api.calls.bar.size, 1, 'window button appears');

    const frame = $('#panel iframe');
    assert.equal(frame.getAttribute('src'), 'https://element.example.org/');
    assert.equal(frame.getAttribute('allow'), 'microphone; clipboard-write; fullscreen');
    assert.ok(!frame.getAttribute('sandbox').includes('allow-top-navigation'));
    assert.equal(frame.getAttribute('referrerpolicy'), 'no-referrer');
    assert.equal($('#panel [data-role=host]').textContent, 'element.example.org', 'the address in use is always visible');
    panel.unmount();
});

/** Type into a field of the settings form the way a person would */
async function fill(field, value) {
    const element = $(`#panel [data-field=${field}]`);
    element.value = value;
    element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input'));
    await tick();
}

async function check(selector, on) {
    const box = $(`#panel ${selector}`);
    if (box.checked !== on) box.click();
    await tick();
}

test('settings form: set up without a file, through the same confirmation, then used at once', { skip: EMBEDDED !== null }, async () => {
    const { api, panel } = await start();

    $('#panel [data-action=edit]').click();
    await tick();
    assert.equal($('#panel [data-field=chatUrl]').value, 'https://', 'the address starts as https://');
    assert.deepEqual([...document.querySelectorAll('#panel [data-feature]')].filter((box) => box.checked).map((box) => box.dataset.feature),
        ['microphone', 'clipboard-write', 'fullscreen'], 'same defaults as a file without "allow"');

    // nothing usable yet: reasons are shown in plain words and nothing moves on
    $('#panel [data-action=review]').click();
    await tick();
    assert.match($('#panel [data-role=form-errors]').textContent, /Give the chat a name/);
    assert.match($('#panel [data-role=form-errors]').textContent, /Enter the address of your chat/);
    assert.ok($('#panel [data-field=name]').classList.contains('is-invalid'));
    assert.equal($('#panel [data-action=apply]'), null);

    await fill('name', '  Team Chat ');
    await fill('chatUrl', 'http://element.example.org');
    $('#panel [data-action=review]').click();
    await tick();
    assert.match($('#panel [data-role=form-errors]').textContent, /must start with https/);
    assert.ok(!$('#panel [data-field=name]').classList.contains('is-invalid'));

    await fill('chatUrl', 'https://element.example.org');
    await check('[data-feature=camera]', true);
    await check('[data-field=mapLinks]', false);
    await fill('language', 'pl');
    await fill('note', 'Ask the duty admin.');
    $('#panel [data-action=review]').click();
    await tick();

    assert.equal(localStorage.length, 0, 'nothing is stored before the person confirms');
    const form = $('#panel [data-role=form]');
    assert.equal(form.style.display, 'none', 'the form is out of sight while confirming');
    assert.doesNotMatch(form.className, /\bd-(flex|grid|block)\b/, 'no display class that would override the hiding');
    assert.match($('#panel [data-role=address]').textContent, /^element\.example\.org$/);
    assert.match($('#panel [data-role=summary]').textContent, /camera/);

    // "Cancel" at the confirmation returns to the form with what was typed
    $('#panel [data-action=cancel]').click();
    await tick();
    assert.equal($('#panel [data-field=name]').value, '  Team Chat ');
    assert.equal(localStorage.length, 0);

    $('#panel [data-action=review]').click();
    await tick();
    $('#panel [data-action=apply]').click();
    await tick();

    assert.deepEqual(JSON.parse(localStorage.getItem('cloudtak-plugin-matrix-chat:config')), {
        schema: 1, name: 'Team Chat', chatUrl: 'https://element.example.org/',
        allow: ['microphone', 'camera', 'clipboard-write', 'fullscreen'],
        window: true, copyPosition: true, mapLinks: false, language: 'pl', note: 'Ask the duty admin.'
    });
    assert.equal(menuLabel(api), 'Team Chat');
    assert.equal($('#panel iframe').getAttribute('src'), 'https://element.example.org/');
    assert.equal($('#panel iframe').getAttribute('allow'), 'microphone; camera; clipboard-write; fullscreen');
    panel.unmount();
});

test('settings form: editing starts from the configuration in force; leaving the form changes nothing', { skip: EMBEDDED !== null }, async () => {
    const { api, panel } = await start();
    await upload(SAMPLE);
    $('#panel [data-action=apply]').click();
    await tick();
    const stored = localStorage.getItem('cloudtak-plugin-matrix-chat:config');

    $('#panel [data-action=settings]').click();
    await tick();
    assert.equal($('#panel [data-action=edit]').textContent, 'Edit settings');
    $('#panel [data-action=edit]').click();
    await tick();
    assert.equal($('#panel [data-field=name]').value, 'Team Chat');
    assert.equal($('#panel [data-field=chatUrl]').value, 'https://element.example.org/');

    await fill('name', 'Something else');
    $('#panel [data-action=form-cancel]').click();
    await tick();
    assert.equal(localStorage.getItem('cloudtak-plugin-matrix-chat:config'), stored);
    assert.equal(menuLabel(api), 'Team Chat');

    $('#panel [data-action=edit]').click();
    await tick();
    assert.equal($('#panel [data-field=name]').value, 'Team Chat', 'a reopened form starts from what is in force, not from the abandoned edit');
    await fill('name', 'Ops Chat');
    await check('[data-field=window]', false);
    $('#panel [data-action=review]').click();
    await tick();
    $('#panel [data-action=apply]').click();
    await tick();
    assert.equal(menuLabel(api), 'Ops Chat');
    assert.equal(api.calls.bar.size, 0, 'window button is gone with the option switched off');
    panel.unmount();
});

test('settings form: a name with markup stays text, and odd addresses are refused like in a file', { skip: EMBEDDED !== null }, async () => {
    const { panel } = await start();
    $('#panel [data-action=edit]').click();
    await tick();
    await fill('name', '<img src=x onerror=alert(1)>');
    for (const [address, reason] of [
        ['javascript:alert(1)', /must start with https/],
        ['https://user:pw@chat.example.org/', /user name or password/],
        ['https://chat.example.org/#/room', /# part/],
        ['https://', /Enter the address/]
    ]) {
        await fill('chatUrl', address);
        $('#panel [data-action=review]').click();
        await tick();
        assert.match($('#panel [data-role=form-errors]').textContent, reason, address);
        assert.equal($('#panel [data-action=apply]'), null, address);
    }
    await fill('chatUrl', 'https://chat.example.org/');
    $('#panel [data-action=review]').click();
    await tick();
    assert.equal($('#panel [data-role=summary] img'), null);
    assert.match($('#panel [data-role=summary]').textContent, /<img src=x/);
    assert.equal(localStorage.length, 0);
    panel.unmount();
});

test('settings form on CloudTAK with server settings: an administrator saves for everyone, anyone else is refused', { skip: EMBEDDED !== null }, async () => {
    for (const admin of [true, false]) {
        const settings = serverSettings({ admin });
        const { api, panel } = await start({ settings });
        $('#panel [data-action=edit]').click();
        await tick();
        await fill('name', 'Team Chat');
        await fill('chatUrl', 'https://element.example.org/');
        $('#panel [data-action=review]').click();
        await tick();
        $('#panel [data-action=apply]').click();
        await tick();

        assert.equal(localStorage.length, 0, 'never the browser when the server keeps settings');
        if (admin) {
            assert.equal(settings.data.get('config').chatUrl, 'https://element.example.org/');
            assert.equal(menuLabel(api), 'Team Chat');
        } else {
            assert.equal(settings.data.size, 0);
            assert.match($('#panel [role=status]').textContent, /server refused the change/);
            assert.equal($('#panel [data-field=name]').value, 'Team Chat', 'the form is still there with what was typed');
            assert.equal($('#panel iframe'), null);
        }
        panel.unmount();
    }
});

test('cancel at the confirm step changes nothing', { skip: EMBEDDED !== null }, async () => {
    const { api, panel } = await start();
    await upload(SAMPLE);
    $('#panel [data-action=cancel]').click();
    await tick();
    assert.equal(localStorage.length, 0);
    assert.equal(menuLabel(api), 'Chat');
    assert.equal($('#panel iframe'), null);
    panel.unmount();
});

test('bad files are refused with reasons and never reach storage or the frame', { skip: EMBEDDED !== null }, async () => {
    const { panel } = await start();
    const bad = {
        'http address': JSON.stringify({ schema: 1, name: 'x', chatUrl: 'http://chat.example.org/' }),
        'script address': JSON.stringify({ schema: 1, name: 'x', chatUrl: 'javascript:alert(1)' }),
        'extra key': JSON.stringify({ schema: 1, name: 'x', chatUrl: 'https://chat.example.org/', token: 'abc' }),
        'not json': '<html>',
        'too large': ' '.repeat(20000)
    };
    for (const [label, text] of Object.entries(bad)) {
        await upload(text);
        assert.ok($('#panel [data-role=errors]').textContent.length > 10, `${label}: reason shown`);
        assert.equal($('#panel [data-action=apply]'), null, `${label}: nothing to confirm`);
        assert.equal(localStorage.length, 0, `${label}: nothing stored`);
        assert.equal($('#panel iframe'), null, `${label}: no frame`);
    }
    panel.unmount();
});

test('a name with markup is shown as text, not as elements', { skip: EMBEDDED !== null }, async () => {
    const { panel } = await start();
    await upload(JSON.stringify({ schema: 1, name: '<img src=x onerror=alert(1)>', chatUrl: 'https://chat.example.org/' }));
    assert.equal($('#panel img'), null);
    assert.match($('#panel [data-role=summary]').textContent, /<img src=x onerror=alert\(1\)>/);
    $('#panel [data-action=apply]').click();
    await tick();
    assert.equal($('#panel img'), null);
    assert.equal($('#panel [data-role=title]').textContent, '<img src=x onerror=alert(1)>');
    panel.unmount();
});

test('tampered browser storage is ignored on the next start', { skip: EMBEDDED !== null }, async () => {
    const Plugin = await fresh();
    localStorage.setItem('cloudtak-plugin-matrix-chat:config', JSON.stringify({ schema: 1, name: 'x', chatUrl: 'http://evil.example/' }));
    const api = fakeApi();
    const plugin = await Plugin.install({}, api);
    await plugin.enable();
    const panel = mount(api.calls.routes[0].route.component, '#panel');
    await tick();
    assert.equal(menuLabel(api), 'Chat');
    assert.equal($('#panel iframe'), null);
    panel.unmount();
});

test('download gives back the same file; remove returns to the setup screen', { skip: EMBEDDED !== null }, async () => {
    const { api, panel } = await start();
    await upload(SAMPLE);
    $('#panel [data-action=apply]').click();
    await tick();

    $('#panel [data-action=settings]').click();
    await tick();
    assert.match($('#panel [data-role=source]').textContent, /This browser only/);

    downloads.length = 0;
    $('#panel [data-action=download]').click();
    assert.equal(downloads.length, 1);
    assert.deepEqual(JSON.parse(await downloads[0].text()), JSON.parse(SAMPLE));

    $('#panel [data-action=remove]').click();
    await tick();
    assert.equal(localStorage.length, 0);
    assert.equal(menuLabel(api), 'Chat');
    assert.equal(api.calls.bar.size, 0);
    assert.ok($('#panel [data-role=setup]'));
    panel.unmount();
});

test('CloudTAK with server settings: an administrator upload goes to the server, not the browser', { skip: EMBEDDED !== null }, async () => {
    const settings = serverSettings({ admin: true });
    const { api, panel } = await start({ settings });

    assert.match($('#panel [data-role=setup]').textContent, /System Administrator has to set the chat up/);
    await upload(SAMPLE);
    $('#panel [data-action=apply]').click();
    await tick();

    assert.equal(settings.data.get('config').chatUrl, 'https://element.example.org/');
    assert.equal(localStorage.length, 0);
    assert.equal(menuLabel(api), 'Team Chat');
    panel.unmount();
});

test('CloudTAK with server settings: a non-administrator is refused and nothing changes', { skip: EMBEDDED !== null }, async () => {
    const settings = serverSettings({ admin: false });
    const { api, panel } = await start({ settings });

    await upload(SAMPLE);
    $('#panel [data-action=apply]').click();
    await tick();

    assert.match($('#panel').textContent, /Only System Administrators can change/);
    assert.equal(settings.data.size, 0);
    assert.equal(localStorage.length, 0, 'no silent fallback to browser storage');
    assert.equal(menuLabel(api), 'Chat');
    assert.equal($('#panel iframe'), null);
    panel.unmount();
});

test('server configuration is used by everyone and beats anything left in the browser; an invalid one is ignored', async () => {
    let Plugin = await fresh();
    localStorage.setItem('cloudtak-plugin-matrix-chat:config', JSON.stringify({ schema: 1, name: 'Local', chatUrl: 'https://local.example/' }));
    let api = fakeApi({ settings: serverSettings({ admin: false, initial: { schema: 1, name: 'Server', chatUrl: 'https://server.example/' } }) });
    let plugin = await Plugin.install({}, api);
    await plugin.enable();
    assert.equal(menuLabel(api), 'Server');

    Plugin = await fresh();
    api = fakeApi({ settings: serverSettings({ admin: false, initial: { schema: 1, name: 'Bad', chatUrl: 'http://server.example/' } }) });
    plugin = await Plugin.install({}, api);
    await plugin.enable();
    assert.equal(menuLabel(api), EMBEDDED ? EMBEDDED.name : 'Chat');
});

test('site build: works with no setup, and the configuration cannot be replaced from the browser', { skip: EMBEDDED === null }, async () => {
    const { api, panel } = await start();

    assert.equal(menuLabel(api), EMBEDDED.name);
    assert.equal(api.calls.bar.size, EMBEDDED.window ? 1 : 0);
    assert.equal($('#panel iframe').getAttribute('src'), EMBEDDED.chatUrl);

    $('#panel [data-action=settings]').click();
    await tick();
    assert.match($('#panel [data-role=source]').textContent, /Built into this plugin/);
    assert.equal($('#panel [data-action=upload]'), null);
    assert.equal($('#panel [data-action=edit]'), null);
    assert.equal($('#panel [data-action=remove]'), null);
    assert.ok($('#panel [data-action=download]'));
    panel.unmount();
});

test('site build ignores a configuration planted in browser storage', { skip: EMBEDDED === null }, async () => {
    const Plugin = await fresh();
    localStorage.setItem('cloudtak-plugin-matrix-chat:config', JSON.stringify({ schema: 1, name: 'Planted', chatUrl: 'https://evil.example/' }));
    const api = fakeApi();
    const plugin = await Plugin.install({}, api);
    await plugin.enable();
    assert.equal(menuLabel(api), EMBEDDED.name);
});

test('panel, floating window and toolbar work with a configuration in force', async () => {
    const settings = serverSettings({ admin: true, initial: JSON.parse(SAMPLE) });
    const { api, plugin, panel } = await start({ settings });

    // The panel paints nothing itself: surface, text and hover come from CloudTAK's theme
    assert.doesNotMatch($('#panel').innerHTML, /data-bs-theme|bg-dark|text-white|btn-ghost/);
    assert.ok($('#panel .cloudtak-header'), 'the header is one of CloudTAK\'s chrome bands');

    // Icon buttons answer the keyboard like CloudTAK's own
    const help = $('#panel [title="Help"]');
    assert.equal(help.getAttribute('role'), 'button');
    assert.equal(help.getAttribute('tabindex'), '0');
    help.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await tick();
    assert.equal(help.getAttribute('aria-expanded'), 'true');
    help.click();
    await tick();

    // Copy position
    $('#panel [title="Copy map centre position"]').click();
    await tick();
    assert.equal(clipboard, '48.85837, 2.29448');

    // Reload replaces the frame element
    const before = $('#panel iframe');
    $('#panel [title="Reload chat"]').click();
    await tick();
    assert.notEqual($('#panel iframe'), before);

    // Move to window: one live frame only
    $('#panel [title="Move to a window over the map"]').click();
    assert.equal(api.calls.floats.size, 1);
    const pane = [...api.calls.floats.values()][0];
    const float = mount(pane.component, '#float', pane.props);
    await tick();
    assert.ok($('#float iframe'));
    assert.equal($('#panel iframe'), null);
    float.unmount();
    await tick();
    assert.ok($('#panel iframe'));

    // Bottom-bar button toggles the window
    const bar = mount([...api.calls.bar.values()][0].component, '#bar');
    await tick();
    api.calls.floats.clear();
    $('#bar [role=button]').click();
    assert.equal(api.calls.floats.size, 1);
    $('#bar [role=button]').click();
    assert.equal(api.calls.floats.size, 0);
    bar.unmount();

    // enable/disable are repeatable and symmetric; routes are never touched again
    plugin.openWindow();
    await plugin.disable();
    assert.equal(api.calls.menu.size + api.calls.bar.size + api.calls.floats.size, 0);
    await plugin.disable();
    await plugin.enable();
    await plugin.enable();
    assert.equal(api.calls.menu.size, 1);
    assert.equal(api.calls.bar.size, 1);
    assert.equal(api.calls.routes.length, 1);
    panel.unmount();
});

/** Deliver a message to the page as the browser would, from the given window and address */
function post(data, { origin, source }) {
    window.dispatchEvent(new MessageEvent('message', { data, origin, source }));
}

test('a "show on the map" request from the chat frame moves the map; anything else is ignored', async () => {
    const settings = serverSettings({ admin: true, initial: JSON.parse(SAMPLE) });
    const { api, panel } = await start({ settings });
    const chat = { origin: new URL(JSON.parse(SAMPLE).chatUrl).origin, source: $('#panel iframe').contentWindow };
    const focus = { type: 'cloudtak-matrix-chat/focus', v: 1, lat: 48.85837, lon: 2.29448, label: '31U DQ 48250 11951' };
    assert.ok(chat.source, 'the frame has a window');

    post(focus, chat);
    assert.deepEqual(api.calls.flights, [{ center: [2.29448, 48.85837], zoom: 14 }]);
    assert.deepEqual(api.calls.marks.get('plugin-matrix-chat-focus').data.geometry.coordinates, [2.29448, 48.85837]);
    assert.ok(api.calls.marks.has('layer:plugin-matrix-chat-focus'));
    await tick();
    assert.match($('#panel [aria-live]').textContent, /Shown on the map: 31U DQ 48250 11951/);

    // a second request replaces the mark instead of stacking another
    post({ ...focus, lat: 48.9, label: '<b>x</b>' }, chat);
    assert.equal(api.calls.flights.length, 2);
    assert.equal(api.calls.marks.size, 2);
    await tick();
    assert.match($('#panel [aria-live]').textContent, /Shown on the map: 48\.90000, 2\.29448/);
    assert.equal($('#panel [aria-live] b'), null);

    const refused = [
        [focus, { ...chat, origin: 'https://evil.example' }],
        [focus, { ...chat, source: window }],
        [{ ...focus, type: 'other' }, chat],
        [{ ...focus, v: 2 }, chat],
        [{ ...focus, lat: '50' }, chat],
        [{ ...focus, lat: 91 }, chat],
        [{ ...focus, lon: Infinity }, chat],
        [{ ...focus, zoom: 22 }, chat],
        [JSON.stringify(focus), chat],
        [null, chat],
        [[focus], chat]
    ];
    for (const [data, from] of refused) post(data, from);
    assert.equal(api.calls.flights.length, 2);

    // leaving the chat takes the mark off the map and stops listening
    panel.unmount();
    assert.equal(api.calls.marks.size, 0);
    post(focus, chat);
    assert.equal(api.calls.flights.length, 2);
});

test('features switched off in the file are not offered', async () => {
    const config = { ...JSON.parse(SAMPLE), window: false, copyPosition: false, mapLinks: false, allow: [] };
    const { api, plugin, panel } = await start({ settings: serverSettings({ admin: false, initial: config }) });

    assert.equal(api.calls.bar.size, 0);
    assert.equal($('#panel [title="Copy map centre position"]'), null);
    assert.equal($('#panel [title="Move to a window over the map"]'), null);
    assert.equal($('#panel iframe').getAttribute('allow'), '');
    post({ type: 'cloudtak-matrix-chat/focus', v: 1, lat: 50, lon: 19, label: 'x' }, { origin: new URL(config.chatUrl).origin, source: $('#panel iframe').contentWindow });
    assert.equal(api.calls.flights.length, 0);
    plugin.openWindow();
    assert.equal(api.calls.floats.size, 0);
    panel.unmount();
});
