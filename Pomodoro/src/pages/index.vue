<template>
    <v-container class="py-6 py-md-9 px-4" max-width="1040">
        <v-row class="align-start" dense>
            <!-- 左側主視覺：森林專注圓盤 -->
            <v-col class="pa-2 pa-sm-3" cols="12" md="7">
                <section :class="['forest-card rounded-xl pa-5 pa-sm-8', { 'forest-card--break': time.isBreakTime }]">
                    <!-- 頂部狀態與節奏標籤 -->
                    <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-5">
                        <v-chip
                            :color="accentColor"
                            :prepend-icon="modeIcon"
                            size="small"
                            variant="tonal">
                            {{ modeLabel }}
                        </v-chip>

                        <v-btn
                            class="font-mono-num rhythm-link"
                            prepend-icon="mdi-clock-outline"
                            size="small"
                            to="/settings"
                            variant="text">
                            {{ formatShortDuration(settings.workSeconds) }} / {{ formatShortDuration(settings.breakSeconds) }}
                        </v-btn>
                    </div>

                    <!-- 森林植物成長計時圓盤 -->
                    <div class="my-2">
                        <forest-dial
                            :counting="time.status === TIMER_STATUS.COUNTING"
                            :is-break="time.isBreakTime"
                            :progress="time.progress"
                            :time-text="time.timeLeftText" />
                    </div>

                    <!-- 目前專注事項 -->
                    <div class="text-center mt-5 mb-6">
                        <h1 class="font-forest-serif font-weight-bold current-task-title mb-2">
                            {{ list.currentItem || '選擇一件事項，開始森林專注' }}
                        </h1>

                        <p v-if="nextPreviewText" class="text-body-2 forest-muted mb-0 next-preview">
                            <v-icon class="mr-1" icon="mdi-leaf" size="15" />
                            <span>{{ nextPreviewText }}</span>
                        </p>

                        <div v-else class="mt-3">
                            <v-btn
                                color="primary"
                                prepend-icon="mdi-plus"
                                size="small"
                                to="/list"
                                variant="tonal">
                                前往待辦手札新增事項
                            </v-btn>
                        </div>
                    </div>

                    <!-- 操作控制列 -->
                    <div class="d-flex align-center justify-center ga-3 mb-4">
                        <v-btn
                            aria-label="重置本輪時間"
                            class="control-icon-btn"
                            :disabled="!canReset"
                            icon="mdi-restart"
                            size="large"
                            title="重置本輪時間"
                            variant="tonal"
                            @click="onResetClick" />

                        <v-btn
                            v-if="time.status === TIMER_STATUS.COUNTING"
                            class="control-primary-btn px-7"
                            :color="accentColor"
                            height="52"
                            prepend-icon="mdi-pause"
                            size="large"
                            title="暫停 (Space)"
                            variant="tonal"
                            @click="onPauseClick">
                            暫停計時
                        </v-btn>

                        <v-btn
                            v-else
                            class="control-primary-btn px-7"
                            :color="accentColor"
                            :disabled="!canStart"
                            height="52"
                            prepend-icon="mdi-play"
                            size="large"
                            title="開始 (Space)"
                            variant="flat"
                            @click="onStartClick">
                            {{ primaryActionLabel }}
                        </v-btn>

                        <v-btn
                            aria-label="跳過目前階段"
                            class="control-icon-btn"
                            :disabled="list.currentItem.length === 0"
                            icon="mdi-skip-next"
                            size="large"
                            title="跳過本輪"
                            variant="tonal"
                            @click="finish(true)" />
                    </div>

                    <p class="text-center text-caption forest-muted mb-5">
                        按 <kbd class="kbd-hint font-mono-num">Space</kbd> 快速開始或暫停
                    </p>

                    <!-- 溫和森林專注提示句 -->
                    <div :class="['mindful-note rounded-lg px-4 py-3 text-center text-body-2', time.isBreakTime ? 'forest-well--warm' : 'forest-well']">
                        {{ mindfulCue }}
                    </div>
                </section>
            </v-col>

            <!-- 右側森林工作面板：今日小森林 + 白噪音 + 接下來待辦 -->
            <v-col class="pa-2 pa-sm-3" cols="12" md="5">
                <div class="d-flex flex-column ga-4">
                    <!-- 今日森林小記 -->
                    <forest-grove
                        :count="list.todayStats.completedCount"
                        :formatted-focus-time="formattedTodayFocus" />

                    <!-- 林間白噪音快捷列 -->
                    <section class="forest-card rounded-xl pa-4">
                        <div class="d-flex align-center justify-space-between mb-3">
                            <div class="d-flex align-center ga-2">
                                <v-icon color="primary" icon="mdi-weather-windy" size="18" />
                                <span class="text-subtitle-2 font-weight-bold">林間環境聲景</span>
                            </div>

                            <span class="text-caption forest-muted">
                                {{ activeSoundName }}
                            </span>
                        </div>

                        <div class="d-flex flex-wrap ga-2">
                            <v-chip
                                v-for="sound in AMBIENT_SOUNDS"
                                :key="sound.id"
                                :color="settings.ambientSound === sound.id ? 'primary' : undefined"
                                :prepend-icon="sound.icon"
                                size="small"
                                :variant="settings.ambientSound === sound.id ? 'flat' : 'outlined'"
                                @click="selectAmbientSound(sound.id)">
                                {{ sound.name }}
                            </v-chip>
                        </div>

                        <div v-if="settings.ambientSound !== 'none'" class="d-flex align-center ga-2 mt-3 pt-2 ambience-slider-row">
                            <v-icon class="forest-muted" icon="mdi-volume-medium" size="18" />

                            <v-slider
                                v-model="settings.ambientVolume"
                                color="primary"
                                density="compact"
                                hide-details
                                :max="1"
                                :min="0.05"
                                :step="0.05" />

                            <span class="font-mono-num text-caption forest-muted volume-pct">
                                {{ Math.round(settings.ambientVolume * 100) }}%
                            </span>
                        </div>
                    </section>

                    <!-- 接下來待辦與快速新增 -->
                    <section class="forest-card rounded-xl pa-4">
                        <div class="d-flex align-center justify-space-between mb-3">
                            <div class="d-flex align-center ga-2">
                                <v-icon color="primary" icon="mdi-sprout-outline" size="18" />
                                <span class="text-subtitle-2 font-weight-bold">接下來待辦</span>
                            </div>

                            <v-btn
                                color="primary"
                                size="x-small"
                                to="/list"
                                variant="text">
                                全部 ({{ list.items.length }})
                            </v-btn>
                        </div>

                        <v-text-field
                            v-model="quickTask"
                            bg-color="surface-light"
                            class="mb-3"
                            density="compact"
                            :error-messages="quickTaskError"
                            hide-details="auto"
                            placeholder="快速新增待辦（至少 3 字）..."
                            variant="outlined"
                            @input="quickTaskError = ''"
                            @keydown.enter="addQuickTask">
                            <template #append-inner>
                                <v-btn
                                    aria-label="快速新增待辦"
                                    color="primary"
                                    icon="mdi-plus"
                                    size="x-small"
                                    variant="tonal"
                                    @click="addQuickTask" />
                            </template>
                        </v-text-field>

                        <div v-if="upcomingItems.length > 0" class="d-flex flex-column ga-2">
                            <div
                                v-for="(item, idx) in upcomingItems"
                                :key="item.id"
                                :class="['queue-item rounded-lg px-3 py-2 d-flex align-center justify-space-between ga-2', { 'queue-item--first': idx === 0 }]">
                                <div class="d-flex align-center ga-2 min-w-0">
                                    <span class="font-mono-num text-caption forest-muted">
                                        {{ String(idx + 1).padStart(2, '0') }}
                                    </span>

                                    <span class="text-body-2 text-truncate queue-text">
                                        {{ item.text }}
                                    </span>
                                </div>

                                <v-btn
                                    v-if="idx > 0"
                                    aria-label="設為下一個執行"
                                    color="primary"
                                    icon="mdi-arrow-up"
                                    size="x-small"
                                    title="移至最前"
                                    variant="text"
                                    @click="list.moveItemToTop(item.id)" />

                                <span v-else class="text-caption text-primary font-weight-medium flex-shrink-0">
                                    下一項
                                </span>
                            </div>
                        </div>

                        <p v-else class="text-caption forest-muted text-center py-3 mb-0">
                            目前排程是空的，在上方輸入事項即可開始專注。
                        </p>
                    </section>
                </div>
            </v-col>
        </v-row>
    </v-container>
</template>

<script setup>
    import { useWebNotification } from '@vueuse/core'
    import { computed, onMounted, onUnmounted, ref } from 'vue'
    import { useRoute } from 'vue-router'
    import ForestDial from '@/components/ForestDial.vue'
    import ForestGrove from '@/components/ForestGrove.vue'
    import { useListStore } from '@/stores/list'
    import { useSettingsStore } from '@/stores/settings'
    import { TIMER_STATUS, useTimeStore } from '@/stores/time'
    import { AMBIENT_SOUNDS, forestAmbience } from '@/utils/forestAmbience'

    defineOptions({
        name: 'IndexPage',
    })

    const route = useRoute()
    const list = useListStore()
    const settings = useSettingsStore()
    const time = useTimeStore()

    const quickTask = ref('')
    const quickTaskError = ref('')

    // 計時器
    let timer = null

    const canStart = computed(() => {
        return time.status !== TIMER_STATUS.COUNTING && (list.currentItem.length > 0 || list.items.length > 0)
    })

    const canReset = computed(() => {
        return time.elapsedSeconds > 0 || time.status === TIMER_STATUS.PAUSE
    })

    const accentColor = computed(() => (time.isBreakTime ? 'secondary' : 'primary'))

    const modeIcon = computed(() => {
        if (time.isBreakTime) return 'mdi-tea-outline'
        if (time.status === TIMER_STATUS.COUNTING) return 'mdi-sprout'
        return 'mdi-pine-tree'
    })

    const modeLabel = computed(() => {
        if (time.status === TIMER_STATUS.PAUSE) {
            return time.isBreakTime ? '日光小憩 · 已暫停' : '專注林間 · 已暫停'
        }
        if (time.status === TIMER_STATUS.COUNTING) {
            return time.isBreakTime ? '日光小憩中' : '專注林間中'
        }
        return time.isBreakTime ? '準備日光小憩' : '林間待機就緒'
    })

    const primaryActionLabel = computed(() => {
        if (time.status === TIMER_STATUS.PAUSE) {
            return time.isBreakTime ? '繼續休息' : '繼續專注'
        }
        return time.isBreakTime ? '開始休息' : '開始專注'
    })

    const mindfulCue = computed(() => {
        if (time.isBreakTime) {
            return '深吸一口氣，起身伸展雙肩並望向遠方，讓雙眼與思緒歇息片刻。'
        }
        if (time.status === TIMER_STATUS.COUNTING) {
            return '一次只照料一件事，像林間幼苗般安靜且穩定地向下扎根。'
        }
        return '泡一杯溫水、調整好呼吸，按下開始即可進入清新的專注節奏。'
    })

    const nextPreviewText = computed(() => {
        if (time.isBreakTime) {
            return list.items.length > 0
                ? `休息後接續：${list.items[0].text}`
                : '休息結束後即完成目前所有待辦'
        }
        if (list.currentItem) {
            return list.items.length > 0
                ? `下一項排程：${list.items[0].text}`
                : '完成本輪後將種下一棵今日專注樹'
        }
        return list.items.length > 0 ? `即將開始：${list.items[0].text}` : ''
    })

    const upcomingItems = computed(() => list.items.slice(0, 3))

    const activeSoundName = computed(() => {
        const found = AMBIENT_SOUNDS.find(s => s.id === settings.ambientSound)
        return found ? found.name : '靜音'
    })

    const formattedTodayFocus = computed(() => {
        const sec = list.todayStats.totalFocusSeconds
        if (sec === 0) return '0 分鐘'
        if (sec < 60) return `${sec} 秒`
        const mins = Math.floor(sec / 60)
        const remainSec = sec % 60
        if (mins < 60) {
            return remainSec > 0 && mins < 5 ? `${mins} 分 ${remainSec} 秒` : `${mins} 分鐘`
        }
        const hours = Math.floor(mins / 60)
        const remainMin = mins % 60
        return remainMin > 0 ? `${hours} 小時 ${remainMin} 分` : `${hours} 小時`
    })

    const { show } = useWebNotification({
        title: '森息番茄鐘 · 階段完成',
        icon: new URL('@/assets/icon.png', import.meta.url).href,
    })

    function formatShortDuration (sec) {
        if (sec < 60) return `${sec}秒`
        return `${Math.round(sec / 60)}分`
    }

    function selectAmbientSound (soundId) {
        settings.ambientSound = soundId
        if (soundId === 'none') {
            forestAmbience.stop()
        } else if (!settings.ambientOnlyWhenCounting || time.status === TIMER_STATUS.COUNTING) {
            forestAmbience.play(soundId, settings.ambientVolume)
        }
    }

    function addQuickTask () {
        const trimmed = quickTask.value.trim()
        if (trimmed.length < 3) {
            quickTaskError.value = '請輸入至少 3 個字'
            return
        }
        list.addItem(trimmed)
        quickTask.value = ''
        quickTaskError.value = ''
    }

    function onStartClick () {
        if (!canStart.value) return
        startTimer()
    }

    function startTimer () {
        // 停止狀態下重新開始，從未完成清單取第一項，或進入休息
        if (time.status === TIMER_STATUS.STOP && list.currentItem === '') {
            if (time.isBreakTime) {
                list.startBreak()
            } else {
                list.startNextItem()
            }
            time.resetTimeLeft()
        }

        time.setStatus(TIMER_STATUS.COUNTING)

        // 計算結束時間避免 setInterval 漂移
        const endTime = Date.now() + time.timeLeft * 1000

        clearInterval(timer)
        timer = setInterval(() => {
            time.updateTimeLeft(endTime)
            if (time.timeLeft <= 0) {
                finish(false)
            }
        }, 250)
    }

    function onResetClick () {
        clearInterval(timer)
        timer = null
        time.setStatus(TIMER_STATUS.PAUSE)
        time.resetTimeLeft()
        if (list.currentItem === '') {
            time.setStatus(TIMER_STATUS.STOP)
        }
    }

    function playAlarm () {
        const audio = new Audio(settings.selectedAlarm.file)
        audio.volume = settings.volume
        audio.play().catch(() => {
            // 略過瀏覽器自動播放限制造成的例外
        })
    }

    function finish (wasSkipped = false) {
        clearInterval(timer)
        timer = null
        time.setStatus(TIMER_STATUS.STOP)

        playAlarm()
        show({ body: list.currentItem })

        // 休息不用放入已完成；工作完成時同步更新今日統計
        if (!time.isBreakTime) {
            const focusedSec = wasSkipped ? time.elapsedSeconds : time.totalDuration
            list.recordFocusSession(focusedSec, !wasSkipped)
            list.finishCurrentItem()
        }
        list.clearCurrentItem()

        // 休息完一定要繼續事項；工作完還有未完成才需要休息
        if (time.isBreakTime || list.items.length > 0) {
            time.toggleBreak()
        }
        time.resetTimeLeft()

        // 如果還有未完成事項，繼續倒數
        if (list.items.length > 0) {
            startTimer()
        }
    }

    function onPauseClick () {
        clearInterval(timer)
        timer = null
        time.setStatus(TIMER_STATUS.PAUSE)
    }

    function onKeydown (event) {
        if (route.path !== '/' || event.code !== 'Space' || event.repeat) return
        if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return

        const tag = event.target?.tagName?.toLowerCase()
        if (['input', 'textarea', 'select', 'button', 'a', 'audio'].includes(tag) || event.target?.isContentEditable) {
            return
        }

        event.preventDefault()
        if (time.status === TIMER_STATUS.COUNTING) {
            onPauseClick()
        } else if (canStart.value) {
            onStartClick()
        }
    }

    onMounted(() => {
        list.ensureTodayStats()
        time.syncWithSettingsIfIdle(list.currentItem.length > 0)
        window.addEventListener('keydown', onKeydown)
    })

    onUnmounted(() => {
        clearInterval(timer)
        window.removeEventListener('keydown', onKeydown)
    })
</script>

<route lang="yaml">
meta:
  title: 專注森林
</route>

<style scoped>
.rhythm-link {
  color: var(--forest-muted);
}

.current-task-title {
  font-size: clamp(1.28rem, 4.4vw, 1.85rem);
  color: var(--forest-ink);
  line-height: 1.38;
  word-break: break-word;
}

.next-preview {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
}

.control-primary-btn {
  letter-spacing: 0.04em;
  box-shadow: 0 12px 24px -14px rgba(47, 111, 78, 0.55);
  transition: transform 140ms ease, box-shadow 180ms ease;
}

.control-icon-btn {
  border: 1px solid var(--forest-border);
  transition: transform 140ms ease;
}

.control-primary-btn:not(:disabled):active,
.control-icon-btn:not(:disabled):active {
  transform: scale(0.96);
}

.kbd-hint {
  display: inline-block;
  padding: 1px 6px;
  margin: 0 2px;
  border-radius: 5px;
  background-color: var(--forest-well);
  border: 1px solid var(--forest-border-strong);
  color: var(--forest-ink);
  font-size: 0.72rem;
}

.mindful-note {
  color: var(--forest-muted);
  line-height: 1.6;
}

.ambience-slider-row {
  border-top: 1px solid var(--forest-border);
}

.volume-pct {
  min-width: 36px;
  text-align: right;
}

.queue-item {
  background-color: var(--forest-surface-soft);
  border: 1px solid rgba(47, 82, 58, 0.08);
  transition: border-color 160ms ease, background-color 160ms ease;
}

.queue-item--first {
  background-color: var(--forest-well);
  border-color: rgba(47, 111, 78, 0.22);
}

.queue-text {
  color: var(--forest-ink);
}
</style>
