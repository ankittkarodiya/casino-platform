interface Props {
  value: number;
  onChange: (days: number) => void;
}

export default function RangeSelect({ value, onChange }: Props) {
  return (
    <select
      className="select"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label="Date range"
    >
      {[7, 30, 90, 365].map((d) => (
        <option key={d} value={d}>
          Last {d} days
        </option>
      ))}
    </select>
  );
}