import type { PublicZoneState } from '@contract/types';

export function PeopleCount({ zone }: { zone: PublicZoneState }) {
  if (zone.level === 'NO_DATA' || zone.count == null) {
    return <span>No live count</span>;
  }
  const count = Math.round(zone.count);
  return (
    <span title="Estimated people currently visible, smoothed across recent frames">
      {count.toLocaleString()} {count === 1 ? 'person' : 'people'}
    </span>
  );
}
