import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Activity, AudioLines, ChevronRight, ClipboardList, Download, Drum, FlaskConical, Guitar,
  Headphones, History, Info, KeyboardMusic, Music, Music2, Music4, Pause, Play, Radio,
  ShieldCheck, SlidersHorizontal, Square, Volume2, VolumeX, Wind, X,
} from 'lucide-react'
import { SoundEngine } from './audio'
import { melodies } from './melodies'
import { defaultRecording, recordingForMelody, recordingLength, recordingOptions, recordings } from './recordings'
import {
  accompanimentNotes, defaultMusic, defaultTone, factorName, factorOptions, factorValue, factors,
  formatFactor, formatInstrumentVolumes, hasMusicVolume, instruments, instrumentList, instrumentVolume,
  intervalNotes, intervals, loadRecords, melodyLabels, melodyOptions, metrics, musicModes,
  recordedMelodyFactors, recordsToCsv, resolveMusic, sameFactor, storageKey, suggestedValue,
  timbreVersion, toggleInstrument, withInstrumentVolume,
} from './model'
import './styles.css'

const instrumentIcons = {
  piano: KeyboardMusic, violin: Music2, flute: Wind, clarinet: AudioLines,
  cello: Music4, harp: Music, guitar: Guitar, marimba: Drum,
}
const navItems = [
  { id: 'studio', label: '声音控制', icon: SlidersHorizontal },
  { id: 'experiment', label: '单变量实验', icon: FlaskConical },
  { id: 'records', label: '实验记录', icon: ClipboardList },
]
const stopped = { music: false, tone: false }
const unmuted = { music: false, tone: false }
const number = new Intl.NumberFormat('zh-CN')
const date = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'medium' })

function Range({ label, value, onChange, min = 0, max = 100, step = 1, unit = '%', disabled, compact = false }) {
  const id = useId()
  const display = number.format(value) + (unit === '%' ? '%' : ' ' + unit)
  return (
    <div className="range-control">
      <div className="range-top"><label htmlFor={id}>{label}</label><output htmlFor={id}>{display}</output></div>
      <input
        id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={event => onChange(Number(event.target.value))} disabled={disabled}
        aria-valuetext={display}
        style={{ '--fill': ((value - min) / (max - min)) * 100 + '%' }}
      />
      {!compact && <span className="range-ends" aria-hidden="true"><span>{number.format(min)}{unit === '%' ? '%' : ''}</span><span>{number.format(max)}{unit === '%' ? '%' : ' ' + unit}</span></span>}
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
      {multiple && <p className="interval-caption">可多选合奏，至少保留一种乐器。</p>}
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

function Transport({ source, playing, muted, togglePlay, toggleMute, disabled, pending }) {
  const MusicOrTone = source === 'music' ? '音乐' : '模拟音'
  const MainIcon = pending ? Square : playing ? Pause : Play
  const VolumeIcon = muted ? VolumeX : Volume2
  return (
    <div className="transport">
      <button className={'button play-button' + (source === 'tone' ? ' outline' : ' primary')} onClick={togglePlay} disabled={disabled}>
        <MainIcon size={17} fill="currentColor" />{pending ? '取消载入' : (playing ? '暂停' : '播放') + MusicOrTone}
      </button>
      <button className="button mute-button" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? '取消' + MusicOrTone + '静音' : MusicOrTone + '静音'} title={muted ? '取消静音' : '静音'}>
        <VolumeIcon size={19} />
      </button>
    </div>
  )
}

function MusicCard({ config, update, updateVolume, locked, playing, muted, transport, engine, awaitingTrial, pending }) {
  const melody = melodies[config.melody]
  const recording = config.mode === 'recording' ? recordings[config.recording] : null
  const selected = instrumentList(config.instrument)
  const audible = playing && !muted && hasMusicVolume(config)
  return (
    <article className="panel music-panel" aria-labelledby="music-title">
      <header className="panel-header">
        <div className="panel-icon"><Music2 size={22} /></div>
        <div><h2 id="music-title">背景音乐</h2><p>选择旋律基底与乐器音色</p></div>
      </header>
      <div className="music-monitor">
        <div className="monitor-top">
          <span><Activity size={14} /> 音乐波形</span>
          <span className={audible ? 'monitor-state active' : 'monitor-state'}><i />{pending ? '载入音频' : audible ? '播放中' : playing || muted ? '已静音' : '待播放'}</span>
        </div>
        <Waveform engine={engine} audible={audible} />
        <div className="monitor-bottom"><span>{audible ? '实时信号' : '波形示意'}</span><span>{recording ? '录音 · ' + recordingLength + ' 秒' : config.bpm + ' BPM'}</span></div>
      </div>
      <Transport source="music" playing={playing} muted={muted} disabled={awaitingTrial} pending={pending} {...transport} />
      <div className="panel-rule" />
      <div className="music-ranges">
        <Range label="音乐音量" value={config.volume} onChange={value => update('volume', value)} disabled={locked} />
        {!recording && <Range label="播放速度" value={config.bpm} onChange={value => update('bpm', value)} min={40} max={108} unit="BPM" disabled={locked} />}
      </div>
      <div className="music-options">
        <Options label="乐器音色" options={instruments} icons={instrumentIcons} multiple value={config.instrument}
          onChange={value => update('instrument', value)} disabled={locked || !melody} />
        <div className="music-harmony">
          <div>
            <Select label="旋律基底" options={melodyLabels} value={config.melody} onChange={value => update('melody', value)} disabled={locked} />
            {recording ? (
              <>
                <p className="recording-caption">{recording.performer} · {recording.description} · 原速</p>
                <p className="recording-caption"><a href={recording.source} target="_blank" rel="noreferrer">录音来源</a> · <a href={recording.licenseUrl} target="_blank" rel="noreferrer">{recording.license}</a></p>
              </>
            ) : (
              <>
                <p className="interval-caption">{melody.description}</p>
                {!locked && recordingForMelody[config.melody] && <p className="interval-caption">单选小提琴可听同曲录音。</p>}
                {!recordingForMelody[config.melody] && selected.includes('violin') && <p className="interval-caption">本曲使用小提琴采样。</p>}
              </>
            )}
          </div>
          {!recording && (
            <div>
              <Options label="音程关系" options={intervals} value={config.interval} onChange={value => update('interval', value)} disabled={locked} />
              <p className="interval-caption">{(melody.followsVoicing ? intervalNotes : accompanimentNotes)[config.interval]}</p>
            </div>
          )}
        </div>
      </div>
      {!recording && (
        <fieldset className="option-control track-mixer" disabled={locked}>
          <legend>分轨音量</legend>
          <div className="instrument-faders">
            {selected.map(instrument => (
              <Range key={instrument} label={instruments[instrument] + '音量'}
                value={instrumentVolume(config, instrument)} onChange={volume => updateVolume(instrument, volume)} compact />
            ))}
          </div>
        </fieldset>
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
        <div><h2 id="tone-title">耳鸣模拟</h2><p>独立高频正弦波</p></div>
      </header>
      <div className="tone-monitor">
        <div className="tone-monitor-top">
          <span className="frequency-value">{number.format(config.frequency)} <small>Hz</small></span>
          <span className={audible ? 'tone-status active' : 'tone-status'}>{audible ? '播放中' : playing || muted ? '已静音' : '已关闭'}</span>
        </div>
        <SinePreview frequency={config.frequency} audible={audible} />
      </div>
      <Transport source="tone" playing={playing} muted={muted} disabled={trialToneOff} {...transport} />
      <div className="panel-rule" />
      <div className="tone-ranges">
        <Range label="模拟频率" value={config.frequency} onChange={value => update('frequency', value)} min={2000} max={10000} step={100} unit="Hz" disabled={locked} />
        <Range label="模拟音音量" value={config.volume} onChange={value => update('volume', value)} disabled={locked} />
      </div>
      <div className="tone-note"><Info size={16} /><span>{trialToneOff ? '本次对照的两个方案均关闭模拟音。' : '默认关闭。开启前请将设备音量调低。'}</span></div>
    </article>
  )
}

function Select({ label, options, value, onChange, disabled }) {
  return <label className="select-control">
    <span>{label}</span>
    <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
      {Object.entries(options).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  </label>
}

function ScoreCard({ name, trial, factor, volumeInstrument, active, playing, listen, score, pending }) {
  const ready = Boolean(trial.listenedAt)
  return (
    <article className={active ? 'score-card selected' : 'score-card'} aria-label={'方案 ' + name}>
      <header className="score-header">
        <div className="score-identity"><span className="trial-letter">{name}</span><div><h3>{name === 'A' ? '基准方案' : '对照方案'}</h3><p>{factorName(factor, volumeInstrument)} · {formatFactor(factor, factorValue(trial.music, factor, volumeInstrument))}</p></div></div>
        <button className="button outline small" onClick={listen} disabled={pending}>
          <Play size={15} fill="currentColor" />{playing ? '重听方案' : '试听方案'} {name}
        </button>
      </header>
      <div className="scores">
        {metrics.map(({ key, label, low, high }) => (
          <fieldset key={key} className="rating" disabled={!ready}>
            <legend>{label}<output>{trial.scores[key] ?? '—'}</output></legend>
            <div className="rating-values">
              {Array.from({ length: 10 }, (_, i) => i + 1).map(value => (
                <label key={value}>
                  <input type="radio" name={name + '-' + key} value={value} checked={trial.scores[key] === value} onChange={() => score(key, value)} />
                  <span>{value}</span>
                </label>
              ))}
            </div>
            <div className="rating-ends"><span>{low}</span><span>{high}</span></div>
          </fieldset>
        ))}
      </div>
    </article>
  )
}

function Experiment({ music, tone, toneEnabled, session, onStart, onCancel, onListen, onScore, onSave, playing, busy }) {
  const [requestedFactor, setFactor] = useState('instrument')
  const recorded = music.mode === 'recording'
  const availableFactors = recorded ? recordedMelodyFactors : factors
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
  )) : factorOptions[factor]
  const chosen = choice?.factor === factor && choice.instrument === volumeInstrument ? choice.value : null
  const candidate = (factor === 'melody' && !Object.hasOwn(options, chosen) ? null : chosen)
    ?? suggestedValue(factor, baseline, options)
  const chooseValue = value => setChoice({ factor, instrument: volumeInstrument, value })
  const setupClass = comparingVolume ? 'setup volume-setup' : factor === 'instrument' ? 'setup instrument-setup' : 'setup'
  const unchanged = sameFactor(factor, baseline, candidate)
  const canSave = session && ['A', 'B'].every(name =>
    session[name].listenedAt && metrics.every(({ key }) => session[name].scores[key] !== undefined),
  )
  const testTone = session?.tone ?? { ...tone, enabled: toneEnabled }
  return (
    <section className="panel experiment-panel" id="experiment" aria-labelledby="experiment-title">
      <header className="experiment-header panel-header">
        <div className="panel-icon"><FlaskConical size={22} /></div>
        <div><h2 id="experiment-title">单变量实验</h2><p>在相同条件下试听两个方案，再分别评分</p></div>
        {session && <span className="test-badge"><i /> 对照进行中</span>}
      </header>
      {!session ? (
        <>
          <div className={setupClass}>
            <Select label="选择实验变量" options={availableFactors} value={factor} onChange={value => { setFactor(value); setChoice(null) }} />
            {comparingVolume && (
              <Select label="对照乐器" options={Object.fromEntries(selected.map(key => [key, instruments[key]]))}
                value={volumeInstrument} onChange={key => { setSelectedInstrument(key); setChoice(null) }} />
            )}
            <div className="baseline-readout"><span>方案 A · 当前基准</span><strong>{formatFactor(factor, baseline)}</strong></div>
            {(comparingVolume || factor === 'volume' || factor === 'bpm') ? (
              <Range label="方案 B · 对照值" value={candidate} onChange={chooseValue} min={factor === 'bpm' ? 40 : 0} max={factor === 'bpm' ? 108 : 100} unit={factor === 'bpm' ? 'BPM' : '%'} />
            ) : factor === 'instrument' ? (
              <Options label="方案 B · 乐器组合" options={instruments} icons={instrumentIcons} multiple value={candidate} onChange={chooseValue} />
            ) : (
              <Select label="方案 B · 对照值" options={options} value={candidate} onChange={chooseValue} />
            )}
          </div>
          <div className="experiment-footer">
            <p><Info size={16} />{unchanged ? '请为方案 B 选择一个不同的值。' : testTone.enabled ? `两组试听均包含 ${number.format(testTone.frequency)} Hz 模拟音，音量 ${testTone.volume}%。` : '两组试听均保持模拟音关闭。'}</p>
            <button className="button primary" onClick={() => onStart(factor, candidate, volumeInstrument)} disabled={unchanged}><FlaskConical size={17} />建立 A/B 对照</button>
          </div>
        </>
      ) : (
        <>
          <div className="trial-info"><Info size={16} /><p>仅改变<strong>{factorName(session.factor, session.volumeInstrument)}</strong>。{testTone.enabled ? `两组均包含 ${number.format(testTone.frequency)} Hz 模拟音，音量 ${testTone.volume}%。` : '两组均保持模拟音关闭。'}如中途暂停或静音，可重听对应方案。</p></div>
          <div className="trial-grid">
            {['A', 'B'].map(name => <ScoreCard key={name} name={name} trial={session[name]} factor={session.factor} volumeInstrument={session.volumeInstrument} active={session.active === name} playing={playing && session.active === name} pending={busy} listen={() => onListen(name)} score={(key, value) => onScore(name, key, value)} />)}
          </div>
          <div className="experiment-footer">
            <p>{canSave ? '两组评分已填写。' : '请分别试听，并为每个方案填写三项评分。'}</p>
            <div className="footer-actions">
              <button className="button outline" onClick={onCancel}>结束对照</button>
              <button className="button primary" onClick={onSave} disabled={!canSave || busy}>保存两组评分</button>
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
  const isRecording = current?.A.music.mode === 'recording'
  const options = Object.fromEntries(records.map(record => [
    record.id, `${date.format(new Date(record.savedAt))} · ${factorName(record.factor, record.volumeInstrument)}`,
  ]))
  return (
    <section id="records" className="panel records-panel" aria-labelledby="records-title">
      <header className="panel-header">
        <div className="panel-icon"><History size={22} /></div>
        <div><h2 id="records-title">实验记录</h2><p>{records.length} 次对照 · {records.length * 2} 组评分</p></div>
        <button className="button outline header-action" onClick={download} disabled={!records.length}><Download size={17} />导出 CSV</button>
      </header>
      {current ? (
        <>
          <div className="records-select">
            <Select label="查看对照" options={options} value={current.id} onChange={setSelection} />
            <p>{current.tone.enabled ? `模拟音 ${number.format(current.tone.frequency)} Hz · 音量 ${current.tone.volume}%` : '模拟音关闭'} · {isRecording ? musicModes.recording : '音色版本 ' + (current.timbreVersion ?? 1)}</p>
          </div>
          <div className="table-scroll" tabIndex="0" role="region" aria-label="A/B 评分对比">
            <table>
              <thead><tr><th scope="col">方案</th><th scope="col">试听时间</th><th scope="col">音量</th><th scope="col">乐器及分轨音量</th><th scope="col">旋律或选段</th><th scope="col">音程</th><th scope="col">BPM</th>{metrics.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}</tr></thead>
              <tbody>
                {['A', 'B'].map(name => {
                  const { music, scores, listenedAt } = current[name]
                  return <tr key={name}>
                    <th scope="row"><span className="table-letter">{name}</span></th>
                    <td>{date.format(new Date(listenedAt))}</td>
                    <td className={current.factor === 'volume' ? 'changed' : ''}>{music.volume}%</td>
                    <td className={['instrument', 'instrumentVolume'].includes(current.factor) ? 'changed' : ''}>{isRecording ? musicModes.recording : formatInstrumentVolumes(music)}</td>
                    <td className={['melody', 'recording'].includes(current.factor) ? 'changed' : ''}>{isRecording ? recordingOptions[music.recording] : formatFactor('melody', music.melody)}</td>
                    <td className={current.factor === 'interval' ? 'changed' : ''}>{isRecording ? '—' : intervals[music.interval]}</td>
                    <td className={current.factor === 'bpm' ? 'changed' : ''}>{isRecording ? '—' : music.bpm}</td>
                    {metrics.map(({ key }) => <td key={key}>{scores[key]}</td>)}
                  </tr>
                })}
                <tr className="difference">
                  <th colSpan="7" scope="row">评分差（B − A）</th>
                  {metrics.map(({ key }) => {
                    const delta = current.B.scores[key] - current.A.scores[key]
                    return <td key={key}>{delta > 0 ? '+' : ''}{delta}</td>
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      ) : <div className="empty"><ClipboardList size={28} /><p>暂无实验记录</p><span>完成一组 A/B 对照并保存评分后，结果会显示在这里。</span></div>}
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
  const [session, setSession] = useState(null)
  const [records, setRecords] = useState(loadRecords)
  const [section, setSection] = useState('studio')
  const [notice, setNotice] = useState(null)
  const request = useRef({ music: 0, tone: 0 })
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

  function updateMusic(key, value) {
    if (music[key] === value) return
    const nextMusic = { ...music, [key]: value }
    if (key === 'melody' && !melodies[value]) nextMusic.instrument = ['violin']
    setMusic(nextMusic)
    const next = resolveMusic(nextMusic)
    if (next.mode === previewMusic.mode && next.recording === previewMusic.recording) return
    const wasActive = transportState.current.playing.music || transportState.current.pending.music
    const sequence = ++request.current.music
    engine.pauseMusic()
    setTransport('playing', 'music', false)
    audioConfig.current = { ...audioConfig.current, music: next }
    if (wasActive) void playSource('music', sequence)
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
      if (source === 'music') engine.pauseMusic()
      else engine.pauseTone()
      setTransport('playing', source, false)
      setTransport('pending', source, false)
      return
    }
    void playSource(source, sequence)
  }

  async function playSource(source, sequence) {
    setTransport('pending', source, true)
    try {
      await engine.unlock(source, audioConfig.current.music)
      if (request.current[source] !== sequence) return
      const config = audioConfig.current[source]
      const silent = transportState.current.muted[source]
      if (source === 'music') engine.playMusic(config, silent, false, () => setTransport('playing', 'music', false))
      else engine.playTone(config, silent)
      setTransport('playing', source, true)
    } catch {
      if (request.current[source] === sequence) {
        const text = source === 'music' && audioConfig.current.music.mode === 'recording'
          ? '无法播放实录，请重新试听。'
          : '无法开启音频，请确认浏览器支持 Web Audio 并重试。'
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
        setNotice({ error: true, text: '无法开启试听，请确认浏览器支持 Web Audio 并重试。' })
      }
    } finally {
      if (request.current.music === sequences.music) setTransport('pending', 'music', false)
    }
  }

  function score(name, key, value) {
    setSession(current => ({ ...current, [name]: { ...current[name], scores: { ...current[name].scores, [key]: value } } }))
  }

  function endTrial() {
    stopAll()
    transportState.current.muted = session.previousMute
    setMuted(session.previousMute)
    setSession(null)
  }

  function saveTrial() {
    const { factor, volumeInstrument, tone: trialTone, A, B } = session
    const record = {
      id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      savedAt: new Date().toISOString(),
      factor,
      volumeInstrument,
      timbreVersion,
      tone: trialTone,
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
      ? { text: '已保存两组评分，可在实验记录中查看。' }
      : { error: true, text: '浏览器存储不可用。评分已保留在当前页面，请在关闭前导出 CSV。' })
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
        <a className="brand" aria-label="回声实验室 · 声音控制" href="#studio" onClick={event => { event.preventDefault(); navigate('studio') }}>
          <span className="brand-mark"><AudioLines size={23} strokeWidth={2.7} /></span>
          <span><strong>回声实验室</strong><small>ECHO LAB</small></span>
        </a>
        <nav aria-label="实验工作台">
          <p className="nav-title">工作台</p>
          {navItems.map(({ id, label, icon: Icon }) => (
            <a key={id} href={'#' + id} aria-label={label} aria-current={section === id ? 'location' : undefined} onClick={event => { event.preventDefault(); navigate(id) }}><Icon size={18} /> <span>{label}</span>{section === id && <span className="nav-indicator" />}</a>
          ))}
        </nav>
        <div className="sidebar-footer">
          <ShieldCheck size={20} />
          <div><strong>本地实验</strong><small>数据保存在当前浏览器</small></div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb"><span>实验工作台</span><ChevronRight size={15} /><strong>{navItems.find(item => item.id === section).label}</strong></div>
          <div className="top-actions">
            <span className={anyPlaying ? 'audio-state active' : 'audio-state'} role="status"><i />{anyPlaying ? '音频播放中' : anyTransport ? '音频静音' : '音频已停止'}</span>
            <button className="button stop-button" onClick={stopAll}><Square size={13} fill="currentColor" />一键停止</button>
          </div>
        </header>
        <main id="studio">
          <header className="page-title">
            <div className="page-kicker"><Headphones size={16} /> 听觉偏好测试</div>
            <h1>慢性耳鸣声音偏好实验</h1>
            <p>调整背景音乐与模拟音，试听并记录你的主观感受。</p>
          </header>
          <div className="safety">
            <ShieldCheck size={20} />
            <div><strong>请从舒适的低音量开始。</strong><span>音量百分比对应应用内上限，实际响度取决于设备。如感到不适，请立即停止。本实验无医疗诊断或治疗作用。</span></div>
          </div>
          <div className="audio-grid">
            <MusicCard config={currentMusic} update={updateMusic} updateVolume={updateInstrumentVolume} locked={Boolean(session)} playing={playing.music} muted={muted.music} engine={engine} transport={transport('music')} pending={pending.music} awaitingTrial={Boolean(session && !session.active)} />
            <ToneCard config={currentTone} update={updateTone} locked={Boolean(session)} playing={playing.tone} muted={muted.tone} transport={transport('tone')} trialToneOff={Boolean(session && !session.tone.enabled)} />
          </div>
          <Experiment music={previewMusic} tone={tone} toneEnabled={playing.tone && !muted.tone && tone.volume > 0} session={session} onStart={startTrial} onCancel={endTrial} onListen={listen} onScore={score} onSave={saveTrial} playing={playing.music} busy={pending.music} />
          <Records records={records} download={download} />
          <footer className="main-footer"><span>回声实验室</span><a href="https://github.com/caipinzhe/echo-lab#音色采样" target="_blank" rel="noreferrer">音色采样来源</a></footer>
        </main>
      </div>
      {notice && <div className={'toast' + (notice.error ? ' error' : '')} role={notice.error ? 'alert' : 'status'}>
        <Info size={19} /><span>{notice.text}</span><button className="close-button" aria-label="关闭提示" onClick={() => setNotice(null)}><X size={17} /></button>
      </div>}
    </div>
  )
}

createRoot(document.getElementById('root')).render(<App />)
