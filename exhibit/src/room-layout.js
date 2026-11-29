import { rooms } from './catalog.js';

export const bays = rooms.map((room, index) => {
  const left = index < 4;
  const right = index >= 6;
  const x = left ? -7.35 : right ? 7.35 : index === 4 ? -3.85 : 3.85;
  const z = left ? -1 - index * 5.1 : right ? -1 - (9 - index) * 5.1 : -20.05;
  const rotation = left ? Math.PI / 2 : right ? -Math.PI / 2 : 0;
  return { room, x, z, rotation };
});

export const entry = { position: [0, 1.67, 8.65], target: [0, 2.45, -12] };
export const overview = { position: [0.12, 1.69, 6.25], target: [-0.3, 2.53, -15] };

export function bayView({ x, z, rotation }) {
  return {
    position: [x + Math.sin(rotation) * 4.65, 1.66, z + Math.cos(rotation) * 4.65 + (rotation ? 0.45 : 0)],
    target: [x, 1.96, z],
  };
}
