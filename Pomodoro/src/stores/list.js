import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

function getTodayKey () {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, '0')
    const d = String(now.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
}

export const useListStore = defineStore(
    'list',
    () => {
        // 未完成事項
        const items = ref([])
        // 累加用的 id
        const id = ref(1)
        // 目前事項
        const currentItem = ref('')
        // 已完成事項
        const finishedItems = ref([])
        // 今日輕量專注統計
        const dailyStats = ref({
            date: getTodayKey(),
            completedCount: 0,
            totalFocusSeconds: 0,
        })

        const ensureTodayStats = () => {
            const today = getTodayKey()
            if (dailyStats.value.date !== today) {
                dailyStats.value = {
                    date: today,
                    completedCount: 0,
                    totalFocusSeconds: 0,
                }
            }
        }

        const todayStats = computed(() => {
            if (dailyStats.value.date !== getTodayKey()) {
                return { completedCount: 0, totalFocusSeconds: 0 }
            }
            return {
                completedCount: dailyStats.value.completedCount,
                totalFocusSeconds: dailyStats.value.totalFocusSeconds,
            }
        })

        const addItem = text => {
            items.value.push({
                id: id.value++,
                text: text.trim(),
            })
        }

        const editItem = (itemId, text) => {
            const idx = items.value.findIndex(item => item.id === itemId)
            if (idx !== -1) {
                items.value[idx].text = text.trim()
            }
        }

        const delItem = itemId => {
            const idx = items.value.findIndex(item => item.id === itemId)
            if (idx !== -1) {
                items.value.splice(idx, 1)
            }
        }

        const moveItemToTop = itemId => {
            const idx = items.value.findIndex(item => item.id === itemId)
            if (idx > 0) {
                const [target] = items.value.splice(idx, 1)
                items.value.unshift(target)
            }
        }

        const delFinishedItem = itemId => {
            const idx = finishedItems.value.findIndex(item => item.id === itemId)
            if (idx !== -1) {
                finishedItems.value.splice(idx, 1)
            }
        }

        const restoreFinishedItem = itemId => {
            const idx = finishedItems.value.findIndex(item => item.id === itemId)
            if (idx !== -1) {
                const [target] = finishedItems.value.splice(idx, 1)
                items.value.push({
                    id: id.value++,
                    text: target.text,
                })
            }
        }

        const clearFinishedItems = () => {
            finishedItems.value = []
        }

        // 取出第一個未完成，放入目前事項
        const startNextItem = () => {
            if (items.value.length === 0) {
                return
            }
            currentItem.value = items.value.shift().text
        }

        const startBreak = () => {
            currentItem.value = '休息一下'
        }

        const finishCurrentItem = () => {
            if (!currentItem.value) {
                return
            }
            finishedItems.value.unshift({
                id: id.value++,
                text: currentItem.value,
            })
        }

        const recordFocusSession = (elapsedSec, completed = true) => {
            ensureTodayStats()
            if (completed) {
                dailyStats.value.completedCount += 1
            }
            if (elapsedSec > 0) {
                dailyStats.value.totalFocusSeconds += elapsedSec
            }
        }

        const clearCurrentItem = () => {
            currentItem.value = ''
        }

        return {
            items,
            id,
            currentItem,
            finishedItems,
            dailyStats,
            todayStats,
            ensureTodayStats,
            addItem,
            editItem,
            delItem,
            moveItemToTop,
            delFinishedItem,
            restoreFinishedItem,
            clearFinishedItems,
            startNextItem,
            startBreak,
            finishCurrentItem,
            recordFocusSession,
            clearCurrentItem,
        }
    },
    {
        persist: {
            key: 'pomodoro-list',
        },
    },
)
