const BLOCKED_WORDS = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "dick",
  "pussy",
  "cunt",
  "slut",
  "whore",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "cock",
  "porn",
  "nazi",
  "kill yourself",
  "kys",
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface ProfanityCheckResult {
  clean: boolean;
  flaggedWords: string[];
  sanitized: string;
}

/**
 * Checks usernames and Royal Decree quotes for profanity.
 * Normalizes common leet-speak substitutions before matching.
 */
export function checkProfanity(input: string): ProfanityCheckResult {
  const normalized = input
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/1/g, "i")
    .replace(/3/g, "e")
    .replace(/4/g, "a")
    .replace(/5/g, "s")
    .replace(/@/g, "a")
    .replace(/\$/g, "s");

  const flaggedWords: string[] = [];
  let sanitized = input;

  for (const word of BLOCKED_WORDS) {
    const pattern = new RegExp(`\\b${escapeRegex(word)}\\b`, "i");
    if (pattern.test(normalized) || pattern.test(input)) {
      flaggedWords.push(word);
      const replacePattern = new RegExp(`\\b${escapeRegex(word)}\\b`, "gi");
      sanitized = sanitized.replace(replacePattern, "*".repeat(word.length));
    }
  }

  return {
    clean: flaggedWords.length === 0,
    flaggedWords,
    sanitized,
  };
}
