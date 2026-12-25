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

Login pages (your identity provider) need no change: users sign in once in a normal tab.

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
