import * as T from 'three';
import { art, group } from '../dragon-colors/world-models';

type Point = [number, number, number];

// The wheels, chainring and cranks share one angle with the rider's legs.
export function createCityBike() {
  const a = art(),
    root = new T.Group(),
    frame = new T.Group();
  const tube = '#159681',
    tyre = '#292236',
    metal = '#c2c8c2',
    seat = '#7d4435',
    gold = '#f3ab40';
  const rear: Point = [0, 0.287, -0.448],
    hub: Point = [0, 0.287, 0.47];
  const shoulder: Point = [0, 0.676, 0.373],
    saddle: Point = [0, 0.662, -0.046],
    axle: Point = [0, 0.293, 0.098];
  const wheels = [rear, hub].map((position) => {
    const wheel = new T.Group();
    const torus = new T.TorusGeometry(0.261, 0.026, 6, 24);
    const rim = new T.TorusGeometry(0.238, 0.009, 5, 24);
    for (const [geo, color] of [
      [torus, tyre],
      [rim, metal],
    ] as const)
      a.shape(wheel, geo, color, [0, 0, 0], [1, 1, 1]).rotation.y = Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const phi = (i * Math.PI) / 6;
      a.bar(wheel, metal, [0, 0, 0], [0, Math.cos(phi) * 0.238, Math.sin(phi) * 0.238], 0.0036);
    }
    a.bar(wheel, tyre, [-0.05, 0, 0], [0.05, 0, 0], 0.025);
    a.box(wheel, gold, 0, 0.188, 0, 0.019, 0.02, 0.052);
    const rotor = a.bake(wheel);
    rotor.position.set(...position);
    root.add(rotor);
    torus.dispose();
    rim.dispose();
    return rotor;
  });
  for (const side of [-1, 1]) {
    const back: Point = [0.037 * side, rear[1], rear[2]];
    a.bar(frame, tube, back, saddle, 0.014);
    a.bar(frame, tube, back, axle, 0.013);
    a.bar(frame, tube, [0.037 * side, hub[1], hub[2]], shoulder, 0.018);
    a.bar(frame, seat, [0.14 * side, 1.004, 0.429], [0.288 * side, 1.004, 0.429], 0.022);
  }
  a.bar(frame, tube, saddle, axle, 0.024);
  a.bar(frame, tube, axle, shoulder, 0.033);
  a.bar(frame, tube, saddle, shoulder, 0.024);
  a.bar(frame, metal, saddle, [0, 0.725, -0.07], 0.018);
  a.oval(frame, seat, 0, 0.72, -0.049, 0.11, 0.034, 0.13);
  a.bar(frame, metal, shoulder, [0, 0.98, 0.325], 0.018);
  a.bar(frame, metal, [0, 0.98, 0.325], [0, 1.004, 0.429], 0.018);
  a.bar(frame, metal, [-0.22, 1.004, 0.429], [0.22, 1.004, 0.429], 0.015);
  a.oval(frame, gold, 0, 0.849, 0.398, 0.048, 0.048, 0.058);
  a.oval(frame, '#ffedb9', 0, 0.85, 0.443, 0.043, 0.043, 0.015);
  a.bar(frame, tyre, [0.05, 0.315, -0.45], [0.05, 0.34, 0.098], 0.008);
  a.bar(frame, tyre, [0.05, 0.261, -0.45], [0.05, 0.236, 0.098], 0.008);
  root.add(a.bake(frame));
  const crank = group(root, ...axle);
  const pinion = new T.Group();
  a.bar(pinion, metal, [-0.066, 0, 0], [0.066, 0, 0], 0.025);
  a.bar(pinion, tyre, [0.039, 0, 0], [0.062, 0, 0], 0.066);
  for (const side of [-1, 1]) {
    a.bar(pinion, metal, [side * 0.068, 0, 0], [side * 0.068, side * 0.108, 0], 0.011);
    a.bar(pinion, tyre, [side * 0.068, side * 0.108, 0], [side * 0.155, side * 0.108, 0], 0.018);
  }
  crank.add(a.bake(pinion));
  a.dispose();
  return {
    root,
    turn(angle: number) {
      crank.rotation.x = angle;
      for (const wheel of wheels) wheel.rotation.x = angle * 2.1;
    },
  };
}
