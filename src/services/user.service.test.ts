import axios from 'axios';
import Cookies from 'js-cookie';

import { getYouthProfile } from './user.service';

jest.mock('axios', () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

const post = axios.post as jest.MockedFunction<typeof axios.post>;

function axiosResponse(data: unknown): Awaited<ReturnType<typeof axios.post>> {
  return {
    data: { data },
    status: 200,
    statusText: 'OK',
    headers: {},
    config: { headers: {} },
  } as Awaited<ReturnType<typeof axios.post>>;
}

describe('getYouthProfile', () => {
  beforeEach(() => {
    Cookies.set('token', 'profile-token');
    post.mockReset();
  });

  afterEach(() => {
    Cookies.remove('token');
    jest.restoreAllMocks();
  });

  it('returns the nested profile and sends the cookie token as a bearer token', async () => {
    const profile = { id: 12, first_name: 'Asha' };
    post.mockResolvedValueOnce(axiosResponse(profile));

    await expect(getYouthProfile()).resolves.toEqual(profile);

    expect(post).toHaveBeenCalledWith(
      expect.any(String),
      {},
      { headers: { Authorization: 'Bearer profile-token' } },
    );
  });

  it('shares an in-flight request between concurrent callers', async () => {
    let resolveRequest!: (
      response: Awaited<ReturnType<typeof axios.post>>,
    ) => void;
    post.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveRequest = resolve;
      }),
    );

    const first = getYouthProfile();
    const second = getYouthProfile();
    expect(post).toHaveBeenCalledTimes(1);

    resolveRequest(axiosResponse({ id: 22 }));
    await expect(Promise.all([first, second])).resolves.toEqual([
      { id: 22 },
      { id: 22 },
    ]);
  });

  it('rethrows unauthorized responses for the auth provider to handle', async () => {
    const unauthorized = Object.assign(new Error('Unauthorized'), {
      response: { status: 401 },
    });
    post.mockRejectedValueOnce(unauthorized);

    await expect(getYouthProfile()).rejects.toBe(unauthorized);
  });

  it('logs non-auth failures and returns null', async () => {
    const error = Object.assign(new Error('Service unavailable'), {
      response: { status: 503 },
    });
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    post.mockRejectedValueOnce(error);

    await expect(getYouthProfile()).resolves.toBeNull();
    expect(log).toHaveBeenCalledWith('Error fetching user profile', {
      status: 503,
      message: 'Service unavailable',
    });
  });

  it('uses an explicit unknown-error message when the rejection has no message', async () => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    post.mockRejectedValueOnce({});

    await expect(getYouthProfile()).resolves.toBeNull();
    expect(log).toHaveBeenCalledWith('Error fetching user profile', {
      status: undefined,
      message: 'Unknown error',
    });
  });
});
