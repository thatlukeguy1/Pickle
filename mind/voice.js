// Pickle's dino noises. Each is a few short notes: [start Hz, end Hz, seconds, gap after].
const NOISES = {
  chirp: [[620, 980, 0.09, 0.03], [760, 1180, 0.11, 0]],
  trill: [[700, 1050, 0.07, 0.02], [860, 1240, 0.07, 0.02], [1000, 1480, 0.07, 0.02], [1200, 1700, 0.16, 0]],
  purr: [[210, 240, 0.12, 0.02], [230, 205, 0.12, 0.02], [205, 245, 0.12, 0.02], [240, 190, 0.2, 0]],
  grumble: [[260, 170, 0.18, 0.04], [200, 130, 0.28, 0]],
  squeak: [[1300, 1900, 0.08, 0.03], [1700, 1200, 0.12, 0]],
  yawn: [[420, 760, 0.28, 0], [760, 260, 0.55, 0]],
};
export const NOISE_NAMES = Object.keys(NOISES);

export function noise(audio, name) {
  let at = audio.currentTime + 0.02;
  for (const [from, to, secs, gap] of NOISES[name] ?? []) {
    const tone = audio.createOscillator(), soft = audio.createGain(), warm = audio.createBiquadFilter();
    tone.type = name === "purr" || name === "grumble" ? "sawtooth" : "triangle";
    warm.type = "lowpass"; warm.frequency.value = 2600;
    tone.frequency.setValueAtTime(from, at); tone.frequency.exponentialRampToValueAtTime(to, at + secs);
    soft.gain.setValueAtTime(0.0001, at); soft.gain.exponentialRampToValueAtTime(0.16, at + secs * 0.2);
    soft.gain.exponentialRampToValueAtTime(0.0001, at + secs);
    tone.connect(warm).connect(soft).connect(audio.destination);
    tone.start(at); tone.stop(at + secs + 0.02);
    at += secs + gap;
  }
}
