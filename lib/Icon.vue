<template>
    <svg
        xmlns='http://www.w3.org/2000/svg'
        :width='size'
        :height='size'
        viewBox='0 0 24 24'
        fill='none'
        stroke='currentColor'
        :stroke-width='stroke'
        stroke-linecap='round'
        stroke-linejoin='round'
        aria-hidden='true'
    >
        <path
            v-for='d in PATHS[name]'
            :key='d'
            :d='d'
        />
    </svg>
</template>

<script lang='ts'>
const PATHS = {
    chat: ['M4 5h16v11H9l-5 4z', 'M8 9h8M8 12h5'],
    reload: ['M20 11a8 8 0 1 0 -2.3 6.3', 'M20 4v7h-7'],
    external: ['M11 5H5v14h14v-6', 'M14 4h6v6', 'M20 4l-9 9'],
    target: ['M9 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', 'M12 2v4M12 18v4M2 12h4M18 12h4'],
    window: ['M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2z', 'M4 9h16'],
    help: ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', 'M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17v.01'],
    leave: ['M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', 'M8 12l4 4M8 12h8M12 8l-4 4'],
    settings: ['M4 6h10M18 6h2M4 12h2M10 12h10M4 18h10M18 18h2', 'M14 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M6 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', 'M14 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0'],
    lock: ['M6 11h12v9H6z', 'M8 11V7a4 4 0 0 1 8 0v4'],
    back: ['M5 12h14', 'M5 12l5 -5M5 12l5 5']
} as const;

export type IconName = keyof typeof PATHS;
</script>

<script setup lang='ts'>
import type { PropType } from 'vue';

defineProps({
    name: { type: String as PropType<IconName>, required: true },
    size: { type: [Number, String], default: 20 },
    stroke: { type: [Number, String], default: 1.5 }
});
</script>
