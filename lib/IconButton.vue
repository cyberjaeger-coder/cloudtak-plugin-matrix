<template>
    <component
        :is='href ? "a" : "div"'
        class='rounded cloudtak-hover cursor-pointer d-inline-flex text-reset'
        :class='{ "cloudtak-accent": active }'
        :href='href'
        :target='href ? "_blank" : undefined'
        :rel='href ? "noopener noreferrer" : undefined'
        :role='href ? undefined : "button"'
        :tabindex='href ? undefined : 0'
        :title='title'
        :aria-label='title'
        :aria-pressed='active'
        @keydown.enter.space.prevent='press'
    >
        <Icon
            :name='name'
            :size='size'
            :stroke='stroke'
        />
    </component>
</template>

<script setup lang='ts'>
/**
 * An icon that acts as a button, drawn the way CloudTAK draws its own: no fill,
 * the colour of the surface it sits on, and CloudTAK's hover wash. It carries no
 * colours of its own, so it follows CloudTAK's light and dark theme.
 *
 * A <div role='button'> like CloudTAK's, not a <button>: a button's own
 * background could only be removed with a rule that also removes the hover wash.
 */
import type { PropType } from 'vue';
import Icon from './Icon.vue';
import type { IconName } from './Icon.vue';

defineProps({
    name: { type: String as PropType<IconName>, required: true },
    title: { type: String, required: true },
    size: { type: [Number, String], default: 24 },
    stroke: { type: [Number, String], default: 1 },
    href: { type: String, default: undefined },
    active: { type: Boolean, default: undefined }
});

/** Enter and space act like a click; a link already handles Enter by itself */
function press(event: KeyboardEvent): void {
    (event.currentTarget as HTMLElement).click();
}
</script>
