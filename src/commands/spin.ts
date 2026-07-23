import {
  PermissionFlagsBits,
  SlashCommandBuilder,
  type ChatInputCommandInteraction
} from "discord.js";
import type { Config } from "../config.js";
import { DrawTrigger } from "../domain/spin.js";
import { buildSpinMessage } from "../presentation/spin-view.js";
import type { SpinPresenter } from "../presentation/spin-presenter.js";
import type { SpinScheduler } from "../scheduler/spin-scheduler.js";
import type { SpinService } from "../services/spin.service.js";
import { parseDurationMinutes } from "../utils/duration.js";
import { canManageSpin } from "../utils/permissions.js";

export const spinCommand = new SlashCommandBuilder()
  .setName("spin")
  .setDescription("Quản lý vòng quay may mắn")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((command) =>
    command
      .setName("create")
      .setDescription("Tạo vòng quay mới")
      .addStringOption((option) =>
        option.setName("title").setDescription("Tên vòng quay").setRequired(true).setMaxLength(100)
      )
      .addStringOption((option) =>
        option.setName("reward").setDescription("Giải thưởng").setRequired(true).setMaxLength(500)
      )
      .addIntegerOption((option) =>
        option
          .setName("duration")
          .setDescription("Thời gian đăng ký, tính bằng phút")
          .setRequired(true)
          .setMinValue(1)
          .setMaxValue(10_080)
      )
  )
  .addSubcommand((command) =>
    command.setName("start").setDescription("Quay vòng đã hết hạn và khóa đăng ký")
  )
  .addSubcommand((command) =>
    command.setName("reroll").setDescription("Chọn người thắng mới")
  );

export async function handleSpinCommand(
  interaction: ChatInputCommandInteraction,
  dependencies: {
    service: SpinService;
    scheduler: SpinScheduler;
    presenter: SpinPresenter;
    config: Config;
  }
): Promise<void> {
  if (!canManageSpin(interaction.memberPermissions)) {
    await interaction.reply({ content: "Bạn không có quyền quản lý vòng quay.", ephemeral: true });
    return;
  }

  const subcommand = interaction.options.getSubcommand();
  if (subcommand === "create") {
    const duration = parseDurationMinutes(interaction.options.getInteger("duration", true));
    const spin = await dependencies.service.create({
      guildId: dependencies.config.DISCORD_GUILD_ID,
      channelId: dependencies.config.DISCORD_CHANNEL_ID,
      title: interaction.options.getString("title", true),
      reward: interaction.options.getString("reward", true),
      createdBy: interaction.user.id,
      endsAt: new Date(Date.now() + duration * 60_000)
    });
    await interaction.reply(buildSpinMessage(spin));
    const message = await interaction.fetchReply();
    await dependencies.service.attachMessage(spin.id, message.id);
    const attached = await dependencies.service.getById(spin.id);
    if (attached) dependencies.scheduler.schedule(attached);
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  if (subcommand === "start") {
    const result = await dependencies.service.drawActive({
      guildId: dependencies.config.DISCORD_GUILD_ID,
      channelId: dependencies.config.DISCORD_CHANNEL_ID,
      trigger: DrawTrigger.ADMIN,
      triggeredByUserId: interaction.user.id
    });
    dependencies.scheduler.cancel(result.spin.id);
    await interaction.editReply("Đang quay và cập nhật kết quả...");
    await dependencies.presenter.animateAndPublish(result);
    await interaction.editReply(
      result.winnerId ? `Đã chọn <@${result.winnerId}>.` : "Vòng quay kết thúc nhưng không có người tham gia."
    );
    return;
  }

  const result = await dependencies.service.reroll(
    dependencies.config.DISCORD_GUILD_ID,
    dependencies.config.DISCORD_CHANNEL_ID,
    interaction.user.id
  );
  await interaction.editReply("Đang reroll và cập nhật kết quả...");
  await dependencies.presenter.animateAndPublish(result);
  await interaction.editReply(`Winner mới: <@${result.winnerId!}>.`);
}
