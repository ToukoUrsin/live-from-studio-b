// What each table object is in the show: the sound prop it plays and the label on its insert.
export interface PropInfo { id: string; prop: string; label: string; toy?: 'cow' | 'storm' | 'horse' | 'fire' }
// Episode 2 (The Lost Mine) dressing. Episode 1 re-labels the same table.
export const EP2_PROPS: PropInfo[] = [
  { id: 't_motor', prop: 'motor', label: 'MOTOR' },
  { id: 't_motor_up', prop: 'motor_up', label: 'MOTOR UP' },
  { id: 't_motor_stop', prop: 'motor_stop', label: 'MOTOR STOP' },
  { id: 't_door_open', prop: 'door_open', label: 'DOOR OPEN' },
  { id: 't_door_slam', prop: 'door_slam', label: 'DOOR SLAM' },
  { id: 't_knock', prop: 'knock', label: 'KNOCK' },
  { id: 't_horn', prop: 'horn', label: 'AUTO HORN' },
  { id: 't_siren', prop: 'siren', label: 'SIREN', toy: 'fire' },
  { id: 't_thunder', prop: 'thunder', label: 'THUNDER', toy: 'storm' },
  { id: 't_squeal', prop: 'squeal', label: 'BRAKES' },
  { id: 't_cowbell', prop: 'cowbell', label: 'COWBELL', toy: 'cow' },
  { id: 't_coconuts', prop: 'coconuts', label: 'HOOVES', toy: 'horse' },
  { id: 'bumperL', prop: 'bird', label: 'BIRDS' },
  { id: 'bumperR', prop: 'wind', label: 'WIND' },
  { id: 'bumperB', prop: 'cellophane', label: 'STOVE' },
];
// Episode 1 (fire chase): same table, the inserts swap.
export const EP1_PROPS: PropInfo[] = [
  { id: 't_motor', prop: 'motor', label: 'MOTOR' },
  { id: 't_motor_up', prop: 'motor_up', label: 'MOTOR UP' },
  { id: 't_motor_stop', prop: 'motor_stop', label: 'MOTOR STOP' },
  { id: 't_door_open', prop: 'door_open', label: 'DOOR OPEN' },
  { id: 't_door_slam', prop: 'door_slam', label: 'DOOR SLAM' },
  { id: 't_knock', prop: 'phone', label: 'PHONE' },
  { id: 't_horn', prop: 'horn', label: 'AUTO HORN' },
  { id: 't_siren', prop: 'siren', label: 'SIREN', toy: 'fire' },
  { id: 't_thunder', prop: 'thunder', label: 'THUNDER', toy: 'storm' },
  { id: 't_squeal', prop: 'gunshot', label: 'GUNSHOT' },
  { id: 't_cowbell', prop: 'cowbell', label: 'COWBELL', toy: 'cow' },
  { id: 't_coconuts', prop: 'coconuts', label: 'HOOVES', toy: 'horse' },
  { id: 'bumperL', prop: 'bell', label: 'BELL' },
  { id: 'bumperR', prop: 'gears', label: 'GEARS' },
  { id: 'bumperB', prop: 'punch', label: 'PUNCH' },
];
export const TOY_TEXT: Record<string, { prop: string; flag: string; banner: string }> = {
  cow: { prop: 'COWBELL', flag: 'cow', banner: 'THE COW IS IN THE SHOW' },
  storm: { prop: 'THUNDER', flag: 'storm', banner: 'THE STORM IS IN THE SHOW' },
  horse: { prop: 'HOOVES', flag: 'horse', banner: 'THE CAR IS A HORSE NOW' },
  fire: { prop: 'SIREN', flag: 'fire', banner: 'THE FIRE BRIGADE IS IN THE SHOW' },
};
