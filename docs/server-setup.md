# Server setup for the chat frame

A browser shows your chat inside CloudTAK only if both sides agree:

1. CloudTAK's page may load the chat's host in a frame.
2. The chat's web server allows being framed by your CloudTAK.

Below, `map.example.org` is your CloudTAK and `chat.example.org` your Matrix web client.

## 1. CloudTAK side

CloudTAK builds its content security policy from `API_URL`. When CloudTAK runs
on a sub-domain, the policy already lists every host under the same parent
domain, so `chat.example.org` is covered for `map.example.org`. Check:

```sh
curl -sI https://map.example.org/ | grep -i content-security-policy
```

If `default-src` does not cover the chat's host, add it in CloudTAK's `.env`
and recreate the API container:

```
NGINX_CSP_DEFAULT_SRC=https://chat.example.org
```

## 2. Chat side

```sh
curl -sI https://chat.example.org/ | grep -i -E "x-frame-options|content-security-policy"
```

The usual Element web-server examples send `X-Frame-Options: SAMEORIGIN` and
`frame-ancestors 'self'`; either blocks the frame. For the chat's site:

- remove `X-Frame-Options` (it cannot name another host);
- set `frame-ancestors` to your CloudTAK and nothing wider:

```nginx
add_header Content-Security-Policy "frame-ancestors 'self' https://map.example.org" always;
```

If the site already sends a `Content-Security-Policy`, change its
`frame-ancestors` part instead of adding a second header. Check any reverse
proxy in front for framing headers of its own. Never use `frame-ancestors *`:
it lets any website put your chat in a frame.

Login pages (your identity provider) need no change and should go on refusing
to be framed: with the module of step 6 a framed chat signs in through a
window of its own, and without it users sign in once in a normal tab.

## 3. Test before installing the plugin

On a signed-in CloudTAK page, in the browser's developer console:

```js
const f = document.createElement('iframe');
f.src = 'https://chat.example.org/';
f.style = 'position:fixed;right:0;bottom:0;width:420px;height:560px;z-index:99999';
document.body.appendChild(f);
```

The chat should appear in the corner. An empty box plus a console message
naming `frame-ancestors`, `X-Frame-Options` or `frame-src` tells which side
still blocks it.

## 4. Clickable grids in messages (optional)

With the map-links module on the chat server, an MGRS grid or a coordinate
pair in a message gets a button under it. A click centres the CloudTAK map
there and rings the spot for half a minute.

The module is an [Element Web module](https://github.com/element-hq/element-web/blob/develop/docs/modules.md):
one file that Element loads at start, through its supported module interface
(version 2). Element itself is not modified. In a normal browser tab the
module does nothing; it only acts when the chat is framed.

1. Take `element-web-module-map-links-<version>.js` from the release, compare
   it with `SHA256SUMS`, and put it next to Element's files:

   ```sh
   install -D -m 644 element-web-module-map-links-<version>.js /var/www/element/modules/map-links/index.js
   ```

   If each Element release sits in its own folder, keep the module outside it
   and point the web server at it, so an Element update does not remove it:

   ```nginx
   location /modules/ { alias /var/www/element-modules/; add_header Cache-Control "no-cache"; }
   ```

2. In Element's `config.json` add the module and the address of your CloudTAK:

   ```json
   "modules": ["/modules/map-links/index.js?v=<version>"],
   "cloudtak_map_links": { "map_origins": ["https://map.example.org"] }
   ```

   The `?v=` part is there for caches: browsers and any CDN in front of the
   chat may keep a script for hours whatever the web server says, so change
   it every time you replace the file.

   `map_origins` are the only pages a click is sent to. List full `https`
   origins, no paths and no wildcards; with none listed the module stays off.

3. Reload the chat **at once** and check that it starts. Element refuses to
   start when a listed module cannot be loaded, so keep the previous
   `config.json` at hand; removing the `modules` line brings the chat back.

What counts as a position:

| Written in a message | Example |
| --- | --- |
| MGRS in capitals, 100 m precision or finer, with or without spaces | `31U DQ 48250 11951`, `31UDQ4825011951`, `31UDQ482119` |
| Latitude and longitude with at least four decimals | `48.85837, 2.29448` (what "copy map centre position" produces) |

Lower-case grids and grids coarser than 100 m are left alone on purpose:
ordinary text such as "12 lat 2020" would otherwise become a grid. At most six
buttons per message.

When you update Element, check the release notes for the module interface.
The module declares that it needs version 2; an Element with interface
version 3 will refuse to start until the module is updated or its line is
removed from `config.json`.

To switch the feature off for one CloudTAK without touching the chat server,
set `"mapLinks": false` in the plugin's configuration file.

Text copied out of ATAK and other apps often carries invisible characters
between the parts of a grid (direction marks, non-breaking or narrow spaces).
From module 0.4.3 on these are ignored, so a pasted grid gets its button like
a typed one.

## 5. Unread count and notifications (optional)

The same module, from 0.4.3, also tells the framing CloudTAK page how many
rooms have unread notifications. The plugin shows that number on its
bottom-bar button and, for people who switch it on, raises a notification
while the chat is out of sight; see [configuration.md](configuration.md#notifications).

Nothing is needed beyond step 4 with the 0.4.3 file. What is sent, to the
`map_origins` only and only while the chat is framed:

```json
{ "type": "cloudtak-matrix-chat/unread", "v": 1, "rooms": 2 }
```

once at start and again whenever the number changes. The module takes the
number from the page title Element maintains (`Element [2] | Room`), because
Element's module interface has no unread count; it reads no message for it.
If a later Element stops putting the count in the title, the number simply
stays at zero.

To keep the count inside the chat, add `"report_unread": false`:

```json
"cloudtak_map_links": { "map_origins": ["https://map.example.org"], "report_unread": false }
```

## 6. Signing in from inside CloudTAK (optional)

A chat that is not signed in shows its sign-in page in the frame. Pressing the
button there used to end in an empty frame, because sign-in pages refuse to be
framed, and rightly so. In browsers that keep a framed chat's storage apart
from the chat in a tab (Safari), signing in "in another tab" does not help
either.

From 0.4.4 the module of step 4 handles this, with no further setting:

1. At the click on Element's sign-in button the framed chat opens a window.
2. Element sets off for the sign-in address; the module stops the frame from
   leaving and sends the window there instead. The sign-in pages are shown at
   top level, with the address bar in view, exactly as in a normal tab.
3. Back at the chat's address, the window gives that address (with the
   one-time code in it) to the frame that opened it, and closes. Element never
   starts in the window.
4. The frame loads that address and Element completes the sign-in.

What this relies on, and what it does not change:

- Nothing on the server: no framing header is loosened and the sign-in service
  is not touched.
- The one-time code is passed between two windows of the chat's own address,
  by a direct call, never by a message another site could send or read. The
  frame accepts it only from the window it opened itself. The code is of no
  use without the other half of the handshake, which never leaves the frame,
  and Element checks that the answer belongs to the sign-in it started.
- The browser must have the Navigation API (Chrome and Edge 102, Firefox 147,
  Safari 26.2) and must allow the window. If it does not, the click is not
  passed on, the frame stays as it is, and a notice in it offers the chat in a
  tab of its own.
- The sign-in service must leave the window its opener, so it must not send
  `Cross-Origin-Opener-Policy: same-origin` on its pages. Matrix Authentication
  Service does not.
- Element's sign-in and registration buttons are recognised by their class
  (`mx_Login_fullWidthButton`). If a later Element renames it, the chat behaves
  as before 0.4.4. A chat set to go to sign-in without a click
  (`sso_redirect_options`) has no button to press: the frame shows the notice.

It has been tried by hand in Safari on one live deployment, and runs
automatically in Chrome. To check it on your own site: open CloudTAK in a
private window, open the chat, press the sign-in button. Two checks in a real
browser come with the
module, see `element-module/test/browser/`: one against stand-ins, and one
against an unpacked Element Web release, which also covers a blocked window, a
browser without the Navigation API, and signing in in a normal tab.
