import { Client, GatewayIntentBits, Collection } from 'discord.js';
import config from './config.json' assert { type: 'json' };
import eventCommand from './commands/event.js';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates
  ]
});

client.commands = new Collection();
client.commands.set('event', eventCommand);

client.once('ready', () => {
  console.log(`Logged in as ${client.user.tag}`);
});

client.on('interactionCreate', async interaction => {
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (command) await command.execute(interaction, client);
  }

  if (interaction.isButton()) {
    await eventCommand.handleButton(interaction);
  }

  if (interaction.isStringSelectMenu()) {
    await eventCommand.handleSelect(interaction);
  }

  if (interaction.isModalSubmit()) {
    await eventCommand.handleModal(interaction, client);
  }
});

client.login(config.token);