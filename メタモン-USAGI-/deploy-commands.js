import { REST, Routes, SlashCommandBuilder } from 'discord.js';
import config from './config.json' assert { type: 'json' };

const commands = [
  new SlashCommandBuilder()
    .setName('event')
    .setDescription('募集イベントを作成')
    .toJSON()
];

const rest = new REST({ version: '10' }).setToken(config.token);

await rest.put(
  Routes.applicationGuildCommands(config.clientId, config.guildId),
  { body: commands }
);

console.log('Commands deployed');