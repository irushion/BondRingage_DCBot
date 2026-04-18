import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType
} from 'discord.js';

const events = new Map(); // messageId → event data

export default {
  async execute(interaction) {
    // 日程プルダウン（2ヶ月分）
    const dates = [];
    for (let i = 0; i < 60; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      dates.push({
        label: d.toLocaleDateString('ja-JP'),
        value: d.toISOString().split('T')[0]
      });
    }

    const dateRow = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('date')
        .setPlaceholder('日程を選択')
        .addOptions(dates.slice(0, 25))
    );

    await interaction.reply({
      content: '募集内容を設定してください',
      components: [dateRow],
      ephemeral: true
    });
  },

  async handleSelect(interaction) {
    if (interaction.customId !== 'date') return;

    const modal = new ModalBuilder()
      .setCustomId('eventModal')
      .setTitle('イベント詳細');

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('time')
          .setLabel('開始時間 (例 20:00)')
          .setStyle(TextInputStyle.Short)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('end')
          .setLabel('終了時間 (例 22:00)')
          .setStyle(TextInputStyle.Short)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('desc')
          .setLabel('内容')
          .setStyle(TextInputStyle.Paragraph)
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('max')
          .setLabel('最大人数（30まで）')
          .setStyle(TextInputStyle.Short)
      )
    );

    interaction.client.tempDate = interaction.values[0];
    await interaction.showModal(modal);
  },

  async handleModal(interaction, client) {
    const data = {
      date: client.tempDate,
      time: interaction.fields.getTextInputValue('time'),
      end: interaction.fields.getTextInputValue('end'),
      desc: interaction.fields.getTextInputValue('desc'),
      max: Number(interaction.fields.getTextInputValue('max')),
      members: new Set([interaction.user.id]),
      closed: false,
      vc: null
    };

    const embed = new EmbedBuilder()
      .setTitle('📅 募集イベント')
      .setDescription(data.desc)
      .addFields(
        { name: '日程', value: data.date },
        { name: '時間', value: `${data.time}〜${data.end}` },
        { name: '参加者', value: `<@${interaction.user.id}>` }
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('join').setLabel('参加').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('leave').setLabel('不参加').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('close').setLabel('締切').setStyle(ButtonStyle.Danger)
    );

    const msg = await interaction.channel.send({ embeds: [embed], components: [row] });
    events.set(msg.id, data);

    await interaction.reply({ content: 'イベントを作成しました', ephemeral: true });

    scheduleVC(interaction.guild, msg.id);
  },

  async handleButton(interaction) {
    const event = events.get(interaction.message.id);
    if (!event || event.closed) return interaction.deferUpdate();

    if (interaction.customId === 'join') {
      event.members.add(interaction.user.id);
    }

    if (interaction.customId === 'leave') {
      event.members.delete(interaction.user.id);
    }

    if (interaction.customId === 'close') {
      event.closed = true;
      interaction.message.components[0].components.forEach(b => b.setDisabled(true));
    }

    const embed = interaction.message.embeds[0];
    embed.fields[2].value = [...event.members].map(id => `<@${id}>`).join('\n');

    await interaction.update({ embeds: [embed], components: interaction.message.components });
  }
};

function scheduleVC(guild, messageId) {
  const event = events.get(messageId);
  const start = new Date(`${event.date}T${event.time}:00`);
  const end = new Date(`${event.date}T${event.end}:00`);

  setTimeout(async () => {
    event.vc = await guild.channels.create({
      name: 'イベントVC',
      type: ChannelType.GuildVoice
    });
  }, start - Date.now() - 30 * 60 * 1000);

  setTimeout(async () => {
    const vc = event.vc;
    if (!vc) return;

    const check = setInterval(async () => {
      if (vc.members.size === 0) {
        await vc.delete();
        clearInterval(check);
      }
    }, 60000);
  }, end - Date.now() + 2 * 60 * 60 * 1000);
}