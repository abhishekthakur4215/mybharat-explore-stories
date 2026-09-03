import {
  buildPodcastDetailHref,
  buildPodcastMediaUrl,
  buildPodcastRestUrl,
  extractTagsFromDescription,
  getPodcastApiHostname,
  getPodcastCdnHostname,
  isPodcastApiConfigured,
  isPodcastChangeStatusFailed,
  parsePodcastDetailHtml,
  PODCAST_MODERATION_STATUS,
  resolvePodcastApiBase,
  resolvePodcastPagesBases,
  toPodcastApiStatusWire,
  toPodcastChangeStatusWire,
} from '@/lib/api/podcast-config';

describe('podcast-config helpers', () => {
  it('maps change-podcast-status reject to draft and list filter to rejected', () => {
    expect(toPodcastChangeStatusWire(PODCAST_MODERATION_STATUS.published)).toBe(
      'active',
    );
    expect(toPodcastChangeStatusWire(PODCAST_MODERATION_STATUS.pending)).toBe(
      'inactive',
    );
    expect(toPodcastChangeStatusWire(PODCAST_MODERATION_STATUS.rejected)).toBe(
      'draft',
    );
    expect(toPodcastChangeStatusWire(PODCAST_MODERATION_STATUS.draft)).toBe(
      'draft',
    );
    expect(toPodcastApiStatusWire(PODCAST_MODERATION_STATUS.rejected)).toBe(
      'rejected',
    );
    expect(isPodcastChangeStatusFailed({ success: false })).toBe(true);
    expect(isPodcastChangeStatusFailed({ error: 'Invalid status' })).toBe(true);
    expect(isPodcastChangeStatusFailed({ success: true })).toBe(false);
  });

  it('reports API configured in test env', () => {
    expect(isPodcastApiConfigured()).toBe(true);
    expect(getPodcastCdnHostname().length).toBeGreaterThan(0);
    expect(getPodcastApiHostname()).toBeTruthy();
    expect(resolvePodcastApiBase()).toContain('podcast-api.test');
  });

  it('builds media, detail, and REST urls from env base', () => {
    expect(buildPodcastMediaUrl('https://cdn/x.jpg')).toBe('https://cdn/x.jpg');
    expect(buildPodcastMediaUrl('')).toMatch(/podcast-1\.jpg$/);
    expect(buildPodcastMediaUrl('cover.jpg')).toMatch(/cover\.jpg$/);
    expect(buildPodcastDetailHref('ep-1')).toContain('ep-1');
    expect(
      buildPodcastRestUrl('/wp-json/mybpm/v1/list-podcasts', { page: 1 }),
    ).toContain('list-podcasts');
    expect(
      buildPodcastRestUrl('/wp-json/mybpm/v1/get-podcast-detail-seo', {
        podcast_id: 'tech-talks-india-update',
      }),
    ).toContain(
      'podcast-api.test/wp-json/mybpm/v1/get-podcast-detail-seo?podcast_id=tech-talks-india-update',
    );
  });

  it('keeps Youth & Opportunities as one category tag', () => {
    const parsed = extractTagsFromDescription(
      'Podcast | Informative Discussion | Youth & Opportunities This video brings an insightful discussion&hellip;',
    );
    expect(parsed.tags).toEqual([
      'Podcast',
      'Informative Discussion',
      'Youth & Opportunities',
    ]);
    expect(parsed.description).toMatch(/^This video brings/);
    expect(parsed.description).toContain('…');
    expect(parsed.description).not.toMatch(/^Opportunities/);
  });

  it('parses WP pages podcast detail HTML for episode, guests, interviewer', () => {
    const html = `
      <span>EPISODE 9</span>
      <h1 class="episode-title">Podcast on Viksit Bharat 2026 with Youth Icon</h1>
      <div class="publish-date"><strong>Published:</strong> Apr 09, 2026 | 11:49 PM</div>
      <h3>Episode Description</h3>
      <p><p>Podcast | Informative Discussion | Youth &#038; Opportunities</p>
      <p>This video brings an insightful and engaging discussion.</p>
      <p>Watch till the end to gain useful insights.</p></p>
      <!-- Interviewer + Guests -->
      <h3 class="title">GUEST</h3>
      <div class="person"><strong>Aryan</strong>, Dev , Test data</div>
      <h3 class="title">INTERVIEWER</h3>
      <div class="person"><strong>Aarav</strong> CTO</div>
      <img src="https://img.youtube.com/vi/CfjvDb4EGBI/sddefault.jpg" />
    `;
    const item = parsePodcastDetailHtml(html, 'tech-talks-india-update');
    expect(item?.episode).toBe('9');
    expect(item?.title).toMatch(/Viksit Bharat/);
    expect(item?.tags).toEqual([
      'Podcast',
      'Informative Discussion',
      'Youth & Opportunities',
    ]);
    expect(item?.description).toMatch(/This video brings/);
    expect(item?.description).not.toMatch(/&hellip;/);
    expect(item?.publish_date).toMatch(/Apr 09, 2026/);
    expect(item?.guests?.[0]?.name).toBe('Aryan');
    expect(item?.guests?.[0]?.designation).toBe('Dev');
    expect(item?.guests?.[0]?.intro).toBe('Test data');
    expect(item?.interviewer_name).toBe('Aarav');
    expect(item?.interviewer_designation).toMatch(/CTO/);
  });

  it('resolves podcast pages hosts only from existing Yuva / podcast API env bases', () => {
    const bases = resolvePodcastPagesBases();
    expect(bases.length).toBeGreaterThan(0);
    for (const base of bases) {
      expect(base.startsWith('http')).toBe(true);
      expect(base).not.toMatch(/PODCAST_PAGES/i);
    }
  });

  it('upgrades letterboxed YouTube thumbs to maxresdefault', () => {
    expect(
      buildPodcastMediaUrl(
        'https://img.youtube.com/vi/-ahuQmlDn7c/sddefault.jpg',
      ),
    ).toBe('https://img.youtube.com/vi/-ahuQmlDn7c/maxresdefault.jpg');
    expect(
      buildPodcastMediaUrl(
        'https://i.ytimg.com/vi/abc12345678/hqdefault.jpg',
      ),
    ).toBe('https://i.ytimg.com/vi/abc12345678/maxresdefault.jpg');
    expect(
      buildPodcastMediaUrl(
        'https://img.youtube.com/vi/abc12345678/maxresdefault.jpg',
      ),
    ).toBe('https://img.youtube.com/vi/abc12345678/maxresdefault.jpg');
  });
});
