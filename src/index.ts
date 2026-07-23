import { Client, Events, GatewayIntentBits } from "discord.js";
import { loadConfig } from "./config.js";
import { prisma } from "./database/prisma.js";
import { createInteractionHandler } from "./events/interaction-create.js";
import { SpinPresenter } from "./presentation/spin-presenter.js";
import { SpinScheduler } from "./scheduler/spin-scheduler.js";
import { SpinService } from "./services/spin.service.js";

const config = loadConfig();
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
const service = new SpinService(prisma);
const presenter = new SpinPresenter(client);
const scheduler = new SpinScheduler(service, presenter);

client.on(
  Events.InteractionCreate,
  createInteractionHandler({ service, scheduler, presenter, config })
);

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}.`);
  await scheduler.recover();
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}, shutting down.`);
  scheduler.stopAll();
  await client.destroy();
  await prisma.$disconnect();
  process.exit(0);
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

await client.login(config.DISCORD_TOKEN);
