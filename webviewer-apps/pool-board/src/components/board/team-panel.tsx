import { ExternalLink } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

import { Panel } from "@/components/board/side-panel";
import { TeamOptions } from "@/components/team-options";
import { formatGameDate, teamNickname } from "@/lib/pool";
import type { ScheduleGame } from "@/lib/schedule";
import { formatKickoff, resultOf, useTeamSchedule } from "@/lib/schedule";
import {
  buildStandings,
  findTeamStanding,
  formatRecord,
  useStandingsData,
} from "@/lib/standings";
import type { Headline } from "@/lib/team-news";
import { moreNewsUrl, teamLogoUrl, useTeamNews } from "@/lib/team-news";

const useConferences = () => {
  const { data } = useStandingsData();
  return useMemo(() => (data ? buildStandings(data) : []), [data]);
};

interface TeamNewsPickerProps {
  /** The team whose panel is open, or "". */
  team: string;
  onSelect: (team: string) => void;
}

/** A dropdown of all 32 teams that opens the chosen team's panel. */
export const TeamNewsPicker = ({ team, onSelect }: TeamNewsPickerProps) => {
  const conferences = useConferences();
  return (
    <select
      aria-label="Team news"
      className="bg-pool-surface border-pool-line text-pool-text focus:border-pool-match h-8 rounded-md border px-2 text-sm outline-none"
      onChange={(event) => onSelect(event.target.value)}
      value={team}
    >
      <option value="">Team news…</option>
      <TeamOptions conferences={conferences} />
    </select>
  );
};

const opponentOf = (game: ScheduleGame, team: string) =>
  game.home === team
    ? `vs ${teamNickname(game.away)}`
    : `@ ${teamNickname(game.home)}`;

const GameLine = ({
  label,
  game,
  team,
}: {
  label: string;
  game: ScheduleGame;
  team: string;
}) => (
  <div className="flex items-baseline justify-between gap-2 py-0.5 text-xs">
    <dt className="text-pool-muted">{label}</dt>
    <dd className="text-pool-text text-right">
      {resultOf(game, team)?.text} {opponentOf(game, team)}
      <span className="text-pool-muted">
        {" · "}
        {game.day} {formatGameDate(game.date)}
        {game.final ? "" : ` ${formatKickoff(game.time)}`}
      </span>
    </dd>
  </div>
);

const TeamGames = ({ team }: { team: string }) => {
  const { data: games, isError } = useTeamSchedule(team);
  if (isError) {
    return <p className="text-pool-muted text-xs">Could not load its games.</p>;
  }
  const last = games?.findLast((game) => game.final);
  const next = games?.find((game) => !game.final);
  return (
    <dl>
      {last ? <GameLine game={last} label="Last" team={team} /> : null}
      {next ? <GameLine game={next} label="Next" team={team} /> : null}
    </dl>
  );
};

const newsDate = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  month: "short",
});

const HeadlineItem = ({ headline }: { headline: Headline }) => (
  <li className="border-pool-line border-t py-2">
    <a
      className="group block"
      href={headline.url}
      rel="noopener noreferrer"
      target="_blank"
    >
      <span className="text-pool-text block text-sm leading-snug font-medium group-hover:underline">
        {headline.title}
      </span>
      {headline.summary ? (
        <span className="text-pool-muted mt-0.5 line-clamp-2 text-xs">
          {headline.summary}
        </span>
      ) : null}
      <time
        className="text-pool-muted mt-0.5 block text-[11px]"
        dateTime={headline.published}
      >
        {newsDate.format(new Date(headline.published))}
      </time>
    </a>
  </li>
);

const TeamNews = ({ team }: { team: string }) => {
  const news = useTeamNews(team);
  if (news.isPending) {
    return <p className="text-pool-muted py-2 text-xs">Loading news…</p>;
  }
  if (news.isError) {
    return (
      <div className="py-2 text-xs" role="alert">
        <p className="text-pool-muted">
          News is unavailable. Check the internet connection.
        </p>
        <button
          className="border-pool-line hover:border-pool-match mt-2 rounded-md border px-2 py-1"
          onClick={() => news.refetch()}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  }
  if (news.data.length === 0) {
    return (
      <p className="text-pool-muted py-2 text-xs">
        No recent ESPN stories about this team.
      </p>
    );
  }
  return (
    <ul className="max-h-96 overflow-y-auto pr-1">
      {news.data.map((headline) => (
        <HeadlineItem headline={headline} key={headline.id} />
      ))}
    </ul>
  );
};

interface TeamPanelProps {
  team: string;
  onClose: () => void;
}

/** One NFL team: its record, last and next games, and ESPN's latest news. */
export const TeamPanel = ({ team, onClose }: TeamPanelProps) => {
  const conferences = useConferences();
  const standing = findTeamStanding(conferences, team);
  const logo = teamLogoUrl(team);
  const ref = useRef<HTMLDivElement>(null);

  // On a narrow window the panel sits below the squares, out of sight.
  useEffect(() => {
    const panel = ref.current;
    if (panel && panel.getBoundingClientRect().top >= window.innerHeight) {
      panel.scrollIntoView({ block: "start" });
    }
  }, []);

  return (
    <div ref={ref}>
      <Panel title="Team news">
        <div className="mb-2 flex items-start gap-2.5">
          {logo ? (
            <img
              alt=""
              className="size-10 shrink-0 object-contain"
              height={40}
              // Offline, a missing logo should not show as a broken image.
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
              src={logo}
              width={40}
            />
          ) : null}
          <div className="min-w-0 flex-1">
            <div className="text-pool-text text-base leading-tight font-semibold">
              {team}
            </div>
            {standing ? (
              <div className="text-pool-muted text-xs">
                {[
                  formatRecord(standing.row),
                  standing.row.streak,
                  standing.division,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            ) : null}
          </div>
          <button
            aria-label="Close team news"
            className="text-pool-muted hover:text-pool-text text-lg leading-none"
            onClick={onClose}
            type="button"
          >
            ×
          </button>
        </div>
        <TeamGames team={team} />
        <div className="mt-2">
          <TeamNews team={team} />
        </div>
        <a
          className="text-pool-muted hover:text-pool-text mt-1 inline-flex items-center gap-1 text-xs"
          href={moreNewsUrl(team)}
          rel="noopener noreferrer"
          target="_blank"
        >
          More news on Google
          <ExternalLink aria-hidden className="size-3" />
        </a>
      </Panel>
    </div>
  );
};
