import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
function luminance(hex) {
  const rgb = hex
    .match(/[a-f\d]{2}/gi)
    .map((c) => parseInt(c, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
// Bound translucent surfaces against any sRGB backdrop. Each composited channel
// lies between the black and white composites; luminance is monotonic in each.
function composite(hex, alpha, backdrop) {
  return (
    '#' +
    hex
      .match(/[a-f\d]{2}/gi)
      .map((c) =>
        Math.round(parseInt(c, 16) * alpha + backdrop * (1 - alpha))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
for (const mode of ['light', 'dark']) {
  const block =
    mode === 'light'
      ? css.split(':root {').at(-1).split('.dark')[0]
      : css.split('.dark {').at(-1);
  const token = (name) => block.match(new RegExp(`--${name}: (#[a-f0-9]+)`))[1];
  const pairs = ['safe', 'warning', 'critical', 'no-data'].map((level) => [
    level,
    token(`level-${level}`),
    token(`level-${level}-bg`),
  ]);
  // ReportKindBadge and SOS error messages use the critical pair.
  pairs.push(['SOS', token('level-critical'), token('level-critical-bg')]);
  pairs.push(['SOS button', token('primary-foreground'), token('primary')]);
  for (const backdrop of [0, 255]) {
    pairs.push([
      `reconnecting (90% over ${backdrop ? 'white' : 'black'})`,
      token('accent-foreground'),
      composite(token('accent'), 0.9, backdrop),
    ]);
    pairs.push([
      `SOS button hover (80% over ${backdrop ? 'white' : 'black'})`,
      token('primary-foreground'),
      composite(token('primary'), 0.8, backdrop),
    ]);
  }
  for (const [level, fg, bg] of pairs) {
    const [low, high] = [luminance(fg), luminance(bg)].sort((a, b) => a - b),
      ratio = (high + 0.05) / (low + 0.05);
    process.stdout.write(
      `${mode} ${level}: ${fg} on ${bg} = ${ratio.toFixed(2)}:1\n`,
    );
    if (ratio < 4.5) process.exitCode = 1;
  }
}
