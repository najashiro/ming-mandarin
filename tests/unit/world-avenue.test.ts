import { describe, expect, it } from 'vitest';
import {
  avenueArrival,
  avenueLanding,
  avenueArrivals,
  avenuePlaces,
  cinemaSeats,
  cabinetOffsets,
  nearestCabinet,
  frontage,
  nearestSeat,
  venueAt,
} from '@/components/world/avenue-layout';
import { move, walkable } from '@/components/world/path';
import { mapHeight, mapWidth, projectPlayer } from '@/components/world/location';
import { moveAmongPeople, photoFrame } from '@/components/world/crowd';
import { readPacket } from '@/components/world/social';

describe('Míng World · avenida sur', () => {
  it('permite llegar en grupo a los seis locales sin perder el botón al separar los cuerpos', () => {
    for (const place of avenuePlaces) {
      const people: { x: number; z: number }[] = [];
      for (let n = 0; n < 8; n++) {
        const person = avenueLanding(place, people);
        expect(walkable(person.x, person.z)).toBe(true);
        expect(venueAt(person.x, person.z)).toBe(place);
        for (const other of people)
          expect(Math.hypot(other.x - person.x, other.z - person.z)).toBeGreaterThan(0.72);
        people.push(person);
      }
      const simultaneous = { ...people[0] };
      moveAmongPeople(simultaneous, 0, 0, [people[0]]);
      expect(venueAt(simultaneous.x, simultaneous.z)).toBe(place);
    }
  });

  it('conecta los seis interiores con el barrio, conserva el pasillo de regreso y valida cada posición enviada', () => {
    for (const place of avenuePlaces) {
      const start = { x: avenueArrival.x, z: 8 };
      const dest = avenueArrivals[place];
      const walk = (x: number, z: number) => {
        const n = Math.ceil(Math.hypot(x - start.x, z - start.z) / 0.08);
        const dx = (x - start.x) / n,
          dz = (z - start.z) / n;
        for (let i = 0; i < n; i++) move(start, dx, dz);
        expect(start.x).toBeCloseTo(x);
        expect(start.z).toBeCloseTo(z);
      };
      walk(start.x, dest.z);
      walk(dest.x, dest.z);
      expect(venueAt(start.x, start.z)).toBe(place);
      walk(Math.sign(dest.x) * (frontage + 3.49), dest.z);
      expect(venueAt(start.x, start.z)).toBe(place);
      expect(
        readPacket({
          ...start,
          heading: dest.heading,
          id: '1'.repeat(36),
          busy: false,
          seq: 1,
          phrase: null,
        }),
      ).not.toBeNull();
      walk(avenueArrival.x, dest.z);
      walk(avenueArrival.x, 8);
      expect(venueAt(start.x, start.z)).toBeNull();
    }
  });

  it('coloca las doce butacas y mantiene las filas y los mostradores sólidos', () => {
    expect(nearestSeat(0, 8)).toBeNull();
    expect(new Set(cinemaSeats.map((s) => s.label)).size).toBe(12);
    for (const seat of cinemaSeats) {
      const x = frontage + seat.depth;
      const z = avenueArrivals.film.z + seat.offset;
      expect(walkable(x, z)).toBe(false);
      expect(walkable(x - 0.76, z)).toBe(true);
      expect(nearestSeat(x - 0.76, z)).toBe(seat.label);
    }
    for (const [x, z] of [
      [0, 11],
      [4.25, 14],
      [-4.4, 30],
      [-9.43, 16.5],
      [9.31, 16.5],
      [-10.12, 25.5],
      [7.35, 37.36],
      [0, 39.7],
    ])
      expect(walkable(x, z), [x, z].join(',')).toBe(false);
  });

  it('activa cada máquina solo al acercarse a su mando', () => {
    const { x, z } = avenueArrivals.arcade;
    expect(nearestCabinet(x, z)).toBeNull();
    expect(nearestCabinet(-frontage - 2, z)).toBeNull();
    expect(nearestCabinet(frontage + 4, z)).toBeNull();
    expect(nearestCabinet(-frontage - 4, z + 1.03)).toBeNull();
    for (const [i, offset] of cabinetOffsets.entries()) {
      expect(walkable(-frontage - 4, z - offset)).toBe(true);
      expect(nearestCabinet(-frontage - 4, z - offset)).toBe(i);
      expect(walkable(-frontage - 5.63, z - offset)).toBe(false);
    }
  });

  it('encuadra a dos estudiantes sin colocar la cámara en una pared o sobre el compañero', () => {
    const pair = [
      { x: -0.85, z: 8 },
      { x: -0.37, z: 4.6 },
    ];
    for (const aspect of [390 / 710, 852 / 294, 1.6]) {
      const view = photoFrame(pair[0], [pair[1]], -0.13, aspect)!;
      expect(walkable(view.x, view.z)).toBe(true);
      expect(Math.hypot(view.x - pair[1].x, view.z - pair[1].z)).toBeGreaterThan(1.5);
      const a = Math.atan2(view.center.x - view.x, view.center.z - view.z);
      for (const p of pair) {
        const dx = p.x - view.x,
          dz = p.z - view.z;
        const half = Math.tan((view.fov * Math.PI) / 360) * aspect * (dx * Math.sin(a) + dz * Math.cos(a));
        expect(Math.abs(dx * Math.cos(a) - dz * Math.sin(a))).toBeLessThan(half);
      }
    }
  });

  it('mantiene las posiciones visibles en la segunda hoja del plano', () => {
    for (let z = 10.2; z < 40; z += 0.39)
      for (let x = -11; x <= 11; x += 0.5) {
        if (!walkable(x, z)) continue;
        const p = projectPlayer({ x, z });
        expect(Math.min(p.x, p.y, mapWidth - p.x, mapHeight - p.y)).toBeGreaterThan(30);
      }
  });
});
