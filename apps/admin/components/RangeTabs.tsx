import { Segmented } from "./SegmentedLinks";

const RANGES = [7, 14, 30, 90] as const;

/** "Last 7 / 14 / 30 / 90 days" switcher for Insights. */
export function RangeTabs({ range }: { range: number }) {
  return (
    <Segmented
      label="Time range"
      items={RANGES.map((r) => ({ href: `/analytics?range=${r}`, label: `${r} days`, active: r === range }))}
    />
  );
}
