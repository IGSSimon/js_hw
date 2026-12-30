<template>
    <v-container class="py-6 py-md-9 px-4" max-width="880">
        <!-- 頁面標題與統計摘要 -->
        <header class="d-flex flex-wrap align-end justify-space-between ga-3 mb-6">
            <div>
                <h1 class="font-forest-serif text-h4 font-weight-bold page-heading mb-1">
                    待辦手札
                </h1>

                <p class="text-body-2 forest-muted mb-0">
                    把今天想完成的事逐一寫下，讓每一次專注都有清楚的方向。
                </p>
            </div>

            <div class="d-flex align-center ga-2">
                <v-chip
                    class="font-mono-num"
                    color="primary"
                    prepend-icon="mdi-sprout"
                    size="small"
                    variant="tonal">
                    待辦 {{ list.items.length }} 項
                </v-chip>

                <v-chip
                    class="font-mono-num"
                    color="secondary"
                    prepend-icon="mdi-check-decagram-outline"
                    size="small"
                    variant="tonal">
                    已完成 {{ list.finishedItems.length }} 項
                </v-chip>
            </div>
        </header>

        <!-- 新增事項與未完成排程 -->
        <section class="forest-card rounded-xl pa-5 pa-sm-6 mb-6">
            <div class="d-flex align-center justify-space-between mb-4">
                <div class="d-flex align-center ga-2">
                    <v-icon color="primary" icon="mdi-notebook-edit-outline" size="20" />
                    <h2 class="text-h6 font-weight-bold">排程清單</h2>
                </div>

                <v-btn
                    v-if="list.items.length > 0"
                    color="primary"
                    prepend-icon="mdi-play-outline"
                    size="small"
                    to="/"
                    variant="tonal">
                    回到專注圓盤
                </v-btn>
            </div>

            <v-text-field
                ref="newItemTextField"
                v-model="newItem"
                bg-color="surface-light"
                class="mb-5"
                clearable
                hint="請輸入至少三個字，按 Enter 或點擊加入排程"
                label="寫下一個想專注完成的事項"
                persistent-hint
                :rules="[rules.required(), rules.minLength(3)]"
                variant="outlined"
                @keydown.enter="addItem"
                @update:focused="onNewItemFocusUpdate">
                <template #append-inner>
                    <v-btn
                        aria-label="新增事項"
                        color="primary"
                        prepend-icon="mdi-plus"
                        size="small"
                        variant="flat"
                        @click="addItem">
                        加入
                    </v-btn>
                </template>
            </v-text-field>

            <div v-if="list.items.length > 0" class="d-flex flex-column ga-2">
                <list-item
                    v-for="(item, idx) in list.items"
                    :key="item.id"
                    :index="idx"
                    :item="item"
                    :show-move-top="idx > 0"
                    @delete="list.delItem(item.id)"
                    @move-top="list.moveItemToTop(item.id)"
                    @update="text => list.editItem(item.id, text)" />
            </div>

            <div v-else class="forest-well rounded-xl py-9 px-4 text-center">
                <v-icon class="mb-2 text-primary" icon="mdi-sprout-outline" size="34" />

                <p class="text-body-2 forest-muted mb-0">
                    手札還是空白的，在上方寫下第一件事項即可開始排程。
                </p>
            </div>
        </section>

        <!-- 已完成收穫 -->
        <section class="forest-card rounded-xl pa-5 pa-sm-6">
            <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-4">
                <div class="d-flex align-center ga-2">
                    <v-icon color="secondary" icon="mdi-leaf-circle-outline" size="20" />
                    <h2 class="text-h6 font-weight-bold">已完成收穫</h2>
                </div>

                <v-btn
                    v-if="list.finishedItems.length > 0"
                    color="error"
                    prepend-icon="mdi-delete-sweep-outline"
                    size="small"
                    variant="text"
                    @click="list.clearFinishedItems()">
                    清空紀錄
                </v-btn>
            </div>

            <div v-if="list.finishedItems.length > 0" class="d-flex flex-column ga-2">
                <div
                    v-for="item in list.finishedItems"
                    :key="item.id"
                    class="finished-row rounded-xl px-4 py-3 d-flex align-center justify-space-between ga-3">
                    <div class="d-flex align-center ga-3 min-w-0">
                        <v-icon color="success" icon="mdi-check-circle" size="20" />

                        <span class="text-body-1 forest-muted text-decoration-line-through finished-text">
                            {{ item.text }}
                        </span>
                    </div>

                    <div class="d-inline-flex align-center ga-1 flex-shrink-0">
                        <v-btn
                            aria-label="移回未完成"
                            color="primary"
                            icon="mdi-restore"
                            size="small"
                            title="移回未完成清單"
                            variant="text"
                            @click="list.restoreFinishedItem(item.id)" />

                        <v-btn
                            aria-label="刪除已完成事項"
                            color="error"
                            icon="mdi-delete-outline"
                            size="small"
                            title="刪除"
                            variant="text"
                            @click="list.delFinishedItem(item.id)" />
                    </div>
                </div>
            </div>

            <div v-else class="forest-well rounded-xl py-8 px-4 text-center">
                <p class="text-body-2 forest-muted mb-0">
                    尚未有完成紀錄，每完成一輪專注就會自動收錄於此。
                </p>
            </div>
        </section>
    </v-container>
</template>

<script setup>
    import { nextTick, ref, useTemplateRef } from 'vue'
    import { useRules } from 'vuetify'
    import ListItem from '@/components/ListItem.vue'
    import { useListStore } from '@/stores/list'

    const rules = useRules()
    const list = useListStore()

    const newItem = ref('')
    const newItemTextField = useTemplateRef('newItemTextField')

    async function addItem () {
        const errors = await newItemTextField.value?.validate()
        if (errors && errors.length > 0) return
        if (!newItemTextField.value?.isValid) return

        list.addItem(newItem.value)

        newItemTextField.value.reset()
    }

    async function onNewItemFocusUpdate (focus) {
        if (!focus && !newItem.value) {
            await nextTick()
            newItemTextField.value?.resetValidation()
        }
    }
</script>

<route lang="yaml">
meta:
  title: 待辦手札
</route>

<style scoped>
.page-heading {
  color: var(--forest-ink);
}

.finished-row {
  background-color: var(--forest-surface-soft);
  border: 1px solid rgba(47, 82, 58, 0.08);
  transition: background-color 160ms ease, border-color 160ms ease;
}

.finished-row:hover {
  background-color: var(--forest-well);
  border-color: var(--forest-border);
}

.finished-text {
  word-break: break-word;
}
</style>
