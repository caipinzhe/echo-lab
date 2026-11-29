export const defaultMelody = 'pulse'

const voicings = {
  consonant: [0, 7, 12, 16, 19],
  mixed: [0, 5, 12, 15, 17],
  dissonant: [0, 6, 12, 13, 22],
}

const bachOpening = [
  [48, [48, 52, 55, 60, 64, 55, 60, 64]],
  [48, [48, 50, 57, 62, 65, 57, 62, 65]],
  [47, [47, 50, 55, 62, 65, 55, 62, 65]],
  [48, [48, 52, 55, 60, 64, 55, 60, 64]],
]

// Each bar pairs a bass root with evenly spaced MIDI pitches (null holds the previous pitch).
// The original arpeggio uses degrees of the selected voicing instead of fixed pitches.
export const melodies = {
  pulse: {
    title: '极简回旋',
    description: '原创 · 重复琶音',
    followsVoicing: true,
    stepBeats: 0.5,
    bars: [
      [48, [0, 2, 1, 3, 2, 4, 1, 3]],
      [45, [0, 2, 1, 3, 4, 3, 1, 2]],
      [50, [0, 2, 1, 3, 2, 4, 3, 2]],
      [43, [0, 2, 1, 4, 3, 2, 1, 2]],
    ],
  },
  windowLight: {
    title: '窗前微光',
    description: '原创 · 舒缓长音',
    stepBeats: 0.5,
    bars: [
      [48, [60, null, null, 64, 67, null, null, 64]],
      [45, [64, null, 62, null, 60, null, null, null]],
      [53, [65, null, null, 69, 67, null, 64, null]],
      [43, [62, null, 59, null, 60, null, null, null]],
    ],
  },
  woodland: {
    title: '林间步调',
    description: '原创 · 三拍子',
    stepBeats: 0.5,
    bars: [
      [50, [62, null, 65, 69, 67, null]],
      [46, [65, null, 62, 60, 62, null]],
      [53, [60, null, 65, 67, 69, null]],
      [45, [64, null, 60, 57, 62, null]],
    ],
  },
  bach: {
    title: '巴赫 C 大调前奏曲',
    description: '《平均律键盘曲集》第一卷 BWV 846 · 开头四小节',
    stepBeats: 0.25,
    bars: bachOpening.map(([root, notes]) => [root, [...notes, ...notes]]),
  },
  ode: {
    title: '贝多芬《欢乐颂》',
    description: '第九交响曲第四乐章 · 主题节选',
    stepBeats: 0.5,
    bars: [
      [48, [64, null, 64, null, 65, null, 67, null]],
      [43, [67, null, 65, null, 64, null, 62, null]],
      [48, [60, null, 60, null, 62, null, 64, null]],
      [43, [64, null, null, 62, 62, null, null, null]],
      [48, [64, null, 64, null, 65, null, 67, null]],
      [43, [67, null, 65, null, 64, null, 62, null]],
      [48, [60, null, 60, null, 62, null, 64, null]],
      [48, [62, null, null, 60, 60, null, null, null]],
    ],
  },
}

export function melodyStep(key, interval, step) {
  const piece = melodies[key] ?? melodies[defaultMelody]
  const length = piece.bars[0][1].length
  const [root, phrase] = piece.bars[Math.floor(step / length) % piece.bars.length]
  const position = step % length
  const offsets = voicings[interval]
  const pitch = phrase[position]
  const notes = []
  if (piece.followsVoicing) {
    notes.push({ midi: root + offsets[pitch], duration: 0.38, velocity: position % 2 ? 0.41 : 0.55 })
  } else if (pitch !== null) {
    const nextOnset = phrase.findIndex((note, index) => index > position && note !== null)
    const steps = (nextOnset === -1 ? length : nextOnset) - position
    notes.push({ midi: pitch, duration: piece.stepBeats * steps * 0.78, velocity: piece.stepBeats === 0.25 ? 0.31 : 0.48 })
  }
  if (position === 0 || position === length / 2) {
    const shift = position === 0 ? 0 : offsets[1]
    notes.push({ midi: root + shift - 12, duration: 1.6, velocity: piece.followsVoicing ? 0.26 : 0.20 })
  }
  return { beats: piece.stepBeats, notes }
}
