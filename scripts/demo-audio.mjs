// Original instrumental loops for verifying native playback without artist recordings.
export function makeDemo(variant) {
  const rate = 16000;
  const beat = 60 / (88 + variant * 4);
  const samples = Math.round(rate * beat * 32);
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(samples * 2, 40);
  const sine = (cycles) => Math.sin(2 * Math.PI * cycles);
  let seed = 19;
  for (let i = 0; i < samples; i++) {
    const t = i / rate;
    const step = Math.floor(t / beat);
    const phase = t % beat;
    const eighth = t % (beat / 2);
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    const kick = sine(43 * phase + 2 * (1 - Math.exp(-25 * phase))) * Math.exp(-18 * phase) * (step % 2 ? .16 : .48);
    const snare = step % 2 ? noise * Math.exp(-29 * phase) * .28 : 0;
    const bass = [55, 55, 49, 65.4][(step + variant) % 4];
    const keys = (sine(t * bass * 4) + sine(t * bass * 4 * 1.1892)) * Math.exp(-8 * eighth) * .07;
    const mix = kick + snare + keys + noise * Math.exp(-75 * eighth) * .12 + sine(t * bass) * Math.exp(-3.5 * phase) * .22;
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix)) * 30000), 44 + i * 2);
  }
  return wav;
}

