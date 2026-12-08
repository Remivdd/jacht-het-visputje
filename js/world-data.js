// Map geometry: fields, ponds, street labels and aerial tiles, generated from public
// Flemish data. Coordinates are map pixels; pins and drawings in Firestore use the
// same coordinate system, so regenerated data must keep it.
export const WORLD = {};

export async function loadWorld(url = 'data/world.json') {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Map data could not be loaded: HTTP ' + response.status);
  Object.assign(WORLD, await response.json());
}
