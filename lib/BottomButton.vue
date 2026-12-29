<template>
    <span class='position-relative d-inline-flex'>
        <IconButton
            name='chat'
            size='28'
            :title='state.unread ? `${t.openWindow} (${t.unreadRooms}: ${state.unread})` : t.openWindow'
            :active='state.floatOpen'
            @click='onToggle'
        />
        <span
            v-if='state.unread'
            class='badge bg-red text-white position-absolute top-0 end-0 pe-none'
            style='transform: translate(35%, -35%); font-size: 10px; padding: 2px 5px'
            data-role='unread'
            aria-hidden='true'
            v-text='state.unread > 99 ? "99+" : state.unread'
        />
    </span>
</template>

<script setup lang='ts'>
import type { PropType } from 'vue';
import IconButton from './IconButton.vue';
import { state } from './store.ts';
import { useT } from './i18n.ts';

defineProps({
    onToggle: {
        type: Function as PropType<() => void>,
        required: true
    }
});

const t = useT();
</script>
