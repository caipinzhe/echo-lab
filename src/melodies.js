export const defaultMelody = 'pulse'

const voicings = {
  consonant: [0, 7, 12, 16, 19],
  mixed: [0, 5, 12, 15, 17],
  dissonant: [0, 6, 12, 13, 22],
}

const moonlightTriplets = [56, 61, 64, 56, 61, 64, 56, 61, 64, 56, 61, 64]

const bachOpening = [
  [48, [48, 52, 55, 60, 64, 55, 60, 64]],
  [48, [48, 50, 57, 62, 65, 57, 62, 65]],
  [47, [47, 50, 55, 62, 65, 55, 62, 65]],
  [48, [48, 52, 55, 60, 64, 55, 60, 64]],
]

// Each bar has a bass root and evenly spaced MIDI pitches, chords, or continuation slots (null).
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
  clairDeLune: {
    title: '德彪西《月光》',
    description: '《贝加马斯克组曲》L. 75 · 开头简编',
    stepBeats: 0.5,
    bars: [
      [49, [null, [65, 68], [77, 80], null, null, null, [73, 77], null, null]],
      [54, [[73, 77], [72, 75], [73, 77], [72, 75], null, null, null, null, null]],
      [53, [[72, 75], [70, 73], [72, 75], 73, null, 77, null, null, 73]],
      [51, [73, [68, 72], [70, 73], [68, 72], null, null, null, null, null]],
    ],
  },
  moonlight: {
    title: '贝多芬《月光奏鸣曲》',
    description: 'Op. 27 No. 2 · 第一乐章开头琶音',
    stepBeats: 1 / 3,
    bars: [
      [49, moonlightTriplets],
      [47, moonlightTriplets],
      [45, [57, 61, 64, 57, 61, 64, 57, 62, 66, 57, 62, 66]],
      [44, [56, 60, 66, 56, 61, 64, 56, 61, 63, 54, 60, 63]],
    ],
  },
  mozart: {
    title: '莫扎特《小星星变奏曲》',
    description: 'K. 265 · 法国民歌主题',
    stepBeats: 0.5,
    bars: [
      [48, [60, null, 60, null, 67, null, 67, null]],
      [53, [69, null, 69, null, 67, null, null, null]],
      [53, [65, null, 65, null, 64, null, 64, null]],
      [43, [62, null, 62, null, 60, null, null, null]],
      [48, [67, null, 67, null, 65, null, 65, null]],
      [43, [64, null, 64, null, 62, null, null, null]],
      [48, [67, null, 67, null, 65, null, 65, null]],
      [43, [64, null, 64, null, 62, null, null, null]],
      [48, [60, null, 60, null, 67, null, 67, null]],
      [53, [69, null, 69, null, 67, null, null, null]],
      [53, [65, null, 65, null, 64, null, 64, null]],
      [43, [62, null, 62, null, 60, null, null, null]],
    ],
  },
  mozartAdagio: {
    title: '莫扎特 G 大调小提琴协奏曲',
    description: 'K. 216 · 第二乐章 Adagio，开头简编',
    stepBeats: 0.5,
    dynamics: 0.85,
    bars: [
      [50, [66, 69, 74, 78, 76, 74, null, 73]],
      [45, [71, 69, null, 69, 71, 67, 66, 74]],
      [45, [71, 71, 69, 69, 68, null, 67, null]],
      [50, [66, null, null, null, 74, 78, 76, 74]],
    ],
  },
  blueDanube: {
    title: '约翰·施特劳斯《蓝色多瑙河》',
    description: 'Op. 314 · 第一圆舞曲主题，舒缓三拍子',
    stepBeats: 0.5,
    dynamics: 0.83,
    bars: [
      [50, [62, null, 66, null, 69, null]],
      [50, [69, null, null, null, [78, 81], null]],
      [50, [[78, 81], null, null, null, [74, 78], null]],
      [50, [[74, 78], null, null, null, 62, null]],
      [45, [62, null, 66, null, 69, null]],
      [45, [69, null, null, null, [79, 81], null]],
      [45, [[79, 81], null, null, null, [73, 79], null]],
      [45, [[73, 79], null, null, null, 61, null]],
    ],
  },
  traumerei: {
    title: '舒曼《梦幻曲》',
    description: '《童年情景》Op. 15 No. 7 · 开头乐句',
    stepBeats: 0.5,
    dynamics: 0.82,
    bars: [
      [53, [65, null, null, null, null, 64, 65, 69]],
      [57, [72, 77, 77, null, null, null, 76, 74]],
      [58, [72, 77, 67, 69, 70, 74, 65, 67]],
      [48, [69, 72, 67, null, null, null, 60, null]],
    ],
  },
  gymnopedie: {
    title: '萨蒂《第一号吉诺佩迪》',
    description: 'Gymnopédie No. 1 · 第一段主题',
    stepBeats: 0.5,
    dynamics: 0.79,
    bars: [
      [55, [null, null, 78, null, 81, null]],
      [50, [79, null, 78, null, 73, null]],
      [55, [71, null, 73, null, 74, null]],
      [50, [69, null, null, null, null, null]],
      [55, [66, null, null, null, null, null]],
      [50, [null, null, null, null, null, null]],
    ],
  },
}

export function lowestLeadNote(key, interval) {
  const piece = melodies[key] ?? melodies[defaultMelody]
  if (piece.followsVoicing) {
    return Math.min(...piece.bars.flatMap(([root, phrase]) => phrase.map(degree => root + voicings[interval][degree])))
  }
  return Math.min(...piece.bars.flatMap(([, phrase]) => phrase.flat().filter(pitch => pitch !== null)))
}

export function melodyStep(key, interval, step) {
  const piece = melodies[key] ?? melodies[defaultMelody]
  const length = piece.bars[0][1].length
  const [root, phrase] = piece.bars[Math.floor(step / length) % piece.bars.length]
  const position = step % length
  const midpoint = Math.ceil(length / 2)
  const offsets = voicings[interval]
  const pitch = phrase[position]
  const notes = []
  const dynamics = piece.dynamics ?? 1
  if (piece.followsVoicing) {
    notes.push({ part: 'lead', midi: root + offsets[pitch], span: piece.stepBeats, duration: 0.38, velocity: position % 2 ? 0.41 : 0.55 })
  } else if (pitch !== null) {
    const nextOnset = phrase.findIndex((note, index) => index > position && note !== null)
    const steps = (nextOnset === -1 ? length : nextOnset) - position
    const pitches = Array.isArray(pitch) ? pitch : [pitch]
    const velocity = dynamics * (piece.stepBeats < 0.5 ? 0.31 : 0.48) / pitches.length
    for (const midi of pitches) {
      notes.push({ part: 'lead', midi, span: piece.stepBeats * steps, duration: piece.stepBeats * steps * 0.78, velocity })
    }
  }
  if (position === 0 || position === midpoint) {
    const shift = position === 0 ? 0 : offsets[1]
    const span = piece.stepBeats * (position === 0 ? midpoint : length - midpoint)
    notes.push({ part: 'bass', midi: root + shift - 12, span, duration: 1.6, velocity: piece.followsVoicing ? 0.26 : 0.20 * dynamics })
  }
  return { beats: piece.stepBeats, notes }
}
