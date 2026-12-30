<template>
    <div :class="['journal-row rounded-xl px-4 py-3', { 'journal-row--next': index === 0 && !edit }]">
        <div v-if="edit" class="d-flex align-center ga-2 w-100">
            <v-text-field
                ref="textField"
                v-model="model"
                autofocus
                bg-color="surface"
                class="flex-grow-1"
                density="compact"
                hide-details="auto"
                :rules="[rules.required(), rules.minLength(3)]"
                variant="outlined"
                @keydown.enter="submitEdit"
                @keydown.esc="cancelEdit" />

            <v-btn
                aria-label="取消編輯"
                icon="mdi-close"
                size="small"
                variant="text"
                @click="cancelEdit" />

            <v-btn
                aria-label="儲存編輯"
                color="primary"
                icon="mdi-check"
                size="small"
                variant="tonal"
                @click="submitEdit" />
        </div>

        <div v-else class="d-flex align-center justify-space-between ga-3">
            <div class="d-flex align-center ga-3 min-w-0 flex-grow-1">
                <span :class="['task-badge font-mono-num', { 'task-badge--next': index === 0 }]">
                    {{ String(index + 1).padStart(2, '0') }}
                </span>

                <div class="min-w-0 flex-grow-1">
                    <div class="d-flex flex-wrap align-center ga-2">
                        <span class="text-body-1 font-weight-medium task-title">
                            {{ item.text }}
                        </span>

                        <v-chip
                            v-if="index === 0"
                            color="primary"
                            prepend-icon="mdi-sprout"
                            size="x-small"
                            variant="tonal">
                            下一項專注
                        </v-chip>
                    </div>
                </div>
            </div>

            <div class="d-inline-flex align-center ga-1 flex-shrink-0">
                <v-btn
                    v-if="showMoveTop"
                    aria-label="設為下一個執行"
                    color="primary"
                    icon="mdi-arrow-up-bold-outline"
                    size="small"
                    title="移至最前（設為下一個）"
                    variant="text"
                    @click="emit('move-top')" />

                <v-btn
                    aria-label="編輯事項"
                    icon="mdi-pencil-outline"
                    size="small"
                    title="編輯"
                    variant="text"
                    @click="startEdit" />

                <v-btn
                    aria-label="刪除事項"
                    color="error"
                    icon="mdi-delete-outline"
                    size="small"
                    title="刪除"
                    variant="text"
                    @click="emit('delete')" />
            </div>
        </div>
    </div>
</template>

<script setup>
    import { ref, useTemplateRef } from 'vue'
    import { useRules } from 'vuetify'

    const rules = useRules()

    const props = defineProps({
        item: {
            type: Object,
            required: true,
        },
        index: {
            type: Number,
            default: 0,
        },
        showMoveTop: {
            type: Boolean,
            default: false,
        },
    })

    const emit = defineEmits(['update', 'delete', 'move-top'])

    const textField = useTemplateRef('textField')

    const edit = ref(false)
    const model = ref('')

    function startEdit () {
        model.value = props.item.text
        edit.value = true
    }

    function cancelEdit () {
        edit.value = false
    }

    async function submitEdit () {
        const result = await textField.value?.validate()
        if (result && result.length > 0) return
        if (!textField.value?.isValid) return
        emit('update', model.value)
        edit.value = false
    }
</script>

<style scoped>
.journal-row {
  background-color: var(--forest-surface);
  border: 1px solid var(--forest-border);
  transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease;
}

.journal-row:hover {
  background-color: #f6faf3;
  border-color: var(--forest-border-strong);
}

.journal-row--next {
  background-color: #f2f8ef;
  border-color: rgba(47, 111, 78, 0.28);
}

.task-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background-color: var(--forest-well);
  color: var(--forest-muted);
  font-size: 0.75rem;
  font-weight: 500;
  flex-shrink: 0;
}

.task-badge--next {
  background-color: var(--forest-pine);
  color: #fbfdf9;
}

.task-title {
  color: var(--forest-ink);
  word-break: break-word;
}
</style>
