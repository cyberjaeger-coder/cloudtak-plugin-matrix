<template>
    <div
        class='w-100 h-100 d-flex flex-column bg-dark text-white'
        data-bs-theme='dark'
        style='min-height: 0'
    >
        <ChatFrame
            v-if='state.config'
            :api='api'
            :config='state.config'
        />
    </div>
</template>

<script setup lang='ts'>
import { onMounted, onBeforeUnmount } from 'vue';
import type { PropType } from 'vue';
import type { PluginAPI } from '@tak-ps/cloudtak';
import ChatFrame from './ChatFrame.vue';
import { state } from './store.ts';

defineProps({
    api: {
        type: Object as PropType<PluginAPI>,
        required: true
    }
});

// The window can be closed by its own X, so track it by lifecycle, not by who opened it
onMounted(() => { state.floatOpen = true; });
onBeforeUnmount(() => { state.floatOpen = false; });
</script>
