const { 
  Client, 
  GatewayIntentBits, 
  SlashCommandBuilder, 
  Routes,
  REST 
} = require('discord.js');
const dayjs = require('dayjs');

// ===================== ZMIENNE ŚRODOWISKOWE =====================
const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
// ==================================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// ===================== KONFIGURACJA KANAŁÓW I WEBHOOKÓW =====================
const channelsConfig = {
  "1475170766780633193": { name: "katix", webhook: "1475214435118354622" },
  "1475170818165313686": { name: "kowalll", webhook: "1475234560689180924" },
  "1475222379360948244": { name: "duszek", webhook: "1475222651134803978" },
  "1475246974981771276": { name: "szalwi", webhook: "1475250613754269708" }
};

// ===================== REJESTRACJA KOMENDY =====================
const commands = [
  new SlashCommandBuilder()
    .setName('podsumuj')
    .setDescription('Zlicza wartość zakupów użytkownika')
    .addStringOption(option =>
      option.setName('uzytkownik')
        .setDescription('katix/kowalll/duszek/szalwi')
        .setRequired(false))
    .addStringOption(option =>
      option.setName('od')
        .setDescription('Data od (MM-DD HH:mm)')
        .setRequired(false))
    .addStringOption(option =>
      option.setName('do')
        .setDescription('Data do (MM-DD HH:mm)')
        .setRequired(false))
].map(cmd => cmd.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

(async () => {
  try {
    await rest.put(
      Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
      { body: commands }
    );
    console.log("✅ Komendy zarejestrowane");
  } catch (err) {
    console.error("❌ Błąd rejestracji komend:", err);
  }
})();

// ===================== FUNKCJA PARSOWANIA CENY =====================
function parsePrice(text) {
  const match = text.match(/Cena\s*\n\s*([\d.,]+)k?/i);
  if (!match) return 0;
  let value = match[1].replace(',', '.');
  if (text.toLowerCase().includes('k')) return parseFloat(value) * 1000;
  return parseFloat(value);
}

// ===================== OBSŁUGA KOMENDY =====================
client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'podsumuj') {

    await interaction.deferReply();

    const channelId = interaction.channel.id;

    if (!channelsConfig[channelId]) {
      return interaction.editReply("❌ Ta komenda działa tylko na wyznaczonych kanałach.");
    }

    const targetName = interaction.options.getString('uzytkownik') || channelsConfig[channelId].name;
    const fromOption = interaction.options.getString('od');
    const toOption = interaction.options.getString('do');

    let fromDate = fromOption ? dayjs(fromOption, "MM-DD HH:mm") : null;
    let toDate = toOption ? dayjs(toOption, "MM-DD HH:mm") : null;

    let lastId;
    let total = 0;

    try {
      while (true) {
        const messages = await interaction.channel.messages.fetch({ limit: 100, before: lastId });
        if (messages.size === 0) break;

        for (const msg of messages.values()) {

          // Liczymy tylko wiadomości wysłane przez webhook przypisany do kanału
          if (msg.webhookId !== channelsConfig[channelId].webhook) continue;
          if (!msg.content.includes("Kupiono przedmiot!")) continue;

          // Obsługa daty bez roku
          const msgDate = dayjs(msg.createdAt);
          if (fromDate && (msgDate.month() + 1 < fromDate.month() + 1 || msgDate.date() < fromDate.date() || msgDate.hour() < fromDate.hour() || msgDate.minute() < fromDate.minute())) continue;
          if (toDate && (msgDate.month() + 1 > toDate.month() + 1 || msgDate.date() > toDate.date() || msgDate.hour() > toDate.hour() || msgDate.minute() > toDate.minute())) continue;

          total += parsePrice(msg.content);
        }

        lastId = messages.last().id;
      }

      interaction.editReply(
        `📊 Podsumowanie dla **${targetName}**\n` +
        `💰 Łączna kwota: **${total.toLocaleString()}$**`
      );

    } catch (err) {
      console.error(err);
      interaction.editReply("❌ Wystąpił błąd podczas zliczania wiadomości.");
    }
  }
});

// ===================== START BOTA =====================
client.once('ready', () => {
  console.log(`✅ Zalogowano jako ${client.user.tag}`);
});

client.login(TOKEN);