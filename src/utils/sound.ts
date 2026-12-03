import type { OutcomeCode } from '../types/baseball';

let audioCtx: AudioContext | null = null;
let musicMasterGain: GainNode | null = null;
let sfxMasterGain: GainNode | null = null;
let activeOrganChannel: GainNode | null = null;
let musicLoopTimer: number | null = null;
let vendorTimer: number | null = null;
let organTrackIndex = 0;
let lastOrganTriggerMs = 0;

export interface VendorShoutEvent {
  id: number;
  text: string;
  side: 'left' | 'right';
}

const VENDOR_CALLS: { lead: string; tag: string; badge: string }[] = [
  { lead: '¡Hot dogs!', tag: '¡Pidan sus hot dogs calientitos!', badge: '¡Hot dogs calientitos!' },
  { lead: '¡Soda!', tag: '¡Soda bien fría!', badge: '¡Soda bien fría!' },
  { lead: '¡Cacahuates!', tag: '¡Cacahuates tostados con sal!', badge: '¡Cacahuates tostados!' },
  { lead: '¡Nachos!', tag: '¡Nachos con queso y jalapeño!', badge: '¡Nachos con queso!' },
  { lead: '¡Tostilocos!', tag: '¡Tostilocos preparados!', badge: '¡Tostilocos preparados!' },
  { lead: '¡Palomitas!', tag: '¡Palomitas recién hechas!', badge: '¡Palomitas frescas!' },
  { lead: '¡Agua fresca!', tag: '¡Agua y soda bien helada!', badge: '¡Agua y soda helada!' },
];

interface VendorVoiceProfile {
  pitchLead: number;
  pitchTag: number;
  rateLead: number;
  rateTag: number;
  volume: number;
}

const VENDOR_PROFILES: VendorVoiceProfile[] = [
  { pitchLead: 1.24, pitchTag: 1.06, rateLead: 0.94, rateTag: 1.12, volume: 0.45 },
  { pitchLead: 0.82, pitchTag: 0.92, rateLead: 0.9, rateTag: 1.04, volume: 0.48 },
  { pitchLead: 1.34, pitchTag: 1.16, rateLead: 1.05, rateTag: 1.18, volume: 0.42 },
  { pitchLead: 0.96, pitchTag: 0.8, rateLead: 0.98, rateTag: 1.08, volume: 0.46 },
];

let cachedEsVoices: SpeechSynthesisVoice[] = [];
let vendorCycleIndex = 0;

function refreshSpanishVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  const spanish = voices.filter((v) => v.lang.toLowerCase().startsWith('es'));
  spanish.sort((a, b) => {
    const score = (v: SpeechSynthesisVoice) => {
      const n = v.name.toLowerCase();
      let s = v.lang.toLowerCase().startsWith('es-mx')
        ? 4
        : v.lang.toLowerCase().startsWith('es-419')
          ? 3
          : 1;
      if (
        n.includes('enhanced') ||
        n.includes('premium') ||
        n.includes('natural') ||
        n.includes('google')
      ) {
        s += 5;
      }
      return s;
    };
    return score(b) - score(a);
  });
  cachedEsVoices = spanish;
  return spanish;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  refreshSpanishVoices();
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshSpanishVoices);
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
    musicMasterGain = audioCtx.createGain();
    musicMasterGain.gain.value = 1;
    musicMasterGain.connect(audioCtx.destination);

    sfxMasterGain = audioCtx.createGain();
    sfxMasterGain.gain.value = 1;
    sfxMasterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function resetOrganChannel(): { ctx: AudioContext; channel: GainNode } | null {
  const ctx = getAudioContext();
  if (!ctx || !musicMasterGain) return null;
  if (activeOrganChannel) {
    try {
      activeOrganChannel.gain.cancelScheduledValues(ctx.currentTime);
      activeOrganChannel.gain.setValueAtTime(0, ctx.currentTime);
      activeOrganChannel.disconnect();
    } catch {
      // Ignore already-disconnected nodes
    }
    activeOrganChannel = null;
  }
  const channel = ctx.createGain();
  channel.gain.value = 1;
  channel.connect(musicMasterGain);
  activeOrganChannel = channel;
  return { ctx, channel };
}

export function silenceOrganImmediately(): void {
  if (!audioCtx || !activeOrganChannel) return;
  try {
    activeOrganChannel.gain.cancelScheduledValues(audioCtx.currentTime);
    activeOrganChannel.gain.setValueAtTime(0, audioCtx.currentTime);
    activeOrganChannel.disconnect();
  } catch {
    // Ignore
  }
  activeOrganChannel = null;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainPeak = 0.14,
  delay = 0,
  targetNode?: AudioNode | null,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = targetNode ?? sfxMasterGain ?? ctx.destination;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Sintetiza sonido de afición (rugido, aplausos, murmullo o palmas) usando ruido filtrado */
function playCrowdReaction(
  intensity: 'roar' | 'cheer' | 'applause' | 'groan' | 'murmur' | 'clap',
  duration = 1.2,
  delay = 0.06,
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const dest = sfxMasterGain ?? ctx.destination;
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  const start = ctx.currentTime + delay;

  if (intensity === 'roar') {
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, start);
    filter.frequency.exponentialRampToValueAtTime(1450, start + duration * 0.45);
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.28, start + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.18, start + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  } else if (intensity === 'cheer') {
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, start);
    filter.Q.value = 0.9;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.2, start + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  } else if (intensity === 'applause' || intensity === 'clap') {
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(intensity === 'clap' ? 1700 : 1400, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(intensity === 'clap' ? 0.16 : 0.14, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  } else if (intensity === 'groan') {
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, start);
    filter.frequency.exponentialRampToValueAtTime(240, start + duration);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.18, start + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  } else {
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, start);
    filter.Q.value = 1.0;
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(0.075, start + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  }

  source.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  source.start(start);
  source.stop(start + duration + 0.02);
}

function playBatCrack(): void {
  playTone(135, 0.06, 'sawtooth', 0.22, 0);
  playTone(420, 0.045, 'square', 0.12, 0.005);
}

function playOrganNote(
  freq: number,
  duration: number,
  delay: number,
  vol = 0.055,
  targetNode?: AudioNode | null,
): void {
  playTone(freq, duration, 'triangle', vol, delay, targetNode);
  playTone(freq * 2, duration * 0.85, 'sine', vol * 0.42, delay, targetNode);
  playTone(freq * 0.5, duration * 0.9, 'sine', vol * 0.25, delay, targetNode);
}

const ORGAN_TRACKS: [number, number, number][][] = [
  // 1. Take Me Out to the Ball Game
  [
    [261.63, 0.28, 0.0],
    [523.25, 0.16, 0.3],
    [440.0, 0.16, 0.48],
    [392.0, 0.16, 0.66],
    [329.63, 0.16, 0.84],
    [392.0, 0.34, 1.02],
    [293.66, 0.42, 1.4],
    [261.63, 0.28, 1.9],
    [523.25, 0.16, 2.2],
    [440.0, 0.16, 2.38],
    [392.0, 0.16, 2.56],
    [329.63, 0.16, 2.74],
    [392.0, 0.5, 2.92],
  ],
  // 2. Jarabe Tapatío / Ambiente de Barrio
  [
    [523.25, 0.14, 0.0],
    [587.33, 0.14, 0.16],
    [659.25, 0.14, 0.32],
    [523.25, 0.14, 0.48],
    [587.33, 0.14, 0.64],
    [659.25, 0.14, 0.8],
    [698.46, 0.14, 0.96],
    [783.99, 0.28, 1.12],
    [659.25, 0.16, 1.44],
    [587.33, 0.16, 1.62],
    [523.25, 0.36, 1.8],
  ],
  // 3. Charge! + Palmas de estadio
  [
    [392.0, 0.12, 0.0],
    [523.25, 0.12, 0.13],
    [659.25, 0.12, 0.26],
    [783.99, 0.18, 0.39],
    [659.25, 0.11, 0.6],
    [783.99, 0.36, 0.73],
  ],
  // 4. Riff ¡Vamos Equipo!
  [
    [440.0, 0.15, 0.0],
    [440.0, 0.12, 0.18],
    [523.25, 0.15, 0.34],
    [587.33, 0.18, 0.52],
    [659.25, 0.18, 0.74],
    [587.33, 0.14, 0.96],
    [523.25, 0.14, 1.14],
    [659.25, 0.36, 1.32],
  ],
  // 5. Cielito Lindo (frase festiva)
  [
    [659.25, 0.22, 0.0],
    [659.25, 0.14, 0.24],
    [587.33, 0.14, 0.4],
    [523.25, 0.22, 0.56],
    [587.33, 0.16, 0.8],
    [659.25, 0.22, 0.98],
    [523.25, 0.18, 1.24],
    [440.0, 0.36, 1.44],
  ],
];

function playOrganTrack(track: [number, number, number][], vol: number): void {
  const res = resetOrganChannel();
  if (!res) return;
  lastOrganTriggerMs = Date.now();
  for (const [f, d, t] of track) {
    playOrganNote(f, d, t, vol, res.channel);
  }
}

/** Fanfarria clásica de órgano de estadio ("Charge!" / Celebración) */
export function playOrganCharge(enabled: boolean): void {
  if (!enabled) return;
  playOrganTrack(ORGAN_TRACKS[2], 0.075);
}

/** Riff alegre de cambio de entrada al órgano de béisbol */
export function playOrganInningChange(enabled: boolean): void {
  if (!enabled) return;
  const track = ORGAN_TRACKS[organTrackIndex % ORGAN_TRACKS.length];
  organTrackIndex += 1;
  playOrganTrack(track, 0.055);
}

/** Dispara de inmediato una melodía de órgano (por ejemplo al encender el botón Órgano ON) */
export function triggerOrganRiff(enabled: boolean, soundEnabled = true): void {
  if (!enabled) return;
  const trackIdx = organTrackIndex % ORGAN_TRACKS.length;
  const track = ORGAN_TRACKS[trackIdx];
  organTrackIndex += 1;
  playOrganTrack(track, 0.052);
  if (trackIdx === 2 && soundEnabled) {
    playCrowdReaction('clap', 0.12, 1.15);
    playCrowdReaction('clap', 0.12, 1.35);
    playCrowdReaction('clap', 0.14, 1.55);
  }
}

/** Bucle de música de estadio rotando entre 5 melodías de órgano sin solaparse */
export function startStadiumMusicLoop(enabled: boolean, soundEnabled = true): void {
  stopStadiumMusicLoop(false);
  if (!enabled || typeof window === 'undefined') return;
  musicLoopTimer = window.setInterval(() => {
    if (Date.now() - lastOrganTriggerMs < 6500) return;
    triggerOrganRiff(true, soundEnabled);
  }, 8500);
}

export function stopStadiumMusicLoop(silenceNow = true): void {
  if (musicLoopTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(musicLoopTimer);
    musicLoopTimer = null;
  }
  if (silenceNow) {
    silenceOrganImmediately();
  }
}

function speakVendorCall(lead: string, tag: string): void {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    if (!synth || synth.speaking) return;

    const esVoices = cachedEsVoices.length ? cachedEsVoices : refreshSpanishVoices();
    const profile = VENDOR_PROFILES[vendorCycleIndex % VENDOR_PROFILES.length];
    const chosenVoice = esVoices.length
      ? esVoices[vendorCycleIndex % esVoices.length]
      : undefined;
    vendorCycleIndex += 1;

    const u1 = new SpeechSynthesisUtterance(lead);
    const u2 = new SpeechSynthesisUtterance(tag);
    for (const u of [u1, u2]) {
      if (chosenVoice) u.voice = chosenVoice;
      u.lang = chosenVoice?.lang ?? 'es-MX';
      u.volume = profile.volume;
    }
    u1.pitch = profile.pitchLead;
    u1.rate = profile.rateLead;
    u2.pitch = profile.pitchTag;
    u2.rate = profile.rateTag;

    synth.speak(u1);
    synth.speak(u2);
  } catch {
    // Ignore speech synthesis errors on unsupported environments
  }
}

/** Pregones aleatorios de vendedores del estadio ("¡Hot dogs!", "¡Soda!", etc.) */
export function startVendorCallsLoop(
  vendorsEnabled: boolean,
  soundEnabled: boolean,
  onVendorCall: (event: VendorShoutEvent) => void,
): void {
  stopVendorCallsLoop();
  if (!vendorsEnabled || typeof window === 'undefined') return;

  const scheduleNext = (delayMs: number) => {
    vendorTimer = window.setTimeout(() => {
      const pick = VENDOR_CALLS[Math.floor(Math.random() * VENDOR_CALLS.length)];
      const side: 'left' | 'right' = Math.random() < 0.5 ? 'left' : 'right';
      if (soundEnabled) {
        playCrowdReaction('murmur', 0.9, 0);
      }
      speakVendorCall(pick.lead, pick.tag);
      onVendorCall({
        id: Date.now(),
        text: pick.badge,
        side,
      });
      const nextDelay = 15000 + Math.floor(Math.random() * 10000);
      scheduleNext(nextDelay);
    }, delayMs);
  };

  scheduleNext(9000);
}

export function stopVendorCallsLoop(): void {
  if (vendorTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(vendorTimer);
    vendorTimer = null;
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // Ignore
  }
}

export function playCardDrawSlideSound(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (ctx && sfxMasterGain) {
    try {
      const dur = 0.095;
      const sampleCount = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(2800, ctx.currentTime + dur);
      filter.Q.value = 1.4;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(sfxMasterGain);
      src.start();
    } catch {
      // Ignore audio errors
    }
  }
  playTone(290, 0.04, 'triangle', 0.055, 0.01);
}

export function playCardFlipSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(420, 0.032, 'triangle', 0.075, 0);
  playTone(680, 0.05, 'triangle', 0.085, 0.03);
}

export function playTacticalArmSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(440, 0.05, 'sine', 0.08, 0);
  playTone(660, 0.07, 'sine', 0.09, 0.045);
}

export function playJokerSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(380, 0.06, 'triangle', 0.11, 0);
  playTone(620, 0.06, 'triangle', 0.11, 0.06);
  playTone(480, 0.06, 'square', 0.08, 0.12);
  playTone(840, 0.14, 'triangle', 0.12, 0.18);
}

/** Golpe seco del lanzamiento en la mascota del catcher */
export function playMittPopSound(enabled: boolean, isStrike: boolean): void {
  if (!enabled) return;
  playTone(isStrike ? 115 : 95, 0.065, 'triangle', isStrike ? 0.22 : 0.14, 0);
  playTone(isStrike ? 260 : 180, 0.035, 'square', 0.07, 0.008);
}

/** Batazo resonante estilo Perfect-Perfect de MLB The Show */
export function playPerfectCrackSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(155, 0.08, 'sawtooth', 0.28, 0);
  playTone(540, 0.05, 'square', 0.18, 0.004);
  playTone(880, 0.06, 'triangle', 0.12, 0.01);
}

export function playOutcomeSound(
  code: OutcomeCode,
  soundEnabled: boolean,
  musicEnabled: boolean,
  isWalkOff = false,
): void {
  if (!soundEnabled && !musicEnabled) return;

  if (isWalkOff || code === 'HR') {
    if (soundEnabled) {
      playBatCrack();
      playTone(146.83, 0.55, 'sawtooth', 0.12, 0.08);
      playTone(220.0, 0.55, 'sawtooth', 0.09, 0.08);
      playCrowdReaction('roar', 2.0, 0.1);
    }
    if (musicEnabled) {
      playOrganCharge(true);
    }
    return;
  }

  switch (code) {
    case '3B':
    case '2B':
      if (soundEnabled) {
        playBatCrack();
        playCrowdReaction('cheer', 1.3, 0.08);
      }
      if (musicEnabled) {
        playOrganTrack([[587.33, 0.12, 0.1], [880.0, 0.26, 0.24]], 0.06);
      }
      break;
    case '1B':
    case 'SF':
      if (soundEnabled) {
        playBatCrack();
        playCrowdReaction('applause', 0.9, 0.08);
      }
      break;
    case 'BB':
    case 'HBP':
      if (soundEnabled) {
        playTone(440, 0.1, 'sine', 0.09, 0);
        playTone(554.37, 0.14, 'sine', 0.09, 0.1);
        playCrowdReaction('applause', 0.65, 0.08);
      }
      break;
    case 'ERR':
    case 'WP':
      if (soundEnabled) {
        playTone(310, 0.08, 'triangle', 0.1, 0);
        playTone(465, 0.11, 'triangle', 0.1, 0.08);
        playCrowdReaction('cheer', 0.7, 0.08);
      }
      break;
    case 'BUNT':
      if (soundEnabled) {
        playTone(240, 0.05, 'triangle', 0.1, 0);
        playCrowdReaction('applause', 0.7, 0.08);
      }
      break;
    case 'DP':
      if (soundEnabled) {
        playTone(140, 0.06, 'triangle', 0.15, 0);
        playTone(165, 0.07, 'triangle', 0.15, 0.12);
        playCrowdReaction('cheer', 1.1, 0.16);
      }
      break;
    case 'SO':
      if (soundEnabled) {
        playTone(290, 0.09, 'sawtooth', 0.08, 0);
        playTone(185, 0.18, 'sawtooth', 0.1, 0.09);
        playCrowdReaction('groan', 0.85, 0.12);
      }
      break;
    default:
      if (soundEnabled) {
        playTone(230, 0.08, 'triangle', 0.09, 0);
        playCrowdReaction('murmur', 0.65, 0.06);
      }
      break;
  }
}
