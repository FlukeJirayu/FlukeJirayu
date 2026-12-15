import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_DIR = path.join(ROOT, 'profile', 'data');
const OUTPUT_PATH = path.join(DATA_DIR, 'github.json');

const GRAPHQL_ENDPOINT = 'https://api.github.com/graphql';

const USER_QUERY = `
query($login: String!, $after: String) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(
      first: 100
      after: $after
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
      orderBy: { field: UPDATED_AT, direction: DESC }
    ) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function computeStreaks(days) {
  let longest = { count: 0, start: null, end: null };
  let runCount = 0;
  let runStart = null;

  for (const day of days) {
    if (day.count > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      if (runCount >= longest.count) {
        longest = { count: runCount, start: runStart, end: day.date };
      }
    } else {
      runCount = 0;
      runStart = null;
    }
  }

  let current = { count: 0, start: null, end: null };
  if (days.length > 0) {
    let idx = days.length - 1;
    // Allow today to still be 0 without breaking an active streak from yesterday
    if (days[idx].count === 0 && idx > 0 && days[idx - 1].count > 0) {
      idx -= 1;
    }
    if (days[idx].count > 0) {
      const end = days[idx].date;
      let start = end;
      let count = 0;
      while (idx >= 0 && days[idx].count > 0) {
        start = days[idx].date;
        count += 1;
        idx -= 1;
      }
      current = { count, start, end };
    }
  }

  return { current, longest };
}

async function graphql(token, query, variables) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher',
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body.slice(0, 300)}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`);
  }
  return json.data;
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN set; skipping GitHub fetch. Cards will render with sample data.');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const login = config.username;

  let after = null;
  let userSnapshot = null;
  const allRepos = [];

  do {
    const data = await graphql(token, USER_QUERY, { login, after });
    const user = data?.user;
    if (!user) {
      throw new Error(`GitHub user "${login}" not found.`);
    }
    if (!userSnapshot) userSnapshot = user;
    allRepos.push(...(user.repositories?.nodes ?? []));
    const pageInfo = user.repositories?.pageInfo;
    after = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
  } while (after);

  const contrib = userSnapshot.contributionsCollection;
  const calendar = contrib.contributionCalendar;
  const weeks = calendar.weeks.map((w) =>
    w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level: LEVEL_MAP[d.contributionLevel] ?? 0,
    }))
  );
  const flatDays = weeks.flat();
  const streaks = computeStreaks(flatDays);

  const languageTotals = new Map();
  let stars = 0;

  for (const repo of allRepos) {
    stars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name || !edge.size) continue;
      const prev = languageTotals.get(name) ?? { name, color: edge.node.color || '#3B82F6', size: 0 };
      prev.size += edge.size;
      languageTotals.set(name, prev);
    }
  }

  const languages = [...languageTotals.values()].sort((a, b) => b.size - a.size);
  const totalLangBytes = languages.reduce((acc, l) => acc + l.size, 0);

  const payload = {
    isSample: false,
    fetchedAt: new Date().toISOString(),
    username: userSnapshot.login,
    stats: {
      commits: (contrib.totalCommitContributions ?? 0) + (contrib.restrictedContributionsCount ?? 0),
      prs: contrib.totalPullRequestContributions ?? 0,
      issues: contrib.totalIssueContributions ?? 0,
      stars,
      repos: userSnapshot.repositories?.totalCount ?? allRepos.length,
      followers: userSnapshot.followers?.totalCount ?? 0,
    },
    languages: languages.map((l) => ({
      name: l.name,
      color: l.color,
      size: l.size,
      percent: totalLangBytes > 0 ? (l.size / totalLangBytes) * 100 : 0,
    })),
    calendar: {
      totalContributions: calendar.totalContributions ?? 0,
      startDate: flatDays[0]?.date ?? null,
      endDate: flatDays[flatDays.length - 1]?.date ?? null,
      weeks,
      streaks,
    },
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    `Fetched GitHub data for ${login}: ${payload.calendar.totalContributions} contributions, ${payload.stats.repos} public repos, ${payload.languages.length} languages -> profile/data/github.json`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
