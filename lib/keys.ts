/** Identifiers this plugin registers with CloudTAK; namespaced so they cannot collide */
export const KEYS = {
    route: 'home-menu-plugin-matrix-chat',
    path: 'plugin-matrix-chat',
    menu: 'plugin-matrix-chat',
    bottomBar: 'plugin-matrix-chat-bar',
    float: 'plugin-matrix-chat-float',
    /** `data-role` of the frame the chat runs in */
    frame: 'plugin-matrix-chat-frame',
    /** Key in CloudTAK's per-plugin server settings (CloudTAK 14.7+) */
    setting: 'config',
    /** Key in this browser's storage, used when the server has no settings store */
    local: 'cloudtak-plugin-matrix-chat:config',
    /** Key in this browser's storage for the person's own choice about notifications */
    choice: 'cloudtak-plugin-matrix-chat:notify'
} as const;
