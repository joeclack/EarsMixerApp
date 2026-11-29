import type { Socket } from './client';
import { emptyPreferences } from './model';
export const DEMO_URL = 'http://demo.earsmixer.invalid/';
// The demo desk. Colours are the main shades of the server's channel palette
// (lib/channel-colours.js), so the demo looks like a real desk. The band stays
// uncoloured and the vocals, MC and playback show off channel colours.
const RED = '#e5484d', ORANGE = '#f76b15', YELLOW = '#f5c518', GREEN = '#30a46c', BLUE = '#0090ff', PURPLE = '#8e4ec6', PINK = '#d6409f', GREY = '#80838d';
const channels: { label: string; colour?: string }[] = [
  { label: 'Kick' }, { label: 'Snare Top' }, { label: 'Snare Btm' }, { label: 'Hi-hat' },
  { label: 'Rack Tom' }, { label: 'Floor Tom' }, { label: 'OH L' }, { label: 'OH R' },
  { label: 'Bass' }, { label: 'Gtr 1' }, { label: 'Gtr 2' }, { label: 'Acoustic' }, { label: 'Keys L' }, { label: 'Keys R' },
  { label: 'Track L' }, { label: 'Track R' }, { label: 'Click' }, { label: 'Cues', colour: GREY },
  { label: 'Vox 1', colour: RED }, { label: 'Vox 2', colour: GREEN }, { label: 'Vox 3', colour: BLUE },
  { label: 'Vox 4', colour: ORANGE }, { label: 'Vox 5', colour: PURPLE }, { label: 'MC', colour: YELLOW },
  { label: 'Spotify', colour: PINK }, { label: 'Talkback', colour: GREY },
];
const CHANNEL_COUNT = channels.length;
// Channel numbers, 1-based, for the templates below.
const ch = (from: number, to = from) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const DRUMS = ch(1, 8), GUITARS = ch(10, 12), KEYS = ch(13, 14), TRACKS = ch(15, 16), VOCALS = ch(19, 23), BACKING_VOCALS = ch(20, 23);
export const demoTemplates = [{ id: 'd'.repeat(64), name: 'Full band' }, { id: 'e'.repeat(64), name: 'Vocals' }];
export function demoTemplate(id: string) {
  if (!demoTemplates.some(template => template.id === id)) throw new Error('Template not found.');
  const all = ch(1, CHANNEL_COUNT);
  if (id[0] === 'd') {
    // Full band: the desk's order, with each section on one group fader.
    return { ...emptyPreferences(), channelOrder: all, hidden: [],
      globalGroups: [{ id: 1, name: 'Drums', members: DRUMS }, { id: 2, name: 'Guitars', members: GUITARS }, { id: 3, name: 'Keys', members: KEYS },
        { id: 4, name: 'Tracks', members: TRACKS }, { id: 5, name: 'Vocals', members: VOCALS }] };
  }
  // Vocals: singers first, then the MC and what keeps them in time.
  const first = [...VOCALS, 24, 17, 18];
  return { ...emptyPreferences(), channelOrder: [...first, ...all.filter(n => !first.includes(n))],
    // One layout for any mix, like templates from the server.
    hidden: [25],
    globalGroups: [{ id: 1, name: 'Backing vocals', members: BACKING_VOCALS }, { id: 2, name: 'Drums', members: DRUMS }, { id: 3, name: 'Tracks', members: TRACKS }] };
}
// Implements the same protocol locally. No WebSocket or HTTP connection exists.
export function createDemoSocket(): Socket {
  let closed = false;
  let requestId = 0;
  const values = new Map<string, number | boolean>();
  const deliver = (message: object) => queueMicrotask(() => { if (!closed) socket.onmessage?.({ data: JSON.stringify(message) }); });
  const socket: Socket = {
    readyState: 0, onopen: null, onclose: null, onerror: null, onmessage: null,
    close() { closed = true; socket.readyState = 3; },
    send(raw) {
      if (closed) return;
      const message = JSON.parse(raw);
      // The demo engineer sees every request a few seconds after it is sent.
      if (message.request) {
        const id = ++requestId, at = Date.now();
        deliver({ requestSent: { id, kind: message.request.kind ?? null, text: String(message.request.text || ''), at } });
        setTimeout(() => deliver({ requestAcknowledged: { id } }), 3000);
        return;
      }
      // Sends use dB for levels, -1..1 for pan and true when on, like the server.
      const body = message.get ?? message.set;
      const { channel, mix, parameter } = body && typeof body === 'object' ? body : {} as Record<string, unknown>;
      if (!Number.isInteger(channel) || !Number.isInteger(mix) || channel < 1 || channel > CHANNEL_COUNT || mix < 1 || mix > 4 ||
        (parameter !== 'level' && parameter !== 'pan' && parameter !== 'on')) return;
      const key = channel + '/' + mix + '/' + parameter;
      if (message.set && (parameter === 'on' ? typeof body.value === 'boolean' : Number.isFinite(body.value))) values.set(key, body.value);
      const value = values.get(key) ?? (parameter === 'pan' ? 0 : parameter === 'on' ? true : -28 + ((channel * 7 + mix * 3) % 25));
      deliver({ send: { channel, mix, parameter, value } });
    },
  };
  setTimeout(() => {
    if (closed) return;
    socket.readyState = 1; socket.onopen?.();
    deliver({ config: { channels: channels.map(({ label, colour }, index) => ({ channel: index + 1, label, order: index + 1, ...(colour && { colour }) })),
      aux: ['Drums', 'Vocals', 'Guitar', 'Keys'].map((label, index) => ({ channel: index + 1, label, colour: '#48D8C4', stereo: true })), snapshot: 'Demo',
      desk: { type: 'demo', label: 'Demo desk', mixLabel: 'AUX', capabilities: { pan: true, mute: true } } } });
  }, 0);
  return socket;
}
