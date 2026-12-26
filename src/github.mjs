export async function fetchStats(githubUsername, extraHeaders = {}) {
  if (typeof githubUsername !== 'string' || !/^[\w-]+$/.test(githubUsername)) {
    throw new Error('Set a valid GitHub username in data/source.json.');
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2026-03-10',
    ...extraHeaders,
  };

  async function request(url) {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`${new URL(url).hostname} returned HTTP ${response.status}.`);
    }
    return response.json();
  }

  async function pages(path, limit = Infinity) {
    const result = [];
    for (let page = 1; page <= limit; page++) {
      const batch = await request(`https://api.github.com${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
      if (!Array.isArray(batch)) throw new Error(`Expected a list from GitHub ${path}.`);
      result.push(...batch);
      if (batch.length < 100) break;
    }
    return result;
  }

  function count(value, label) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${label} from the public API.`);
    return value;
  }

  const [profile, repos, events] = await Promise.all([
    request(`https://api.github.com/users/${githubUsername}`),
    pages(`/users/${githubUsername}/repos?type=owner&sort=updated`),
    pages(`/users/${githubUsername}/events/public`, 3),
  ]);

  if (profile.login?.toLowerCase() !== githubUsername.toLowerCase()) throw new Error('Unexpected GitHub profile.');

  const updatedAt = new Date().toISOString();
  const today = new Date(updatedAt.slice(0, 10) + 'T00:00:00Z');
  const activity = Array.from({ length: 30 }, (_, index) => ({
    date: new Date(today.getTime() - (29 - index) * 86_400_000).toISOString().slice(0, 10),
    count: 0,
  }));
  const counts = new Map(activity.map((day) => [day.date, day]));
  const eventIds = new Set();
  for (const event of events) {
    if (typeof event.id !== 'string' || typeof event.created_at !== 'string'
      || !Number.isFinite(Date.parse(event.created_at)) || typeof event.repo?.name !== 'string') {
      throw new Error('Invalid GitHub public event.');
    }
    if (eventIds.has(event.id)) continue;
    eventIds.add(event.id);
    const day = counts.get(event.created_at.slice(0, 10));
    if (day) day.count++;
  }

  return {
    updatedAt,
    github: {
      username: profile.login,
      repositories: count(profile.public_repos, 'repository count'),
      followers: count(profile.followers, 'followers'),
      stars: repos.reduce((sum, repo) => sum + count(repo.stargazers_count, 'repository stars'), 0),
      forks: repos.reduce((sum, repo) => sum + count(repo.forks_count, 'repository forks'), 0),
      activity,
      // The Events API exposes at most 300 events in the last 30 days, not the contributions calendar.
      activityLimited: events.length === 300,
    },
  };
}
