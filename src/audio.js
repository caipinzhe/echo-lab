import { lowestLeadNote, melodyStep } from './melodies.js'
import { instrumentList, instrumentVolume } from './model.js'
import { decodeSamples, recordingUrl, sampleVoices } from './samples.js'

// Digital gain ceilings. Physical volume depends on the listening device.
const MUSIC_LIMIT = 0.095
const TONE_LIMIT = 0.016
const FADE_IN = 0.22
const FADE_OUT = 0.085
const MIX_FADE = 0.08
const LOOKAHEAD = 0.085
const SCHEDULE_LEAD = 0.012
const NOTE_OVERLAP = { lead: 0.024, bass: 0.014 }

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
  async unlock(source, config) {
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
    if (source === 'music' && config?.mode === 'recording') {
      await this.loadRecording(config.recording)
    } else if (source === 'music' && this.context.decodeAudioData) {
      this.sampleLoad ??= decodeSamples(this.context).then(banks => { this.sampleBuffers = banks })
      await this.sampleLoad
    }
  }

  async loadRecording(key) {
    this.recordingBuffers ??= new Map()
    if (this.recordingBuffers.has(key)) return
    const response = await fetch(recordingUrl(key))
    if (!response.ok) throw new Error('无法载入小提琴实录。')
    const buffer = await this.context.decodeAudioData(await response.arrayBuffer())
    this.recordingBuffers.set(key, buffer)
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
    const previous = this.musicConfig
    const melodyChanged = previous?.melody !== config.melody
    if (melodyChanged || previous?.interval !== config.interval) {
      this.lowestLead = lowestLeadNote(config.melody, config.interval)
    }
    this.musicConfig = config
    const gain = muted ? 0 : MUSIC_LIMIT * config.volume / 100
    if (this.musicOut && gain !== this.musicGain) {
      this.ramp(this.musicOut.gain, gain, FADE_IN)
      this.musicGain = gain
    }
    const sourceChanged = previous?.mode !== config.mode ||
      (config.mode === 'recording' && previous?.recording !== config.recording)
    if (sourceChanged) {
      this.pauseMusic()
      this.musicStep = 0
      this.recordingOffset = 0
    } else if (melodyChanged) {
      const wasPlaying = Boolean(this.musicRun)
      this.pauseMusic()
      this.musicStep = 0
      if (wasPlaying) this.startMusicRun()
    } else if (this.musicRun) {
      const run = this.musicRun
      if (previous.bpm !== config.bpm) {
        const anchor = Math.max(this.context.currentTime, run.lastOnset)
        const remaining = (run.next - anchor) * previous.bpm / config.bpm
        run.next = anchor + Math.max(SCHEDULE_LEAD, remaining)
      }
      if (previous.instrument !== config.instrument || previous.instrumentVolumes !== config.instrumentVolumes) {
        this.configureLayers(run, config)
      }
    }
  }

  configureLayers(run, config, initial = false) {
    const selected = instrumentList(config.instrument)
    for (const instrument of new Set([...run.layers.keys(), ...selected])) {
      const target = selected.includes(instrument) ? instrumentVolume(config, instrument) / 100 / selected.length : 0
      let layer = run.layers.get(instrument)
      if (!layer) {
        const node = this.context.createGain()
        node.gain.value = initial ? target : 0
        node.connect(run.bus)
        layer = { node, target: node.gain.value }
        run.layers.set(instrument, layer)
      }
      if (target !== layer.target) {
        this.ramp(layer.node.gain, target, MIX_FADE)
        layer.target = target
      }
    }
  }

  playMusic(config, muted, restart = false, onEnded) {
    if (restart) {
      this.pauseMusic()
      this.musicStep = 0
      this.recordingOffset = 0
    }
    this.configureMusic(config, muted)
    if (config.mode === 'recording') {
      if (!this.recordingRun) this.startRecording(config.recording, onEnded)
    } else if (!this.musicRun) {
      this.startMusicRun()
    }
  }

  startRecording(key, onEnded) {
    const buffer = this.recordingBuffers.get(key)
    const source = this.context.createBufferSource()
    const bus = this.context.createGain()
    const start = this.context.currentTime
    const offset = (this.recordingOffset ?? 0) < buffer.duration - 0.02 ? this.recordingOffset ?? 0 : 0
    source.buffer = buffer
    source.connect(bus)
    bus.gain.value = 0
    bus.connect(this.musicOut)
    const run = { source, bus, start, offset }
    this.recordingRun = run
    source.onended = () => {
      source.disconnect()
      bus.disconnect()
      if (this.recordingRun === run) {
        this.recordingRun = null
        this.recordingOffset = 0
        onEnded?.()
      }
    }
    this.ramp(bus.gain, 1, FADE_IN)
    source.start(start, offset)
  }

  pauseRecording() {
    if (!this.recordingRun) return
    const { source, bus, start, offset } = this.recordingRun
    this.recordingRun = null
    const now = this.context.currentTime
    this.recordingOffset = offset + Math.max(0, now - start)
    this.ramp(bus.gain, 0, FADE_OUT)
    source.stop(now + FADE_OUT + 0.008)
  }

  startMusicRun() {
    const bus = this.context.createGain()
    bus.gain.value = 0
    bus.connect(this.musicOut)
    this.ramp(bus.gain, 1, FADE_IN)
    const run = {
      bus,
      step: this.musicStep ?? 0,
      next: this.context.currentTime + 0.025,
      lastOnset: -Infinity,
      voices: new Map(),
      layers: new Map(),
    }
    this.musicRun = run
    this.configureLayers(run, this.musicConfig, true)
    const schedule = () => {
      const now = this.context.currentTime
      const current = this.musicConfig
      const beat = 60 / current.bpm
      const selected = instrumentList(current.instrument)
      // Recover from a delayed timer without playing missed onsets in a burst.
      run.next = Math.max(run.next, now + SCHEDULE_LEAD)
      while (run.next < now + LOOKAHEAD) {
        const { beats, notes } = melodyStep(current.melody, current.interval, run.step)
        for (const part of ['lead', 'bass']) {
          const chord = notes.filter(note => note.part === part)
          if (!chord.length) continue
          for (const instrument of selected) {
            const key = instrument + ':' + part
            const overlap = NOTE_OVERLAP[part]
            const isSampled = this.sampleBuffers?.[instrument]
            // Shift the whole part together so octave changes never flatten the original contour.
            const register = isSampled && this.lowestLead < sampleVoices[instrument].lowestMidi ? 12 : 0
            for (const voice of run.voices.get(key) ?? []) this.releaseVoice(voice, run.next, overlap)
            const layer = run.layers.get(instrument).node
            run.voices.set(key, chord.map(note => this.note(layer, instrument, note, run.next, beat, register)))
          }
        }
        run.lastOnset = run.next
        run.step += 1
        run.next += beat * beats
      }
    }
    schedule()
    run.timer = window.setInterval(schedule, 22)
  }

  note(bus, instrument, note, time, beat, register) {
    const context = this.context
    const samples = this.sampleBuffers?.[instrument]
    const shape = samples ? sampleVoices[instrument] : spectra[instrument]
    const midi = note.midi + register
    const span = note.span * beat
    const legato = samples && instrument === 'violin' && note.part === 'lead'
    const duration = Math.min(span, note.duration * beat * (legato ? 1.16 : 1))
    const attack = Math.min(shape.attack, duration * 0.65)
    const end = time + Math.min(duration + shape.tail, span + NOTE_OVERLAP[note.part])
    const velocity = note.velocity
    const envelope = context.createGain()
    let source

    if (samples) {
      const sample = samples.reduce((nearest, candidate) =>
        Math.abs(candidate.midi - midi) < Math.abs(nearest.midi - midi) ? candidate : nearest,
      )
      source = context.createBufferSource()
      source.buffer = sample.buffer
      source.playbackRate.value = 2 ** ((midi - sample.midi) / 12)
    } else {
      source = context.createOscillator()
      source.setPeriodicWave(this.waves[instrument])
      source.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    }

    const gain = envelope.gain
    const points = [
      [time, 0],
      [time + attack, velocity],
      [time + duration, velocity * (shape.sustain ?? 1)],
      [end, 0],
    ]
    gain.setValueAtTime(0, time)
    for (const [at, level] of points.slice(1)) gain.linearRampToValueAtTime(level, at)
    source.connect(envelope)
    envelope.connect(bus)
    const voice = { source, gain, points, end, ended: false }
    source.onended = () => {
      voice.ended = true
      source.disconnect()
      envelope.disconnect()
    }
    source.start(time)
    source.stop(end + 0.008)
    return voice
  }

  releaseVoice(voice, time, overlap) {
    const end = time + overlap
    if (voice.ended || voice.end <= end) return
    const { gain, points, source } = voice
    if (typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(time)
    } else {
      const index = points.findIndex(([at]) => at > time)
      const [before, initial] = points[index - 1]
      const [after, target] = points[index]
      const level = initial + (target - initial) * (time - before) / (after - before)
      gain.cancelScheduledValues(time)
      gain.linearRampToValueAtTime(level, time)
    }
    gain.linearRampToValueAtTime(0, end)
    source.stop(end + 0.008)
    voice.end = end
  }

  pauseMusic() {
    this.pauseRecording()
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
    this.recordingOffset = 0
  }

  close() {
    this.stop()
    if (this.context && this.context.state !== 'closed') void this.context.close().catch(() => {})
  }
}
