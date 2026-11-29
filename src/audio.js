import { melodyStep } from './melodies.js'
import { instrumentList } from './model.js'
import { decodeSamples, sampleVoices } from './samples.js'

// Digital gain ceilings. Physical volume depends on the listening device.
const MUSIC_LIMIT = 0.095
const TONE_LIMIT = 0.016
const FADE_IN = 0.22
const FADE_OUT = 0.085
const LOOKAHEAD = 0.12

const spectra = {
  piano: { partials: [0.62, 0.21, 0.10, 0.045, 0.025], attack: 0.02, sustain: 0.23, tail: 0.42 },
  violin: { partials: [0.40, 0.24, 0.15, 0.09, 0.05, 0.035, 0.025], attack: 0.12, sustain: 0.58, tail: 0.27 },
  flute: { partials: [0.84, 0.11, 0.035, 0.015], attack: 0.09, sustain: 0.64, tail: 0.22 },
  clarinet: { partials: [0.72, 0.035, 0.17, 0.02, 0.055], attack: 0.075, sustain: 0.62, tail: 0.23 },
  cello: { partials: [0.50, 0.28, 0.12, 0.035, 0.025], attack: 0.17, sustain: 0.66, tail: 0.32 },
  harp: { partials: [0.79, 0.06, 0.085, 0.015, 0.02], attack: 0.026, sustain: 0.29, tail: 0.52 },
  guitar: { partials: [0.58, 0.25, 0.07, 0.045, 0.025], attack: 0.013, sustain: 0.16, tail: 0.25 },
  marimba: { partials: [0.78, 0.035, 0, 0.14, 0, 0, 0, 0, 0.02], attack: 0.015, sustain: 0.09, tail: 0.17 },
}

export class SoundEngine {
  async unlock(source) {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext
      if (!AudioContext) throw new Error('当前浏览器不支持 Web Audio API。')
      this.context = new AudioContext()
      this.musicOut = this.context.createGain()
      this.musicOut.gain.value = 0
      this.analyser = this.context.createAnalyser()
      this.analyser.fftSize = 512
      this.musicOut.connect(this.analyser)
      this.analyser.connect(this.context.destination)
      this.toneOut = this.context.createGain()
      this.toneOut.gain.value = 0
      this.toneOut.connect(this.context.destination)
      this.waves = Object.fromEntries(Object.entries(spectra).map(([key, instrument]) => [
        key,
        this.context.createPeriodicWave(
          new Float32Array(instrument.partials.length + 1),
          new Float32Array([0, ...instrument.partials]),
          { disableNormalization: true },
        ),
      ]))
    }
    if (this.context.state !== 'running') await this.context.resume()
    if (source === 'music' && this.context.decodeAudioData) {
      this.sampleLoad ??= decodeSamples(this.context).then(banks => { this.sampleBuffers = banks })
      await this.sampleLoad
    }
  }

  ramp(param, target, seconds) {
    const now = this.context.currentTime
    if (typeof param.cancelAndHoldAtTime === 'function') {
      param.cancelAndHoldAtTime(now)
    } else {
      const previous = this.ramps?.get(param)
      let current = param.value
      if (previous) {
        const progress = Math.min(1, (now - previous.started) / previous.seconds)
        current = previous.from + (previous.to - previous.from) * progress
      }
      param.cancelScheduledValues(now)
      param.setValueAtTime(current, now)
      this.ramps ??= new WeakMap()
      this.ramps.set(param, { from: current, to: target, started: now, seconds })
    }
    param.linearRampToValueAtTime(target, now + seconds)
  }

  configureMusic(config, muted) {
    const melodyChanged = this.musicConfig?.melody !== config.melody
    this.musicConfig = config
    if (this.musicOut) this.ramp(this.musicOut.gain, muted ? 0 : MUSIC_LIMIT * config.volume / 100, FADE_IN)
    if (melodyChanged) {
      const wasPlaying = Boolean(this.musicRun)
      this.pauseMusic()
      this.musicStep = 0
      if (wasPlaying) this.startMusicRun()
    }
  }

  playMusic(config, muted, restart = false) {
    if (restart) {
      this.pauseMusic()
      this.musicStep = 0
    }
    this.configureMusic(config, muted)
    if (!this.musicRun) this.startMusicRun()
  }

  startMusicRun() {
    const bus = this.context.createGain()
    bus.gain.value = 0
    bus.connect(this.musicOut)
    this.ramp(bus.gain, 1, FADE_IN)
    const run = { bus, step: this.musicStep ?? 0, next: this.context.currentTime + 0.025 }
    this.musicRun = run
    const schedule = () => {
      const now = this.context.currentTime
      const current = this.musicConfig
      const beat = 60 / current.bpm
      const selected = instrumentList(current.instrument)
      if (run.next < now - 0.05) run.next = now + 0.025
      while (run.next < now + LOOKAHEAD) {
        const { beats, notes } = melodyStep(current.melody, current.interval, run.step)
        for (const { midi, duration, velocity } of notes) {
          for (const instrument of selected) {
            this.note(run.bus, instrument, midi, run.next, duration * beat, velocity / selected.length)
          }
        }
        run.step += 1
        run.next += beat * beats
      }
    }
    schedule()
    run.timer = window.setInterval(schedule, 32)
  }

  note(bus, instrument, midi, time, duration, velocity) {
    const context = this.context
    const samples = this.sampleBuffers?.[instrument]
    const shape = samples ? sampleVoices[instrument] : spectra[instrument]
    const envelope = context.createGain()
    const end = time + duration + shape.tail
    const attack = Math.min(shape.attack, duration * 0.65)
    let voice

    if (samples) {
      while (midi < shape.lowestMidi) midi += 12
      const sample = samples.reduce((nearest, candidate) =>
        Math.abs(candidate.midi - midi) < Math.abs(nearest.midi - midi) ? candidate : nearest,
      )
      voice = context.createBufferSource()
      voice.buffer = sample.buffer
      voice.playbackRate.value = 2 ** ((midi - sample.midi) / 12)
    } else {
      voice = context.createOscillator()
      voice.setPeriodicWave(this.waves[instrument])
      voice.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    }

    envelope.gain.setValueAtTime(0, time)
    envelope.gain.linearRampToValueAtTime(velocity, time + attack)
    envelope.gain.linearRampToValueAtTime(velocity * (shape.sustain ?? 1), time + duration)
    envelope.gain.linearRampToValueAtTime(0, end)
    voice.connect(envelope)
    envelope.connect(bus)
    voice.onended = () => {
      voice.disconnect()
      envelope.disconnect()
    }
    voice.start(time)
    voice.stop(end + 0.015)
  }

  pauseMusic() {
    if (!this.musicRun) return
    const { bus, timer, step } = this.musicRun
    window.clearInterval(timer)
    this.musicStep = step
    this.musicRun = null
    this.ramp(bus.gain, 0, FADE_OUT)
    window.setTimeout(() => bus.disconnect(), 140)
  }

  configureTone(config, muted) {
    if (!this.toneOut) return
    this.ramp(this.toneOut.gain, muted ? 0 : TONE_LIMIT * config.volume / 100, FADE_IN)
    if (this.toneRun) this.ramp(this.toneRun.oscillator.frequency, config.frequency, 0.075)
  }

  playTone(config, muted) {
    if (!this.toneRun) {
      const oscillator = this.context.createOscillator()
      const bus = this.context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = config.frequency
      bus.gain.value = 0
      oscillator.connect(bus)
      bus.connect(this.toneOut)
      this.toneRun = { oscillator, bus }
      oscillator.start()
      this.ramp(bus.gain, 1, FADE_IN)
    }
    this.configureTone(config, muted)
  }

  pauseTone() {
    if (!this.toneRun) return
    const { oscillator, bus } = this.toneRun
    this.toneRun = null
    this.ramp(bus.gain, 0, FADE_OUT)
    oscillator.onended = () => {
      oscillator.disconnect()
      bus.disconnect()
    }
    oscillator.stop(this.context.currentTime + FADE_OUT + 0.02)
  }

  stop() {
    this.pauseMusic()
    this.pauseTone()
    this.musicStep = 0
  }

  close() {
    this.stop()
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {})
  }
}
