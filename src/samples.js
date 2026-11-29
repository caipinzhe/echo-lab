const files = import.meta.glob('./samples/*/*.mp3', { eager: true, import: 'default', query: '?inline' })
const recordings = import.meta.glob('./recordings/*.mp3', { eager: true, import: 'default', query: '?url' })

export function recordingUrl(key) {
  return recordings['./recordings/' + key + '.mp3']
}

export const sampleVoices = {
  violin: { lowestMidi: 55, attack: 0.044, tail: 0.18 },
  flute: { lowestMidi: 60, attack: 0.025, tail: 0.15 },
  clarinet: { lowestMidi: 50, attack: 0.025, tail: 0.17 },
  guitar: { lowestMidi: 40, attack: 0.008, tail: 0.29 },
}

export async function decodeSamples(context) {
  const notes = await Promise.allSettled(Object.entries(files).map(async ([path, encoded]) => {
    const [, , instrument, filename] = path.split('/')
    const midi = Number.parseInt(filename, 10)
    const bytes = Uint8Array.from(atob(encoded.slice(encoded.indexOf(',') + 1)), char => char.charCodeAt(0))
    const buffer = await context.decodeAudioData(bytes.buffer)
    return { instrument, midi, buffer }
  }))
  const banks = {}
  for (const note of notes) {
    if (note.status !== 'fulfilled') continue
    const { instrument, midi, buffer } = note.value
    const bank = banks[instrument] ??= []
    bank.push({ midi, buffer })
  }
  return banks
}
