<template>
    <dl
        class='mb-0'
        data-role='summary'
    >
        <dt
            class='small text-secondary'
            v-text='t.name'
        />
        <dd v-text='config.name' />
        <dt
            class='small text-secondary'
            v-text='t.address'
        />
        <dd
            class='text-break'
            data-role='address'
        >
            <strong v-text='host' /><span
                class='text-secondary'
                v-text='path'
            />
        </dd>
        <dt
            class='small text-secondary'
            v-text='t.mayUse'
        />
        <dd
            class='mb-0'
            v-text='features'
        />
    </dl>
</template>

<script setup lang='ts'>
import { computed } from 'vue';
import type { PropType } from 'vue';
import type { ChatConfig } from './config.ts';
import { useT } from './i18n.ts';

const props = defineProps({
    config: {
        type: Object as PropType<ChatConfig>,
        required: true
    }
});

const t = useT();
const url = computed(() => new URL(props.config.chatUrl));
const host = computed(() => url.value.host);
const path = computed(() => (url.value.pathname === '/' ? '' : url.value.pathname) + url.value.search);
const features = computed(() => props.config.allow.length
    ? props.config.allow.map((feature) => t.value.features[feature] ?? feature).join(', ')
    : t.value.nothing);
</script>
