import { defaultMelody, melodies } from './melodies.js'
import { recordingForMelody, recordingOptions, recordings } from './recordings.js'

export const instruments = {
  piano: '钢琴',
  violin: '小提琴',
  flute: '长笛',
  clarinet: '单簧管',
  cello: '大提琴',
  harp: '竖琴',
  guitar: '木吉他',
  xylophone: '木琴',
}

export const intervals = {
  consonant: '协和',
  mixed: '混合',
  dissonant: '不协和',
}

export const harmonies = { consonant: '和声一', mixed: '和声二', dissonant: '和声三' }

export const melodyOptions = Object.fromEntries([
  ...Object.entries(melodies).map(([key, melody]) => [key, melody.title]),
  ...Object.entries(recordingOptions).filter(([key]) => !recordings[key].melody),
])

export const melodyLabels = Object.fromEntries(Object.entries(melodyOptions).map(([key, title]) => [
  key, recordingForMelody[key] ? title + ' · 有录音' : title,
]))

export const factorOptions = { interval: intervals, melody: melodyOptions, recording: recordingOptions }
export const musicModes = { synth: '实时合奏', recording: '小提琴实录' }

export const defaultMusic = {
  volume: 18, interval: 'consonant',
  instrument: ['piano'], instrumentVolumes: {}, bpm: 68, melody: defaultMelody,
}
export const defaultTone = { frequency: 6000, volume: 8 }
export const factors = {
  volume: '音乐音量',
  interval: '音程关系',
  instrument: '乐器组合',
  instrumentVolume: '单件乐器音量',
  bpm: '播放速度',
  melody: '旋律基底',
}

export const patientFactors = {
  volume: '声音大小', interval: '和声', instrument: '乐器',
  instrumentVolume: '一种乐器的声音大小', bpm: '速度', melody: '旋律',
}
export const recordedMelodyFactors = { melody: patientFactors.melody, volume: patientFactors.volume }

export const soundChoices = { A: '第一段', B: '第二段', both: '两段都可以', neither: '两段都不选' }
export const listeningContexts = {
  rest: '休息时', sleep: '睡前', focus: '工作或学习时', other: '其他时候', unsure: '还没想好',
}
export const nonNumericScores = { unsure: '说不清', notApplicable: '不适用' }

export const metrics = [
  { key: 'comfort', label: '听这段声音时，你觉得舒服吗？', short: '听着舒服吗', low: '很不舒服', high: '很舒服' },
  { key: 'attention', label: '这段声音有多吸引你的注意？', short: '有多吸引注意', low: '几乎没留意', high: '很难忽略' },
  { key: 'tinnitus', label: '刚才听的时候，你感觉耳鸣有多明显？', short: '耳鸣有多明显', low: '几乎没感觉', high: '非常明显', extras: nonNumericScores },
]

export const timbreVersion = 4

export function instrumentList(value) {
  return Array.isArray(value) ? value : [value]
}

export function resolveMusic(music) {
  const selected = instrumentList(music.instrument)
  const recording = selected.length === 1 && selected[0] === 'violin'
    ? recordingForMelody[music.melody] ?? null
    : null
  return { ...music, mode: recording ? 'recording' : 'synth', recording }
}

export function instrumentVolume(music, instrument) {
  return music.instrumentVolumes?.[instrument] ?? 100
}

export function withInstrumentVolume(music, instrument, volume) {
  return { ...music, instrumentVolumes: { ...music.instrumentVolumes, [instrument]: volume } }
}

export function hasMusicVolume(music) {
  return music.volume > 0 && (music.mode === 'recording' ||
    instrumentList(music.instrument).some(instrument => instrumentVolume(music, instrument) > 0))
}

export function formatInstrumentVolumes(music) {
  return instrumentList(music.instrument)
    .map(instrument => `${instrumentName(instrument)} ${instrumentVolume(music, instrument)}%`)
    .join(' + ')
}

export function factorName(factor, volumeInstrument) {
  return factor === 'instrumentVolume' ? instrumentName(volumeInstrument) + '音量' : (factors[factor] ?? (factor === 'recording' ? '实录片段' : factor))
}

export function patientFactorName(factor, volumeInstrument) {
  if (factor === 'instrumentVolume') return instrumentName(volumeInstrument) + '的声音大小'
  return patientFactors[factor] ?? '旋律'
}

function instrumentName(instrument) {
  return instruments[instrument] ?? (instrument === 'marimba' ? '马林巴' : instrument)
}

export function displayScore(value) {
  return nonNumericScores[value] ?? value ?? '—'
}

export function factorValue(music, factor, volumeInstrument) {
  return factor === 'instrumentVolume' ? instrumentVolume(music, volumeInstrument) : music[factor]
}

export function toggleInstrument(value, instrument) {
  const selected = instrumentList(value)
  if (selected.includes(instrument)) return selected.filter(key => key !== instrument)
  return Object.keys(instruments).filter(key => key === instrument || selected.includes(key))
}

export function sameFactor(key, left, right) {
  if (key !== 'instrument') return left === right
  const baseline = instrumentList(left)
  const candidate = instrumentList(right)
  return baseline.length === candidate.length && baseline.every(instrument => candidate.includes(instrument))
}

export function formatFactor(key, value) {
  if (key === 'volume' || key === 'instrumentVolume') return `${value}%`
  if (key === 'bpm') return `${value} BPM`
  if (key === 'instrument') return instrumentList(value).map(instrumentName).join(' + ')
  if (key === 'melody') return melodyOptions[value] ?? melodyOptions[defaultMelody]
  return factorOptions[key][value]
}

export function suggestedValue(key, baseline, allowed = factorOptions[key]) {
  if (key === 'volume' || key === 'instrumentVolume') return baseline < 90 ? baseline + 10 : baseline - 10
  if (key === 'bpm') return baseline <= 96 ? baseline + 12 : baseline - 12
  if (key === 'instrument') {
    const selected = instrumentList(baseline)
    const choices = Object.keys(instruments)
    const available = choices.find(instrument => !selected.includes(instrument))
    return available ? [available] : selected.slice(0, -1)
  }
  const options = Object.keys(allowed)
  return options[(options.indexOf(baseline) + 1) % options.length]
}

export const storageKey = 'echo-lab-trials-v1'

export function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(data) ? data.filter(entry => entry?.A?.scores && entry?.B?.scores) : []
  } catch {
    return []
  }
}

const csvHeader = [
  '对照编号', '方案', '变更参数', '试听时间（UTC）', '评分保存时间（UTC）',
  '音乐音量（上限百分比）', '音程关系', '乐器音色', '速度（BPM）',
  '模拟音启用', '模拟音频率（Hz）', '模拟音音量（上限百分比）',
  '舒适度', '注意力吸引程度', '耳鸣感知强度', '旋律基底', '音色版本', '分轨音量', '音乐来源', '实录片段', '实录演奏者',
  '我选了哪段', '我想在什么时候用',
]

function csvCell(value) {
  return '"' + String(value ?? '').replaceAll('"', '""') + '"'
}

export function recordsToCsv(records) {
  const rows = [...records].reverse().flatMap(record =>
    ['A', 'B'].map(key => {
      const { music, scores, listenedAt } = record[key]
      const recording = music.mode === 'recording'
      return [
        record.id, key, factorName(record.factor, record.volumeInstrument), listenedAt, record.savedAt,
        music.volume,
        recording ? '' : intervals[music.interval],
        recording ? '' : formatFactor('instrument', music.instrument),
        recording ? '' : music.bpm,
        record.tone.enabled ? '是' : '否', record.tone.frequency, record.tone.volume,
        ...metrics.map(({ key: metric }) => scores[metric] == null ? '' : displayScore(scores[metric])),
        recording ? recordingOptions[music.recording] : formatFactor('melody', music.melody),
        recording ? '' : record.timbreVersion ?? 1,
        recording ? '' : formatInstrumentVolumes(music),
        musicModes[recording ? 'recording' : 'synth'],
        recording ? recordingOptions[music.recording] : '',
        recording ? recordings[music.recording]?.performer : '',
        soundChoices[record.preference?.sound],
        listeningContexts[record.preference?.context],
      ]
    }),
  )
  return '\uFEFF' + [csvHeader, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}
