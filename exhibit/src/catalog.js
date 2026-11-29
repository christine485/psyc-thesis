import collection from './collection.json';

const definitions = [
  ['ANX', 'Anxiety', '焦慮', 'Where the eye keeps moving.', '視線在這裏停不下來。'],
  ['FEA', 'Fear', '恐懼', 'Forms that seem to close in.', '彷彿正步步逼近的形態。'],
  ['ANG', 'Anger', '憤怒', 'A line can carry a force of its own.', '一條線也能帶着自己的力量。'],
  ['DIS', 'Disgust', '厭惡', 'Some textures draw the eye and push it away.', '有些紋理把視線吸引過來，又讓人想移開目光。'],
  ['SAD', 'Sadness', '悲傷', 'A quieter weight in the image.', '圖像裏有一種無聲的重量。'],
  ['SUR', 'Surprise', '驚訝', 'A turn the eye did not expect.', '視線未曾預料的轉折。'],
  ['AMU', 'Enjoyment', '愉快', 'Follow a rhythm for the pleasure of it.', '順着節奏走，感受其中的樂趣。'],
  ['HAP', 'Happiness', '快樂', 'A little lift in the way things move.', '流動之中，帶着一點輕盈。'],
  ['CON', 'Contentment', '滿足', 'The feeling of enough.', '剛剛好的感覺。'],
  ['SER', 'Serenity', '平靜', 'A place for the eye to rest.', '讓視線歇一歇的地方。'],
];

export const rooms = definitions.map(([id, name, chinese, wallText, wallTextZh]) => ({
  id, name, slug: name.toLowerCase(), chinese, wallText, wallTextZh, ...collection.rooms[id],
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
  const [grain, grainZh] = { G08: ['fine', '細'], G16: ['medium', '中等'], G32: ['coarse', '粗'] }[g];
  const [curves, curvesZh] = { W15: ['slightly curved', '微彎'], W35: ['wavy', '起伏'], W55: ['deeply bending', '大幅彎曲'] }[w];
  const [flow, flowZh] = { D00: ['aligned', '方向一致'], D20: ['slightly varied', '方向略有變化'], D40: ['varied', '方向多變'] }[d];
  return `Grayscale abstract print with ${grain} grain, ${curves} lines and ${flow} flow. 灰階抽象圖像，紋理顆粒${grainZh}，線條${curvesZh}，流動${flowZh}。`;
}
