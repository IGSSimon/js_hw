/**
 * Procedural Web Audio API forest soundscape engine.
 * Generates soothing wind, gentle rain, and woodland creek ambience
 * completely offline with zero external audio assets.
 */

export const AMBIENT_SOUNDS = [
    {
        id: 'none',
        name: '靜音',
        subtitle: '保持純粹安靜',
        icon: 'mdi-volume-off',
    },
    {
        id: 'wind',
        name: '林間微風',
        subtitle: '樹葉輕輕沙沙搖曳',
        icon: 'mdi-weather-windy',
    },
    {
        id: 'rain',
        name: '森林細雨',
        subtitle: '柔和綿密的林中雨聲',
        icon: 'mdi-weather-rainy',
    },
    {
        id: 'creek',
        name: '林間溪流',
        subtitle: '清澈流水的自然白噪音',
        icon: 'mdi-waves',
    },
]

class ForestAmbienceEngine {
    ctx = null
    masterGain = null
    activeNodes = []
    currentType = 'none'
    volume = 0.35

    ensureContext () {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext
            if (!AudioCtx) {
                return null
            }
            this.ctx = new AudioCtx()
            this.masterGain = this.ctx.createGain()
            this.masterGain.gain.value = 0
            this.masterGain.connect(this.ctx.destination)
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {
                // Browser requires a user gesture before resuming audio context
            })
        }
        return this.ctx
    }

    createNoiseBuffer (ctx, durationSec = 4, color = 'pink') {
        const length = ctx.sampleRate * durationSec
        const buffer = ctx.createBuffer(2, length, ctx.sampleRate)

        for (let ch = 0; ch < 2; ch++) {
            const data = buffer.getChannelData(ch)
            let b0 = 0
            let b1 = 0
            let b2 = 0
            let b3 = 0
            let b4 = 0
            let b5 = 0
            let b6 = 0
            let lastOut = 0

            for (let i = 0; i < length; i++) {
                const white = Math.random() * 2 - 1

                if (color === 'brown') {
                    lastOut = (lastOut + 0.02 * white) / 1.02
                    data[i] = lastOut * 3.1
                } else {
                    b0 = 0.99886 * b0 + white * 0.0555179
                    b1 = 0.99332 * b1 + white * 0.0750759
                    b2 = 0.969 * b2 + white * 0.153852
                    b3 = 0.8665 * b3 + white * 0.3104856
                    b4 = 0.55 * b4 + white * 0.5329522
                    b5 = -0.7616 * b5 - white * 0.016898
                    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045
                    b6 = white * 0.115926
                }
            }
        }
        return buffer
    }

    clearNodes () {
        for (const node of this.activeNodes) {
            try {
                if (typeof node.stop === 'function') {
                    node.stop()
                }
                if (typeof node.disconnect === 'function') {
                    node.disconnect()
                }
            } catch {
                // Ignore nodes already stopped
            }
        }
        this.activeNodes = []
    }

    play (type, volume = this.volume) {
        this.volume = volume
        if (!type || type === 'none') {
            this.stop()
            return
        }

        if (this.currentType === type && this.activeNodes.length > 0) {
            this.setVolume(volume)
            return
        }

        const ctx = this.ensureContext()
        if (!ctx) {
            return
        }

        this.clearNodes()
        this.currentType = type

        switch (type) {
            case 'wind': {
                this.buildWind(ctx)
                break
            }
            case 'rain': {
                this.buildRain(ctx)
                break
            }
            case 'creek': {
                this.buildCreek(ctx)
                break
            }
            default: {
                break
            }
        }

        const now = ctx.currentTime
        this.masterGain.gain.cancelScheduledValues(now)
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now)
        this.masterGain.gain.linearRampToValueAtTime(Math.max(0, Math.min(1, volume)) * 0.65, now + 0.6)
    }

    buildWind (ctx) {
        const src = ctx.createBufferSource()
        src.buffer = this.createNoiseBuffer(ctx, 6, 'pink')
        src.loop = true

        const filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.value = 380
        filter.Q.value = 0.85

        const lfo = ctx.createOscillator()
        lfo.type = 'sine'
        lfo.frequency.value = 0.14

        const lfoGain = ctx.createGain()
        lfoGain.gain.value = 180

        lfo.connect(lfoGain)
        lfoGain.connect(filter.frequency)

        const warmLow = ctx.createBiquadFilter()
        warmLow.type = 'lowpass'
        warmLow.frequency.value = 900

        src.connect(filter)
        filter.connect(warmLow)
        warmLow.connect(this.masterGain)

        src.start()
        lfo.start()
        this.activeNodes.push(src, filter, lfo, lfoGain, warmLow)
    }

    buildRain (ctx) {
        const src = ctx.createBufferSource()
        src.buffer = this.createNoiseBuffer(ctx, 5, 'pink')
        src.loop = true

        const highpass = ctx.createBiquadFilter()
        highpass.type = 'highpass'
        highpass.frequency.value = 420

        const lowpass = ctx.createBiquadFilter()
        lowpass.type = 'lowpass'
        lowpass.frequency.value = 3200

        const gain = ctx.createGain()
        gain.gain.value = 0.75

        src.connect(highpass)
        highpass.connect(lowpass)
        lowpass.connect(gain)
        gain.connect(this.masterGain)

        src.start()
        this.activeNodes.push(src, highpass, lowpass, gain)
    }

    buildCreek (ctx) {
        const src = ctx.createBufferSource()
        src.buffer = this.createNoiseBuffer(ctx, 5, 'brown')
        src.loop = true

        const band1 = ctx.createBiquadFilter()
        band1.type = 'bandpass'
        band1.frequency.value = 640
        band1.Q.value = 1.4

        const lfo1 = ctx.createOscillator()
        lfo1.type = 'sine'
        lfo1.frequency.value = 0.32
        const lfoGain1 = ctx.createGain()
        lfoGain1.gain.value = 210
        lfo1.connect(lfoGain1)
        lfoGain1.connect(band1.frequency)

        const shimmerSrc = ctx.createBufferSource()
        shimmerSrc.buffer = this.createNoiseBuffer(ctx, 4, 'pink')
        shimmerSrc.loop = true

        const shimmerFilter = ctx.createBiquadFilter()
        shimmerFilter.type = 'bandpass'
        shimmerFilter.frequency.value = 1850
        shimmerFilter.Q.value = 1.8

        const shimmerGain = ctx.createGain()
        shimmerGain.gain.value = 0.25

        src.connect(band1)
        band1.connect(this.masterGain)

        shimmerSrc.connect(shimmerFilter)
        shimmerFilter.connect(shimmerGain)
        shimmerGain.connect(this.masterGain)

        src.start()
        lfo1.start()
        shimmerSrc.start()
        this.activeNodes.push(src, band1, lfo1, lfoGain1, shimmerSrc, shimmerFilter, shimmerGain)
    }

    setVolume (volume) {
        this.volume = volume
        if (!this.ctx || !this.masterGain || this.currentType === 'none') {
            return
        }
        const now = this.ctx.currentTime
        this.masterGain.gain.cancelScheduledValues(now)
        this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)) * 0.65, now, 0.08)
    }

    stop () {
        this.currentType = 'none'
        if (!this.ctx || !this.masterGain) {
            this.clearNodes()
            return
        }
        const now = this.ctx.currentTime
        this.masterGain.gain.cancelScheduledValues(now)
        this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now)
        this.masterGain.gain.linearRampToValueAtTime(0, now + 0.25)

        setTimeout(() => {
            if (this.currentType === 'none') {
                this.clearNodes()
            }
        }, 280)
    }
}

export const forestAmbience = new ForestAmbienceEngine()
