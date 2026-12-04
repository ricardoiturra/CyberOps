export const audioPresets = {
  defeat: { label: 'Música de derrota', seconds: 16, prompt: 'Seamless instrumental defeat screen loop for a sci-fi RTS. Slow descending D minor synthesizer melody, dark analog pads, soft bass and no drums or vocals. Somber and subdued, with no final hit.' },
  menu: { label: 'Música de portada', seconds: 24, prompt: 'Instrumental seamless loop for a retro sci-fi strategy game menu. Dark nocturnal analog synth pads, subtle arpeggios, restrained percussion. No vocals, no abrupt intro or ending.' },
  battle: { label: 'Música de partida', seconds: 24, prompt: 'Instrumental loop for an isometric sci-fi strategy game under siege. Dark steady electronic pulse, low synth ostinato, restrained percussion, space for game sound effects. No vocals, no dramatic ending.' },
};

const stageThemes = [
  ['Monitoreo', 'measured radar-like plucks and a distant neon city atmosphere'],
  ['Armamento', 'muted metallic percussion and mechanical step-sequenced textures'],
  ['Los tres mechas', 'a low, angular synth motif with restrained industrial accents'],
  ['Redundancia', 'interlocking stereo arpeggios with a stable, clear bass motif'],
  ['Asedio', 'driving underground techno with an ominous warehouse texture'],
  ['Restaurar monitoreo', 'a restrained countdown-like ostinato and slowly building tension'],
  ['Jefe final', 'a dark cybernetic bass motif and a menacing acid synth texture']
];
for (const [index, [name, theme]] of stageThemes.entries()) {
  for (const [mode, direction] of Object.entries({
    calm: 'Sparse kick, low percussion density and ample space for concentrating on orders.',
    combat: 'Firm four-on-the-floor kick, busier hi-hats and a denser bass line. Keep the same tempo, key and motif.'
  })) {
    audioPresets['stage-' + (index + 1) + '-' + mode] = {
      label: (index + 1) + ' · ' + name + ' · ' + (mode === 'calm' ? 'Calma' : 'Combate'),
      seconds: 24,
      prompt: 'Original instrumental game techno, 120 BPM, D minor, twelve four-beat bars. Use ' + theme +
        '. ' + direction + ' Fixed groove from the first beat to the last. Design it to repeat with no intro, fade, risers, vocals or final hit. Moderate loudness and a clear mix for a strategy game.'
    };
  }
}
