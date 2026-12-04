import { describe, it, expect } from 'vitest';
import { calculateSm2 } from './sm2';

describe('SM2 Algorithm', () => {
    it('should initialize a new card correctly', () => {
        const state = { interval: 0, repetition: 0, easeFactor: 2.5 };
        const newState = calculateSm2(state, 4); // Good rating
        expect(newState.interval).toBe(1);
        expect(newState.repetition).toBe(1);
        expect(newState.easeFactor).toBe(2.5); // No change for first rep usually or depends on implementation?
        // Wait, implementation says: easeFactor = easeFactor + ...
        // 4 -> (0.1 - (1) * (0.08 + 1*0.02)) = 0.1 - 0.1 = 0. So EF stays 2.5. Correct.
    });

    it('should set interval to 6 on second successful repetition', () => {
        const state = { interval: 1, repetition: 1, easeFactor: 2.5 };
        const newState = calculateSm2(state, 4);
        expect(newState.interval).toBe(6);
        expect(newState.repetition).toBe(2);
    });

    it('should increase interval based on ease factor for subsequent reps', () => {
        const state = { interval: 6, repetition: 2, easeFactor: 2.5 };
        const newState = calculateSm2(state, 4);
        // interval = 6 * 2.5 = 15
        expect(newState.interval).toBe(15);
        expect(newState.repetition).toBe(3);
    });

    it('should reset card on failure (rating < 3)', () => {
        const state = { interval: 15, repetition: 3, easeFactor: 2.5 };
        const newState = calculateSm2(state, 1); // Fail
        expect(newState.interval).toBe(1);
        expect(newState.repetition).toBe(0);
        expect(newState.easeFactor).toBeLessThan(2.5); // EF should decrease
    });

    it('should not let ease factor drop below 1.3', () => {
        const state = { interval: 6, repetition: 2, easeFactor: 1.3 };
        const newState = calculateSm2(state, 0); // Worst rating
        expect(newState.easeFactor).toBe(1.3);
    });
});
