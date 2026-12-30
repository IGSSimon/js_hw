<template>
    <v-app>
        <v-app-bar class="forest-app-bar" flat height="64">
            <v-container class="d-flex align-center justify-space-between px-3 px-sm-4" max-width="1040">
                <router-link class="brand-link d-flex align-center ga-2 ga-sm-3 text-decoration-none flex-shrink-0" to="/">
                    <span :class="['brand-emblem', { 'brand-emblem--break': time.isBreakTime }]">
                        <svg
                            aria-hidden="true"
                            fill="none"
                            height="20"
                            viewBox="0 0 24 24"
                            width="20"
                            xmlns="http://www.w3.org/2000/svg">
                            <path
                                d="M5 19C5.5 11.5 10.5 6.5 19 5C18.5 13 13.5 18 6.5 18.5"
                                fill="currentColor"
                                fill-opacity="0.2"
                                stroke="currentColor"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="1.9" />

                            <path
                                d="M5 19L13.5 10.5"
                                stroke="currentColor"
                                stroke-linecap="round"
                                stroke-width="1.8" />
                        </svg>
                    </span>

                    <div class="d-flex flex-column">
                        <span class="font-forest-serif font-weight-bold brand-title">
                            森息番茄鐘
                        </span>

                        <span class="text-caption forest-muted d-none d-sm-block brand-sub">
                            Forest Focus Sanctuary
                        </span>
                    </div>
                </router-link>

                <div class="d-flex align-center ga-1 ga-sm-2">
                    <v-btn
                        v-if="showMiniTimer"
                        class="font-mono-num mini-timer-btn"
                        :color="time.isBreakTime ? 'secondary' : 'primary'"
                        :prepend-icon="time.isBreakTime ? 'mdi-tea-outline' : 'mdi-sprout'"
                        size="small"
                        to="/"
                        variant="tonal">
                        {{ time.timeLeftText }}
                    </v-btn>

                    <v-btn
                        v-for="link in links"
                        :key="link.to"
                        :active="route.path === link.to"
                        class="nav-btn"
                        :color="route.path === link.to ? activeColor : undefined"
                        :prepend-icon="link.icon"
                        size="small"
                        :to="link.to"
                        :variant="route.path === link.to ? 'tonal' : 'text'">
                        <span>{{ link.text }}</span>

                        <v-badge
                            v-if="link.to === '/list' && list.items.length > 0"
                            class="ml-1 ml-sm-2"
                            color="primary"
                            :content="list.items.length"
                            inline />
                    </v-btn>
                </div>
            </v-container>
        </v-app-bar>

        <v-main :class="['forest-main', { 'forest-main--break': time.isBreakTime }]">
            <!-- 輕柔森林植物背景剪影 -->
            <div aria-hidden="true" class="botanical-backdrop">
                <svg
                    class="botanical-corner botanical-corner--tl"
                    fill="none"
                    viewBox="0 0 260 260"
                    xmlns="http://www.w3.org/2000/svg">
                    <path
                        d="M-12 -8 C46 28, 102 88, 148 164"
                        stroke="#2F6F4E"
                        stroke-linecap="round"
                        stroke-opacity="0.14"
                        stroke-width="2.5" />

                    <path
                        d="M42 36 C78 24, 114 30, 136 52 C104 66, 68 62, 42 36 Z"
                        fill="#5C946E"
                        fill-opacity="0.11" />

                    <path
                        d="M78 76 C50 104, 42 140, 56 172 C86 154, 100 116, 78 76 Z"
                        fill="#3E825B"
                        fill-opacity="0.1" />

                    <path
                        d="M112 114 C150 96, 188 104, 214 128 C178 148, 140 144, 112 114 Z"
                        fill="#78AE86"
                        fill-opacity="0.11" />
                </svg>

                <svg
                    class="botanical-corner botanical-corner--br"
                    fill="none"
                    viewBox="0 0 280 280"
                    xmlns="http://www.w3.org/2000/svg">
                    <path
                        d="M292 288 C230 248, 174 190, 128 112"
                        stroke="#2F6F4E"
                        stroke-linecap="round"
                        stroke-opacity="0.13"
                        stroke-width="2.5" />

                    <path
                        d="M232 238 C192 252, 152 246, 126 220 C162 202, 200 208, 232 238 Z"
                        fill="#5C946E"
                        fill-opacity="0.11" />

                    <path
                        d="M190 194 C220 162, 228 124, 212 92 C180 112, 168 152, 190 194 Z"
                        fill="#3E825B"
                        fill-opacity="0.1" />

                    <path
                        d="M152 150 C114 166, 78 156, 56 130 C92 114, 126 120, 152 150 Z"
                        fill="#78AE86"
                        fill-opacity="0.1" />
                </svg>
            </div>

            <div class="forest-shell">
                <div class="forest-content">
                    <router-view v-slot="{ Component }">
                        <keep-alive include="IndexPage">
                            <component :is="Component" />
                        </keep-alive>
                    </router-view>
                </div>

                <footer class="forest-footer py-4 px-4">
                    <div class="d-flex flex-wrap align-center justify-center ga-2 ga-sm-3 text-caption forest-muted text-center">
                        <span>森息番茄鐘 · 清新專注每一刻</span>

                        <span aria-hidden="true" class="d-none d-sm-inline">·</span>

                        <a
                            class="footer-link"
                            href="https://www.flaticon.com/free-icons/pomodoro-technique"
                            rel="noopener noreferrer"
                            target="_blank"
                            title="pomodoro technique icons">
                            Notification icon by Magnific - Flaticon
                        </a>
                    </div>
                </footer>
            </div>
        </v-main>
    </v-app>
</template>

<script setup>
    import { computed, onUnmounted, watch, watchEffect } from 'vue'
    import { useRoute } from 'vue-router'
    import { useListStore } from '@/stores/list'
    import { useSettingsStore } from '@/stores/settings'
    import { TIMER_STATUS, useTimeStore } from '@/stores/time'
    import { forestAmbience } from '@/utils/forestAmbience'

    const route = useRoute()
    const list = useListStore()
    const settings = useSettingsStore()
    const time = useTimeStore()

    const links = [
        { icon: 'mdi-pine-tree', to: '/', text: '專注' },
        { icon: 'mdi-notebook-outline', to: '/list', text: '事項' },
        { icon: 'mdi-tune-variant', to: '/settings', text: '設定' },
    ]

    const activeColor = computed(() => (time.isBreakTime ? 'secondary' : 'primary'))

    const showMiniTimer = computed(() => {
        return route.path !== '/' && time.status !== TIMER_STATUS.STOP
    })

    // 同步森林背景白噪音播放狀態與音量
    watch(
        () => [
            settings.ambientSound,
            settings.ambientVolume,
            settings.ambientOnlyWhenCounting,
            time.status,
        ],
        ([sound, vol, onlyCounting, status]) => {
            if (sound === 'none') {
                forestAmbience.stop()
                return
            }
            if (onlyCounting && status !== TIMER_STATUS.COUNTING) {
                forestAmbience.stop()
                return
            }
            forestAmbience.play(sound, vol)
        },
    )

    onUnmounted(() => {
        forestAmbience.stop()
    })

    // 同步瀏覽器分頁標題：倒數或暫停中顯示即時剩餘時間與事項
    watchEffect(() => {
        if (time.status !== TIMER_STATUS.STOP && list.currentItem) {
            const prefix = time.status === TIMER_STATUS.PAUSE ? '暫停 ' : ''
            document.title = `${prefix}${time.timeLeftText} · ${list.currentItem} | 森息番茄鐘`
            return
        }
        const pageTitle = route.meta?.title
        document.title = pageTitle ? `森息番茄鐘 | ${pageTitle}` : '森息番茄鐘'
    })
</script>

<style scoped>
.forest-app-bar {
  background-color: rgba(251, 253, 249, 0.86) !important;
  border-bottom: 1px solid var(--forest-border);
  backdrop-filter: blur(12px);
}

.brand-link {
  color: var(--forest-ink);
}

.brand-emblem {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 12px;
  background-color: var(--forest-pine-soft);
  color: var(--forest-pine);
  transition: background-color 280ms ease, color 280ms ease;
}

.brand-emblem--break {
  background-color: var(--forest-honey-soft);
  color: var(--forest-honey);
}

.brand-title {
  font-size: 0.98rem;
  line-height: 1.2;
}

.brand-sub {
  font-size: 0.68rem;
  letter-spacing: 0.06em;
  line-height: 1.1;
}

.nav-btn {
  letter-spacing: 0.02em;
  min-width: auto !important;
}

@media (max-width: 599px) {
  .nav-btn {
    padding-inline: 8px !important;
  }

  .nav-btn :deep(.v-btn__prepend) {
    margin-inline-end: 4px;
  }

  .mini-timer-btn {
    padding-inline: 8px !important;
  }
}

.forest-main {
  position: relative;
  background:
    radial-gradient(circle at 12% 8%, rgba(250, 243, 218, 0.9) 0%, transparent 44%),
    radial-gradient(circle at 88% 82%, rgba(208, 229, 206, 0.65) 0%, transparent 48%),
    var(--forest-bg);
  transition: background 360ms ease;
}

.forest-main--break {
  background:
    radial-gradient(circle at 16% 10%, rgba(250, 236, 208, 0.92) 0%, transparent 48%),
    radial-gradient(circle at 85% 84%, rgba(226, 236, 217, 0.62) 0%, transparent 48%),
    var(--forest-bg-warm);
}

.botanical-backdrop {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
}

.botanical-corner {
  position: absolute;
  width: clamp(180px, 24vw, 290px);
  height: auto;
}

.botanical-corner--tl {
  top: 56px;
  left: -10px;
}

.botanical-corner--br {
  bottom: 24px;
  right: -12px;
}

.forest-shell {
  position: relative;
  z-index: 1;
  min-height: calc(100dvh - 64px);
  display: flex;
  flex-direction: column;
}

.forest-content {
  flex: 1 0 auto;
}

.forest-footer {
  flex-shrink: 0;
  border-top: 1px solid rgba(47, 82, 58, 0.08);
}

.footer-link {
  color: var(--forest-muted);
  text-decoration: none;
  transition: color 160ms ease;
}

.footer-link:hover {
  color: var(--forest-pine);
  text-decoration: underline;
  text-underline-offset: 4px;
}
</style>
