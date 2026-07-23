import type { Interaction } from "discord.js";
import type { Config } from "../config.js";
import { handleSpinCommand } from "../commands/spin.js";
import type { SpinPresenter } from "../presentation/spin-presenter.js";
import { JOIN_PREFIX, LEAVE_PREFIX } from "../presentation/spin-view.js";
import type { SpinScheduler } from "../scheduler/spin-scheduler.js";
import { SpinError } from "../services/spin.errors.js";
import type { SpinService } from "../services/spin.service.js";
import { isAllowedLocation } from "../utils/permissions.js";

type Dependencies = {
  service: SpinService;
  scheduler: SpinScheduler;
  presenter: SpinPresenter;
  config: Config;
};

export function createInteractionHandler(dependencies: Dependencies) {
  return async (interaction: Interaction): Promise<void> => {
    if (
      !isAllowedLocation(
        interaction.guildId,
        interaction.channelId ?? "",
        dependencies.config.DISCORD_GUILD_ID,
        dependencies.config.DISCORD_CHANNEL_ID
      )
    ) {
      if (interaction.isRepliable()) {
        await interaction.reply({
          content: "Lucky Spin chỉ hoạt động trong kênh đã cấu hình.",
          ephemeral: true
        });
      }
      return;
    }

    try {
      if (interaction.isChatInputCommand() && interaction.commandName === "spin") {
        await handleSpinCommand(interaction, dependencies);
        return;
      }
      if (!interaction.isButton()) return;

      const isJoin = interaction.customId.startsWith(JOIN_PREFIX);
      const isLeave = interaction.customId.startsWith(LEAVE_PREFIX);
      if (!isJoin && !isLeave) return;
      if (interaction.user.bot) {
        await interaction.reply({ content: "Bot không thể tham gia.", ephemeral: true });
        return;
      }

      const spinId = interaction.customId.slice((isJoin ? JOIN_PREFIX : LEAVE_PREFIX).length);
      const spin = isJoin
        ? await dependencies.service.join(spinId, interaction.user.id)
        : await dependencies.service.leave(spinId, interaction.user.id);
      await interaction.update(
        await import("../presentation/spin-view.js").then(({ buildSpinMessage }) =>
          buildSpinMessage(spin)
        )
      );
      await interaction.followUp({
        content: isJoin ? "Bạn đã tham gia vòng quay." : "Bạn đã rời vòng quay.",
        ephemeral: true
      });
    } catch (error) {
      const message =
        error instanceof SpinError || error instanceof Error
          ? error.message
          : "Đã xảy ra lỗi không xác định.";
      console.error("Interaction failed", error);
      if (!interaction.isRepliable()) return;
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: message, ephemeral: true });
      } else {
        await interaction.reply({ content: message, ephemeral: true });
      }
    }
  };
}
