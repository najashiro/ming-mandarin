// Three.js takes the vertical angle. A fixed vertical angle on a short Safari
// viewport expands the sides dramatically as soon as the tab bar appears.
const streetHalfWidth = Math.tan((48 * Math.PI) / 180);
export function verticalFov(aspect: number, conversation: boolean) {
  if (aspect < 1) return 75;
  // A fixed-distance close-up needs headroom above the dialogue controls.
  if (conversation) return 48;
  return Math.min(62, (360 / Math.PI) * Math.atan(streetHalfWidth / aspect));
}
