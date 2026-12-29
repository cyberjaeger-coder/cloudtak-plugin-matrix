import type { App, WatchStopHandle } from 'vue';
import { h, markRaw, watch } from 'vue';
import type { PluginAPI, PluginInstance } from '@tak-ps/cloudtak';
import ChatPanel from './lib/ChatPanel.vue';
import ChatFloat from './lib/ChatFloat.vue';
import BottomButton from './lib/BottomButton.vue';
import IconChat from './lib/IconChat.vue';
import { KEYS } from './lib/keys.ts';
import { state, loadConfig } from './lib/store.ts';
import { startHost, stopHost, settle } from './lib/host.ts';
import { startNotify, stopNotify } from './lib/notify.ts';
import { currentT } from './lib/i18n.ts';

export default class MatrixChat implements PluginInstance {
    api: PluginAPI;
    enabled = false;
    stop?: WatchStopHandle;
    stopChoice?: WatchStopHandle;

    constructor(api: PluginAPI) {
        this.api = api;
    }

    static async install(app: App, api: PluginAPI): Promise<PluginInstance> {
        const plugin = new MatrixChat(api);

        // Routes are added once and never removed: enable/disable fire repeatedly
        api.routes.add({
            path: KEYS.path,
            name: KEYS.route,
            component: markRaw({
                render: () => h(ChatPanel, {
                    api,
                    openWindow: () => plugin.openWindow(),
                    closeWindow: () => plugin.closeWindow()
                })
            })
        }, 'home-menu');

        return plugin;
    }

    openWindow(): void {
        if (!state.config?.window || this.api.float.has(KEYS.float)) return;

        this.api.float.add({
            uid: KEYS.float,
            name: state.config.name,
            component: markRaw(ChatFloat),
            props: { api: this.api },
            width: 440,
            height: 600,
            x: 80,
            y: 80
        });
    }

    closeWindow(): void {
        if (this.api.float.has(KEYS.float)) this.api.float.remove(KEYS.float);
    }

    toggleWindow(): void {
        if (this.api.float.has(KEYS.float)) this.closeWindow();
        else this.openWindow();
    }

    /** Draw the menu entry and bottom-bar button for the configuration in force */
    refresh(): void {
        const t = currentT();

        this.removeUi(false);

        this.api.menu.add({
            key: KEYS.menu,
            label: state.config?.name ?? t.generic,
            route: KEYS.route,
            tooltip: state.config?.name ?? t.generic,
            description: t.description,
            icon: markRaw(IconChat)
        });

        if (state.config?.window) {
            this.api.bottomBar.add({
                key: KEYS.bottomBar,
                component: markRaw({
                    render: () => h(BottomButton, { onToggle: () => this.toggleWindow() })
                })
            });
        } else {
            this.closeWindow();
        }
    }

    removeUi(withWindow: boolean): void {
        try { this.api.bottomBar.remove(KEYS.bottomBar); } catch { /* map not loaded */ }
        try { this.api.menu.remove(KEYS.menu); } catch { /* map not loaded */ }
        if (withWindow) {
            try { this.closeWindow(); } catch { /* float store not loaded */ }
        }
    }

    async enable(): Promise<void> {
        this.enabled = true;

        if (!state.loaded) await loadConfig(this.api);
        if (!this.enabled) return;      // disabled while the configuration was loading

        this.refresh();
        startNotify(this.api);
        startHost(this.api);

        this.stop?.();
        this.stop = watch(() => state.config, (config, previous) => {
            if (!this.enabled) return;
            // A different chat address must not stay open in a window opened for the old one
            if (config?.chatUrl !== previous?.chatUrl) this.closeWindow();
            this.refresh();
            settle();
        }, { flush: 'sync' });

        // The person's choice decides whether the chat stays loaded with no view open
        this.stopChoice?.();
        this.stopChoice = watch(() => state.choice, () => { if (this.enabled) settle(); }, { flush: 'sync' });
    }

    async disable(): Promise<void> {
        this.enabled = false;
        this.stop?.();
        this.stop = undefined;
        this.stopChoice?.();
        this.stopChoice = undefined;
        this.removeUi(true);
        stopHost();
        stopNotify();
    }
}
