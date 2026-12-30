<template>
    <div :class="['plant-stage', { 'plant-stage--counting': counting }]">
        <svg
            aria-hidden="true"
            class="plant-svg"
            fill="none"
            viewBox="0 0 96 76"
            xmlns="http://www.w3.org/2000/svg">
            <!-- 休息模式：暖日光草本茶杯 -->
            <template v-if="isBreak">
                <!-- 輕柔茶氣 -->
                <path
                    class="steam-line steam-line--1"
                    d="M38 22 C36 16, 40 13, 38 7"
                    stroke="#B87A3D"
                    stroke-linecap="round"
                    stroke-width="2" />

                <path
                    class="steam-line steam-line--2"
                    d="M48 20 C46 13, 50 10, 48 4"
                    stroke="#C99254"
                    stroke-linecap="round"
                    stroke-width="2" />

                <path
                    class="steam-line steam-line--3"
                    d="M58 22 C56 16, 60 13, 58 7"
                    stroke="#B87A3D"
                    stroke-linecap="round"
                    stroke-width="2" />

                <!-- 杯身與把手 -->
                <path
                    d="M65 36 H71 C75.4 36 79 39.6 79 44 C79 48.4 75.4 52 71 52 H64"
                    stroke="#96612D"
                    stroke-linecap="round"
                    stroke-width="2.6" />

                <path
                    d="M27 32 H66 V47 C66 57.5 57.5 64 46.5 64 C35.5 64 27 57.5 27 47 V32 Z"
                    fill="#F7EBD8"
                    stroke="#96612D"
                    stroke-linejoin="round"
                    stroke-width="2.6" />

                <!-- 杯口薄荷葉 -->
                <path
                    d="M46 39 C46 33 52 29 57 30 C56 36 52 40 46 39 Z"
                    fill="#5C946E"
                    stroke="#2F6F4E"
                    stroke-width="1.6" />

                <!-- 木托盤 -->
                <path
                    d="M20 66 H73"
                    stroke="#B87A3D"
                    stroke-linecap="round"
                    stroke-width="3" />
            </template>

            <!-- 專注模式：隨進度萌芽成長的森林小樹 -->
            <template v-else>
                <!-- 溫潤林地土丘 -->
                <path
                    d="M20 66 C30 59, 66 59, 76 66"
                    fill="#DCE8D7"
                    stroke="#2F6F4E"
                    stroke-linecap="round"
                    stroke-width="2.2" />

                <!-- 階段 0：靜心種子 -->
                <g v-if="stage === 0" class="plant-growth">
                    <ellipse
                        cx="48"
                        cy="58"
                        fill="#B87A3D"
                        rx="6.5"
                        ry="4.5"
                        stroke="#7D4F22"
                        stroke-width="1.8" />

                    <path
                        d="M48 54 C48 48, 52 44, 57 43 C56 49, 52 53, 48 54 Z"
                        fill="#78AE86"
                        stroke="#2F6F4E"
                        stroke-linejoin="round"
                        stroke-width="1.8" />
                </g>

                <!-- 階段 1：雙葉嫩芽 -->
                <g v-else-if="stage === 1" class="plant-growth">
                    <path
                        d="M48 62 C48 52, 48 44, 48 36"
                        stroke="#2F6F4E"
                        stroke-linecap="round"
                        stroke-width="2.4" />

                    <path
                        d="M48 44 C39 42, 33 36, 33 29 C41 29, 47 35, 48 44 Z"
                        fill="#7CB28A"
                        stroke="#2F6F4E"
                        stroke-linejoin="round"
                        stroke-width="2" />

                    <path
                        d="M48 40 C57 38, 63 32, 63 25 C55 25, 49 31, 48 40 Z"
                        fill="#5C946E"
                        stroke="#2F6F4E"
                        stroke-linejoin="round"
                        stroke-width="2" />
                </g>

                <!-- 階段 2：舒展幼苗 -->
                <g v-else-if="stage === 2" class="plant-growth">
                    <path
                        d="M48 62 V24"
                        stroke="#2F6F4E"
                        stroke-linecap="round"
                        stroke-width="2.5" />

                    <path
                        d="M48 50 C37 49, 30 43, 29 35 C38 35, 45 41, 48 50 Z"
                        fill="#84B891"
                        stroke="#2F6F4E"
                        stroke-linejoin="round"
                        stroke-width="2" />

                    <path
                        d="M48 46 C59 45, 66 39, 67 31 C58 31, 51 37, 48 46 Z"
                        fill="#5C946E"
                        stroke="#2F6F4E"
                        stroke-linejoin="round"
                        stroke-width="2" />

                    <path
                        d="M48 34 C40 31, 36 25, 36 18 C43 19, 47 25, 48 34 Z"
                        fill="#6EA57E"
                        stroke="#2F6F4E"
                        stroke-linejoin="round"
                        stroke-width="2" />

                    <path
                        d="M48 30 C56 27, 60 21, 60 14 C53 15, 49 21, 48 30 Z"
                        fill="#3D7F5B"
                        stroke="#2F6F4E"
                        stroke-linejoin="round"
                        stroke-width="2" />
                </g>

                <!-- 階段 3：翠綠成林 -->
                <g v-else class="plant-growth">
                    <path
                        d="M48 62 V26"
                        stroke="#6C4E37"
                        stroke-linecap="round"
                        stroke-width="3.2" />

                    <path
                        d="M48 42 L39 36"
                        stroke="#6C4E37"
                        stroke-linecap="round"
                        stroke-width="2.2" />

                    <path
                        d="M48 38 L57 32"
                        stroke="#6C4E37"
                        stroke-linecap="round"
                        stroke-width="2.2" />

                    <!-- 蓬鬆樹冠 -->
                    <circle
                        cx="35"
                        cy="33"
                        fill="#78AE86"
                        r="12"
                        stroke="#2F6F4E"
                        stroke-width="2" />

                    <circle
                        cx="61"
                        cy="32"
                        fill="#5C946E"
                        r="11.5"
                        stroke="#2F6F4E"
                        stroke-width="2" />

                    <circle
                        cx="48"
                        cy="23"
                        fill="#3D7F5B"
                        r="14.5"
                        stroke="#2F6F4E"
                        stroke-width="2" />

                    <!-- 晨曦露珠花點 -->
                    <circle cx="43" cy="20" fill="#F4E5C2" r="2.6" />
                    <circle cx="57" cy="29" fill="#F4E5C2" r="2.2" />
                </g>
            </template>
        </svg>
    </div>
</template>

<script setup>
    import { computed } from 'vue'

    const props = defineProps({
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

    const stage = computed(() => {
        if (props.progress >= 80) return 3
        if (props.progress >= 45) return 2
        if (props.progress >= 15) return 1
        return 0
    })
</script>

<style scoped>
.plant-stage {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 84px;
  height: 66px;
}

.plant-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.plant-stage--counting .plant-growth {
  transform-origin: 48px 62px;
  animation: gentle-sway 4.4s ease-in-out infinite;
}

.steam-line {
  opacity: 0.72;
  animation: steam-rise 2.8s ease-in-out infinite;
}

.steam-line--2 {
  animation-delay: 0.6s;
}

.steam-line--3 {
  animation-delay: 1.2s;
}

@keyframes gentle-sway {
  0%,
  100% {
    transform: rotate(-1.6deg);
  }

  50% {
    transform: rotate(1.6deg);
  }
}

@keyframes steam-rise {
  0%,
  100% {
    opacity: 0.35;
    transform: translateY(2px);
  }

  50% {
    opacity: 0.9;
    transform: translateY(-2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .plant-stage--counting .plant-growth,
  .steam-line {
    animation: none;
  }
}
</style>
