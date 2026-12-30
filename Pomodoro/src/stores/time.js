import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useSettingsStore } from '@/stores/settings'

export const TIMER_STATUS = {
    STOP: 0,
    COUNTING: 1,
    PAUSE: 2,
}

export const useTimeStore = defineStore(
    'time',
    () => {
        const settings = useSettingsStore()

        const timeLeft = ref(settings.workSeconds)
        const totalDuration = ref(settings.workSeconds)
        const isBreakTime = ref(false)
        // 執行狀態不寫入 localStorage，重新整理後一律回到待機狀態
        const status = ref(TIMER_STATUS.STOP)

        const timeLeftText = computed(() => {
            const m = Math.floor(timeLeft.value / 60)
                .toString()
                .padStart(2, '0')
            const s = (timeLeft.value % 60).toString().padStart(2, '0')
            return `${m}:${s}`
        })

        const progress = computed(() => {
            if (totalDuration.value <= 0) {
                return 0
            }
            const elapsed = Math.max(0, totalDuration.value - timeLeft.value)
            return Math.min(100, (elapsed / totalDuration.value) * 100)
        })

        const elapsedSeconds = computed(() => {
            return Math.max(0, totalDuration.value - timeLeft.value)
        })

        const isCounting = computed(() => status.value === TIMER_STATUS.COUNTING)

        // 用傳入的結束時間重新計算剩餘秒數
        const updateTimeLeft = endTime => {
            timeLeft.value = Math.max(0, Math.ceil((endTime - Date.now()) / 1000))
        }

        const resetTimeLeft = () => {
            const nextDuration = isBreakTime.value ? settings.breakSeconds : settings.workSeconds
            timeLeft.value = nextDuration
            totalDuration.value = nextDuration
        }

        const toggleBreak = () => {
            isBreakTime.value = !isBreakTime.value
        }

        const setStatus = nextStatus => {
            status.value = nextStatus
        }

        const syncWithSettingsIfIdle = hasCurrentItem => {
            if (status.value === TIMER_STATUS.STOP && !hasCurrentItem) {
                resetTimeLeft()
            }
        }

        return {
            timeLeft,
            totalDuration,
            isBreakTime,
            status,
            timeLeftText,
            progress,
            elapsedSeconds,
            isCounting,
            updateTimeLeft,
            resetTimeLeft,
            toggleBreak,
            setStatus,
            syncWithSettingsIfIdle,
        }
    },
    {
        persist: {
            key: 'pomodoro-time',
            pick: ['timeLeft', 'totalDuration', 'isBreakTime'],
        },
    },
)
