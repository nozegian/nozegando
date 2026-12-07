import type { Dictionary } from "@/i18n/dictionaries";
import { GENRES } from "@/lib/genres";

/** Checkbox pills for music genres; submitted as repeated "genres" fields. */
export function GenrePicker({ t, legend, selected = [] }: { t: Dictionary; legend: string; selected?: string[] }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {GENRES.map((genre) => (
          <label key={genre} className="cursor-pointer">
            <input
              type="checkbox"
              name="genres"
              value={genre}
              defaultChecked={selected.includes(genre)}
              className="peer sr-only"
            />
            <span className="inline-block rounded-full border border-line px-3 py-1.5 text-sm text-muted peer-checked:border-accent peer-checked:bg-accent/15 peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
              {t.genres[genre]}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
