<template>
    <div
        class='p-3 overflow-auto'
        style='min-height: 0'
    >
        <template v-if='pending'>
            <h3
                class='mb-2'
                v-text='t.confirmTitle'
            />
            <p
                class='text-warning small'
                v-text='t.confirmWarn'
            />
            <ConfigSummary :config='pending' />
            <div
                class='d-flex mt-3'
                style='gap: 8px'
            >
                <button
                    type='button'
                    class='btn btn-primary'
                    data-action='apply'
                    :disabled='busy'
                    @click='apply'
                    v-text='t.apply'
                />
                <button
                    type='button'
                    class='btn btn-secondary'
                    data-action='cancel'
                    :disabled='busy'
                    @click='pending = null'
                    v-text='t.cancel'
                />
            </div>
        </template>
        <!-- kept while the person reviews, so "Cancel" there returns to what they typed -->
        <ConfigForm
            v-if='editing'
            v-show='!pending'
            :initial='state.config'
            @review='review'
            @cancel='editing = false'
        />
        <template v-if='!pending && !editing'>
            <template v-if='state.config'>
                <h3
                    class='mb-2'
                    v-text='t.notifyTitle'
                />
                <label class='form-check mb-1'>
                    <input
                        type='checkbox'
                        class='form-check-input'
                        data-field='notify'
                        :checked='notifying()'
                        @change='chooseNotify(($event.target as HTMLInputElement).checked)'
                    >
                    <span
                        class='form-check-label'
                        v-text='t.notify'
                    />
                </label>
                <p
                    class='small text-secondary mb-1'
                    v-text='t.notifyHint'
                />
                <p
                    v-if='notifying() && permission !== "granted" && permission !== "default"'
                    class='small text-warning mb-1'
                    data-role='notify-warning'
                    v-text='permission === "denied" ? t.notifyBlocked : t.notifyUnsupported'
                />
                <h3
                    class='mb-2 mt-3'
                    v-text='t.current'
                />
                <ConfigSummary :config='state.config' />
                <p class='small text-secondary mt-2'>
                    <span v-text='`${t.keptIn}: `' /><span
                        data-role='source'
                        v-text='sourceText'
                    />
                </p>
            </template>
            <template v-else>
                <h3
                    class='mb-2'
                    v-text='t.setupTitle'
                />
                <p
                    class='text-secondary'
                    data-role='setup'
                    v-text='target === "server" ? t.setupServer : t.setupLocal'
                />
            </template>

            <div
                class='d-flex flex-wrap mt-3'
                style='gap: 8px'
            >
                <button
                    v-if='target !== "none"'
                    type='button'
                    class='btn btn-primary'
                    data-action='edit'
                    :disabled='busy'
                    @click='edit'
                    v-text='state.config ? t.edit : t.setUp'
                />
                <button
                    v-if='target !== "none"'
                    type='button'
                    class='btn btn-secondary'
                    data-action='upload'
                    :disabled='busy'
                    @click='input?.click()'
                    v-text='t.upload'
                />
                <button
                    v-if='state.config'
                    type='button'
                    class='btn btn-secondary'
                    data-action='download'
                    @click='download'
                    v-text='t.download'
                />
                <button
                    v-if='state.source === "server" || state.source === "local"'
                    type='button'
                    class='btn btn-outline-danger'
                    data-action='remove'
                    :disabled='busy'
                    @click='remove'
                    v-text='t.remove'
                />
            </div>
            <input
                ref='input'
                type='file'
                accept='application/json,.json'
                class='d-none'
                @change='picked'
            >
        </template>

        <p
            v-if='message'
            class='mt-3 mb-0'
            :class='failed ? "text-danger" : "text-success"'
            role='status'
            v-text='message'
        />
        <ul
            v-if='errors.length'
            class='text-danger small mt-1'
            data-role='errors'
        >
            <li
                v-for='line in errors'
                :key='line'
                v-text='line'
            />
        </ul>
    </div>
</template>

<script setup lang='ts'>
import { ref, computed } from 'vue';
import type { PropType } from 'vue';
import type { PluginAPI } from '@tak-ps/cloudtak';
import ConfigForm from './ConfigForm.vue';
import ConfigSummary from './ConfigSummary.vue';
import { MAX_BYTES, parseConfig, serializeConfig } from './config.ts';
import type { ChatConfig } from './config.ts';
import { state, writableStore, saveConfig, removeConfig } from './store.ts';
import { notifying, chooseNotify, browserPermission } from './notify.ts';
import { useT, describeError } from './i18n.ts';

const props = defineProps({
    api: {
        type: Object as PropType<PluginAPI>,
        required: true
    }
});

const t = useT();
const input = ref<HTMLInputElement | null>(null);
const pending = ref<ChatConfig | null>(null);
const editing = ref(false);
const busy = ref(false);
const message = ref('');
const failed = ref(false);
const errors = ref<string[]>([]);

// Read again whenever the choice changes: switching on may have asked the browser
const permission = computed(() => (state.choice, browserPermission()));

const target = computed(() => {
    // Re-evaluate when the store changes
    void state.source; void state.serverStore;
    return writableStore();
});

const sourceText = computed(() => {
    if (state.source === 'server') return t.value.sourceServer;
    if (state.source === 'embedded') return t.value.sourceEmbedded;
    return t.value.sourceLocal;
});

function report(text: string, isFailure = false, details: string[] = []): void {
    message.value = text;
    failed.value = isFailure;
    errors.value = details;
}

function edit(): void {
    report('');
    editing.value = true;
}

/** The form's values passed the same check as a file; they still need the person's confirmation */
function review(config: ChatConfig): void {
    report('');
    pending.value = config;
}

async function picked(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;

    report('');

    if (file.size > MAX_BYTES) {
        report(t.value.invalid, true, [describeError(t.value, { code: 'tooLarge' })]);
        return;
    }

    const result = parseConfig(await file.text());
    if (!result.ok) {
        report(t.value.invalid, true, result.errors.map((error) => describeError(t.value, error)));
        return;
    }

    // Nothing is stored until the person has seen where the chat will load from
    pending.value = result.config;
}

async function apply(): Promise<void> {
    if (!pending.value) return;
    busy.value = true;

    try {
        await saveConfig(props.api, pending.value);
        pending.value = null;
        editing.value = false;
        report(t.value.saved);
    } catch {
        const server = writableStore() === 'server';
        pending.value = null;
        report(server ? t.value.refused : t.value.failed, true);
    } finally {
        busy.value = false;
    }
}

async function remove(): Promise<void> {
    busy.value = true;

    try {
        await removeConfig(props.api);
        report(t.value.removed);
    } catch {
        report(state.source === 'server' ? t.value.refused : t.value.failed, true);
    } finally {
        busy.value = false;
    }
}

function download(): void {
    if (!state.config) return;

    const url = URL.createObjectURL(new Blob([serializeConfig(state.config)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'matrix-chat-config.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>
