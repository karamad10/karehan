/**
 * A choice between a few options, drawn as one row of buttons (e.g. Off | On).
 * Plain radio inputs underneath, so it works inside any server-action form.
 */
export function Segmented({
  name,
  options,
  defaultValue,
  label,
}: {
  name: string;
  options: { value: string; label: string }[];
  defaultValue: string;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-md bg-slateTint p-1">
      {options.map((o) => (
        <label
          key={o.value}
          className="cursor-pointer rounded-sm px-3.5 py-1.5 text-sm text-muted transition has-[:checked]:bg-surface has-[:checked]:text-ink has-[:checked]:shadow-card has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus"
        >
          <input type="radio" name={name} value={o.value} defaultChecked={o.value === defaultValue} className="sr-only" />
          {o.label}
        </label>
      ))}
    </div>
  );
}
