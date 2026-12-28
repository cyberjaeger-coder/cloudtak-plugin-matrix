<template>
    <div
        class='d-flex flex-column w-100 h-100'
        style='min-height: 0'
    >
        <div
            class='cloudtak-header d-flex align-items-center flex-shrink-0 px-2 py-1 border-bottom'
            style='gap: 4px'
        >
            <IconButton
                name='reload'
                :title='t.reload'
                @click='generation++'
            />
            <IconButton
                name='external'
                :title='t.newTab'
                :href='config.chatUrl'
            />
            <IconButton
                v-if='config.copyPosition'
                name='target'
                :title='t.copy'
                @click='copyPosition'
            />
            <IconButton
                v-if='onToWindow && config.window'
                name='window'
                :title='t.toWindow'
                @click='onToWindow'
            />
            <div
                class='flex-grow-1 text-truncate small text-secondary px-1 d-flex align-items-center'
                style='gap: 4px; min-width: 0'
                aria-live='polite'
            >
                <template v-if='notice'>
                    <span
                        class='text-truncate'
                        v-text='notice'
                    />
                </template>
                <template v-else>
                    <Icon
                        name='lock'
                        size='14'
                    />
                    <span
                        class='text-truncate'
                        data-role='host'
                        :title='`${t.loadsFrom} ${host}`'
                        v-text='host'
                    />
                </template>
            </div>
            <IconButton
                name='help'
                :title='t.help'
                :aria-expanded='help'
                @click='help = !help'
            />
        </div>
        <ul
            v-if='help'
            class='cloudtak-header flex-shrink-0 m-0 py-2 pe-2 small border-bottom'
            style='padding-left: 28px'
        >
            <li
                v-for='line in t.helpText'
                :key='line'
                class='mb-1'
                v-text='line'
            />
            <li
                v-if='config.note'
                class='mb-1'
                v-text='config.note'
            />
        </ul>
        <iframe
            ref='frame'
            :key='`${generation}:${config.chatUrl}`'
            :src='config.chatUrl'
            :title='config.name'
            :allow='config.allow.join("; ")'
            :sandbox='sandbox'
            referrerpolicy='no-referrer'
            class='flex-grow-1 w-100'
            style='border: 0; min-height: 0'
        />
    </div>
</template>

<script setup lang='ts'>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import type { PropType } from 'vue';
import type { PluginAPI } from '@tak-ps/cloudtak';
import Icon from './Icon.vue';
import IconButton from './IconButton.vue';
import { FRAME_SANDBOX, hostOf } from './config.ts';
import type { ChatConfig } from './config.ts';
import { formatPosition } from './position.ts';
import { readFocus, showOnMap, clearMark } from './focus.ts';
import { useT } from './i18n.ts';

const props = defineProps({
    api: {
        type: Object as PropType<PluginAPI>,
        required: true
    },
    config: {
        type: Object as PropType<ChatConfig>,
        required: true
    },
    onToWindow: {
        type: Function as PropType<() => void>,
        default: undefined
    }
});

const t = useT();
const sandbox = FRAME_SANDBOX;
const host = computed(() => hostOf(props.config));

const frame = ref<HTMLIFrameElement>();
const generation = ref(0);
const help = ref(false);
const notice = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;

function say(text: string): void {
    notice.value = text;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { notice.value = ''; }, 2500);
}

async function copyPosition(): Promise<void> {
    try {
        const center = props.api.map.getCenter();
        const text = formatPosition(center.lat, center.lng);
        await navigator.clipboard.writeText(text);
        say(`${t.value.copied}: ${text}`);
    } catch {
        say(t.value.copyFailed);
    }
}

/** A "show on the map" request counts only from the chat's own address and from this frame */
function onMessage(event: MessageEvent): void {
    if (!props.config.mapLinks) return;
    if (event.origin !== new URL(props.config.chatUrl).origin || event.source !== frame.value?.contentWindow) return;

    const focus = readFocus(event.data);
    if (!focus) return;

    showOnMap(props.api.map, focus);
    say(`${t.value.shown}: ${focus.label}`);
}

onMounted(() => window.addEventListener('message', onMessage));

onBeforeUnmount(() => {
    window.removeEventListener('message', onMessage);
    clearMark(props.api.map);
    if (timer) clearTimeout(timer);
});
</script>
