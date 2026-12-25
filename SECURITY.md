# Security

## What the plugin is trusted with

It runs inside the CloudTAK page of a signed-in user. It can therefore do what
that page can do. It is written to do very little: add a menu entry, a panel
and a window, and show one address in a frame.

It does not read or send messages, does not handle passwords or encryption
keys, makes no network requests of its own, and stores nothing except the
configuration file described in `docs/configuration.md`.

## Threats considered

| Threat | Defence |
| --- | --- |
| A configuration file that points the chat at a look-alike site | `https` only; the address is shown and must be confirmed before anything is stored; the address in use stays visible in the toolbar; on CloudTAK 14.7+ only System Administrators can set it; a site build fixes it |
| A file carrying script, markup or extra data | Unknown keys refused; 16 KB limit; control and text-direction characters refused; all text rendered as text; no `eval`, no HTML injection (checked on the built bundle) |
| The framed site taking over the CloudTAK tab | Frame sandbox without top-navigation; `referrerpolicy=no-referrer`; only listed browser features are delegated |
| Stored configuration altered behind the plugin's back | Every stored value is validated again on each start; an invalid one is ignored |
| A non-administrator changing everyone's chat | Server store accepts writes from System Administrators only; a refused write does not fall back to browser storage |
| Tampered release file | `SHA256SUMS` with each release; CloudTAK also checks the bundle's own hash |
| Compromised build dependency | Lock file, `npm ci`, install scripts disabled; no runtime dependencies are bundled besides this code |

## Limits you should know

- On CloudTAK 14.2 to 14.6 with the generic build, each user loads the
  configuration into their own browser. Someone who can talk a user into
  uploading a hostile file and confirming its address can point that user's
  panel at a hostile site. Use a site build or CloudTAK 14.7+ where that matters.
- The frame sandbox keeps `allow-scripts` and `allow-same-origin`, because a
  Matrix web client cannot run without them. The sandbox limits what the chat
  site can do to CloudTAK, not what it does with its own data.
- Framing requires your chat server to allow your CloudTAK as a frame ancestor.
  Name that one host only.
- The plugin has not had an independent security review.

## Reporting

Open a private security advisory on the repository (Security > Report a
vulnerability), or contact the maintainers privately. Please do not open a
public issue for a vulnerability.
