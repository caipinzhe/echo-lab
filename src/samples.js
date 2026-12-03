const files = import.meta.glob('./samples/*/*.mp3', { eager: true, import: 'default', query: '?url' })
const recordings = import.meta.glob('./recordings/*.mp3', { eager: true, import: 'default', query: '?url' })

const sampleFiles = {}
for (const [path, url] of Object.entries(files)) {
  const [, , instrument, filename] = path.split('/')
  const bank = sampleFiles[instrument] ??= []
  bank.push({ midi: Number.parseInt(filename, 10), url })
}

export function recordingUrl(key) {
  return recordings['./recordings/' + key + '.mp3']
}

export const sampleVoices = {
  piano: { lowestMidi: 36, attack: 0.012, tail: 0.29 },
  violin: { lowestMidi: 55, attack: 0.044, tail: 0.18 },
  flute: { lowestMidi: 60, attack: 0.025, tail: 0.15 },
  clarinet: { lowestMidi: 50, attack: 0.025, tail: 0.17 },
  cello: { lowestMidi: 36, attack: 0.04, tail: 0.22 },
  harp: { lowestMidi: 28, attack: 0.009, tail: 0.32 },
  guitar: { lowestMidi: 40, attack: 0.008, tail: 0.29 },
  xylophone: { lowestMidi: 67, attack: 0.005, tail: 0.15 },
}

export function decodeSamples(context, instrument) {
  return Promise.all(sampleFiles[instrument].map(async ({ midi, url }) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error('无法载入乐器声音。')
    const buffer = await context.decodeAudioData(await response.arrayBuffer())
    return { midi, buffer }
  }))
}
