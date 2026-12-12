"use client";

import type { Visibility } from "@/lib/api";

const OPTIONS: { value: Visibility; label: string; hint: string }[] = [
  { value: "PUBLIC", label: "Public", hint: "Listed on your site for everyone" },
  { value: "UNLISTED", label: "Unlisted", hint: "Anyone with the link, not listed" },
  { value: "PRIVATE", label: "Private", hint: "Link plus a PIN" },
];

/** "Who can see it": three radio cards. Submits as the form field "visibility". */
export function VisibilityFields({
  value,
  onChange,
  privateHint,
}: {
  value: Visibility;
  onChange: (value: Visibility) => void;
  privateHint?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="field-label">Who can see it</legend>
      {OPTIONS.map((option) => (
        <label
          key={option.value}
          className="flex items-start gap-3 rounded-control border border-line p-3 has-checked:border-accent has-checked:ring-1 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
        >
          <input
            type="radio"
            name="visibility"
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="mt-[3px] size-[18px] flex-none accent-accent focus-visible:outline-none"
          />
          <span>
            <span className="block text-[15px] font-medium">{option.label}</span>
            <span className="mt-0.5 block text-[13px] text-muted">
              {option.value === "PRIVATE" && privateHint ? privateHint : option.hint}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
