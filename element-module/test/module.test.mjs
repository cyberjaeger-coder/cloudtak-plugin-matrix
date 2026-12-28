// Tests the BUILT module (dist/index.js), the file a chat server serves.
// Run `npm run build` first. Element Web is replaced by a small stand-in:
// a React that returns plain objects and the two API parts the module uses.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import process from 'node:process';

const MAP = 'https://map.example.org';
const React = {
    Fragment: 'fragment',
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat() })
};

/** Load a fresh copy of the module into a page that is framed (or not) */
async function load({ framed = true, config = { map_origins: [MAP] }, language = 'en' } = {}) {
    const posted = [];
    const parent = { postMessage: (message, origin) => posted.push({ message, origin }) };
    const page = { React };
    page.parent = framed ? parent : page;
    globalThis.window = page;

    const file = `dist/.test-${process.pid}-${Math.random().toString(36).slice(2)}.mjs`;
    fs.writeFileSync(file, fs.readFileSync('dist/index.js'));
    let exports;
    try {
        exports = await import(`../${file}`);
    } finally {
        fs.unlinkSync(file);
    }

    const renderers = [];
    const api = {
        config: { get: (key) => ({ cloudtak_map_links: config })[key] },
        i18n: { language },
        customComponents: { registerMessageRenderer: (filter, render, hints) => renderers.push({ filter, render, hints }) }
    };
    await new exports.default(api).load();
    return { exports, renderers, posted };
}

const message = (body, extra = {}) => ({
    type: 'm.room.message', eventId: '$1', roomId: '!r', sender: '@a:b', unsigned: {}, originServerTs: 0,
    content: { msgtype: 'm.text', body, ...extra }
});
const buttons = (tree) => tree.children[1].children;

test('finds grids and coordinate pairs, in order, each once', async () => {
    const { findPositions } = (await load()).exports;

    const found = findPositions('Meet at 31U DQ 48250 11951, backup 48.85837, 2.29448 or 31UDQ4825011951.');
    assert.deepEqual(found.map((p) => p.label), ['31U DQ 48250 11951', '48.85837, 2.29448']);
    assert.ok(Math.abs(found[0].lat - 48.85837) < 0.0001 && Math.abs(found[0].lon - 2.29448) < 0.0001);
    assert.deepEqual([found[1].lat, found[1].lon], [48.85837, 2.29448]);

    const dc = findPositions('18SUJ2337106519')[0];
    assert.ok(Math.abs(dc.lat - 38.8898) < 0.001 && Math.abs(dc.lon + 77.0365) < 0.001);

    assert.equal(findPositions('31UDQ482119')[0].label, '31U DQ 482 119');
    assert.equal(findPositions('grid 31U DQ 4825 1195 now')[0].label, '31U DQ 4825 1195');
    assert.equal(findPositions('-33.85678;151.21530')[0].label, '-33.85678, 151.21530');
});

test('ordinary text is not a position', async () => {
    const { findPositions } = (await load()).exports;
    for (const text of [
        '12 lat 2020', '12 LAT 20', '31udq4825011951', '31U DQ 48250 1195', '31UDQ482501195',
        '61U DQ 48250 11951', '31I DQ 48250 11951', 'call 600 700 800', 'v1.2345, 2.3456.7',
        '95.12345, 19.12345', '48.85, 2.29', 'X31UDQ4825011951', '31UDQ4825011951X', ''
    ]) {
        assert.deepEqual(findPositions(text), [], text);
    }
    assert.equal(findPositions('31UDQ4825011951 '.repeat(3) + Array.from({ length: 9 }, (_, i) => `50.0000${i}, 19.00000`).join(' ')).length, 6);
});

test('a message with a position keeps its normal rendering and gains a button', async () => {
    const { renderers, posted, exports } = await load();
    assert.equal(renderers.length, 1);
    const { filter, render, hints } = renderers[0];
    assert.equal(hints, undefined, 'no hints: editing and downloads stay as they are');

    assert.equal(filter(message('no grid here')), false);
    assert.equal(filter(message('31UDQ4825011951', { msgtype: 'm.image' })), false);
    assert.equal(filter({ ...message('31UDQ4825011951'), type: 'm.room.topic' }), false);
    assert.equal(filter(message(undefined)), false);

    const event = message('Contact at 31UDQ4825011951');
    assert.equal(filter(event), true);
    const tree = render({ mxEvent: event }, () => 'ORIGINAL');
    assert.equal(tree.children[0], 'ORIGINAL');
    assert.equal(buttons(tree).length, 1);
    const button = buttons(tree)[0];
    assert.equal(button.type, 'button');
    assert.equal(button.props.title, 'Show on the map');
    assert.deepEqual(button.children.at(-1).children, ['31U DQ 48250 11951']);
    assert.equal(button.props.style.whiteSpace, 'nowrap', 'a grid stays on one line in a narrow panel');
    assert.equal(button.props.style.maxWidth, '100%');
    assert.equal(button.children.at(-1).props.style.textOverflow, 'ellipsis');

    button.props.onClick();
    assert.equal(posted.length, 1);
    assert.equal(posted[0].origin, MAP);
    assert.deepEqual(Object.keys(posted[0].message).sort(), ['label', 'lat', 'lon', 'type', 'v']);
    assert.equal(posted[0].message.type, exports.MESSAGE_TYPE);
    assert.equal(posted[0].message.v, 1);
    assert.equal(posted[0].message.label, '31U DQ 48250 11951');
    assert.ok(!JSON.stringify(posted[0].message).includes('Contact'), 'no message text leaves the chat');

    // a message that would not normally be drawn has no original part
    const bare = render({ mxEvent: event }, undefined);
    assert.equal(bare.children[0], undefined);
    assert.equal(buttons(bare).length, 1);
});

test('the click goes to every configured map address and nowhere else', async () => {
    const { renderers, posted } = await load({ config: { map_origins: [MAP, 'https://map2.example.org/', 'http://plain.example.org', 'https://a.example.org/path', 'javascript:alert(1)', 5] } });
    const event = message('48.85837, 2.29448');
    renderers[0].filter(event);
    buttons(renderers[0].render({ mxEvent: event }, () => null))[0].props.onClick();
    assert.deepEqual(posted.map((p) => p.origin), [MAP, 'https://map2.example.org']);
});

test('does nothing when the chat is not framed or no map address is configured', async () => {
    assert.equal((await load({ framed: false })).renderers.length, 0);
    assert.equal((await load({ config: null })).renderers.length, 0);
    assert.equal((await load({ config: { map_origins: [] } })).renderers.length, 0);
    assert.equal((await load({ config: { map_origins: '*' } })).renderers.length, 0);
    assert.equal((await load({ config: { map_origins: ['*'] } })).renderers.length, 0);
});

test('button title follows the chat language', async () => {
    const { renderers } = await load({ language: 'pl-PL' });
    const event = message('31UDQ4825011951');
    renderers[0].filter(event);
    assert.equal(buttons(renderers[0].render({ mxEvent: event }, () => null))[0].props.title, 'Pokaż na mapie');
});

test('the bundle is one self-contained file that reuses the page\'s React', () => {
    const code = fs.readFileSync('dist/index.js', 'utf8');
    assert.ok(!/^import /m.test(code) && !/\bfetch\(|XMLHttpRequest|localStorage|document\.cookie/.test(code));
    assert.ok(code.length < 20000);

    // AGPL: whoever is served the file can find its source
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const first = code.split('\n')[0];
    assert.ok(first.startsWith('/*!') && first.includes(pkg.license) && first.includes(pkg.homepage), first);
    assert.equal(pkg.license, 'AGPL-3.0-only');
});
