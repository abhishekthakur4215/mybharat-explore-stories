import {
  DEFAULT_AUTHOR_AVATAR_FEMALE_PATH,
  DEFAULT_AUTHOR_AVATAR_MALE_PATH,
} from '@/constants/constants';

import {
  defaultAuthorAvatarPath,
  isMaleGender,
} from './authorAvatar';

describe('author avatar defaults', () => {
  it.each(['Male', 'm', '1', '  MALE  '])(
    'recognizes male value %p case-insensitively',
    (gender) => {
      expect(isMaleGender(gender)).toBe(true);
      expect(defaultAuthorAvatarPath(gender)).toBe(
        DEFAULT_AUTHOR_AVATAR_MALE_PATH,
      );
    },
  );

  it.each([undefined, null, '', 'female', 'unknown', 0])(
    'uses the female default for non-male value %p',
    (gender) => {
      expect(isMaleGender(gender)).toBe(false);
      expect(defaultAuthorAvatarPath(gender)).toBe(
        DEFAULT_AUTHOR_AVATAR_FEMALE_PATH,
      );
    },
  );
});
