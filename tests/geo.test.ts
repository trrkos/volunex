import { describe, expect, it } from 'vitest';
import { clamp, haversineKm } from '../utils/geo';

describe('geo utils', () => {
  it('clamp keeps values within range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(clamp(20, 0, 10)).toBe(10);
  });

  it('haversineKm returns zero for the same point', () => {
    const point = { lat: 55.751244, lng: 37.618423 };
    expect(haversineKm(point, point)).toBeCloseTo(0, 5);
  });
});
