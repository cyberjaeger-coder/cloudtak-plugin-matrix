<template>
    <form
        style='display: grid; gap: 14px'
        novalidate
        data-role='form'
        @submit.prevent='review'
    >
        <label class='d-block mb-0'>
            <span
                class='form-label'
                v-text='t.name'
            />
            <input
                v-model='draft.name'
                class='form-control'
                :class='{ "is-invalid": bad.has("name") }'
                data-field='name'
                maxlength='40'
                autocomplete='off'
            >
        </label>

        <label class='d-block mb-0'>
            <span
                class='form-label'
                v-text='t.address'
            />
            <input
                v-model='draft.chatUrl'
                class='form-control'
                :class='{ "is-invalid": bad.has("chatUrl") }'
                data-field='chatUrl'
                type='url'
                inputmode='url'
                spellcheck='false'
                autocomplete='off'
            >
            <span
                class='small text-secondary'
                v-text='t.addressHint'
            />
        </label>

        <fieldset>
            <legend
                class='form-label'
                v-text='t.mayUse'
            />
            <label
                v-for='feature in FEATURES'
                :key='feature'
                class='form-check mb-1'
            >
                <input
                    v-model='draft.allow'
                    class='form-check-input'
                    type='checkbox'
                    :value='feature'
                    :data-feature='feature'
                >
                <span
                    class='form-check-label'
                    v-text='t.features[feature]'
                />
            </label>
        </fieldset>

        <fieldset>
            <legend
                class='form-label'
                v-text='t.options'
            />
            <label
                v-for='option in OPTIONS'
                :key='option'
                class='form-check mb-1'
            >
                <input
                    v-model='draft[option]'
                    class='form-check-input'
                    type='checkbox'
                    :data-field='option'
                >
                <span
                    class='form-check-label'
                    v-text='t.option[option]'
                />
            </label>
            <span
                class='small text-secondary'
                v-text='t.mapLinksHint'
            />
        </fieldset>

        <label class='d-block mb-0'>
            <span
                class='form-label'
                v-text='t.language'
            />
            <select
                v-model='draft.language'
                class='form-select'
                data-field='language'
            >
                <option
                    v-for='language in LANGUAGES'
                    :key='language'
                    :value='language'
                    v-text='t.languages[language]'
                />
            </select>
        </label>

        <label class='d-block mb-0'>
            <span
                class='form-label'
                v-text='t.note'
            />
            <textarea
                v-model='draft.note'
                class='form-control'
                :class='{ "is-invalid": bad.has("note") }'
                data-field='note'
                rows='2'
                maxlength='300'
            />
        </label>

        <ul
            v-if='problems.length'
            class='text-danger small mb-0'
            role='alert'
            data-role='form-errors'
        >
            <li
                v-for='line in problems'
                :key='line'
                v-text='line'
            />
        </ul>

        <div
            class='d-flex'
            style='gap: 8px'
        >
            <button
                type='submit'
                class='btn btn-primary'
                data-action='review'
                v-text='t.review'
            />
            <button
                type='button'
                class='btn btn-secondary'
                data-action='form-cancel'
                @click='emit("cancel")'
                v-text='t.cancel'
            />
        </div>
    </form>
</template>

<script setup lang='ts'>
/**
 * The settings form. It only collects values: what it produces goes through
 * validateConfig, the same check an uploaded file gets, and the caller shows
 * the same confirmation before anything is stored. The caller hides it with
 * v-show while confirming, so its root must not carry a d-* display class.
 */
import { reactive, ref } from 'vue';
import type { PropType } from 'vue';
import { FEATURES, LANGUAGES, draftOf, validateConfig } from './config.ts';
import type { ChatConfig, ConfigError } from './config.ts';
import { useT, describeError } from './i18n.ts';

const OPTIONS = ['window', 'copyPosition', 'mapLinks', 'notifications'] as const;

const props = defineProps({
    initial: {
        type: Object as PropType<ChatConfig | null>,
        default: null
    }
});

const emit = defineEmits<{
    review: [config: ChatConfig];
    cancel: [];
}>();

const t = useT();
const draft = reactive(draftOf(props.initial));
const bad = ref(new Set<string>());
const problems = ref<string[]>([]);

/** The form field an error belongs to */
function fieldOf(error: ConfigError): string {
    if (error.code.startsWith('url')) return 'chatUrl';
    return error.field ?? error.code;
}

function review(): void {
    const result = validateConfig({ ...draft, allow: [...draft.allow] });

    if (result.ok) {
        bad.value = new Set();
        problems.value = [];
        emit('review', result.config);
        return;
    }

    bad.value = new Set(result.errors.map(fieldOf));
    problems.value = result.errors.map((error) => t.value.formErrors[error.code] ?? describeError(t.value, error));
}
</script>
