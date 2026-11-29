import collection from './collection.json';

const definitions = [
  ['ANX', 'Anxiety', '焦慮', 'Where the eye keeps moving.'],
  ['FEA', 'Fear', '恐懼', 'Forms that seem to close in.'],
  ['ANG', 'Anger', '憤怒', 'A line can carry a force of its own.'],
  ['DIS', 'Disgust', '厭惡', 'Some textures draw the eye and push it away.'],
  ['SAD', 'Sadness', '悲傷', 'A quieter weight in the image.'],
  ['SUR', 'Surprise', '驚訝', 'A turn the eye did not expect.'],
  ['AMU', 'Enjoyment', '愉快', 'Follow a rhythm for the pleasure of it.'],
  ['HAP', 'Happiness', '快樂', 'A little lift in the way things move.'],
  ['CON', 'Contentment', '滿足', 'The feeling of enough.'],
  ['SER', 'Serenity', '平靜', 'A place for the eye to rest.'],
];

export const rooms = definitions.map(([id, name, chinese, wallText]) => ({
  id, name, slug: name.toLowerCase(), chinese, wallText, ...collection.rooms[id],
}));

export const rounds = collection.rounds.map((round) => ({
  ...round, room: rooms.find(({ id }) => id === round.family),
}));

const deployed = !import.meta.env.DEV;
export const printURL = (file) => deployed ? '../stimuli/' + file : '/@fs/' + import.meta.env.THESIS_DOCS + '/stimuli/' + file;
export const printLabel = (file) => file.slice(0, -4).replaceAll('_', ' ');
export const roomLink = (room, print) => '#room/' + room.slug + (print ? '/' + print : '');
export const roundLink = (index) => index === 0 ? '#challenge' : '#challenge/' + (index + 1);

export function describePrint(file) {
  const [w, d, g] = file.split('_');
  const grain = { G08: 'fine', G16: 'medium', G32: 'coarse' }[g];
  const curves = { W15: 'slightly curved', W35: 'wavy', W55: 'deeply bending' }[w];
  const flow = { D00: 'aligned', D20: 'slightly varied', D40: 'varied' }[d];
  return `Grayscale abstract print with ${grain} grain, ${curves} lines and ${flow} flow`;
}
