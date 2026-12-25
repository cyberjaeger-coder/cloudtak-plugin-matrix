<template>
    <Icon
        name='chat'
        :size='size'
        :stroke='stroke'
    />
</template>

<script setup lang='ts'>
import Icon from './Icon.vue';

defineProps({
    size: { type: [Number, String], default: 32 },
    stroke: { type: [Number, String], default: 1 }
});
</script>
