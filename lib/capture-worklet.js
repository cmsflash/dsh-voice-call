// Microphone capture for a call: resamples the context's rate to 24 kHz and
// posts PCM16 mono in 100 ms blocks. Plain JavaScript because the browser
// loads it as a worklet module, outside the plugin's bundle.
const TARGET = 24000

class Capture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.block = new Int16Array(TARGET / 10)
    this.filled = 0
    this.step = sampleRate / TARGET
    this.position = 0
  }

  process(inputs) {
    const channel = inputs[0]?.[0]
    if (!channel) return true
    while (this.position < channel.length) {
      const index = Math.floor(this.position)
      const next = Math.min(index + 1, channel.length - 1)
      const fraction = this.position - index
      const sample = Math.max(-1, Math.min(1, channel[index] * (1 - fraction) + channel[next] * fraction))
      this.block[this.filled++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff
      if (this.filled === this.block.length) {
        this.port.postMessage(this.block.slice().buffer)
        this.filled = 0
      }
      this.position += this.step
    }
    this.position -= channel.length
    return true
  }
}

registerProcessor('dsh-voice-call-capture', Capture)
