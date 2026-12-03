import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity, AudioLines, ChevronRight, ClipboardList, Download, Drum, FlaskConical, Guitar,
  History, Info, KeyboardMusic, Music, Music2, Music4, Pause, Play, Radio,
  ShieldCheck, SlidersHorizontal, Square, Volume2, VolumeX, Wind, X,
} from 'lucide-react'
import { SoundEngine } from './audio'
import { melodies } from './melodies'
import { defaultRecording, recordingForMelody, recordingLength, recordingOptions, recordings } from './recordings'
import {
  defaultMusic, defaultTone, displayScore, factorOptions, factorValue, harmonies,
  formatFactor, formatInstrumentVolumes, hasMusicVolume, instruments, instrumentList, instrumentVolume,
  listeningContexts, loadRecords, melodyLabels, melodyOptions, metrics, patientFactorName, patientFactors,
  recordedMelodyFactors, recordsToCsv, resolveMusic, sameFactor, soundChoices, storageKey, suggestedValue,
  timbreVersion, toggleInstrument, withInstrumentVolume,
} from './model'
import './styles.css'

const instrumentIcons = {
  piano: KeyboardMusic, violin: Music2, flute: Wind, clarinet: AudioLines,
  cello: Music4, harp: Music, guitar: Guitar, xylophone: Drum,
}
const navItems = [
  { id: 'studio', label: '挑一段声音', icon: SlidersHorizontal },
  { id: 'experiment', label: '对比两段', icon: FlaskConical },
  { id: 'records', label: '我的试听记录', icon: ClipboardList },
]
const stopped = { music: false, tone: false }
const previewDuration = 12000
const minimumTempo = 40
const maximumTempo = 108
const unmuted = { music: false, tone: false }
const number = new Intl.NumberFormat('zh-CN')
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'medium' })

function Range({ label, value, onChange, min = 0, max = 100, step = 1, unit = '%', disabled, compact = false, words }) {
  const id = useId()
  const display = words ? words.value : number.format(value) + (unit === '%' ? '%' : ' ' + unit)
  const ends = words?.ends ?? [number.format(min) + (unit === '%' ? '%' : ''), number.format(max) + (unit === '%' ? '%' : ' ' + unit)]
  return (
    <div className="range-control">
      <div className="range-top"><label htmlFor={id}>{label}</label><output htmlFor={id}>{display}</output></div>
      <input
        id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={event => onChange(Number(event.target.value))} disabled={disabled}
        aria-valuetext={display}
        style={{ '--fill': ((value - min) / (max - min)) * 100 + '%' }}
      />
      {!compact && <span className="range-ends" aria-hidden="true"><span>{ends[0]}</span><span>{ends[1]}</span></span>}
    </div>
  )
}

function Options({ label, options, value, onChange, disabled, icons, multiple = false }) {
  const selected = multiple ? instrumentList(value) : [value]
  return (
    <fieldset className="option-control" disabled={disabled}>
      <legend>{label}</legend>
      <div className={icons ? 'instrument-options' : 'segmented'}>
        {Object.entries(options).map(([key, text]) => {
          const Icon = icons?.[key]
          const pressed = selected.includes(key)
          return (
            <button key={key} type="button" aria-pressed={pressed}
              disabled={multiple && pressed && selected.length === 1}
              onClick={() => onChange(multiple ? toggleInstrument(value, key) : key)}>
              {Icon && <Icon size={17} />} {text}
            </button>
          )
        })}
      </div>
      {multiple && <p className="interval-caption">可以选多种乐器一起演奏。</p>}
    </fieldset>
  )
}

function Waveform({ engine, audible }) {
  const canvas = useRef(null)
  useEffect(() => {
    const element = canvas.current
    const ctx = element.getContext('2d')
    const samples = new Float32Array(512)
    let frame
    function draw() {
      const { width, height } = element.getBoundingClientRect()
      const scale = Math.min(devicePixelRatio || 1, 2)
      const pixelWidth = Math.round(width * scale)
      const pixelHeight = Math.round(height * scale)
      if (element.width !== pixelWidth || element.height !== pixelHeight) {
        element.width = pixelWidth
        element.height = pixelHeight
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, width, height)
      const analyser = engine.analyser
      if (audible && analyser) analyser.getFloatTimeDomainData(samples)
      const bars = Math.max(24, Math.floor(width / 5.6))
      const gap = width / bars
      const gradient = ctx.createLinearGradient(0, 0, width, 0)
      gradient.addColorStop(0, '#479d85')
      gradient.addColorStop(0.45, '#9ff2b9')
      gradient.addColorStop(1, '#59ad96')
      ctx.fillStyle = gradient
      for (let bar = 0; bar < bars; bar += 1) {
        const progress = bar / bars
        let strength = 0.12
        if (audible && analyser) {
          const offset = Math.floor(progress * samples.length)
          strength = Math.min(0.97, 0.05 + Math.abs(samples[offset]) * 38)
        } else {
          const contour = Math.sin(Math.PI * progress) ** 0.5
          const peaks = 0.26 + 0.62 * Math.sin(progress * Math.PI * 5.5) ** 2
          strength = contour * peaks * (0.64 + 0.36 * Math.abs(Math.sin(bar * 2.43)))
        }
        const size = 2.5 + strength * (height - 6)
        ctx.beginPath()
        ctx.roundRect((bar + 0.5) * gap - 1.1, (height - size) / 2, 2.2, size, 1.1)
        ctx.fill()
      }
      if (audible) frame = requestAnimationFrame(draw)
    }
    const observer = new ResizeObserver(drawOnce)
    function drawOnce() {
      cancelAnimationFrame(frame)
      draw()
    }
    observer.observe(element)
    draw()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [engine, audible])
  return <canvas ref={canvas} className="waveform" aria-hidden="true" />
}

function SinePreview({ frequency, audible }) {
  const canvas = useRef(null)
  useEffect(() => {
    const element = canvas.current
    const ctx = element.getContext('2d')
    function draw() {
      const { width, height } = element.getBoundingClientRect()
      const scale = Math.min(devicePixelRatio || 1, 2)
      element.width = Math.round(width * scale)
      element.height = Math.round(height * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.lineWidth = 1.6
      ctx.strokeStyle = audible ? '#08725f' : '#479382'
      ctx.beginPath()
      const cycles = 2 + frequency / 1600
      for (let x = 0; x <= width; x += 1) {
        const y = height / 2 - Math.sin(x / width * cycles * Math.PI * 2) * height * 0.30
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    const observer = new ResizeObserver(draw)
    observer.observe(element)
    draw()
    return () => observer.disconnect()
  }, [frequency, audible])
  return <canvas ref={canvas} className="sine-preview" aria-hidden="true" />
}

function Transport({ source, playing, muted, togglePlay, toggleMute, disabled, pending, startLabel }) {
  const MusicOrTone = source === 'music' ? '音乐' : '模拟音'
  const MainIcon = pending ? Square : playing ? Pause : Play
  const VolumeIcon = muted ? VolumeX : Volume2
  return (
    <div className="transport">
      <button className={'button play-button' + (source === 'tone' ? ' outline' : ' primary')} onClick={togglePlay} disabled={disabled}>
        <MainIcon size={17} fill="currentColor" />{pending ? '取消载入' : playing ? '暂停' + MusicOrTone : startLabel ?? '播放' + MusicOrTone}
      </button>
      <button className="button mute-button" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? '取消' + MusicOrTone + '静音' : MusicOrTone + '静音'} title={muted ? '取消静音' : '静音'}>
        <VolumeIcon size={19} />
      </button>
    </div>
  )
}

function tempoLabel(bpm) {
  if (bpm <= 52) return '很慢'
  if (bpm < 68) return '偏慢'
  if (bpm >= 86) return '很快'
  if (bpm > 68) return '偏快'
  return '中等'
}

function TempoButtons({ label, slower, faster, disabled, selection, children }) {
  return (
    <fieldset className="option-control tempo-control" disabled={disabled}>
      <legend>{label}</legend>
      <div className="tempo-buttons">
        <button className="button outline small" type="button" onClick={slower} disabled={!slower} aria-pressed={selection && selection === 'slower'}>慢一点</button>
        <button className="button outline small" type="button" onClick={faster} disabled={!faster} aria-pressed={selection && selection === 'faster'}>快一点</button>
      </div>
      {children}
    </fieldset>
  )
}

function MusicCard({ config, update, updateVolume, locked, playing, muted, transport, engine, awaitingTrial, pending, opened }) {
  const melody = melodies[config.melody]
  const recording = config.mode === 'recording' ? recordings[config.recording] : null
  const selected = instrumentList(config.instrument)
  const audible = playing && !muted && hasMusicVolume(config)
  return (
    <article className="panel music-panel" aria-labelledby="music-title">
      <header className="panel-header">
        <div className="panel-icon"><Music2 size={22} /></div>
        <div><h2 id="music-title">挑一段声音</h2>{!opened && <p>先听一小段，再选喜欢的乐器、旋律和速度。</p>}</div>
      </header>
      <Transport source="music" playing={playing} muted={muted} disabled={awaitingTrial} pending={pending}
        startLabel={opened ? undefined : '听一小段'} {...transport} />
      <div className="music-monitor">
        <div className="monitor-top">
          <span><Activity size={14} /> {melodyLabels[config.melody]}</span>
          <span className={audible ? 'monitor-state active' : 'monitor-state'}><i />{pending ? '正在准备' : audible ? '播放中' : playing || muted ? '已静音' : '待播放'}</span>
        </div>
        <Waveform engine={engine} audible={audible} />
      </div>
      {opened && (
        <>
          <div className="panel-rule" />
          <div className="music-ranges">
            <Range label="声音大小" value={config.volume} onChange={value => update('volume', value)} disabled={locked} />
            {!recording && <TempoButtons label="听起来有多快"
              slower={config.bpm > minimumTempo ? () => update('bpm', Math.max(minimumTempo, config.bpm - 6)) : undefined}
              faster={config.bpm < maximumTempo ? () => update('bpm', Math.min(maximumTempo, config.bpm + 6)) : undefined}
              disabled={locked}>
              <p className="interval-caption" aria-live="polite">现在的速度：{tempoLabel(config.bpm)}</p>
            </TempoButtons>}
          </div>
          <div className="music-options">
            <Options label="换乐器" options={instruments} icons={instrumentIcons} multiple value={config.instrument}
              onChange={value => update('instrument', value)} disabled={locked || !melody} />
            <div className="music-harmony">
              <div>
                <Select label="换一段旋律" options={melodyLabels} value={config.melody}
                  onChange={value => update('melody', value, true)} disabled={locked} />
                {recording ? (
                  <>
                    <p className="recording-caption">这段是 {recordingLength} 秒的演奏录音，保留原来的速度和伴奏。</p>
                    <p className="recording-caption">{recording.performer} · <a href={recording.source} target="_blank" rel="noreferrer">录音来源</a> · <a href={recording.licenseUrl} target="_blank" rel="noreferrer">{recording.license}</a></p>
                  </>
                ) : !locked && recordingForMelody[config.melody] && (
                  <p className="interval-caption">只选小提琴，就能听这首曲子的演奏录音。</p>
                )}
              </div>
              {!recording && (
                <div>
                  <Options label="换一种和声" options={harmonies} value={config.interval}
                    onChange={value => update('interval', value, true)} disabled={locked} />
                  <p className="interval-caption">几种音一起响，听起来会不一样。点一下就能试听。</p>
                </div>
              )}
            </div>
          </div>
          {!recording && (
            <>
              <fieldset className="option-control track-mixer" disabled={locked}>
                <legend>单独调一件乐器的声音大小</legend>
                <div className="instrument-faders">
                  {selected.map(instrument => (
                    <Range key={instrument} label={instruments[instrument] + '音量'}
                      value={instrumentVolume(config, instrument)} onChange={volume => updateVolume(instrument, volume)} compact />
                  ))}
                </div>
              </fieldset>
              <details className="settings-details">
                <summary>速度设置详情</summary>
                <Range label="每分钟的拍数" value={config.bpm} onChange={value => update('bpm', value)}
                  min={minimumTempo} max={maximumTempo} unit="BPM" disabled={locked} compact />
                <p className="interval-caption">BPM 就是每分钟有几拍。数字越大，旋律走得越快。</p>
              </details>
            </>
          )}
        </>
      )}
    </article>
  )
}

function ToneCard({ config, update, locked, playing, muted, transport, trialToneOff }) {
  const audible = playing && !muted && config.volume > 0
  return (
    <article className="panel tone-panel" aria-labelledby="tone-title">
      <header className="panel-header">
        <div className="panel-icon"><Radio size={22} /></div>
        <div><h2 id="tone-title">模拟耳鸣的声音</h2><p>可以单独听这个持续的高音，也可以和音乐一起听。</p></div>
      </header>
      <div className="tone-monitor">
        <div className="tone-monitor-top">
          <span>持续的高音</span>
          <span className={audible ? 'tone-status active' : 'tone-status'}>{audible ? '播放中' : playing || muted ? '已静音' : '已关闭'}</span>
        </div>
        <SinePreview frequency={config.frequency} audible={audible} />
      </div>
      <Transport source="tone" playing={playing} muted={muted} disabled={trialToneOff} {...transport} />
      <div className="panel-rule" />
      <div className="tone-ranges">
        <Range label="声音有多尖" value={config.frequency} onChange={value => update('frequency', value)} min={2000} max={10000} step={100} unit="Hz" disabled={locked} words={{ value: config.frequency < 4650 ? '偏低' : config.frequency > 7350 ? '偏高' : '中等', ends: ['低一些', '尖一些'] }} />
        <Range label="模拟音的声音大小" value={config.volume} onChange={value => update('volume', value)} disabled={locked} />
      </div>
      <details className="settings-details"><summary>模拟音设置详情</summary><p className="interval-caption">当前是 {number.format(config.frequency)} 赫兹（Hz）。数字越大，声音越尖。</p></details>
      <div className="tone-note"><Info size={16} /><span>{trialToneOff ? '这次试听的两段都关着模拟音。' : '开启前，请先把设备的音量调低。'}</span></div>
    </article>
  )
}

function Select({ label, options, value, onChange, disabled, placeholder }) {
  return <label className="select-control">
    <span>{label}</span>
    <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
      {placeholder && <option value="">{placeholder}</option>}
      {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>
}

function describeValue(factor, value) {
  if (factor === 'interval') return harmonies[value]
  if (factor === 'bpm') return tempoLabel(value)
  return formatFactor(factor, value)
}

function ScoreCard({ name, trial, factor, volumeInstrument, baseline, active, playing, listen, score, pending }) {
  const ready = Boolean(trial.listenedAt)
  const value = factorValue(trial.music, factor, volumeInstrument)
  const description = factor === 'bpm' && name === 'B'
    ? (value < baseline ? '比第一段慢一点' : '比第一段快一点')
    : describeValue(factor, value)
  return (
    <article className={active ? 'score-card selected' : 'score-card'} aria-label={soundChoices[name]}>
      <header className="score-header">
        <div className="score-identity"><div><h3>{soundChoices[name]}</h3><p>{description}</p></div></div>
        <button className="button outline small" onClick={listen} disabled={pending}>
          <Play size={15} fill="currentColor" />{playing ? '重听' : '听'}{soundChoices[name]}
        </button>
      </header>
      <div className="scores">
        {metrics.map(({ key, label, low, high, extras }) => (
          <fieldset key={key} className="rating" disabled={!ready}>
            <legend>{label}</legend>
            <div className="rating-values">
              {Array.from({ length: 10 }, (_, i) => i + 1).map(value => (
                <label key={value}>
                  <input type="radio" name={name + '-' + key} value={value} checked={trial.scores[key] === value} onChange={() => score(key, value)} />
                  <span>{value}</span>
                </label>
              ))}
            </div>
            <div className="rating-ends"><span>{low}</span><span>{high}</span></div>
            {extras && <div className="rating-extras">
              {Object.entries(extras).map(([value, text]) => (
                <label key={value}>
                  <input type="radio" name={name + '-' + key} value={value} checked={trial.scores[key] === value} onChange={() => score(key, value)} />
                  <span>{text}</span>
                </label>
              ))}
            </div>}
          </fieldset>
        ))}
      </div>
    </article>
  )
}

function Experiment({ music, toneEnabled, session, onStart, onCancel, onListen, onScore, onPreference, onSave, playing, busy }) {
  const [requestedFactor, setFactor] = useState('instrument')
  const recorded = music.mode === 'recording'
  const availableFactors = recorded ? recordedMelodyFactors : patientFactors
  const factor = Object.hasOwn(availableFactors, requestedFactor) ? requestedFactor : Object.keys(availableFactors)[0]
  const [choice, setChoice] = useState(null)
  const [selectedInstrument, setSelectedInstrument] = useState(null)
  const selected = instrumentList(music.instrument)
  const comparingVolume = factor === 'instrumentVolume'
  const volumeInstrument = comparingVolume
    ? (selected.includes(selectedInstrument) ? selectedInstrument : selected[0])
    : undefined
  const baseline = factorValue(music, factor, volumeInstrument)
  const options = factor === 'melody' ? Object.fromEntries(Object.entries(melodyOptions).filter(([key]) =>
    recorded ? Boolean(recordingForMelody[key]) : Object.hasOwn(melodies, key),
  )) : factor === 'interval' ? harmonies : factorOptions[factor]
  const chosen = choice?.factor === factor && choice.instrument === volumeInstrument ? choice.value : null
  const candidate = (factor === 'melody' && !Object.hasOwn(options, chosen) ? null : chosen)
    ?? suggestedValue(factor, baseline, options)
  const chooseValue = value => setChoice({ factor, instrument: volumeInstrument, value })
  const setupClass = comparingVolume ? 'setup volume-setup' : factor === 'instrument' ? 'setup instrument-setup' : 'setup'
  const unchanged = sameFactor(factor, baseline, candidate)
  const listenedToBoth = session && ['A', 'B'].every(name => session[name].listenedAt)
  const canSave = listenedToBoth && ['A', 'B'].every(name => metrics.every(({ key }) => session[name].scores[key] !== undefined))
  const changed = session ? patientFactorName(session.factor, session.volumeInstrument) : patientFactorName(factor, volumeInstrument)
  const simulatedTone = (session?.tone.enabled ?? toneEnabled) ? '两段都会听到同样的模拟耳鸣声。' : '两段都关着模拟耳鸣声。'
  return (
    <section className="panel experiment-panel" id="experiment" aria-labelledby="experiment-title">
      <header className="experiment-header panel-header">
        <div className="panel-icon"><FlaskConical size={22} /></div>
        <div><h2 id="experiment-title">听听这两段有什么不同</h2><p>一次只换一样。听完两段，再说说你的感受。</p></div>
      </header>
      {!session ? (
        <>
          <div className={setupClass}>
            <Select label="这轮想换什么？" options={availableFactors} value={factor} onChange={value => { setFactor(value); setChoice(null) }} />
            {comparingVolume && (
              <Select label="想调哪件乐器？" options={Object.fromEntries(selected.map(key => [key, instruments[key]]))}
                value={volumeInstrument} onChange={key => { setSelectedInstrument(key); setChoice(null) }} />
            )}
            <div className="baseline-readout"><span>第一段（现在的声音）</span><strong>{describeValue(factor, baseline)}</strong></div>
            {(comparingVolume || factor === 'volume') ? (
              <Range label="第二段的声音大小" value={candidate} onChange={chooseValue} />
            ) : factor === 'bpm' ? (
              <TempoButtons label="第二段的速度"
                slower={baseline > minimumTempo ? () => chooseValue(Math.max(minimumTempo, baseline - 12)) : undefined}
                faster={baseline < maximumTempo ? () => chooseValue(Math.min(maximumTempo, baseline + 12)) : undefined}
                selection={candidate < baseline ? 'slower' : candidate > baseline ? 'faster' : undefined} />
            ) : factor === 'instrument' ? (
              <Options label="第二段用什么乐器？" options={instruments} icons={instrumentIcons} multiple value={candidate} onChange={chooseValue} />
            ) : (
              <Select label={factor === 'interval' ? '第二段用哪种和声？' : '第二段用哪段旋律？'} options={options} value={candidate} onChange={chooseValue} />
            )}
          </div>
          <div className="experiment-footer">
            <p><Info size={16} />{unchanged ? `请为第二段换一下${changed}。` : `这轮只换${changed}。${simulatedTone}`}</p>
            <button className="button primary" onClick={() => onStart(factor, candidate, volumeInstrument)} disabled={unchanged}><Play size={17} />准备好，开始对比</button>
          </div>
        </>
      ) : (
        <>
          <div className="trial-info"><Info size={16} /><p>这轮只换了<strong>{changed}</strong>。{simulatedTone}</p></div>
          <div className="trial-grid">
            {['A', 'B'].map(name => <ScoreCard key={name} name={name} trial={session[name]} factor={session.factor} volumeInstrument={session.volumeInstrument}
              baseline={factorValue(session.A.music, session.factor, session.volumeInstrument)} active={session.active === name}
              playing={playing && session.active === name} pending={busy} listen={() => onListen(name)} score={(key, value) => onScore(name, key, value)} />)}
          </div>
          {listenedToBoth && <div className="preferences">
            <Select label="我选了哪段" options={soundChoices} placeholder="可以不填" value={session.preference.sound}
              onChange={value => onPreference('sound', value)} />
            <Select label="我想在什么时候用" options={listeningContexts} placeholder="可以不填" value={session.preference.context}
              onChange={value => onPreference('context', value)} />
          </div>}
          <div className="experiment-footer">
            <p>{canSave ? '你可以保存这次试听了。' : '请分别听两段声音，并回答每段下面的三个问题。'}</p>
            <div className="footer-actions">
              <button className="button outline" onClick={onCancel}>退出对比</button>
              <button className="button primary" onClick={onSave} disabled={!canSave || busy}>保存试听感受</button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

function Records({ records, download }) {
  const [selection, setSelection] = useState('')
  const current = records.find(record => record.id === selection) ?? records[0]
  const options = Object.fromEntries(records.map(record => [
    record.id, `${date.format(new Date(record.savedAt))} · 换了${patientFactorName(record.factor, record.volumeInstrument)}`,
  ]))
  return (
    <section id="records" className="panel records-panel" aria-labelledby="records-title">
      <header className="panel-header">
        <div className="panel-icon"><History size={22} /></div>
        <div><h2 id="records-title">我的试听记录</h2><p>{records.length} 次试听对比</p></div>
        <button className="button outline header-action" onClick={download} disabled={!records.length} title="下载 CSV 表格"><Download size={17} />下载表格</button>
      </header>
      {current ? (
        <>
          <div className="records-select">
            <Select label="查看哪次试听？" options={options} value={current.id} onChange={setSelection} />
            <p>{current.tone.enabled ? '两段都开了模拟耳鸣声' : '两段都关着模拟耳鸣声'}</p>
          </div>
          <dl className="preferences saved-preferences">
            <div><dt>我选了哪段</dt><dd>{soundChoices[current.preference?.sound] ?? '未填写'}</dd></div>
            <div><dt>我想在什么时候用</dt><dd>{listeningContexts[current.preference?.context] ?? '未填写'}</dd></div>
          </dl>
          <div className="table-scroll" tabIndex="0" role="region" aria-label="两段声音和你的感受">
            <table>
              <thead><tr><th scope="col">声音</th><th scope="col">试听时间</th><th scope="col">声音大小</th><th scope="col">乐器和声音大小</th><th scope="col">旋律</th><th scope="col">和声</th><th scope="col">速度</th>{metrics.map(({ key, short }) => <th key={key} scope="col">{short}</th>)}</tr></thead>
              <tbody>
                {['A', 'B'].map(name => {
                  const { music, scores, listenedAt } = current[name]
                  const isRecording = music.mode === 'recording'
                  return <tr key={name}>
                    <th scope="row">{soundChoices[name]}</th>
                    <td>{date.format(new Date(listenedAt))}</td>
                    <td className={current.factor === 'volume' ? 'changed' : ''}>{music.volume}%</td>
                    <td className={['instrument', 'instrumentVolume'].includes(current.factor) ? 'changed' : ''}>{isRecording ? recordings[music.recording]?.description : formatInstrumentVolumes(music)}</td>
                    <td className={['melody', 'recording'].includes(current.factor) ? 'changed' : ''}>{isRecording ? recordingOptions[music.recording] : formatFactor('melody', music.melody)}</td>
                    <td className={current.factor === 'interval' ? 'changed' : ''}>{isRecording ? '原演奏' : harmonies[music.interval]}</td>
                    <td className={current.factor === 'bpm' ? 'changed' : ''}>{isRecording ? '原演奏' : current.factor === 'bpm' && name === 'B' ? (music.bpm < current.A.music.bpm ? '比第一段慢' : '比第一段快') : tempoLabel(music.bpm)}</td>
                    {metrics.map(({ key }) => <td key={key}>{displayScore(scores[key])}</td>)}
                  </tr>
                })}
                <tr className="difference">
                  <th colSpan="7" scope="row">分数相差多少（第二段减第一段）</th>
                  {metrics.map(({ key }) => {
                    const a = current.A.scores[key]
                    const b = current.B.scores[key]
                    const delta = Number.isFinite(a) && Number.isFinite(b) ? b - a : null
                    return <td key={key}>{delta === null ? '—' : delta > 0 ? '+' + delta : delta}</td>
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      ) : <div className="empty"><ClipboardList size={28} /><p>还没有试听记录</p><span>比较两段声音并保存后，就能在这里看到。</span></div>}
    </section>
  )
}

function App() {
  const [engine] = useState(() => new SoundEngine())
  const [music, setMusic] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const requested = params.get('melody')
    const melody = Object.hasOwn(melodyOptions, requested) ? requested
      : params.get('mode') === 'recording' ? defaultRecording : defaultMusic.melody
    const instrument = params.get('instrument') === 'violin' || !melodies[melody] ? ['violin'] : defaultMusic.instrument
    return { ...defaultMusic, melody, instrument }
  })
  const [tone, setTone] = useState(defaultTone)
  const [playing, setPlaying] = useState(stopped)
  const [muted, setMuted] = useState(unmuted)
  const [pending, setPending] = useState(stopped)
  const [studioOpened, setStudioOpened] = useState(false)
  const [session, setSession] = useState(null)
  const [records, setRecords] = useState(loadRecords)
  const [section, setSection] = useState('studio')
  const [notice, setNotice] = useState(null)
  const request = useRef({ music: 0, tone: 0 })
  const previewTimer = useRef(null)
  const transportState = useRef({ playing, muted, pending })
  const previewMusic = useMemo(() => resolveMusic(music), [music])
  const audioConfig = useRef({ music: previewMusic, tone })
  const currentMusic = session?.active ? session[session.active].music : previewMusic
  const currentTone = session?.tone ?? tone

  function setTransport(key, state, value) {
    transportState.current[key] = { ...transportState.current[key], [state]: value }
    if (key === 'playing') setPlaying(transportState.current[key])
    if (key === 'muted') setMuted(transportState.current[key])
    if (key === 'pending') setPending(transportState.current[key])
  }

  useEffect(() => {
    audioConfig.current = { music: currentMusic, tone: currentTone }
    engine.configureMusic(currentMusic, transportState.current.muted.music)
    engine.configureTone(currentTone, transportState.current.muted.tone)
  }, [engine, currentMusic, currentTone])

  function stopAll() {
    request.current.music += 1
    request.current.tone += 1
    window.clearTimeout(previewTimer.current)
    previewTimer.current = null
    engine.stop()
    transportState.current.playing = stopped
    transportState.current.pending = stopped
    setPlaying(stopped)
    setPending(stopped)
  }

  useEffect(() => {
    window.addEventListener('pagehide', stopAll)
    return () => {
      window.removeEventListener('pagehide', stopAll)
      engine.close()
    }
  }, [engine])

  function updateMusic(key, value, audition = false) {
    let next = previewMusic
    if (music[key] !== value) {
      const nextMusic = { ...music, [key]: value }
      if (key === 'melody' && !melodies[value]) nextMusic.instrument = ['violin']
      setMusic(nextMusic)
      next = resolveMusic(nextMusic)
      audioConfig.current = { ...audioConfig.current, music: next }
    }
    const changedSource = next.mode !== previewMusic.mode || next.recording !== previewMusic.recording
    const waitingForInstrument = key === 'instrument' && next.mode === 'synth' && (
      transportState.current.pending.music || instrumentList(next.instrument).some(instrument => !engine.sampleBuffers.has(instrument))
    )
    if (!audition && !changedSource && !waitingForInstrument) return
    const wasActive = transportState.current.playing.music || transportState.current.pending.music
    const brief = audition || previewTimer.current !== null
    const sequence = ++request.current.music
    window.clearTimeout(previewTimer.current)
    previewTimer.current = null
    engine.pauseMusic()
    setTransport('playing', 'music', false)
    if (wasActive || audition) void playSource('music', sequence, { restart: audition, brief })
  }
  function updateInstrumentVolume(instrument, volume) {
    setMusic(config => withInstrumentVolume(config, instrument, volume))
  }
  function updateTone(key, value) { setTone(config => ({ ...config, [key]: value })) }

  function toggleMute(source) {
    const value = !transportState.current.muted[source]
    setTransport('muted', source, value)
    if (source === 'music') engine.configureMusic(audioConfig.current.music, value)
    else engine.configureTone(audioConfig.current.tone, value)
  }

  function togglePlay(source) {
    const sequence = ++request.current[source]
    if (transportState.current.playing[source] || transportState.current.pending[source]) {
      if (source === 'music') {
        window.clearTimeout(previewTimer.current)
        previewTimer.current = null
        engine.pauseMusic()
      } else engine.pauseTone()
      setTransport('playing', source, false)
      setTransport('pending', source, false)
      return
    }
    const firstPreview = source === 'music' && !studioOpened
    if (firstPreview) setStudioOpened(true)
    void playSource(source, sequence, { brief: firstPreview })
  }

  async function playSource(source, sequence, { restart = false, brief = false } = {}) {
    setTransport('pending', source, true)
    try {
      await engine.unlock(source, audioConfig.current.music)
      if (request.current[source] !== sequence) return
      const config = audioConfig.current[source]
      const silent = transportState.current.muted[source]
      if (source === 'music') {
        engine.playMusic(config, silent, restart, () => setTransport('playing', 'music', false))
        if (brief && config.mode !== 'recording') {
          previewTimer.current = window.setTimeout(() => {
            previewTimer.current = null
            engine.pauseMusic()
            setTransport('playing', 'music', false)
          }, previewDuration)
        }
      } else engine.playTone(config, silent)
      setTransport('playing', source, true)
    } catch {
      if (request.current[source] === sequence) {
        const text = source === 'music' && audioConfig.current.music.mode === 'recording'
          ? '演奏录音暂时播不了，请再试一次。'
          : '暂时播不了声音，请再试一次。'
        setNotice({ error: true, text })
      }
    } finally {
      if (request.current[source] === sequence) setTransport('pending', source, false)
    }
  }

  function startTrial(factor, value, volumeInstrument) {
    const candidate = factor === 'instrumentVolume'
      ? withInstrumentVolume(music, volumeInstrument, value)
      : { ...music, [factor]: value }
    const enabled = transportState.current.playing.tone && !transportState.current.muted.tone && tone.volume > 0
    stopAll()
    setNotice(null)
    setSession({
      factor,
      volumeInstrument,
      tone: { ...tone, enabled },
      active: null,
      preference: { sound: '', context: '' },
      previousMute: { ...transportState.current.muted },
      A: { music: previewMusic, scores: {}, listenedAt: null },
      B: {
        // Keep note-driven playback for both sides of an ensemble or timbre comparison.
        music: previewMusic.mode === 'recording'
          ? resolveMusic(candidate)
          : { ...candidate, mode: 'synth', recording: null },
        scores: {},
        listenedAt: null,
      },
    })
  }

  async function listen(name) {
    stopAll()
    const sequences = { ...request.current }
    setTransport('pending', 'music', true)
    try {
      await engine.unlock('music', session[name].music)
      if (request.current.music !== sequences.music) return
      setTransport('muted', 'music', false)
      engine.playMusic(session[name].music, false, true, () => setTransport('playing', 'music', false))
      setTransport('playing', 'music', true)
      if (session.tone.enabled && request.current.tone === sequences.tone) {
        setTransport('muted', 'tone', false)
        engine.playTone(session.tone, false)
        setTransport('playing', 'tone', true)
      }
      const listenedAt = new Date().toISOString()
      setSession(current => ({
        ...current,
        active: name,
        [name]: { ...current[name], listenedAt },
      }))
    } catch {
      if (request.current.music === sequences.music) {
        stopAll()
        setNotice({ error: true, text: '暂时播不了这段声音，请再试一次。' })
      }
    } finally {
      if (request.current.music === sequences.music) setTransport('pending', 'music', false)
    }
  }

  function score(name, key, value) {
    setSession(current => ({ ...current, [name]: { ...current[name], scores: { ...current[name].scores, [key]: value } } }))
  }

  function updatePreference(key, value) {
    setSession(current => ({ ...current, preference: { ...current.preference, [key]: value } }))
  }

  function endTrial() {
    stopAll()
    transportState.current.muted = session.previousMute
    setMuted(session.previousMute)
    setSession(null)
  }

  function saveTrial() {
    const { factor, volumeInstrument, tone: trialTone, preference, A, B } = session
    const record = {
      id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      savedAt: new Date().toISOString(),
      factor,
      volumeInstrument,
      timbreVersion,
      tone: trialTone,
      preference,
      A,
      B,
    }
    const next = [record, ...records]
    let stored = true
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      stored = false
    }
    setRecords(next)
    endTrial()
    setNotice(stored
      ? { text: '已保存。可以在「我的试听记录」里查看。' }
      : { error: true, text: '浏览器现在无法保存记录。请在关闭页面前下载表格。' })
    navigate('records')
  }

  function download() {
    const blob = new Blob([recordsToCsv(records)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `echo-lab-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function navigate(id) {
    setSection(id)
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }

  const anyPlaying = (playing.music && !muted.music && hasMusicVolume(currentMusic)) ||
    (playing.tone && !muted.tone && currentTone.volume > 0)
  const anyTransport = playing.music || playing.tone || pending.music || pending.tone
  const transport = source => ({
    togglePlay: () => togglePlay(source),
    toggleMute: () => toggleMute(source),
  })

  return (
    <div className="app">
      <aside className="sidebar">
        <a className="brand" aria-label="回声实验室 · 挑一段声音" href="#studio" onClick={event => { event.preventDefault(); navigate('studio') }}>
          <span className="brand-mark"><AudioLines size={23} strokeWidth={2.7} /></span>
          <span><strong>回声实验室</strong><small>ECHO LAB</small></span>
        </a>
        <nav aria-label="试听导航">
          {navItems.map(({ id, label, icon: Icon }) => (
            <a key={id} href={'#' + id} aria-label={label} aria-current={section === id ? 'location' : undefined} onClick={event => { event.preventDefault(); navigate(id) }}><Icon size={18} /> <span>{label}</span>{section === id && <span className="nav-indicator" />}</a>
          ))}
        </nav>
        <div className="sidebar-footer">
          <ShieldCheck size={20} />
          <div><strong>你的试听记录</strong><small>保存在当前浏览器</small></div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb"><span>试听</span><ChevronRight size={15} /><strong>{navItems.find(item => item.id === section).label}</strong></div>
          <div className="top-actions">
            <span className={anyPlaying ? 'audio-state active' : 'audio-state'} role="status"><i />{anyPlaying ? '正在播放' : pending.music || pending.tone ? '正在准备声音' : anyTransport ? '已静音' : '已停止'}</span>
            <button className="button stop-button" onClick={stopAll}><Square size={13} fill="currentColor" />一键停止</button>
          </div>
        </header>
        <main id="studio">
          <header className="page-title">
            <h1>试试你喜欢的声音</h1>
            <p>听听不同的声音，记下你听的时候有什么感受。</p>
          </header>
          <div className="safety">
            <ShieldCheck size={20} />
            <div><strong>先把设备音量调低，再开始听。</strong><span>如果听着不舒服，请马上停止。这个测试只用来了解你喜欢什么声音，不能诊断或治疗耳鸣。</span></div>
          </div>
          <div className="audio-grid">
            <MusicCard config={currentMusic} update={updateMusic} updateVolume={updateInstrumentVolume} locked={Boolean(session)} playing={playing.music} muted={muted.music} engine={engine} transport={transport('music')} pending={pending.music} opened={studioOpened} awaitingTrial={Boolean(session && !session.active)} />
            <ToneCard config={currentTone} update={updateTone} locked={Boolean(session)} playing={playing.tone} muted={muted.tone} transport={transport('tone')} trialToneOff={Boolean(session && !session.tone.enabled)} />
          </div>
          <Experiment music={previewMusic} toneEnabled={playing.tone && !muted.tone && tone.volume > 0} session={session} onStart={startTrial} onCancel={endTrial} onListen={listen} onScore={score} onPreference={updatePreference} onSave={saveTrial} playing={playing.music} busy={pending.music} />
          <Records records={records} download={download} />
          <footer className="main-footer"><span>回声实验室</span><a href="https://github.com/caipinzhe/echo-lab#音色采样" target="_blank" rel="noreferrer">乐器声音来源</a></footer>
        </main>
      </div>
      {notice && <div className={'toast' + (notice.error ? ' error' : '')} role={notice.error ? 'alert' : 'status'}>
        <Info size={19} /><span>{notice.text}</span><button className="close-button" aria-label="关闭提示" onClick={() => setNotice(null)}><X size={17} /></button>
      </div>}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
