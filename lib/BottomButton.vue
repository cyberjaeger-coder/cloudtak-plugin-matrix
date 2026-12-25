<template>
    <button
        type='button'
        class='btn btn-icon btn-ghost-light mx-1'
        :class='{ active: state.floatOpen }'
        :title='t.openWindow'
        :aria-label='t.openWindow'
        :aria-pressed='state.floatOpen'
        @click='onToggle'
    >
        <Icon
            name='chat'
            size='28'
        />
    </button>
</template>

<script setup lang='ts'>
import type { PropType } from 'vue';
import Icon from './Icon.vue';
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
