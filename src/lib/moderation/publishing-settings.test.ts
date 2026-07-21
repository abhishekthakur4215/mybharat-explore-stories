import {
  EMPTY_PUBLISHING_SETTINGS,
  getPublishingSettingsForRow,
  readPublishingSettingsMap,
  writePublishingSettingsMap,
} from '@/lib/moderation/publishing-settings';
import { sampleApprovedRow } from '@/fixtures/moderation';

describe('publishing settings', () => {
  it('returns empty map by default', () => {
    expect(readPublishingSettingsMap()).toEqual({});
  });

  it('persists settings map', () => {
    writePublishingSettingsMap({
      [sampleApprovedRow.id]: {
        ...EMPTY_PUBLISHING_SETTINGS,
        publishStory: true,
        featuredPosition: '1',
      },
    });
    expect(readPublishingSettingsMap()[sampleApprovedRow.id]?.publishStory).toBe(
      true,
    );
  });

  it('falls back to row.published when unset', () => {
    expect(
      getPublishingSettingsForRow(sampleApprovedRow.id, sampleApprovedRow)
        .publishStory,
    ).toBe(true);
  });

  it('handles invalid JSON', () => {
    localStorage.setItem('ss-publishing-settings-v1', 'not-json');
    expect(readPublishingSettingsMap()).toEqual({});
  });
});
