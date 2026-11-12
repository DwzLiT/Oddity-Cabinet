// Point on a circle (SVG y axis points down, so angles turn clockwise).
export const polar = (cx, cy, r, deg) => {
  const a = (deg * Math.PI) / 180
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
}
