import "dotenv/config";

const required = [
  "DISCORD_TOKEN",
  "DISCORD_CLIENT_ID",
  "DISCORD_GUILD_ID",
  "DISCORD_CHANNEL_ID",
  "DATABASE_URL"
] as const;

export type Config = Record<(typeof required)[number], string>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const missing = required.filter((key) => !env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  return Object.fromEntries(required.map((key) => [key, env[key]!.trim()])) as Config;
}
