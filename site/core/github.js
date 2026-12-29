/**
 * Live GitHub Public API + Arcade State Loader (with smart session caching).
 * Strictly reads public endpoints only.
 */

import { SITE_CONFIG } from "../config/site.config.js";

const CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchJsonCached(cacheKey, url) {
  try {
    const raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts < CACHE_TTL_MS) {
        return parsed.data;
      }
    }
  } catch {
    // Ignore storage quota / private mode issues
  }

  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // Ignore storage errors
  }
  return data;
}

export async function loadGitHubLive() {
  const user = SITE_CONFIG.username;
  const fallback = {
    publicRepos: 18,
    followers: 1,
    totalStars: 3,
    repoMap: {},
    languages: [
      { name: "Python", pct: 14.3, color: "#3572A5" },
      { name: "Go", pct: 13.9, color: "#00ADD8" },
      { name: "TypeScript", pct: 12.1, color: "#3178C6" },
      { name: "C", pct: 12.0, color: "#94A3B8" },
      { name: "C#", pct: 11.5, color: "#8B5CF6" },
      { name: "JavaScript", pct: 9.9, color: "#F1E05A" },
      { name: "C++", pct: 8.2, color: "#F34B7D" },
      { name: "Other", pct: 18.1, color: "#64748B" },
    ],
  };

  try {
    const [profile, repos] = await Promise.all([
      fetchJsonCached("gh_profile_v1", `https://api.github.com/users/${user}`),
      fetchJsonCached(
        "gh_repos_v1",
        `https://api.github.com/users/${user}/repos?type=public&per_page=100&sort=updated`
      ),
    ]);
    const publicOnly = Array.isArray(repos) ? repos.filter((r) => !r.private) : [];
    const repoMap = Object.fromEntries(publicOnly.map((r) => [r.name, r]));
    const totalStars = publicOnly.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);

    return {
      ...fallback,
      publicRepos: profile?.public_repos ?? publicOnly.length,
      followers: profile?.followers ?? fallback.followers,
      totalStars,
      repoMap,
    };
  } catch {
    return fallback;
  }
}

export async function loadArcadeState() {
  const url = `https://raw.githubusercontent.com/${SITE_CONFIG.repo}/main/data/arcade_state.json?t=${Math.floor(Date.now() / 60000)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    return {
      game_2048: {
        score: 52,
        best_score: 52,
        moves: 13,
        leaderboard: { ArsinShaabani: { moves: 13, points: 52 } },
      },
      poll: { question: "What should I build or open-source next?", votes: {} },
      guestbook: {
        entries: [
          {
            user: "ArsinShaabani",
            message: "System online! Play 2048, vote in the poll, or leave a note!",
            date: "2026-12-29",
          },
        ],
      },
    };
  }
}
