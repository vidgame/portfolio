// Which commits are worth telling a visitor about.

export interface Change { sha: string; date: string; text: string }
/** The part of GitHub's answer that is read (GET /repos/{owner}/{repo}/commits). */
export interface Commit { sha: string; commit: { message: string; author: { date: string; name: string } }; author: { type: string } | null; parents: unknown[] }

/** Neither merges nor robots, and only the title of the message. tools/stats.mjs keeps the same ones. */
export const worthTelling = (commits: Commit[]): Change[] =>
  commits.filter(c => c.parents.length < 2 && c.author?.type !== "Bot" && !c.commit.author.name.endsWith("[bot]"))
    .map(c => ({ sha: c.sha.slice(0, 7), date: c.commit.author.date, text: c.commit.message.split("\n")[0] }));
