<template>
    <IconButton
        name='chat'
        size='28'
        :title='t.openWindow'
        :active='state.floatOpen'
        @click='onToggle'
    />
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
