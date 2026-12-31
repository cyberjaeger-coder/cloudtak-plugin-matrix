# Matrix Chat for CloudTAK

A [CloudTAK](https://github.com/dfpc-coe/CloudTAK) plugin that puts your
organisation's Matrix chat next to the map: in the menu panel or in a movable
window over the map. It shows your own Matrix web client (Element or a
compatible one) in a frame, so rooms, end-to-end encryption and your login
work exactly as they do in the browser. The plugin never sees messages, keys
or passwords.

Setting it up takes a name and your chat's address, entered in a form in the
plugin's settings page. The same settings can be downloaded as one small file,
to keep or to upload elsewhere.

With an optional small module on the chat server, a grid or coordinates in a
message get a button that centres the map there, and CloudTAK shows how many
rooms have new messages and can notify you about them.

Status: 0.4.4. Tested against stand-ins for CloudTAK and Element Web, and run
on one live deployment (CloudTAK 14.2.0, Element Web 1.12.37). CloudTAK marks its plugin
interface as beta, and Element marks the message part of its module interface as alpha.
What changed in each version: [CHANGELOG.md](CHANGELOG.md).

## What you need

| | |
| --- | --- |
| CloudTAK | 14.2 or newer |
| Chat | A Matrix web client you host yourself and can add one response header to; tested with Element Web 1.12 |
| For map buttons, unread count and notifications | The map-links module on the chat server (one file and two entries in Element's configuration); needs Element Web with module support |

## What users get

| Where | What |
| --- | --- |
| Main menu | An entry with the name from your configuration: the chat in the right-hand panel |
| Bottom bar | A button that opens or closes the chat as a floating window. With the module: the number of rooms that have new messages |
| Chat toolbar | Reload, open in a new tab, copy the map-centre position, move to window, help |
| Under a message with a grid or coordinates | With the module: a button that centres the map there and marks the spot. Works for MGRS grids and decimal coordinates, typed or pasted from ATAK |
| Notifications | With the module: each person can switch on "Tell me about new chat messages". The chat then stays loaded while CloudTAK is open, and a browser notification appears when new messages arrive while the chat is out of sight |
| Settings (slider icon in the panel) | The configuration in force; set up or edit in a form, upload, download, remove; the notification switch |

The chat keeps its place when you move it between the panel and the window.

English and Polish; the language follows the browser unless the configuration fixes it.

## Quick start

1. Allow your chat to be framed by your CloudTAK: one header on the chat's web
   server. See [docs/server-setup.md](docs/server-setup.md).
2. Download `cloudtak-plugin-matrix-chat-<version>.tar.gz` from the releases
   and compare it with `SHA256SUMS`.
3. CloudTAK, as a System Administrator: **Admin > Plugins**, upload, enable.
4. Each user: **Settings > Plugins**, turn on "Matrix Chat".
5. Open the plugin, press **Set up here**, enter a name and your chat's address,
   review, confirm. Or upload a configuration file instead
   (copy [configs/example.json](configs/example.json)); both lead to the same result.
6. Optional: map buttons, unread count and notifications. Add the map-links
   module (`element-web-module-map-links-<version>.js` from the same release)
   to your chat server, [docs/server-setup.md](docs/server-setup.md) sections 4 and 5.
7. Optional, each user: switch on notifications in the plugin's settings page,
   or set `"notifications": true` in the configuration to make that the
   default; see [docs/configuration.md](docs/configuration.md#notifications).

Updating: upload the new plugin file over the old one and replace the module
file on the chat server. Plugin and module carry the same version number; a
newer one of either works with an older one of the other, without the features
the older side does not know.

## Where the configuration is kept

| Your CloudTAK | Kept in | Who can change it |
| --- | --- | --- |
| 14.7 or newer | CloudTAK server, one for all users | System Administrators only, by form or file |
| 14.2 to 14.6 | Each user's browser | That user, by form or file, after a confirmation that shows the address |
| Any, with a site build | Inside the plugin file | Nobody; rebuild to change |

A **site build** has a configuration compiled in, so users need no setup. Keep
your own configuration file outside this repository:

```sh
PLUGIN_CONFIG=/path/to/your-config.json npm run build
```

A site build can also add its own ways of notifying people, for example
through a system of your own, with `PLUGIN_EXTENSION`; see
[docs/configuration.md](docs/configuration.md#cloudtaks-bell).

The file format is described in [docs/configuration.md](docs/configuration.md).

## Security

- The chat address must be `https`, without credentials; anything else is refused.
- Unknown settings in a file are refused, files are limited to 16 KB, and all
  text from a file is shown as text only.
- Nothing is saved until the person has seen and confirmed the address the
  chat will load from; the address in use is always shown in the toolbar.
- The frame is sandboxed so the chat site cannot redirect the CloudTAK tab, and
  it gets only the browser features the configuration lists.
- The plugin makes no network requests and stores no secrets.
- From the chat it accepts two things, only from the chat's own address and
  frame: "show this position on the map" (two numbers and a short label) and
  "this many rooms have unread messages" (one number).
- Installs come from a lock file with install scripts turned off; releases carry checksums.

Details, limits and how to report a problem: [SECURITY.md](SECURITY.md).

## Build

Node 24 (Node 22 also builds, with engine warnings).

```sh
npm ci
npm run check && npm run lint
npm run build && npm test                  # generic bundle
npm run build:site && npm run test:site    # site build, example configuration
```

`npm test` loads the built bundle the way CloudTAK does and drives it through
setup, upload, refusal, both storage places, map requests and notifications.

The chat-server module is its own small package:

```sh
cd element-module
npm ci
npm run check && npm run build && npm test
```

## Limits

- Chat and map sit side by side. They exchange three things only: "copy position"
  (map to clipboard) and, with the module, "show on the map" and the number of
  rooms with unread messages (chat to map).
- Notifications say that there are new messages and in how many rooms, not
  who wrote or what. They do not appear in CloudTAK's bell, which has no
  interface for plugins yet.
- Grids are recognised in capitals and at 100 m precision or finer.
- Element allows one active window per browser session; with the chat open in
  another tab, one of the two steps aside. With notifications switched on the
  chat stays loaded inside CloudTAK, so this applies whenever CloudTAK is open.
- A framed chat inside CloudTAK's phone apps is untested.
- Sign-in pages are never shown in the frame. With the module, a framed chat
  sends its sign-in to a window of its own and carries on in the frame
  ([how](docs/server-setup.md#6-signing-in-from-inside-cloudtak-optional)). That needs a browser with the
  Navigation API (Chrome and Edge 102, Firefox 147, Safari 26.2) that allows
  the window. Otherwise people sign in to the chat in a normal tab.
- Safari keeps a framed chat's storage apart from the same chat in a tab, and
  WebKit describes that storage as gone when the browser quits. Whether a
  framed chat stays signed in across a Safari restart is untested; if it does
  not, every restart means a new sign-in and a new Matrix session.

## Licence

GNU Affero General Public License, version 3 only (AGPL-3.0-only); see [LICENSE](LICENSE).
Copyright (C) 2026 [cyberjaeger-coder](https://github.com/cyberjaeger-coder).

In short: use it, change it and pass it on freely. If you distribute a changed
version, or run one for other people over a network, you must make the source
of your version available to them under the same licence.

Contributions are welcome on the terms in [CONTRIBUTING.md](CONTRIBUTING.md).

Both files that reach a browser say where the source is: the plugin through
its entry under Admin > Plugins in CloudTAK, the chat-server module in the
first line of the file. If you run a changed version, change those to point at
your source.
