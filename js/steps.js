// How a step looks and sounds. The sounds are made here from filtered noise: no audio files.

export const STRIDE = 0.7; // metres a step

/** Head movement `far` metres into a walk: low as a foot lands, high mid-step, over to each foot in turn. */
export function sway(far, weight) {
  const phase = (far / STRIDE) * Math.PI;
  return {
    rise: (Math.abs(Math.sin(phase)) - 1) * 0.014 * weight, // metres
    side: Math.sin(phase) * 0.007 * weight,
    roll: Math.sin(phase) * 0.0012 * weight, // radians
  };
}

/** The floor under a spot: bedrooms are boarded, the rest is tiled. */
export function floorAt(plan, x, y) {
  const room = plan.rooms.find(({ area: [x1, y1, x2, y2] }) => x >= x1 && x <= x2 && y >= y1 && y <= y2);
  return room && /^Bedroom/.test(room.name) ? 'wood' : 'tile';
}

// Heel then sole, both muffled: the cut-off (Hz) and loudness of each, for a soft-shod step.
const SOUNDS = {
  tile: { heel: 380, sole: 1500, thud: 0.055, brush: 0.007 },
  wood: { heel: 230, sole: 800, thud: 0.06, brush: 0.004 },
};

/** Noise to cut the sounds from: white, or `dull` with most of the treble gone. */
function noiseBuffer(audio, seconds, dull) {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * seconds), audio.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    data[i] = dull ? last * 5 : white;
  }
  return buffer;
}

/** What footfalls are played through on this audio context: straight out, and a little off the walls. */
export function createRoom(audio) {
  const out = audio.createGain();
  out.connect(audio.destination);
  const echo = audio.createConvolver();
  const tail = audio.createBuffer(2, Math.ceil(audio.sampleRate * 0.25), audio.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = tail.getChannelData(c);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  echo.buffer = tail;
  const wet = audio.createGain();
  wet.gain.value = 0.16;
  out.connect(echo).connect(wet).connect(audio.destination);
  return { out, soft: noiseBuffer(audio, 0.6, true), bright: noiseBuffer(audio, 0.6, false) };
}

/** Schedules one footfall at time `at`. `foot` is -1 for the left and 1 for the right. */
export function footfall(audio, room, floor, weight, foot, at) {
  const { heel, sole, thud, brush } = SOUNDS[floor];
  const vary = (amount) => 1 + (Math.random() * 2 - 1) * amount; // no two steps alike
  const loud = (0.55 + 0.45 * weight) * vary(0.18);
  const side = audio.createStereoPanner();
  side.pan.value = foot * 0.14;
  side.connect(room.out);

  function burst(buffer, frequency, level, start, rise, length) {
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency * vary(0.15);
    filter.Q.value = 0.5;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(level, start + rise); // eased in: no click
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(filter).connect(gain).connect(side);
    source.start(start, Math.random() * 0.3);
    source.stop(start + length);
  }

  burst(room.soft, heel, thud * loud, at, 0.012, 0.13);
  burst(room.bright, sole, brush * loud, at + 0.05 * vary(0.25), 0.025, 0.11);
}

export function createSteps() {
  let audio = null;
  let room = null;
  let foot = 1;

  /** Browsers allow sound only after a click or key press: call this from one. */
  function wake() {
    if (!window.AudioContext) return;
    if (!audio) {
      audio = new AudioContext();
      room = createRoom(audio);
    }
    if (audio.state === 'suspended') audio.resume();
  }

  /** One footfall on 'tile' or 'wood'; `weight` from 0 to 1 is how briskly. */
  function step(floor, weight) {
    if (audio?.state !== 'running' || weight <= 0) return;
    foot = -foot;
    footfall(audio, room, floor, weight, foot, audio.currentTime + 0.005);
  }

  return { wake, step };
}
