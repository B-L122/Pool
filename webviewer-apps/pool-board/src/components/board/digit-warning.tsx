import { TriangleAlert } from "lucide-react";

import type { DigitProblem, Game } from "@/lib/pool";
import { teamNickname } from "@/lib/pool";

const DIGIT_COUNT = 10;

const listed = (digits: number[], ending: string): string =>
  `${digits.join(", ")} ${digits.length === 1 ? "is" : "are"} ${ending}`;

const describe = ({ invalid, missing, repeated }: DigitProblem): string => {
  if (missing.length === DIGIT_COUNT && invalid.length === 0) {
    return "no numbers entered";
  }
  return [
    repeated.length > 0 ? listed(repeated, "repeated") : "",
    missing.length > 0 ? listed(missing, "missing") : "",
    invalid.length > 0 ? listed(invalid, "not a single digit") : "",
  ]
    .filter(Boolean)
    .join("; ");
};

/** Says when a week's drawn numbers are not each digit 0-9 exactly once. */
export const DigitWarning = ({
  game,
  problems,
}: {
  game: Game;
  problems: DigitProblem[];
}) =>
  problems.length === 0 ? null : (
    <div
      className="border-pool-half text-pool-half flex items-start gap-2 rounded-md border px-3 py-2 text-sm"
      role="alert"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div>
        <p className="font-semibold">
          Week {game.week} numbers were entered wrong
        </p>
        <ul>
          {problems.map((problem) => (
            <li key={problem.side}>
              {teamNickname(game[problem.side])} (
              {problem.side === "home" ? "across the top" : "down the side"}):{" "}
              {describe(problem)}
            </li>
          ))}
        </ul>
        <p className="text-pool-muted text-xs">
          The board&apos;s numbers and winners can&apos;t be trusted until this
          week&apos;s WeekNumbers record is fixed in FileMaker.
        </p>
      </div>
    </div>
  );
