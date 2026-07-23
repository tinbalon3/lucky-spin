CREATE UNIQUE INDEX "Spin_one_active_per_channel"
ON "Spin"("guildId", "channelId")
WHERE "status" IN ('WAITING', 'DRAWING');
