// The foley table. Each prop makes one sound; the turntable toggles its record.
export type PropId = 'bell' | 'phone' | 'door_slam' | 'door_open' | 'knock' | 'motor' | 'motor_up' | 'gears' | 'siren' | 'horn' | 'squeal' | 'punch' | 'gunshot' | 'cowbell' | 'coconuts' | 'thunder' | 'wind' | 'bird' | 'cellophane';
// 'motor_stop' is not a prop: it is the turntable lifted while the record plays.
export type Action = PropId | 'motor_stop';
export interface Prop { id: PropId; tag: string; key: string; sfx: string; real: string; decoy?: boolean }
export const PROPS: Prop[] = [
  { id: 'bell', tag: 'Phone bell', key: '1', sfx: 'bell', real: 'a telephone ringer box on the table' },
  { id: 'phone', tag: 'Receiver', key: '2', sfx: 'phone', real: 'a real candlestick telephone' },
  { id: 'door_slam', tag: 'Slam board', key: '3', sfx: 'door_slam', real: 'a hinged plank that slams like a door' },
  { id: 'door_open', tag: 'Door', key: '4', sfx: 'door_open', real: 'a small real door on a frame' },
  { id: 'knock', tag: 'Knock block', key: '5', sfx: 'knock', real: 'a wooden block to knock on' },
  { id: 'motor', tag: 'Motor record', key: '6', sfx: 'motor', real: 'a sound-effects record of a truck motor on a turntable' },
  { id: 'motor_up', tag: 'Volume', key: '7', sfx: 'motor_up', real: 'the turntable volume knob' },
  { id: 'gears', tag: 'Gear box', key: '8', sfx: 'gears', real: 'a ratchet that grinds like gears' },
  { id: 'siren', tag: 'Siren crank', key: '9', sfx: 'siren', real: 'a hand-cranked siren' },
  { id: 'horn', tag: 'Auto horn', key: '0', sfx: 'horn', real: 'an old car horn' },
  { id: 'squeal', tag: 'Brake squeal', key: 'q', sfx: 'squeal', real: 'a wet cork rubbed on glass' },
  { id: 'punch', tag: 'Punch', key: 'w', sfx: 'punch', real: 'a fist into a leather chamois' },
  { id: 'gunshot', tag: 'Pistol', key: 'e', sfx: 'gunshot', real: 'a blank starter pistol' },
  { id: 'cowbell', tag: 'Cow bell', key: 'a', sfx: 'cowbell', real: 'a cow bell', decoy: true },
  { id: 'coconuts', tag: 'Coconuts', key: 's', sfx: 'coconuts', real: 'coconut shells for horse hooves', decoy: true },
  { id: 'thunder', tag: 'Thunder sheet', key: 'd', sfx: 'thunder', real: 'a hanging steel thunder sheet', decoy: true },
  { id: 'wind', tag: 'Wind machine', key: 'f', sfx: 'wind', real: 'a canvas over a turning drum', decoy: true },
  { id: 'bird', tag: 'Bird whistle', key: 'g', sfx: 'bird', real: 'a water bird whistle', decoy: true },
  { id: 'cellophane', tag: 'Cellophane', key: 'h', sfx: 'cellophane', real: 'cellophane crumpled for fire', decoy: true },
];
export const PROP_BY_KEY = new Map(PROPS.map(p => [p.key, p]));
export const PROP_BY_ID = new Map(PROPS.map(p => [p.id, p]));
// How long a sound holds the floor before the next line may start (s).
export const HOLD: Record<string, number> = { bell: 1.25, phone: 0.35, hangup: 0.4, door_slam: 0.45, door_open: 1.3, knock: 0.85, motor: 1.4, motor_run: 1.0, motor_up: 1.2, motor_stop: 1.8, gears: 0.7, siren: 1.8, horn: 0.6, horn_long: 1.2, squeal: 1.2, punch: 0.25, gunshot: 0.7, cowbell: 1.0, coconuts: 1.1, thunder: 1.6, wind: 1.6, bird: 0.8, cellophane: 1.2 };
