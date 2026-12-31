# Changelog

## 0.4.4

- Signing in from inside CloudTAK: with the map-links module, pressing the sign-in button of
  a framed chat no longer ends in an empty frame. The sign-in pages open in a window of their
  own, and the framed chat completes the sign-in itself. This also makes the panel usable in
  browsers that keep a framed chat's storage apart from the chat in a tab (Safari). Nothing
  changes on the server, and sign-in pages are still never framed.
- Needs a browser with the Navigation API (Chrome and Edge 102, Firefox 147, Safari 26.2)
  that allows the window. Otherwise the frame stays as it is and a notice in it offers the
  chat in a tab of its own.
- The help text of the panel says so. The plugin is otherwise unchanged.
- Two checks in a real browser for this (`element-module/test/browser/`), one of them
  against an unpacked Element Web release.

## 0.4.3

- Unread rooms on the chat button: the map-links module reports how many rooms have unread
  notifications, and the bottom-bar button shows that number. A count only: no message text,
  sender or room name reaches CloudTAK.
- Notifications: a switch in the settings page, one per person. With it on, the chat stays
  loaded while CloudTAK is open and a browser notification appears when the number rises while
  the chat is out of sight; a click opens the chat. New configuration key `notifications`
  (default `false`) sets what applies until a person chooses.
- One chat frame instead of one per view: moving the chat between panel and window, or
  closing and reopening it, no longer reloads it.
- Grids pasted from ATAK and other apps are recognised: invisible direction marks and
  non-breaking, narrow or doubled spaces between the parts of a grid no longer hide it.
- Module: new option `"report_unread": false`; the module version follows the plugin's.
- Site builds can add their own ways of notifying with `PLUGIN_EXTENSION` (CloudTAK's bell
  has no plugin interface yet, so the published plugin does not write to it).

## 0.4.0

- Settings form: the chat can be set up and edited in the plugin's settings page, without
  writing a configuration file. What the form produces passes the same check and the same
  confirmation as an uploaded file, and is stored in the same place. Upload and download stay.
- A site build shows no form: its configuration is fixed in the plugin file.
- Look: the panel, the window and the bottom-bar button no longer paint a dark surface of
  their own. They take CloudTAK's panel surface, header band, separators and icon-button
  hover, so they follow the light and the dark theme like CloudTAK's own menus. The header
  has CloudTAK's back arrow on the left; the panel fills the menu's height exactly.
- The map-links module is unchanged apart from its version number.

## 0.3.2

- Licensed under AGPL-3.0-only. The chat-server module names its licence and source in its first line.

## 0.3.1

- First run on a live CloudTAK (14.2.0, light theme): the panel and the window now carry their
  own dark surface, so the title and the settings page are readable in any CloudTAK theme.
- Grid buttons stay on one line; in a narrow panel the label is shortened instead of breaking the layout.
- Setup guide: load the module with a `?v=` marker, because a CDN in front of the chat can
  override the web server's caching headers.

## 0.3.0

- Clickable grids: an optional Element Web module (`element-module/`) puts a button under
  messages that contain an MGRS grid or a coordinate pair; a click centres the CloudTAK map
  there and rings the spot for half a minute. Element itself is not modified.
- The plugin accepts that one request only from the chat's own address and frame.
- New configuration key `mapLinks` (default `true`) to switch it off per CloudTAK.

## 0.2.1

- Repository carries only the example configuration; site configurations are kept elsewhere.

## 0.2.0

- Generic plugin: no deployment is built in. The chat is set by a configuration file.
- Settings page: upload (with a confirmation that shows the address), download, remove.
- Configuration is kept on the CloudTAK server when it offers plugin settings
  (14.7+, administrators only), otherwise in the browser.
- Site builds: `PLUGIN_CONFIG=<file> npm run build` compiles a configuration in.
- Chat frame is sandboxed against top-level navigation; browser features come from the configuration.
- Renamed to "Matrix Chat". English and Polish.

## 0.1.0

- First version, fixed to one deployment.
