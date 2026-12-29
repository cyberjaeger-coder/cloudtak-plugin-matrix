import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseConfig, validateConfig, serializeConfig, checkUrl, hostOf, FRAME_SANDBOX, MAX_BYTES } from '../lib/config.ts';
import { formatPosition } from '../lib/position.ts';
import { strings, describeError } from '../lib/i18n.ts';

const good = { schema: 1, name: 'Team Chat', chatUrl: 'https://element.example.org/' };
const codes = (result) => result.errors.map((e) => e.code + (e.field ? `:${e.field}` : ''));

test('minimal file is accepted and gets safe defaults', () => {
    const result = validateConfig(good);
    assert.equal(result.ok, true);
    assert.deepEqual(result.config, {
        schema: 1, name: 'Team Chat', chatUrl: 'https://element.example.org/',
        allow: ['microphone', 'clipboard-write', 'fullscreen'],
        window: true, copyPosition: true, mapLinks: true, notifications: false, language: 'auto', note: ''
    });
    assert.equal(validateConfig({ ...good, notifications: true }).config.notifications, true);
    assert.equal(validateConfig({ ...good, notifications: 'yes' }).ok, false);
});

test('shipped configuration files are valid and survive a download and re-upload unchanged', () => {
    for (const file of ['configs/example.json']) {
        const first = parseConfig(fs.readFileSync(file, 'utf8'));
        assert.equal(first.ok, true, file);
        const second = parseConfig(serializeConfig(first.config));
        assert.deepEqual(second.config, first.config, file);
    }
    assert.equal(hostOf(parseConfig(fs.readFileSync('configs/example.json', 'utf8')).config), 'element.example.org');
});

test('chat address: https only, no credentials, no fragment, no tricks', () => {
    const refused = {
        'http://element.example.org/': 'urlHttps',
        'javascript:alert(1)': 'urlHttps',
        'data:text/html,<script>alert(1)</script>': 'urlHttps',
        'blob:https://example.org/abc': 'urlHttps',
        'file:///etc/passwd': 'urlHttps',
        '//element.example.org/': 'url',
        'element.example.org': 'url',
        'https://': 'url',
        'https://user:pass@element.example.org/': 'urlCredentials',
        'https://chat.example.org@evil.example/': 'urlCredentials',
        'https://element.example.org/#/room': 'urlFragment',
        'https://element.example.org/\u202egro.elpmaxe': 'url',
        'https://element.example.org/ x': 'url',
        ' https://element.example.org/': 'url',
        ['https://element.example.org/' + 'a'.repeat(600)]: 'url'
    };
    for (const [url, code] of Object.entries(refused)) {
        assert.deepEqual(checkUrl(url), { code }, url);
    }
    assert.deepEqual(checkUrl(42), { code: 'url' });
    assert.deepEqual(checkUrl('https://Element.Example.org'), { url: 'https://element.example.org/' });
    assert.deepEqual(checkUrl('https://chat.example.org:8443/element/?x=1'), { url: 'https://chat.example.org:8443/element/?x=1' });
});

test('unknown settings are refused, so nothing rides along in a file', () => {
    const result = validateConfig({ ...good, token: 'secret', onload: 'x' });
    assert.equal(result.ok, false);
    assert.deepEqual(codes(result), ['unknownKey:token', 'unknownKey:onload']);
});

test('prototype keys in a file do not reach the result or the runtime', () => {
    const result = parseConfig('{"schema":1,"name":"x","chatUrl":"https://a.example/","__proto__":{"polluted":true}}');
    assert.equal(result.ok, false);
    assert.deepEqual(codes(result), ['unknownKey:__proto__']);
    assert.equal({}.polluted, undefined);
});

test('wrong shapes and values are each reported', () => {
    assert.deepEqual(codes(validateConfig(null)), ['notObject']);
    assert.deepEqual(codes(validateConfig([])), ['notObject']);
    assert.deepEqual(codes(validateConfig('x')), ['notObject']);
    assert.deepEqual(codes(validateConfig({})), ['schema', 'name', 'url:chatUrl']);
    assert.deepEqual(codes(validateConfig({ ...good, schema: 2 })), ['schema']);
    assert.deepEqual(codes(validateConfig({ ...good, name: '   ' })), ['name']);
    assert.deepEqual(codes(validateConfig({ ...good, name: 'x'.repeat(41) })), ['name']);
    assert.deepEqual(codes(validateConfig({ ...good, name: 'Chat\u0000' + 'x' })), ['name']);
    assert.deepEqual(codes(validateConfig({ ...good, name: 'Chat\u202e' + 'x' })), ['name']);
    assert.deepEqual(codes(validateConfig({ ...good, allow: ['microphone', 'geolocation'] })), ['allow']);
    assert.deepEqual(codes(validateConfig({ ...good, allow: 'microphone' })), ['allow']);
    assert.deepEqual(codes(validateConfig({ ...good, window: 'yes' })), ['type:window']);
    assert.deepEqual(codes(validateConfig({ ...good, copyPosition: 1 })), ['type:copyPosition']);
    assert.deepEqual(codes(validateConfig({ ...good, mapLinks: 'on' })), ['type:mapLinks']);
    assert.equal(validateConfig({ ...good, mapLinks: false }).config.mapLinks, false);
    assert.deepEqual(codes(validateConfig({ ...good, language: 'de' })), ['type:language']);
    assert.deepEqual(codes(validateConfig({ ...good, note: 'x'.repeat(301) })), ['note']);
    assert.deepEqual(codes(validateConfig({ ...good, note: 5 })), ['note']);
});

test('allow list is de-duplicated, ordered and may be empty', () => {
    assert.deepEqual(validateConfig({ ...good, allow: ['fullscreen', 'microphone', 'microphone'] }).config.allow, ['microphone', 'fullscreen']);
    assert.deepEqual(validateConfig({ ...good, allow: [] }).config.allow, []);
});

test('file-level limits: size and JSON', () => {
    assert.deepEqual(codes(parseConfig('{nope')), ['notJson']);
    assert.deepEqual(codes(parseConfig('')), ['notJson']);
    assert.deepEqual(codes(parseConfig(' '.repeat(MAX_BYTES + 1))), ['tooLarge']);
    // Size is counted in bytes, not characters
    const padded = JSON.stringify({ ...good, note: '' }) + ' '.repeat(MAX_BYTES / 2) + 'ż'.repeat(MAX_BYTES / 2);
    assert.deepEqual(codes(parseConfig(padded)), ['tooLarge']);
});

test('frame sandbox runs the client but never lets it navigate the CloudTAK tab', () => {
    const tokens = FRAME_SANDBOX.split(' ');
    assert.ok(tokens.includes('allow-scripts') && tokens.includes('allow-same-origin'));
    assert.ok(!tokens.some((token) => token.startsWith('allow-top-navigation')));
});

test('position: five decimals, latitude first, longitude wrapped, nonsense refused', () => {
    assert.equal(formatPosition(48.8583701, 2.2944813), '48.85837, 2.29448');
    assert.equal(formatPosition(-33.5, -70.25), '-33.50000, -70.25000');
    assert.equal(formatPosition(10, 190), '10.00000, -170.00000');
    assert.equal(formatPosition(10, -190), '10.00000, 170.00000');
    assert.throws(() => formatPosition(NaN, 0));
    assert.throws(() => formatPosition(91, 0));
});

test('texts: language from the file wins over the browser; both languages have the same keys', () => {
    assert.equal(strings('auto', 'pl-PL').generic, 'Czat');
    assert.equal(strings(undefined, 'fi').generic, 'Chat');
    assert.equal(strings('pl', 'en-US').generic, 'Czat');
    assert.equal(strings('en', 'pl-PL').generic, 'Chat');
    const en = strings('en'), pl = strings('pl');
    assert.deepEqual(Object.keys(pl).sort(), Object.keys(en).sort());
    assert.deepEqual(Object.keys(pl.errors).sort(), Object.keys(en.errors).sort());
    assert.deepEqual(Object.keys(pl.features).sort(), Object.keys(en.features).sort());
    assert.equal(describeError(en, { code: 'unknownKey', field: 'token' }), 'Unknown setting: token.');
});

test('the README states the version that is being built', () => {
    const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const module = JSON.parse(fs.readFileSync('element-module/package.json', 'utf8')).version;
    assert.equal(module, version, 'plugin and module carry the same version number');
    assert.match(fs.readFileSync('README.md', 'utf8'), new RegExp(`^Status: ${version.replaceAll('.', '\\.')}\\.`, 'm'));
    assert.match(fs.readFileSync('CHANGELOG.md', 'utf8'), new RegExp(`^## ${version.replaceAll('.', '\\.')}$`, 'm'));
});
