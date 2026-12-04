import { readFile } from 'node:fs/promises';

const references = {
  image: ['cyberops-assets', 'image'],
  cover: ['cyberops-assets', 'cover-loop'],
  sound: ['cyberops-assets', 'sound'],
  enemy: ['cyberops-scenarios', 'enemy'],
  level: ['cyberops-scenarios', 'level']
};

export function readWorkshopPrompt(action) {
  const [skill, reference] = references[action];
  return readFile(new URL('../.agents/skills/' + skill + '/references/' + reference + '.txt', import.meta.url), 'utf8');
}

export async function coverPayload(direction = '', prompt) {
  const reference = await readFile(new URL('../src/assets/cyberops-cover.jpg', import.meta.url));
  const instructions = prompt ?? await readWorkshopPrompt('cover');
  return {
    model_id: 'gemini-3-pro-image', aspect_ratio: '1:1', resolution: '2K',
    prompt: instructions.trim() +
      '\nPlace the 9:8 sheet centered on the square canvas with equal blank strips at top and bottom and no side strips.' +
      (direction ? '\nAdditional artistic direction (preserve the grid and loop constraints): ' + direction : ''),
    images: [{ type: 'inline_base64', mime_type: 'image/jpeg', content_base64: reference.toString('base64') }]
  };
}

export async function imagePayload(direction, reference) {
  return {
    model_id: 'gemini-3-pro-image', aspect_ratio: '1:1', resolution: '2K',
    prompt: (await readWorkshopPrompt('image')).trim() + '\n' + direction,
    ...(reference ? { images: [{ type: 'inline_base64', mime_type: 'image/jpeg', content_base64: reference }] } : {})
  };
}
