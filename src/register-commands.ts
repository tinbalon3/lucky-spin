import { REST, Routes } from "discord.js";
import { spinCommand } from "./commands/spin.js";
import { loadConfig } from "./config.js";

const config = loadConfig();
const rest = new REST({ version: "10" }).setToken(config.DISCORD_TOKEN);

await rest.put(
  Routes.applicationGuildCommands(config.DISCORD_CLIENT_ID, config.DISCORD_GUILD_ID),
  { body: [spinCommand.toJSON()] }
);

console.log(`Registered /spin in guild ${config.DISCORD_GUILD_ID}.`);
