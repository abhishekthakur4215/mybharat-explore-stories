import { FIGMA, SITE_NAME } from '@/lib/constants';

describe('constants', () => {
  it('exposes site metadata', () => {
    expect(SITE_NAME).toMatch(/MY Bharat/i);
    expect(FIGMA.fileKey).toBeTruthy();
  });
});
