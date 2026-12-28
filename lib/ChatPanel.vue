<template>
    <div
        class='w-100 h-100 px-0 d-flex flex-column overflow-hidden'
        data-role='panel'
    >
        <div class='cloudtak-header border-bottom flex-shrink-0'>
            <div class='d-flex align-items-center py-2 mx-2'>
                <IconButton
                    name='leave'
                    size='32'
                    data-action='leave'
                    :title='t.leave'
                    @click='leave'
                />
                <div
                    class='strong text-break user-select-none px-2 flex-grow-1'
                    style='min-width: 0'
                    data-role='title'
                    v-text='settings ? t.settings : (state.config?.name ?? t.generic)'
                />
                <IconButton
                    v-if='state.config'
                    :name='settings ? "back" : "settings"'
                    data-action='settings'
                    :title='settings ? t.back : t.settings'
                    @click='settings = !settings'
                />
            </div>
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
                class='text-secondary'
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
import IconButton from './IconButton.vue';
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

/** Like CloudTAK's own menus: back to where the person came from, else to the map */
function leave(): void {
    const back = router.options.history.state.back;
    if (!back || String(back).startsWith('/login')) void router.push('/');
    else router.back();
}
</script>
