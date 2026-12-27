const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

// Full days since a sample was taken. A sample from today is 0, also if its clock is slightly ahead.
export const daysSince = (timestamp) =>
  Math.max(0, Math.floor((Date.now() - new Date(timestamp).getTime()) / MILLISECONDS_PER_DAY));

export function describeAge(days) {
  if (days === 0) return 'less than a day ago';
  return days === 1 ? '1 day ago' : `${days} days ago`;
}
