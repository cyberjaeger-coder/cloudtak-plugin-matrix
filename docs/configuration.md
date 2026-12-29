# Configuration file

A JSON file of at most 16 KB. Unknown keys are refused.

```json
{
    "schema": 1,
    "name": "Team Chat",
    "chatUrl": "https://element.example.org/",
    "allow": ["microphone", "clipboard-write", "fullscreen"],
    "window": true,
    "copyPosition": true,
    "mapLinks": true,
    "notifications": false,
    "language": "auto",
    "note": ""
}
```

| Key | Required | Meaning | Limits |
| --- | --- | --- | --- |
| `schema` | yes | Format version | Must be `1` |
| `name` | yes | Shown in the menu, window title and settings | 1 to 40 characters, no control characters |
| `chatUrl` | yes | Address of your Matrix web client | `https://` only; no user name, password or `#` part; at most 512 characters |
| `allow` | no | Browser features the chat may use | Any of `microphone`, `camera`, `clipboard-read`, `clipboard-write`, `fullscreen`, `display-capture`. Default: microphone, clipboard-write, fullscreen. `[]` for none |
| `window` | no | Offer the floating window and its bottom-bar button | `true` (default) or `false` |
| `copyPosition` | no | Offer "copy map centre position" | `true` (default) or `false` |
| `mapLinks` | no | Let a grid clicked in a chat message centre the map. Works once the chat server runs the map-links module, see [server-setup.md](server-setup.md) | `true` (default) or `false` |
| `notifications` | no | Whether people are told about new chat messages until they choose for themselves, see [Notifications](#notifications) | `false` (default) or `true` |
| `language` | no | Interface language | `auto` (default, follows the browser), `en`, `pl` |
| `note` | no | One line added to the help box, e.g. who to contact | At most 300 characters |

The file holds no secrets and must not: every signed-in user can read it.

## Notifications

Once the chat server runs the map-links module 0.4.3 or later, the chat tells
CloudTAK how many rooms have unread notifications. That number, and nothing
else, is what the plugin works with: no message text, no sender, no room name.

- The bottom-bar chat button always shows the number while the chat is loaded.
- Each person has a switch in the plugin's settings page, "Tell me about new
  chat messages". With it on, the chat stays loaded while CloudTAK is open,
  also with the panel and the window closed, and a rise in the number while
  the chat is out of sight raises a browser notification ("Team Chat: Rooms
  with new messages: 2"). A click on it opens the chat panel. The notification
  disappears when the chat is read or opened.
- `notifications` in the configuration sets what applies to people who have
  not touched the switch. A person's own choice is kept in their browser and
  always wins.

The browser asks for permission the first time a person switches it on. If
they refuse, or the browser has no notifications, the number on the button
still works and the settings page says why nothing more appears.

Two things to know before switching it on for everyone:

- A loaded chat is a signed-in Matrix session that keeps syncing. That costs
  memory and some traffic for as long as CloudTAK is open.
- Element allows one running copy per browser. With the chat kept loaded in
  CloudTAK, a chat tab opened in the same browser says the chat is already
  open in another window; continuing there stops the copy inside CloudTAK
  until its panel is reloaded.

Which rooms count is decided in the chat itself, by each person's notification
settings there: a muted room does not count.

### CloudTAK's bell

CloudTAK's own notification list (the bell) has no interface for plugins yet,
so the published plugin does not write to it. A site build can add further
ways of telling a person without changing the plugin:

```sh
PLUGIN_CONFIG=/path/to/site.json PLUGIN_EXTENSION=/path/to/announcers.ts npm run build
```

The file exports `announcers`, a list of functions that take CloudTAK's plugin
interface and return `{ announce(notice), clear() }`, where `notice` is
`{ title, body, path }`; see `AnnouncerFactory` in `lib/notify.ts`. Whatever
such a file does is the site's own responsibility and is not covered by this
project's tests.

## Settings form

Open the plugin from the menu, then the settings icon in its header. Before the
chat is set up, the plugin opens on this page by itself.

**Set up here** (later: **Edit settings**) opens a form with the same keys as the
file: name, chat address, what the chat may use, the three options, language and
the help line. **Review** checks the values and marks what is wrong; then the same
confirmation as for a file shows the name, the address and the features. Nothing
changes until you press "Use it". "Cancel" there returns to the form with what
you typed.

The form and the file are two ways to the same stored configuration: what you
enter in the form can be downloaded as a file, and an uploaded file can be
edited in the form. A site build has neither button.

## Uploading and downloading

- **Upload configuration** reads the file, checks it, and shows the name, the
  address and the features it asks for. Nothing changes until you press "Use it".
- **Download configuration** saves the configuration in force as
  `matrix-chat-config.json`. Uploading that file elsewhere reproduces the setup.
- **Remove configuration** deletes it from where it is kept.

On CloudTAK 14.7 or newer the configuration is stored on the server and only a
System Administrator's form or upload is accepted; everyone else sees the result. On
older versions it is stored in the browser of the person who sets it up.
