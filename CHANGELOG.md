# Changelog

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
