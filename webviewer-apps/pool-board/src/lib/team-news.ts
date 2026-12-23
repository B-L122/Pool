// One NFL team's latest headlines, read live from ESPN's public news feed.
// The feed needs no key and allows requests from any page, so the app calls it
// directly instead of going through a FileMaker script.

import { useQuery } from "@tanstack/react-query";
import { z } from "zod/v4";

import { teamNickname } from "./pool";

const NEWS_URL =
  "https://site.api.espn.com/apis/site/v2/sports/football/nfl/news";
// The board is always dark, and navy logos vanish on it, so use the dark set.
const LOGO_URL = "https://a.espncdn.com/i/teamlogos/nfl/500-dark";

// About half the feed is league-wide roundups, so ask for more than we show.
const FEED_LIMIT = 50;
const HEADLINE_LIMIT = 8;
// A story tagged with more teams than this is about the league, not the team.
const MAX_TEAMS_IN_STORY = 3;
const STALE_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 15_000;

interface EspnTeam {
  id: number;
  abbreviation: string;
}

/** ESPN's id and abbreviation for each team, by nickname. */
const ESPN_TEAMS = new Map<string, EspnTeam>([
  ["49ers", { abbreviation: "sf", id: 25 }],
  ["Bears", { abbreviation: "chi", id: 3 }],
  ["Bengals", { abbreviation: "cin", id: 4 }],
  ["Bills", { abbreviation: "buf", id: 2 }],
  ["Broncos", { abbreviation: "den", id: 7 }],
  ["Browns", { abbreviation: "cle", id: 5 }],
  ["Buccaneers", { abbreviation: "tb", id: 27 }],
  ["Cardinals", { abbreviation: "ari", id: 22 }],
  ["Chargers", { abbreviation: "lac", id: 24 }],
  ["Chiefs", { abbreviation: "kc", id: 12 }],
  ["Colts", { abbreviation: "ind", id: 11 }],
  ["Commanders", { abbreviation: "wsh", id: 28 }],
  ["Cowboys", { abbreviation: "dal", id: 6 }],
  ["Dolphins", { abbreviation: "mia", id: 15 }],
  ["Eagles", { abbreviation: "phi", id: 21 }],
  ["Falcons", { abbreviation: "atl", id: 1 }],
  ["Giants", { abbreviation: "nyg", id: 19 }],
  ["Jaguars", { abbreviation: "jax", id: 30 }],
  ["Jets", { abbreviation: "nyj", id: 20 }],
  ["Lions", { abbreviation: "det", id: 8 }],
  ["Packers", { abbreviation: "gb", id: 9 }],
  ["Panthers", { abbreviation: "car", id: 29 }],
  ["Patriots", { abbreviation: "ne", id: 17 }],
  ["Raiders", { abbreviation: "lv", id: 13 }],
  ["Rams", { abbreviation: "lar", id: 14 }],
  ["Ravens", { abbreviation: "bal", id: 33 }],
  ["Saints", { abbreviation: "no", id: 18 }],
  ["Seahawks", { abbreviation: "sea", id: 26 }],
  ["Steelers", { abbreviation: "pit", id: 23 }],
  ["Texans", { abbreviation: "hou", id: 34 }],
  ["Titans", { abbreviation: "ten", id: 10 }],
  ["Vikings", { abbreviation: "min", id: 16 }],
]);

const espnTeam = (team: string) => ESPN_TEAMS.get(teamNickname(team));

/** The team's logo on ESPN, or undefined for a name ESPN does not know. */
export const teamLogoUrl = (team: string): string | undefined => {
  const espn = espnTeam(team);
  return espn ? `${LOGO_URL}/${espn.abbreviation}.png` : undefined;
};

/** A Google News search for the team, for coverage beyond ESPN. */
export const moreNewsUrl = (team: string): string =>
  `https://news.google.com/search?q=${encodeURIComponent(`"${team}" NFL when:7d`)}`;

const ZNewsFeed = z.object({
  articles: z.array(
    z.object({
      categories: z
        .array(
          z.object({
            teamId: z.number().optional(),
            type: z.string().optional(),
          })
        )
        .default([]),
      description: z.string().default(""),
      headline: z.string(),
      id: z.number(),
      links: z
        .object({ web: z.object({ href: z.string() }).optional() })
        .optional(),
      published: z.string(),
    })
  ),
});

type NewsArticle = z.infer<typeof ZNewsFeed>["articles"][number];

export interface Headline {
  id: number;
  title: string;
  summary: string;
  url: string;
  /** ISO timestamp. */
  published: string;
}

const isAboutTeam = (article: NewsArticle, teamId: number): boolean => {
  const teamIds = new Set(
    article.categories
      .filter((category) => category.type === "team")
      .map((category) => category.teamId)
  );
  return teamIds.has(teamId) && teamIds.size <= MAX_TEAMS_IN_STORY;
};

const loadTeamNews = async (
  team: string,
  signal: AbortSignal
): Promise<Headline[]> => {
  const espn = espnTeam(team);
  if (!espn) {
    throw new Error(`ESPN has no team called "${team}".`);
  }
  const response = await fetch(
    `${NEWS_URL}?team=${espn.id}&limit=${FEED_LIMIT}`,
    { signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]) }
  );
  if (!response.ok) {
    throw new Error(`ESPN answered with error ${response.status}.`);
  }
  const { articles } = ZNewsFeed.parse(await response.json());
  const headlines: Headline[] = [];
  for (const article of articles) {
    const url = article.links?.web?.href;
    if (url?.startsWith("https://") && isAboutTeam(article, espn.id)) {
      headlines.push({
        id: article.id,
        published: article.published,
        summary: article.description,
        title: article.headline,
        url,
      });
    }
  }
  return headlines
    .toSorted((a, b) => Date.parse(b.published) - Date.parse(a.published))
    .slice(0, HEADLINE_LIMIT);
};

/** The team's newest stories, newest first. Kept for five minutes. */
export const useTeamNews = (team: string) =>
  useQuery({
    enabled: team !== "",
    // The default "online" mode would wait silently with no connection.
    networkMode: "always",
    queryFn: ({ signal }) => loadTeamNews(team, signal),
    queryKey: ["team-news", team],
    retry: 1,
    staleTime: STALE_MS,
  });
