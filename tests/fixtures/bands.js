// Deterministic colour for band i. Every band is a different solid colour, so a seam, a dropped row
// or a duplicated row shows up as a wrong colour at a known position.
window.bandColor = (i) => [
  ((i * 37 + 40) % 200) + 20,
  ((i * 91 + 10) % 200) + 20,
  ((i * 53 + 70) % 200) + 20,
];
window.paintBands = (container, count, bandHeight) => {
  for (let i = 0; i < count; i++) {
    const d = document.createElement('div');
    const [r, g, b] = window.bandColor(i);
    d.style.cssText = `height:${bandHeight}px;background:rgb(${r},${g},${b})`;
    container.appendChild(d);
  }
};
