<template>
    <div class="grove-scene rounded-xl pa-4">
        <div class="d-flex align-center justify-space-between ga-2 mb-3">
            <div class="d-flex align-center ga-2">
                <v-icon color="primary" icon="mdi-pine-tree" size="19" />
                <span class="text-subtitle-2 font-weight-bold">今日森林小記</span>
            </div>

            <span class="font-mono-num text-caption forest-muted">
                {{ formattedFocusTime }}
            </span>
        </div>

        <!-- 視覺化小森林畫布 -->
        <div class="grove-canvas rounded-lg px-3 pt-4 pb-2 mb-3">
            <svg
                aria-hidden="true"
                class="grove-svg"
                fill="none"
                viewBox="0 0 280 76"
                xmlns="http://www.w3.org/2000/svg">
                <!-- 柔和遠山與林地草坡 -->
                <path
                    d="M0 64 Q70 50 140 58 T280 54 V76 H0 Z"
                    fill="#DFEBDA" />

                <path
                    d="M0 68 Q95 57 185 65 T280 62 V76 H0 Z"
                    fill="#CFE1C8" />

                <!-- 尚未種下樹時的小草嫩芽 -->
                <g v-if="count === 0">
                    <path
                        d="M126 64 C126 57, 121 53, 117 53 C119 58, 122 62, 126 64 Z"
                        fill="#78AE86" />

                    <path
                        d="M126 64 C127 56, 132 52, 136 52 C134 58, 130 62, 126 64 Z"
                        fill="#5C946E" />

                    <path
                        d="M158 63 C158 58, 154 55, 151 55 C152 59, 155 62, 158 63 Z"
                        fill="#78AE86" />
                </g>

                <!-- 每完成一輪專注，就長出一棵森林小樹 -->
                <g
                    v-for="tree in renderedTrees"
                    :key="tree.id"
                    :transform="`translate(${tree.x}, ${tree.y}) scale(${tree.scale})`">
                    <rect
                        fill="#7A5A40"
                        height="12"
                        rx="1.5"
                        width="4"
                        x="10"
                        y="30" />

                    <template v-if="tree.variant === 'pine'">
                        <polygon fill="#2F6F4E" points="12,4 2,22 22,22" />
                        <polygon fill="#3E825B" points="12,12 0,32 24,32" />
                    </template>

                    <template v-else>
                        <circle cx="12" cy="18" fill="#5C946E" r="11" />
                        <circle cx="8" cy="15" fill="#7CB28A" r="6" />
                    </template>
                </g>
            </svg>
        </div>

        <div class="d-flex align-center justify-space-between text-body-2">
            <span class="forest-muted">
                <template v-if="count === 0">
                    完成第一輪專注，種下今日第一棵樹
                </template>

                <template v-else>
                    今日已種下
                    <strong class="font-mono-num text-primary">{{ count }}</strong>
                    棵專注小樹
                </template>
            </span>

            <span v-if="overflowCount > 0" class="font-mono-num text-caption text-primary font-weight-bold">
                +{{ overflowCount }}
            </span>
        </div>
    </div>
</template>

<script setup>
    import { computed } from 'vue'

    const props = defineProps({
        count: {
            type: Number,
            default: 0,
        },
        formattedFocusTime: {
            type: String,
            default: '0 分鐘',
        },
    })

    const MAX_VISIBLE = 9

    const treeSlots = [
        { x: 18, y: 21, scale: 0.96, variant: 'pine' },
        { x: 48, y: 24, scale: 0.88, variant: 'oak' },
        { x: 78, y: 18, scale: 1.04, variant: 'pine' },
        { x: 110, y: 22, scale: 0.92, variant: 'oak' },
        { x: 138, y: 17, scale: 1.08, variant: 'pine' },
        { x: 168, y: 23, scale: 0.9, variant: 'oak' },
        { x: 196, y: 19, scale: 1, variant: 'pine' },
        { x: 224, y: 24, scale: 0.86, variant: 'oak' },
        { x: 248, y: 20, scale: 0.94, variant: 'pine' },
    ]

    const renderedTrees = computed(() => {
        const visible = Math.min(props.count, MAX_VISIBLE)
        return treeSlots.slice(0, visible).map((slot, index) => ({
            id: index,
            ...slot,
        }))
    })

    const overflowCount = computed(() => {
        return Math.max(0, props.count - MAX_VISIBLE)
    })
</script>

<style scoped>
.grove-scene {
  background-color: var(--forest-surface);
  border: 1px solid var(--forest-border);
  box-shadow: var(--forest-shadow-soft);
}

.grove-canvas {
  background: linear-gradient(180deg, #f3f7ef 0%, #e7f0e3 100%);
  border: 1px solid rgba(47, 82, 58, 0.08);
  overflow: hidden;
}

.grove-svg {
  width: 100%;
  height: 74px;
  display: block;
}
</style>
