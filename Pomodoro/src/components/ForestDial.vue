<template>
    <div :class="['forest-dial', { 'forest-dial--break': isBreak }]">
        <svg
            aria-hidden="true"
            class="dial-svg"
            viewBox="0 0 320 320"
            xmlns="http://www.w3.org/2000/svg">
            <!-- 溫潤底盤光暈 -->
            <circle
                class="dial-backdrop"
                cx="160"
                cy="160"
                r="142" />

            <!-- 外圈 60 個微細刻度 -->
            <g class="dial-ticks">
                <line
                    v-for="tick in ticks"
                    :key="tick.index"
                    :class="['dial-tick', { 'dial-tick--major': tick.major }]"
                    :x1="tick.x1"
                    :x2="tick.x2"
                    :y1="tick.y1"
                    :y2="tick.y2" />
            </g>

            <!-- 進度軌道 -->
            <circle
                class="dial-track"
                cx="160"
                cy="160"
                fill="none"
                :r="RADIUS"
                stroke-width="10" />

            <!-- 動態進度圓弧 -->
            <circle
                class="dial-progress"
                cx="160"
                cy="160"
                fill="none"
                :r="RADIUS"
                :stroke-dasharray="CIRCUMFERENCE"
                :stroke-dashoffset="dashOffset"
                stroke-linecap="round"
                stroke-width="10"
                transform="rotate(-90 160 160)" />

            <!-- 進度前沿露珠標記 -->
            <circle
                v-if="clampedProgress > 0.5"
                class="dial-tip-halo"
                :cx="tipCoords.x"
                :cy="tipCoords.y"
                r="10" />

            <circle
                v-if="clampedProgress > 0.5"
                class="dial-tip-dot"
                :cx="tipCoords.x"
                :cy="tipCoords.y"
                r="5.5" />
        </svg>

        <!-- 圓盤核心：植物成長插畫 + 時間 + 階段文字 -->
        <div class="dial-center">
            <forest-plant
                :counting="counting"
                :is-break="isBreak"
                :progress="clampedProgress" />

            <div class="dial-time font-mono-num" role="timer">
                {{ timeText }}
            </div>

            <div class="dial-stage-label text-caption font-weight-medium">
                {{ stageCaption }}
            </div>
        </div>
    </div>
</template>

<script setup>
    import { computed } from 'vue'
    import ForestPlant from '@/components/ForestPlant.vue'

    const props = defineProps({
        timeText: {
            type: String,
            required: true,
        },
        progress: {
            type: Number,
            default: 0,
        },
        isBreak: {
            type: Boolean,
            default: false,
        },
        counting: {
            type: Boolean,
            default: false,
        },
    })

    const RADIUS = 124
    const CIRCUMFERENCE = 2 * Math.PI * RADIUS

    const clampedProgress = computed(() => {
        return Math.min(100, Math.max(0, props.progress))
    })

    const dashOffset = computed(() => {
        return CIRCUMFERENCE * (1 - clampedProgress.value / 100)
    })

    const tipCoords = computed(() => {
        const angle = ((clampedProgress.value / 100) * 360 - 90) * (Math.PI / 180)
        return {
            x: 160 + RADIUS * Math.cos(angle),
            y: 160 + RADIUS * Math.sin(angle),
        }
    })

    const stageCaption = computed(() => {
        if (props.isBreak) {
            return props.counting ? '林間暖茶 · 放鬆片刻' : '準備進入日光小憩'
        }
        if (clampedProgress.value >= 80) return '林木繁茂 · 即將完成'
        if (clampedProgress.value >= 45) return '枝葉舒展 · 穩步專注'
        if (clampedProgress.value >= 15) return '嫩芽初綻 · 持續耕耘'
        return props.counting ? '種子萌芽 · 進入心流' : '靜心種下專注種子'
    })

    const ticks = Array.from({ length: 60 }, (_, index) => {
        const major = index % 5 === 0
        const angle = (index * 6 - 90) * (Math.PI / 180)
        const outer = 143
        const inner = major ? 135 : 139
        return {
            index,
            major,
            x1: 160 + inner * Math.cos(angle),
            y1: 160 + inner * Math.sin(angle),
            x2: 160 + outer * Math.cos(angle),
            y2: 160 + outer * Math.sin(angle),
        }
    })
</script>

<style scoped>
.forest-dial {
  position: relative;
  width: min(100%, 312px);
  aspect-ratio: 1;
  margin-inline: auto;
  display: grid;
  place-items: center;
}

@media (max-width: 599px) {
  .forest-dial {
    width: min(100%, 268px);
  }
}

.dial-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.dial-backdrop {
  fill: var(--forest-well);
  transition: fill 320ms ease;
}

.forest-dial--break .dial-backdrop {
  fill: var(--forest-well-warm);
}

.dial-tick {
  stroke: rgba(47, 111, 78, 0.16);
  stroke-width: 1.25;
  stroke-linecap: round;
}

.dial-tick--major {
  stroke: rgba(47, 111, 78, 0.34);
  stroke-width: 1.8;
}

.forest-dial--break .dial-tick {
  stroke: rgba(184, 122, 61, 0.18);
}

.forest-dial--break .dial-tick--major {
  stroke: rgba(184, 122, 61, 0.38);
}

.dial-track {
  stroke: rgba(47, 111, 78, 0.13);
  transition: stroke 320ms ease;
}

.forest-dial--break .dial-track {
  stroke: rgba(184, 122, 61, 0.16);
}

.dial-progress {
  stroke: var(--forest-pine);
  transition: stroke-dashoffset 260ms ease-out, stroke 320ms ease;
}

.forest-dial--break .dial-progress {
  stroke: var(--forest-honey);
}

.dial-tip-halo {
  fill: rgba(47, 111, 78, 0.18);
  transition: fill 320ms ease;
}

.forest-dial--break .dial-tip-halo {
  fill: rgba(184, 122, 61, 0.22);
}

.dial-tip-dot {
  fill: #fbfdf9;
  stroke: var(--forest-pine);
  stroke-width: 2.5;
  transition: stroke 320ms ease;
}

.forest-dial--break .dial-tip-dot {
  stroke: var(--forest-honey);
}

.dial-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 28px;
  text-align: center;
  pointer-events: none;
}

.dial-time {
  font-size: clamp(2.65rem, 9vw, 3.45rem);
  font-weight: 600;
  line-height: 1.08;
  letter-spacing: -0.02em;
  color: var(--forest-ink);
  margin-top: 4px;
}

.dial-stage-label {
  margin-top: 6px;
  color: var(--forest-muted);
  letter-spacing: 0.03em;
}
</style>
