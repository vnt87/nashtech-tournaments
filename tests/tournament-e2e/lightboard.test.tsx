import { describe, expect, it } from 'vitest';
import { sanitizeLightboardText } from '../../src/features/tournaments/components/MosconiLightboard';

describe('Mosconi lightboard text', () => {
  it('removes Vietnamese diacritics while preserving readable characters', () => {
    expect(sanitizeLightboardText('Khánh Tĩnh vs Đặng Thùy Dục')).toBe('Khanh Tinh vs Dang Thuy Duc');
  });
});
