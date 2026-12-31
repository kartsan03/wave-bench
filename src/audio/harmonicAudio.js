// The first explicit Sound interaction owns creation and resumption.
export function harmonicAudio() {
  let context, output, enabled = false;
  function note(hz, offset, duration, level) {
    if (!enabled) return;
    const t = context.currentTime + 0.008 + offset;
    for (const [type, gain] of [['sine', level], ['triangle', level * 0.15]]) {
      const osc = context.createOscillator();
      const amp = context.createGain();
      osc.type = type;
      osc.frequency.value = hz;
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(gain, t + 0.028);
      amp.gain.exponentialRampToValueAtTime(gain * 0.48, t + 0.14);
      amp.gain.setValueAtTime(gain * 0.48, t + duration * 0.38);
      amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(amp).connect(output);
      osc.start(t);
      osc.stop(t + duration + 0.01);
      osc.onended = () => { osc.disconnect(); amp.disconnect(); };
    }
  }
  function toggle() {
    if (!context) context = new AudioContext();
    enabled = !enabled;
    if (enabled) {
      if (context.state === 'suspended') context.resume();
      output = context.createGain();
      output.connect(context.destination);
      output.gain.value = 0.6;
      note(220, 0, 0.66, 0.12);
    } else {
      const bus = output;
      bus.gain.setTargetAtTime(0, context.currentTime, 0.012);
      setTimeout(() => bus.disconnect(), 150);
    }
    return enabled;
  }
  return {
    toggle,
    pluck(ratio) { note(165 * ratio, 0, 0.6, 0.1); },
    lock() {
      [165, 247.5, 330, 412.5].forEach((hz, i) => note(hz, i * 0.045, 1.9, 0.087 - 0.011 * i));
    }
  };
}
