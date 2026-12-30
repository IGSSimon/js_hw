import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { ALARMS } from '@/constants/alarms'

const DEFAULT_WORK_SECONDS = Number(import.meta.env.VITE_TIME) || 1500
const DEFAULT_BREAK_SECONDS = Number(import.meta.env.VITE_TIME_BREAK) || 300

export const useSettingsStore = defineStore(
    'settings',
    () => {
        // 使用者選擇的鈴聲 id
        const selectedAlarmId = ref(1)
        // 鈴聲音量 (0 ~ 1)
        const volume = ref(0.8)
        // 專注與休息秒數（預設讀取環境變數，方便開發測試與正式環境切換）
        const workSeconds = ref(DEFAULT_WORK_SECONDS)
        const breakSeconds = ref(DEFAULT_BREAK_SECONDS)
        // 森林環境白噪音設定
        const ambientSound = ref('none')
        const ambientVolume = ref(0.35)
        const ambientOnlyWhenCounting = ref(false)

        // 動態取得使用者選擇的鈴聲
        const selectedAlarm = computed(() => {
            return ALARMS.find(alarm => alarm.id === selectedAlarmId.value) || ALARMS[0]
        })

        const setDurations = (work, rest) => {
            workSeconds.value = Math.max(1, Math.round(work))
            breakSeconds.value = Math.max(1, Math.round(rest))
        }

        const resetDurations = () => {
            workSeconds.value = DEFAULT_WORK_SECONDS
            breakSeconds.value = DEFAULT_BREAK_SECONDS
        }

        return {
            selectedAlarmId,
            volume,
            workSeconds,
            breakSeconds,
            ambientSound,
            ambientVolume,
            ambientOnlyWhenCounting,
            selectedAlarm,
            setDurations,
            resetDurations,
        }
    },
    {
        persist: {
            key: 'forest-pomodoro-settings',
        },
    },
)
