
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events
} = require("discord.js");

const express = require("express");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const app = express();
app.use(express.json());

app.post("/application", async (req, res) => {
  try {
    if (req.headers["x-form-secret"] !== process.env.FORM_SECRET) {
      return res.status(401).send("Unauthorized");
    }

    const { name, discordUserId, answers } = req.body;

    if (!name || !discordUserId || !/^\d{17,20}$/.test(discordUserId)) {
      return res.status(400).send("Date invalide");
    }

    const fields = Object.entries(answers || {})
      .slice(0, 20)
      .map(([question, answer]) => ({
        name: String(question).slice(0, 256),
        value: String(answer || "Nespecificat").slice(0, 1024),
        inline: false
      }));

    const embed = new EmbedBuilder()
      .setTitle("📋 APLICAȚIE NOUĂ DGPI")
      .setColor(0x3498db)
      .addFields(
        { name: "Nume", value: String(name).slice(0, 1024) },
        { name: "Discord ID", value: discordUserId },
        ...fields
      )
      .setTimestamp();

    const buttons = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`accept_${discordUserId}`)
        .setLabel("Acceptă")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`reject_${discordUserId}`)
        .setLabel("Respinge")
        .setStyle(ButtonStyle.Danger)
    );

    const channel = await client.channels.fetch(process.env.APPLICATION_CHANNEL_ID);

    await channel.send({
      embeds: [embed],
      components: [buttons]
    });

    res.status(200).send("Aplicație primită!");
  } catch (error) {
    console.error(error);
    res.status(500).send("Eroare");
  }
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isButton()) return;

  const roleId = process.env.STAFF_ROLE_ID;

  if (!interaction.member.roles.cache.has(roleId)) {
    return interaction.reply({
      content: "Nu ai permisiunea să decizi asupra aplicațiilor.",
      ephemeral: true
    });
  }

  const [action, discordUserId] = interaction.customId.split("_");

  if (!["accept", "reject"].includes(action)) return;

  await interaction.deferReply({ ephemeral: true });

  try {
    const user = await client.users.fetch(discordUserId);

    if (action === "accept") {
      await user.send(
        "Felicitări! Aplicația ta pentru DGPI a fost acceptată!\n\nTe așteptăm pe serverul nostru: https://discord.gg/GpxyFNUCST"
      );
    } else {
      await user.send(
        "Îmi pare rău, Aplicația ta pentru DGPI a fost respinsă. Poți reaplica după 24 de ore."
      );
    }

    const embed = EmbedBuilder.from(interaction.message.embeds[0])
      .setColor(action === "accept" ? 0x2ecc71 : 0xe74c3c)
      .setTitle(action === "accept"
        ? "✅ APLICAȚIE ACCEPTATĂ"
        : "❌ APLICAȚIE RESPINSĂ")
      .addFields({
        name: "Decis de",
        value: interaction.user.tag
      });

    await interaction.message.edit({
      embeds: [embed],
      components: []
    });

    await interaction.editReply("Decizia a fost înregistrată!");

  } catch (error) {
    console.error(error);
    await interaction.editReply(
      "Nu am putut trimite mesajul privat. Verifică dacă persoana permite mesajele private."
    );
  }
});

client.once(Events.ClientReady, readyClient => {
  console.log(`Bot conectat: ${readyClient.user.tag}`);
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Serverul de aplicații este pornit!");
});

client.login(process.env.DISCORD_TOKEN);
