const number = new Intl.NumberFormat('en');
const date = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const updated = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

export function formatStats({ github, updatedAt }: typeof import('../../data/stats.json')) {
  const { activity } = github;
  const events = activity.reduce((sum, day) => sum + day.count, 0);
  const max = Math.max(1, ...activity.map((day) => day.count));
  const days = activity.map(({ date: iso, count }) => ({
    iso,
    label: date.format(new Date(iso)),
    count: number.format(count),
    height: `${Math.ceil((count / max) * 8) * 12.5}%`,
  }));
  return {
    updated: updated.format(new Date(updatedAt)),
    totals: [
      { label: 'Repositories', value: number.format(github.repositories) },
      { label: 'Stars earned', value: number.format(github.stars) },
      { label: 'Followers', value: number.format(github.followers) },
      { label: 'Forks', value: number.format(github.forks) },
    ],
    events: `${number.format(events)} events in 30 days`,
    range: `(${days[0].label} – ${days[days.length - 1].label}, UTC)`,
    days,
  };
}
