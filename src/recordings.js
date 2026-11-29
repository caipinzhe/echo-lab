export const recordings = {
  'blue-danube': {
    melody: 'blueDanube',
    title: '约翰·施特劳斯《蓝色多瑙河》',
    performer: 'European Archive（馆藏录音）',
    description: '管弦乐原演奏',
    source: 'https://commons.wikimedia.org/wiki/File:Strauss,_An_der_sch%C3%B6nen_blauen_Donau.ogg',
    license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  'bach-arioso': {
    title: '巴赫《咏叹调》BWV 156',
    performer: 'Carrie Rehkopf',
    description: '小提琴与钢琴',
    source: 'https://commons.wikimedia.org/wiki/File:Violinist_CARRIE_REHKOPF-BACH_ARIOSO.ogg',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  'mozart-k304': {
    title: '莫扎特《小提琴奏鸣曲》K. 304 · 第二乐章',
    performer: 'Carrie Rehkopf',
    description: '小提琴与钢琴',
    source: 'https://commons.wikimedia.org/wiki/File:Violinist_CARRIE_REHKOPF-MOZART_SONATA_K304_2nd_mvt.ogg',
    license: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  },
  'bach-bwv1042': {
    title: '巴赫《E 大调小提琴协奏曲》BWV 1042 · 慢板',
    performer: 'Jacques Israelievitch 与 Advent Chamber Orchestra',
    description: '小提琴与室内乐团',
    source: 'https://commons.wikimedia.org/wiki/File:Bach_Emaj_Violin_Concerto_-_2._Adagio_sempre_Piano.ogg',
    license: 'CC BY-SA 2.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/2.0/',
  },
}

export const recordingOptions = Object.fromEntries(Object.entries(recordings).map(([key, recording]) => [key, recording.title]))
export const recordingForMelody = Object.fromEntries(
  Object.entries(recordings).map(([key, recording]) => [recording.melody ?? key, key]),
)
export const defaultRecording = 'bach-arioso'
export const recordingLength = 32
