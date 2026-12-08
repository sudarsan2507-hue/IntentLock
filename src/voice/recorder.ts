/**
 * Records raw microphone samples. The browser's automatic gain, noise suppression
 * and echo cancellation are switched off, because they reshape exactly the things
 * we measure (loudness, breathiness, pauses).
 */
export interface Recording {
  samples: Float32Array;
  sampleRate: number;
}

export interface Recorder {
  stop: () => Recording;
  cancel: () => void;
}

export async function startRecording(onLevel: (rms: number) => void): Promise<Recorder> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
  });
  let ctx: AudioContext;
  try {
    ctx = new AudioContext();
    // Some browsers start the context suspended until a user gesture has been seen.
    if (ctx.state === 'suspended') await ctx.resume();
  } catch (e) {
    stream.getTracks().forEach((t) => t.stop());
    throw e;
  }
  const source = ctx.createMediaStreamSource(stream);
  // ScriptProcessorNode is deprecated but is still the one capture path every browser supports.
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const chunks: Float32Array[] = [];
  node.onaudioprocess = (e) => {
    const data = e.inputBuffer.getChannelData(0);
    chunks.push(new Float32Array(data));
    let s = 0;
    for (let i = 0; i < data.length; i++) s += data[i] * data[i];
    onLevel(Math.sqrt(s / data.length));
  };
  source.connect(node);
  // Some browsers only run the processor when it is connected to an output; route it through silence.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  node.connect(mute).connect(ctx.destination);

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    node.onaudioprocess = null;
    node.disconnect();
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close();
  };
  return {
    stop: () => {
      release();
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const samples = new Float32Array(total);
      let off = 0;
      for (const c of chunks) {
        samples.set(c, off);
        off += c.length;
      }
      return { samples, sampleRate: ctx.sampleRate };
    },
    cancel: release,
  };
}
