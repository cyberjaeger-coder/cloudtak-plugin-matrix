<template>
    <div
        class='w-100 px-0 d-flex flex-column bg-dark text-white'
        data-bs-theme='dark'
        data-role='panel'
        style='height: calc(100vh - 64px)'
    >
        <div class='d-flex align-items-center flex-shrink-0 bg-dark py-2 px-2 border-bottom border-light'>
            <button
                type='button'
                class='btn btn-sm btn-icon btn-ghost-light'
                :title='t.close'
                :aria-label='t.close'
                @click='router.push("/")'
            >
                <Icon
                    name='close'
                    size='28'
                    stroke='1'
                />
            </button>
            <div
                class='strong user-select-none px-2 flex-grow-1 text-truncate'
                data-role='title'
                v-text='settings ? t.settings : (state.config?.name ?? t.generic)'
            />
            <button
                v-if='state.config'
                type='button'
                class='btn btn-sm btn-icon btn-ghost-light'
                data-action='settings'
                :title='settings ? t.back : t.settings'
                :aria-label='settings ? t.back : t.settings'
                @click='settings = !settings'
            >
                <Icon :name='settings ? "back" : "settings"' />
            </button>
        </div>
        <Settings
            v-if='settings || !state.config'
            :api='api'
        />
        <div
            v-else-if='state.floatOpen'
            class='p-3 text-center'
        >
            <p
                class='text-white-50'
                v-text='t.inWindow'
            />
            <button
                type='button'
                class='btn btn-primary'
                @click='closeWindow'
                v-text='t.closeWindow'
            />
        </div>
        <ChatFrame
            v-else
            :api='api'
            :config='state.config'
            :on-to-window='openWindow'
        />
    </div>
</template>

<script setup lang='ts'>
import { ref } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import type { PluginAPI } from '@tak-ps/cloudtak';
import Icon from './Icon.vue';
import ChatFrame from './ChatFrame.vue';
import Settings from './Settings.vue';
import { state } from './store.ts';
import { useT } from './i18n.ts';

defineProps({
    api: {
        type: Object as PropType<PluginAPI>,
        required: true
    },
    openWindow: {
        type: Function as PropType<() => void>,
        required: true
    },
    closeWindow: {
        type: Function as PropType<() => void>,
        required: true
    }
});

const router = useRouter();
const t = useT();
const settings = ref(false);
</script>
