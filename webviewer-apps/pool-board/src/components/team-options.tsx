import type { ConferenceStandings } from "@/lib/standings";

/** Every team as `<option>`s for a `<select>`, grouped by division. */
export const TeamOptions = ({
  conferences,
}: {
  conferences: ConferenceStandings[];
}) =>
  conferences.flatMap((conference) =>
    conference.divisions.map((item) => (
      <optgroup key={item.division} label={item.division}>
        {item.rows
          .map((row) => row.team)
          .toSorted((a, b) => a.localeCompare(b))
          .map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
      </optgroup>
    ))
  );
