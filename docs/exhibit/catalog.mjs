import { FAMILIES } from '../modules/bank.mjs';
import { STIMULI } from '../modules/stimuli.mjs';

const englishNames = {
  HAP: 'Happiness', ANG: 'Anger', SAD: 'Sadness', FEA: 'Fear', DIS: 'Disgust',
  ANX: 'Anxiety', SUR: 'Surprise', CON: 'Contentment', AMU: 'Enjoyment', SER: 'Serenity',
};

export const families = FAMILIES.map(({ id, label }) => ({
  id,
  name: englishNames[id],
  slug: englishNames[id].toLowerCase(),
  chinese: label,
}));

const byFamily = new Map(families.map((family) => [family.id, family]));

const rounds = [
  { id: 'ANX', files: ['W15_D20_G16_R02.png', 'W55_D00_G32_R03.png', 'W35_D00_G08_R09.png'] },
  { id: 'ANG', files: ['W35_D20_G16_R09.png', 'W35_D40_G32_R08.png', 'W35_D40_G08_R06.png'] },
  { id: 'SER', files: ['W55_D40_G16_R05.png', 'W15_D20_G16_R06.png', 'W35_D20_G32_R03.png'] },
];

export function printLabel(file) {
  return file.replace(/\.png$/, '').replaceAll('_', ' ');
}

export function describePrint({ waviness_deg, disorder_sd_deg, grain_sigma_px }) {
  const grain = { 8: 'fine', 16: 'medium', 32: 'coarse' }[grain_sigma_px];
  const curves = { 15: 'slightly curved', 35: 'wavy', 55: 'deeply bending' }[waviness_deg];
  const flow = { 0: 'aligned', 20: 'slightly varied', 40: 'varied' }[disorder_sd_deg];
  return `Grayscale abstract texture with ${grain} grain, ${curves} lines and ${flow} flow`;
}

export function compareMentionRates(a, b, id) {
  return b.mentions[id] * a.eligible - a.mentions[id] * b.eligible;
}

export function buildCatalog(data) {
  if (data.version !== 1 || !Array.isArray(data.images) || data.images.length !== STIMULI.length) {
    throw new Error('The image-level study export is incomplete.');
  }

  const aggregates = new Map(data.images.map((image) => [image.file, image]));
  const prints = new Map(STIMULI.map((stimulus) => {
    const image = aggregates.get(stimulus.file);
    if (!image || !Number.isInteger(image.eligible) || image.eligible < 0 ||
        families.some(({ id }) => !Number.isInteger(image.mentions?.[id]) ||
          image.mentions[id] < 0 || image.mentions[id] > image.eligible)) {
      throw new Error(`Invalid study counts for ${stimulus.file}.`);
    }
    return [stimulus.file, { ...stimulus, eligible: image.eligible, mentions: image.mentions }];
  }));

  const rooms = families.map((family) => ({
    ...family,
    prints: [...prints.values()].filter((print) => print.mentions[family.id] > 0)
      .sort((a, b) => compareMentionRates(a, b, family.id) ||
        b.mentions[family.id] - a.mentions[family.id] || a.file.localeCompare(b.file)),
  }));

  const challenge = rounds.map(({ id, files }) => {
    const options = files.map((file) => prints.get(file));
    if (options.some((print) => !print?.eligible)) {
      throw new Error(`The ${id} challenge needs three prints with eligible responses.`);
    }

    const ranked = [...options].sort((a, b) => compareMentionRates(a, b, id));
    return {
      family: byFamily.get(id),
      options,
      leaders: ranked.filter((print) => compareMentionRates(ranked[0], print, id) === 0),
    };
  });

  const unassigned = [...prints.values()].filter((print) => families.every(({ id }) => !print.mentions[id]));
  return { rooms, challenge, unassigned };
}
