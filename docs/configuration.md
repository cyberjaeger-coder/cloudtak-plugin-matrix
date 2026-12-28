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
| `language` | no | Interface language | `auto` (default, follows the browser), `en`, `pl` |
| `note` | no | One line added to the help box, e.g. who to contact | At most 300 characters |

The file holds no secrets and must not: every signed-in user can read it.

## Uploading and downloading

Open the plugin from the menu, then the settings icon in its header.

- **Upload configuration** reads the file, checks it, and shows the name, the
  address and the features it asks for. Nothing changes until you press "Use it".
- **Download configuration** saves the configuration in force as
  `matrix-chat-config.json`. Uploading that file elsewhere reproduces the setup.
- **Remove configuration** deletes it from where it is kept.

On CloudTAK 14.7 or newer the configuration is stored on the server and only a
System Administrator's upload is accepted; everyone else sees the result. On
older versions it is stored in the browser of the person who uploads it.
