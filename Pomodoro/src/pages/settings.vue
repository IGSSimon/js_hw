<template>
    <v-container class="py-6 py-md-9 px-4" max-width="880">
        <!-- 頁面標題 -->
        <header class="mb-6">
            <h1 class="font-forest-serif text-h4 font-weight-bold page-heading mb-1">
                森林設定
            </h1>

            <p class="text-body-2 forest-muted mb-0">
                調整適合自己的專注節奏、林間環境聲景與完成提示鈴聲。
            </p>
        </header>

        <!-- 專注與休息節奏面板 -->
        <section class="forest-card rounded-xl pa-5 pa-sm-6 mb-6">
            <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-4">
                <div class="d-flex align-center ga-2">
                    <v-icon color="primary" icon="mdi-timer-cog-outline" size="20" />
                    <h2 class="text-h6 font-weight-bold">專注與休息節奏</h2>
                </div>

                <span class="font-mono-num text-body-2 forest-muted">
                    專注 {{ formatDuration(settings.workSeconds) }} · 休息 {{ formatDuration(settings.breakSeconds) }}
                </span>
            </div>

            <div class="d-flex flex-wrap ga-2 mb-5">
                <v-chip
                    v-for="preset in presets"
                    :key="preset.label"
                    :color="isPresetActive(preset) ? 'primary' : undefined"
                    :prepend-icon="preset.icon"
                    :variant="isPresetActive(preset) ? 'flat' : 'outlined'"
                    @click="applyPreset(preset)">
                    {{ preset.label }}
                </v-chip>
            </div>

            <v-row dense>
                <v-col cols="12" sm="6">
                    <v-text-field
                        v-model.number="workMinutes"
                        bg-color="surface-light"
                        density="comfortable"
                        hide-details="auto"
                        label="自訂專注時間（分鐘）"
                        max="90"
                        min="1"
                        suffix="分"
                        type="number"
                        variant="outlined"
                        @change="applyCustomMinutes" />
                </v-col>

                <v-col cols="12" sm="6">
                    <v-text-field
                        v-model.number="breakMinutes"
                        bg-color="surface-light"
                        density="comfortable"
                        hide-details="auto"
                        label="自訂休息時間（分鐘）"
                        max="30"
                        min="1"
                        suffix="分"
                        type="number"
                        variant="outlined"
                        @change="applyCustomMinutes" />
                </v-col>
            </v-row>

            <v-alert
                v-if="hasActiveSession"
                class="mt-4"
                color="primary"
                density="compact"
                icon="mdi-information-outline"
                rounded="lg"
                variant="tonal">
                目前有進行中的專注或休息輪次，新的時間設定將於下一輪自動套用。
            </v-alert>
        </section>

        <!-- 林間環境白噪音設定 -->
        <section class="forest-card rounded-xl pa-5 pa-sm-6 mb-6">
            <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-4">
                <div class="d-flex align-center ga-2">
                    <v-icon color="primary" icon="mdi-weather-windy" size="20" />
                    <h2 class="text-h6 font-weight-bold">林間環境聲景</h2>
                </div>

                <span class="text-caption forest-muted">
                    以 Web Audio 即時合成，離線亦可使用
                </span>
            </div>

            <v-row class="mb-4" dense>
                <v-col
                    v-for="sound in AMBIENT_SOUNDS"
                    :key="sound.id"
                    cols="6"
                    sm="3">
                    <button
                        :class="['sound-tile rounded-xl pa-3 text-left w-100', { 'sound-tile--active': settings.ambientSound === sound.id }]"
                        type="button"
                        @click="selectAmbient(sound.id)">
                        <v-icon
                            class="mb-2"
                            :color="settings.ambientSound === sound.id ? 'primary' : undefined"
                            :icon="sound.icon"
                            size="22" />

                        <div class="text-subtitle-2 font-weight-bold">
                            {{ sound.name }}
                        </div>

                        <div class="text-caption forest-muted sound-sub">
                            {{ sound.subtitle }}
                        </div>
                    </button>
                </v-col>
            </v-row>

            <div class="forest-well rounded-xl px-4 py-3 mb-3">
                <div class="d-flex align-center ga-3">
                    <v-icon color="primary" icon="mdi-volume-medium" size="20" />

                    <v-slider
                        v-model="settings.ambientVolume"
                        color="primary"
                        hide-details
                        :max="1"
                        :min="0.05"
                        :step="0.05"
                        thumb-label />

                    <span class="font-mono-num text-body-2 volume-readout text-right">
                        {{ Math.round(settings.ambientVolume * 100) }}%
                    </span>
                </div>
            </div>

            <v-switch
                v-model="settings.ambientOnlyWhenCounting"
                color="primary"
                density="comfortable"
                hide-details
                label="僅在倒數計時進行中播放環境聲景" />
        </section>

        <!-- 完成提示鈴聲與桌面通知 -->
        <section class="forest-card rounded-xl pa-5 pa-sm-6">
            <div class="d-flex flex-wrap align-center justify-space-between ga-2 mb-5">
                <div class="d-flex align-center ga-2">
                    <v-icon color="secondary" icon="mdi-bell-ring-outline" size="20" />
                    <h2 class="text-h6 font-weight-bold">提示鈴聲與桌面通知</h2>
                </div>

                <div class="d-flex flex-wrap ga-2">
                    <v-btn
                        color="primary"
                        prepend-icon="mdi-volume-high"
                        size="small"
                        variant="tonal"
                        @click="previewSelectedAlarm">
                        試聽目前鈴聲
                    </v-btn>

                    <v-btn
                        color="secondary"
                        prepend-icon="mdi-bell-check-outline"
                        size="small"
                        variant="outlined"
                        @click="testNotification">
                        測試通知
                    </v-btn>
                </div>
            </div>

            <div class="forest-well rounded-xl px-4 py-3 mb-5">
                <div class="d-flex align-center ga-3">
                    <v-btn
                        :aria-label="settings.volume === 0 ? '取消靜音' : '靜音'"
                        color="primary"
                        :icon="volumeIcon"
                        size="small"
                        variant="text"
                        @click="toggleMute" />

                    <v-slider
                        v-model="settings.volume"
                        color="primary"
                        hide-details
                        :max="1"
                        :min="0"
                        :step="0.05"
                        thumb-label />

                    <span class="font-mono-num text-body-2 volume-readout text-right">
                        {{ Math.round(settings.volume * 100) }}%
                    </span>
                </div>
            </div>

            <v-radio-group v-model="settings.selectedAlarmId" hide-details>
                <div class="d-flex flex-column ga-2">
                    <div
                        v-for="alarm in ALARMS"
                        :key="alarm.id"
                        :class="['alarm-card rounded-xl px-4 py-3 d-flex flex-wrap align-center justify-space-between ga-3', { 'alarm-card--active': settings.selectedAlarmId === alarm.id }]">
                        <div class="d-flex align-center ga-2">
                            <v-radio color="primary" :label="alarm.name" :value="alarm.id" />
                        </div>

                        <audio
                            class="alarm-audio"
                            controls
                            :src="alarm.file"
                            @play="onAudioPlay" />
                    </div>
                </div>
            </v-radio-group>
        </section>
    </v-container>
</template>

<script setup>
    import { useWebNotification } from '@vueuse/core'
    import { computed, onUnmounted, ref, watch } from 'vue'
    import { ALARMS } from '@/constants/alarms'
    import { useListStore } from '@/stores/list'
    import { useSettingsStore } from '@/stores/settings'
    import { TIMER_STATUS, useTimeStore } from '@/stores/time'
    import { AMBIENT_SOUNDS, forestAmbience } from '@/utils/forestAmbience'

    const settings = useSettingsStore()
    const time = useTimeStore()
    const list = useListStore()

    const presets = [
        { label: '漫步經典 25 / 5', icon: 'mdi-pine-tree', work: 1500, rest: 300 },
        { label: '深林沉浸 50 / 10', icon: 'mdi-forest', work: 3000, rest: 600 },
        { label: '晨間微光 15 / 3', icon: 'mdi-weather-sunset-up', work: 900, rest: 180 },
        { label: '快速驗收 5秒 / 3秒', icon: 'mdi-flash-outline', work: 5, rest: 3 },
    ]

    const workMinutes = ref(Math.max(1, Math.round(settings.workSeconds / 60)))
    const breakMinutes = ref(Math.max(1, Math.round(settings.breakSeconds / 60)))
    const lastNonZeroVolume = ref(settings.volume > 0 ? settings.volume : 0.8)
    let previewAudio = null

    const { show: showTestNotification } = useWebNotification({
        title: '森息番茄鐘 · 通知測試',
        body: '專注完成時會透過這裡提醒您休息或前往下一項任務。',
        icon: new URL('@/assets/icon.png', import.meta.url).href,
    })

    const hasActiveSession = computed(() => {
        return time.status !== TIMER_STATUS.STOP || list.currentItem.length > 0
    })

    const volumeIcon = computed(() => {
        if (settings.volume === 0) return 'mdi-volume-mute'
        if (settings.volume < 0.5) return 'mdi-volume-medium'
        return 'mdi-volume-high'
    })

    watch(
        () => [settings.workSeconds, settings.breakSeconds],
        ([w, b]) => {
            workMinutes.value = Math.max(1, Math.round(w / 60))
            breakMinutes.value = Math.max(1, Math.round(b / 60))
        },
    )

    function isPresetActive (preset) {
        return settings.workSeconds === preset.work && settings.breakSeconds === preset.rest
    }

    function applyPreset (preset) {
        settings.setDurations(preset.work, preset.rest)
        time.syncWithSettingsIfIdle(list.currentItem.length > 0)
    }

    function applyCustomMinutes () {
        const clampedWork = Math.min(90, Math.max(1, Math.round(Number(workMinutes.value) || 25)))
        const clampedBreak = Math.min(30, Math.max(1, Math.round(Number(breakMinutes.value) || 5)))
        workMinutes.value = clampedWork
        breakMinutes.value = clampedBreak
        settings.setDurations(clampedWork * 60, clampedBreak * 60)
        time.syncWithSettingsIfIdle(list.currentItem.length > 0)
    }

    function selectAmbient (soundId) {
        settings.ambientSound = soundId
        if (soundId === 'none') {
            forestAmbience.stop()
        } else if (!settings.ambientOnlyWhenCounting || time.status === TIMER_STATUS.COUNTING) {
            forestAmbience.play(soundId, settings.ambientVolume)
        }
    }

    function formatDuration (sec) {
        if (sec < 60) return `${sec} 秒`
        const m = Math.floor(sec / 60)
        const s = sec % 60
        return s > 0 ? `${m} 分 ${s} 秒` : `${m} 分鐘`
    }

    function toggleMute () {
        if (settings.volume > 0) {
            lastNonZeroVolume.value = settings.volume
            settings.volume = 0
        } else {
            settings.volume = lastNonZeroVolume.value
        }
    }

    function onAudioPlay (event) {
        event.target.volume = settings.volume
    }

    function previewSelectedAlarm () {
        if (previewAudio) {
            previewAudio.pause()
            previewAudio.currentTime = 0
        }
        previewAudio = new Audio(settings.selectedAlarm.file)
        previewAudio.volume = settings.volume
        previewAudio.play().catch(() => {
            // 略過播放例外
        })
    }

    function testNotification () {
        showTestNotification()
    }

    onUnmounted(() => {
        if (previewAudio) {
            previewAudio.pause()
            previewAudio = null
        }
    })
</script>

<route lang="yaml">
meta:
  title: 森林設定
</route>

<style scoped>
.page-heading {
  color: var(--forest-ink);
}

.sound-tile {
  background-color: var(--forest-surface-soft);
  border: 1px solid var(--forest-border);
  color: var(--forest-ink);
  cursor: pointer;
  transition: background-color 180ms ease, border-color 180ms ease, transform 140ms ease;
}

.sound-tile:hover {
  border-color: var(--forest-border-strong);
  background-color: var(--forest-well);
}

.sound-tile--active {
  background-color: #eaf3e6;
  border-color: var(--forest-pine);
  box-shadow: inset 0 0 0 1px var(--forest-pine);
}

.sound-sub {
  line-height: 1.35;
  margin-top: 2px;
}

.volume-readout {
  min-width: 44px;
}

.alarm-card {
  background-color: var(--forest-surface-soft);
  border: 1px solid var(--forest-border);
  transition: background-color 160ms ease, border-color 160ms ease;
}

.alarm-card--active {
  background-color: var(--forest-well);
  border-color: rgba(47, 111, 78, 0.34);
}

.alarm-audio {
  max-width: 260px;
  width: 100%;
  height: 36px;
}
</style>
