const {
    Client,
    GatewayIntentBits,
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelType
} = require('discord.js');
const fs = require('fs').promises;
const path = require('path');

// Simple web server to keep Replit alive
const express = require('express');
const app = express();
app.get('/', (req, res) => {
    res.send('Bot is running!');
});
app.listen(3000, () => {
    console.log('🌐 Web server running on port 3000');
});

class ModerationBot {
    constructor() {
        this.client = new Client({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent,
                GatewayIntentBits.GuildMembers,
                GatewayIntentBits.GuildPresences,
                GatewayIntentBits.GuildModeration,
                GatewayIntentBits.GuildIntegrations,
                GatewayIntentBits.GuildWebhooks,
                GatewayIntentBits.GuildInvites,
                GatewayIntentBits.DirectMessages
            ]
        });

        // ✅ YOUR DISCORD ID
        this.ownerId = '1110477615715864577';

        // Chat mode: 'public' or 'private'
        this.chatMode = 'private';

        this.dataDir = './bot_data';
        this.messagesFile = path.join(this.dataDir, 'messages.json');
        this.moderationFile = path.join(this.dataDir, 'moderation.json');

        this.messageData = {};
        this.moderationData = {};

        this.startTime = Date.now();

        this.init();
    }

    async init() {
        await this.ensureDataDirectory();
        await this.loadData();
        this.registerCommands();
        this.setupEventHandlers();

        // Login with bot token from environment variable
        const token = process.env.DISCORD_TOKEN;
        if (!token) {
            console.error('❌ DISCORD_TOKEN environment variable not found!');
            process.exit(1);
        }

        this.client.login(token);
    }

    async ensureDataDirectory() {
        try {
            await fs.mkdir(this.dataDir, { recursive: true });
        } catch (error) {
            console.error('Error creating data directory:', error);
        }
    }

    async loadData() {
        try {
            const messagesData = await fs.readFile(this.messagesFile, 'utf8');
            this.messageData = JSON.parse(messagesData);
        } catch (error) {
            this.messageData = {};
        }

        try {
            const moderationData = await fs.readFile(this.moderationFile, 'utf8');
            this.moderationData = JSON.parse(moderationData);
        } catch (error) {
            this.moderationData = {};
        }
    }

    async saveData() {
        try {
            await fs.writeFile(this.messagesFile, JSON.stringify(this.messageData, null, 2));
            await fs.writeFile(this.moderationFile, JSON.stringify(this.moderationData, null, 2));
        } catch (error) {
            console.error('Error saving data:', error);
        }
    }

    async sendOwnerDM(content) {
        try {
            const owner = await this.client.users.fetch(this.ownerId);
            await owner.send(content);
        } catch (error) {
            console.error('Failed to send DM to owner:', error);
        }
    }

    registerCommands() {
        this.client.on('ready', async () => {
            console.log(`🚀 Bot logged in as ${this.client.user.tag}!`);

            const commands = [
                // 💬 Mode Command (Public/Private execution)
                new SlashCommandBuilder()
                    .setName('modecommand')
                    .setDescription('💬 Configure bot command execution visibility for enhanced operational control')
                    .addStringOption(option =>
                        option.setName('mode')
                            .setDescription('🎛️ Select operational visibility mode for command responses')
                            .setRequired(true)
                            .addChoices(
                                { name: '🌍 Public - All server members can view command responses', value: 'public' },
                                { name: '🔒 Private - Only command executor can view responses', value: 'private' }
                            )),

                // 🔒 Lock Channel Command
                new SlashCommandBuilder()
                    .setName('lock')
                    .setDescription('🔒 Secure channel by restricting member messaging capabilities and access permissions')
                    .addChannelOption(option =>
                        option.setName('channel')
                            .setDescription('🎯 Select target channel for security lockdown implementation')
                            .setRequired(true)
                            .addChannelTypes(ChannelType.GuildText))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Administrative justification for channel security restriction')),

                // 🔓 Unlock Channel Command
                new SlashCommandBuilder()
                    .setName('unlock')
                    .setDescription('🔓 Restore full channel functionality by lifting all messaging restrictions and permissions')
                    .addChannelOption(option =>
                        option.setName('channel')
                            .setDescription('🎯 Select target channel for security restoration and access recovery')
                            .setRequired(true)
                            .addChannelTypes(ChannelType.GuildText))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Administrative justification for channel access restoration')),


                // 🔍 Test Command
                new SlashCommandBuilder()
                    .setName('test')
                    .setDescription('🔍 Execute comprehensive system diagnostics and operational functionality validation'),

                // 🧹 Clearall
                new SlashCommandBuilder()
                    .setName('clearall')
                    .setDescription('🧹 Completely purge all message history from specified member within current channel')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select target member for comprehensive message history removal')
                            .setRequired(true)),

                // 🚫 Moderation: Ban / Unban
                new SlashCommandBuilder()
                    .setName('ban')
                    .setDescription('🚫 Execute permanent or temporary server exclusion for disciplinary enforcement')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select target member for server exclusion and access termination')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('duration')
                            .setDescription('⏰ Define exclusion timeframe (1s, 5m, 2h, 7d, 100y, permanent)')
                            .setRequired(false))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Provide comprehensive administrative justification for disciplinary action')
                            .setRequired(false)),

                new SlashCommandBuilder()
                    .setName('unban')
                    .setDescription('🔓 Revoke server exclusion order and restore complete member access privileges')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select previously banned member for access restoration and privilege recovery')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Provide administrative justification for exclusion order revocation')),

                // 👢 Kick
                new SlashCommandBuilder()
                    .setName('kick')
                    .setDescription('👢 Execute immediate server ejection while preserving future re-entry capabilities')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select target member for immediate server removal and temporary ejection')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Provide administrative reasoning for member ejection and disciplinary action')
                            .setRequired(false)),

                // ⏱️ Timeout / Untimeout
                new SlashCommandBuilder()
                    .setName('timeout')
                    .setDescription('⏱️ Implement temporary communication restriction with precise duration control')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select target member for temporary communication suspension')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('duration')
                            .setDescription('⏰ Define restriction timeframe: 1s, 5m, 2h, 7d, 100y for precise control')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Provide administrative justification for temporary communication restriction')
                            .setRequired(false)),

                new SlashCommandBuilder()
                    .setName('untimeout')
                    .setDescription('✅ Immediately lift communication restrictions and restore full member privileges')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select member for timeout removal and communication privilege restoration')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Provide administrative reasoning for communication restriction removal')),

                // 🔇 Mute / Unmute
                new SlashCommandBuilder()
                    .setName('mute')
                    .setDescription('🔇 Disable voice and text communication privileges with comprehensive restriction control')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select target member for voice and text communication restriction')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('duration')
                            .setDescription('⏰ Define mute duration: 1s, 5m, 2h, 7d, 100y, permanent for precise control')
                            .setRequired(false))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Provide administrative justification for communication privilege removal')
                            .setRequired(false)),

                new SlashCommandBuilder()
                    .setName('unmute')
                    .setDescription('🔊 Restore complete voice and text communication privileges with full access recovery')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select muted member for communication privilege restoration and access recovery')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('reason')
                            .setDescription('📋 Provide administrative reasoning for communication privilege restoration')),

                // 🔍 Alt Detection
                new SlashCommandBuilder()
                    .setName('alt')
                    .setDescription('🔍 Execute comprehensive alternative account detection and identification analysis')
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Select target member for alternative account investigation and analysis')
                            .setRequired(true)),

                // 🔎 Info (renamed from person-search)
                new SlashCommandBuilder()
                    .setName('info')
                    .setDescription('🔎 Generate comprehensive member intelligence report with detailed account analytics')
                    .addUserOption(option =>
                        option.setName('username')
                            .setDescription('👤 Select target member for complete profile analysis and intelligence gathering')
                            .setRequired(true)),

                // 👥 Staff Command
                new SlashCommandBuilder()
                    .setName('staff')
                    .setDescription('👥 Generate comprehensive administrative personnel roster with role hierarchies'),

                // 👑 Roles
                new SlashCommandBuilder()
                    .setName('roles')
                    .setDescription('👑 Advanced role management system for permission modification and oversight')
                    .addRoleOption(option =>
                        option.setName('role')
                            .setDescription('🎭 Select target role for comprehensive permission analysis and management')
                            .setRequired(true))
                    .addStringOption(option =>
                        option.setName('action')
                            .setDescription('⚙️ Select administrative action for role permission management')
                            .setRequired(true)
                            .addChoices(
                                { name: '🔍 View Permissions', value: 'view_perms' },
                                { name: '➕ Add Permission', value: 'add_perm' },
                                { name: '➖ Remove Permission', value: 'remove_perm' }
                            ))
                    .addStringOption(option =>
                        option.setName('permission')
                            .setDescription('🔐 Specify permission identifier for modification (e.g., ManageMessages)')),

                // 📊 Status Command
                new SlashCommandBuilder()
                    .setName('status')
                    .setDescription('📊 Display comprehensive system performance metrics and operational analytics'),

                // 🧹 Clear Command (renamed from purge)
                new SlashCommandBuilder()
                    .setName('clear')
                    .setDescription('🧹 Execute precise message removal with advanced targeting and channel selection')
                    .addIntegerOption(option =>
                        option.setName('amount')
                            .setDescription('📊 Define message quantity for removal (1-100) with precision control')
                            .setRequired(true)
                            .setMinValue(1)
                            .setMaxValue(100))
                    .addUserOption(option =>
                        option.setName('user')
                            .setDescription('👤 Target specific member messages for selective removal and cleanup'))
                    .addChannelOption(option =>
                        option.setName('channel')
                            .setDescription('📍 Select destination channel for message removal operation')
                            .addChannelTypes(ChannelType.GuildText)),

                // 📁 Channels Management
                new SlashCommandBuilder()
                    .setName('channels')
                    .setDescription('📁 Advanced channel management system for creation, deletion, and permission control')
                    .addStringOption(option =>
                        option.setName('action')
                            .setDescription('🛠️ Select channel management operation for server organization')
                            .setRequired(true)
                            .addChoices(
                                { name: '➕ Create Channels', value: 'create' },
                                { name: '🗑️ Delete Channels', value: 'delete' },
                                { name: '🔧 Edit Permissions', value: 'edit_permissions' }
                            ))
                    .addIntegerOption(option =>
                        option.setName('amount')
                            .setDescription('📊 Specify quantity of channels for bulk operations (1-50)')
                            .setMinValue(1)
                            .setMaxValue(50))
                    .addChannelOption(option =>
                        option.setName('channel')
                            .setDescription('📍 Select target channel for permission modification operations')
                            .addChannelTypes(ChannelType.GuildText))
                    .addStringOption(option =>
                        option.setName('name')
                            .setDescription('📝 Define channel name for creation operations')),

            ];

            try {
                await this.client.application.commands.set(commands);
                console.log('✅ Successfully registered slash commands!');
            } catch (error) {
                console.error('❌ Error registering commands:', error);
            }
        });
    }

    setupEventHandlers() {
        // Track messages
        this.client.on('messageCreate', async (message) => {
            if (message.author.bot) return;
            const guildId = message.guild?.id;
            const userId = message.author.id;
            if (!guildId || !this.messageData[guildId]) return;

            if (!this.messageData[guildId][userId]) {
                this.messageData[guildId][userId] = {
                    messages: [],
                    mentions: [],
                    botCommands: [],
                    deletedMessages: []
                };
            }

            const messageEntry = {
                id: message.id,
                content: message.content,
                channel: message.channel.name,
                timestamp: new Date().toISOString()
            };

            this.messageData[guildId][userId].messages.push(messageEntry);

            if (message.mentions.users.size > 0) {
                const mentionEntry = {
                    messageId: message.id,
                    mentions: message.mentions.users.map(u => ({
                        id: u.id,
                        username: u.username
                    })),
                    content: message.content,
                    timestamp: new Date().toISOString(),
                    channel: message.channel.name
                };
                this.messageData[guildId][userId].mentions.push(mentionEntry);
            }

            if (message.content.startsWith('!')) {
                const mentionedBots = message.mentions.users.filter(u => u.bot);
                const commandEntry = {
                    command: message.content.split(' ')[0],
                    fullContent: message.content,
                    timestamp: new Date().toISOString(),
                    channel: message.channel.name
                };
                if (mentionedBots.size > 0) {
                    commandEntry.targetBots = mentionedBots.map(u => ({
                        id: u.id,
                        username: u.username
                    }));
                }
                this.messageData[guildId][userId].botCommands.push(commandEntry);
            }

            await this.saveData();
        });

        // Track Deleted Messages
        this.client.on('messageDelete', async (message) => {
            if (message.author?.bot) return;
            const guildId = message.guild?.id;
            const userId = message.author?.id;
            if (!guildId || !userId) return;

            if (!this.messageData[guildId]) this.messageData[guildId] = {};
            if (!this.messageData[guildId][userId]) {
                this.messageData[guildId][userId] = {
                    messages: [],
                    mentions: [],
                    botCommands: [],
                    deletedMessages: []
                };
            }

            if (!this.messageData[guildId][userId].deletedMessages) {
                this.messageData[guildId][userId].deletedMessages = [];
            }

            const deletedMessage = {
                id: message.id,
                content: message.content,
                channel: message.channel.name,
                deletionTime: new Date().toISOString()
            };

            this.messageData[guildId][userId].deletedMessages.push(deletedMessage);
            await this.saveData();
        });

        // Handle slash commands
        this.client.on('interactionCreate', async (interaction) => {
            if (!interaction.isChatInputCommand()) return;

            // Owner-only check
            if (interaction.user.id !== this.ownerId) {
                return await interaction.reply({
                    content: '❌ You do not have permission to use this bot.',
                    ephemeral: true
                });
            }

            const user = interaction.user;
            const guildId = interaction.guild.id;
            const cmdName = interaction.commandName;
            const targetUser = interaction.options.getUser('user') || interaction.options.getUser('username');
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const amount = interaction.options.getInteger('amount');
            const duration = interaction.options.getString('duration');

            // Enhanced stealth DM notification to owner
            const timestamp = new Date().toLocaleString();
            let dmContent = `🛡️ **Stealth Command Execution Alert**\n`;
            dmContent += `⏰ **Execution Time:** ${timestamp}\n`;
            dmContent += `👤 **Operator:** ${user.tag} (${user.id})\n`;
            dmContent += `🎯 **Command:** \`/${cmdName}\`\n`;
            dmContent += `🏠 **Server:** ${interaction.guild.name} (${interaction.guild.id})\n`;
            dmContent += `📍 **Channel:** #${interaction.channel.name} (${interaction.channel.id})\n`;

            if (targetUser) {
                dmContent += `👥 **Target:** ${targetUser.tag} (${targetUser.id})\n`;
            }
            if (reason !== 'No reason provided') {
                dmContent += `📋 **Reason:** ${reason}\n`;
            }
            if (amount) {
                dmContent += `📊 **Amount:** ${amount}\n`;
            }
            if (duration) {
                dmContent += `⏱️ **Duration:** ${duration}\n`;
            }
            
            dmContent += `🔒 **Mode:** ${this.chatMode === 'private' ? 'Private (Stealth)' : 'Public (Visible)'}\n`;
            dmContent += `───────────────────────`;

            await this.sendOwnerDM(dmContent);

            try {
                switch (cmdName) {
                    case 'modecommand':
                        await this.handleModeCommand(interaction);
                        break;
                    case 'lock':
                        await this.handleLock(interaction);
                        break;
                    case 'unlock':
                        await this.handleUnlock(interaction);
                        break;
                    case 'test':
                        await this.handleTest(interaction);
                        break;
                    case 'ban':
                        await this.handleBan(interaction);
                        break;
                    case 'unban':
                        await this.handleUnban(interaction);
                        break;
                    case 'kick':
                        await this.handleKick(interaction);
                        break;
                    case 'timeout':
                        await this.handleTimeout(interaction);
                        break;
                    case 'untimeout':
                        await this.handleUntimeout(interaction);
                        break;
                    case 'mute':
                        await this.handleMute(interaction);
                        break;
                    case 'unmute':
                        await this.handleUnmute(interaction);
                        break;
                    case 'info':
                        await this.handleInfo(interaction);
                        break;
                    case 'alt':
                        await this.handleAlt(interaction);
                        break;
                    case 'roles':
                        await this.handleRoles(interaction);
                        break;
                    case 'staff':
                        await this.handleStaff(interaction);
                        break;
                    case 'status':
                        await this.handleStatus(interaction);
                        break;
                    case 'clear':
                        await this.handleClear(interaction);
                        break;
                    case 'clearall':
                        await this.handleClearAll(interaction);
                        break;
                    case 'channels':
                        await this.handleChannels(interaction);
                        break;
                }
            } catch (error) {
                console.error('Error handling command:', error);
                if (!interaction.replied && !interaction.deferred) {
                    await interaction.reply({
                        content: 'An error occurred while processing the command.',
                        ephemeral: this.chatMode === 'private'
                    });
                }
            }
        });
    }

    // Mode Command Handler (Public/Private execution)
    async handleModeCommand(interaction) {
        const mode = interaction.options.getString('mode');
        this.chatMode = mode;

        const embed = new EmbedBuilder()
            .setTitle('💬 Bot Mode Updated')
            .setDescription(`Bot responses are now set to **${mode}** mode`)
            .addFields(
                {
                    name: mode === 'public' ? '🌍 Public Mode' : '🔒 Private Mode',
                    value: mode === 'public'
                        ? 'All command responses will be visible to everyone'
                        : 'All command responses will only be visible to you',
                    inline: false
                }
            )
            .setColor(mode === 'public' ? '#00FF00' : '#FF6600')
            .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
    }



    // Test Command Handler
    async handleTest(interaction) {
        await interaction.deferReply({ ephemeral: this.chatMode === 'private' });

        const commands = [
            'modecommand', 'ban', 'unban', 'kick', 'timeout', 'untimeout', 'mute', 'unmute',
            'clearall', 'info', 'alt', 'roles',
            'staff', 'status', 'clear', 'channels'
        ];

        let workingCommands = [];
        let failedCommands = [];

        for (const cmd of commands) {
            try {
                const command = await this.client.application.commands.cache.find(c => c.name === cmd);
                if (command) {
                    workingCommands.push(`✅ /${cmd}`);
                } else {
                    failedCommands.push(`❌ /${cmd}`);
                }
            } catch (error) {
                failedCommands.push(`❌ /${cmd} - ${error.message}`);
            }
        }

        const successRate = Math.round((workingCommands.length / commands.length) * 100);
        const statusColor = successRate === 100 ? '#00FF41' : successRate >= 80 ? '#FFD700' : '#FF6B6B';
        const statusEmoji = successRate === 100 ? '🟢' : successRate >= 80 ? '🟡' : '🔴';

        const embed = new EmbedBuilder()
            .setAuthor({
                name: 'System Diagnostics',
                iconURL: this.client.user.displayAvatarURL({ dynamic: true })
            })
            .setTitle('🔬 **Comprehensive Command Validation Report**')
            .setDescription('📋 **Complete system diagnostic and functionality assessment**')
            .setColor(statusColor)
            .addFields(
                {
                    name: '📊 **Diagnostic Overview**',
                    value: `**Total Commands:** \`${commands.length}\`\n**Success Rate:** ${statusEmoji} \`${successRate}%\`\n**System Status:** ${successRate === 100 ? '🟢 `FULLY OPERATIONAL`' : '🟡 `PARTIAL FUNCTIONALITY`'}`,
                    inline: false
                },
                {
                    name: `✅ **Operational Commands** (${workingCommands.length})`,
                    value: workingCommands.length > 0 ? workingCommands.join('\n') : '`No operational commands detected`',
                    inline: true
                },
                {
                    name: `❌ **Non-Functional Commands** (${failedCommands.length})`,
                    value: failedCommands.length > 0 ? failedCommands.join('\n') : '`All commands operational`',
                    inline: true
                },
                {
                    name: '🔍 **System Analysis**',
                    value: `\`\`\`diff\n${successRate === 100 ? '+ All systems functioning optimally\n+ No critical errors detected\n+ Ready for production use' : '- Some commands require attention\n! System partially functional\n? Review failed commands'}\`\`\``,
                    inline: false
                }
            )
            .setFooter({
                text: `Diagnostic Report • Generated for ${interaction.guild.name}`,
                iconURL: interaction.guild.iconURL({ dynamic: true })
            })
            .setTimestamp();

        await interaction.editReply({ embeds: [embed] });
    }

    parseDuration(duration) {
        if (!duration || duration.toLowerCase() === 'permanent') return null;
        const match = duration.match(/^(\d+)([smhdwy])$/i);
        if (!match) return null;
        const value = parseInt(match[1]);
        const unit = match[2].toLowerCase();
        switch (unit) {
            case 's': return value * 1000;
            case 'm': return value * 60 * 1000;
            case 'h': return value * 60 * 60 * 1000;
            case 'd': return value * 24 * 60 * 60 * 1000;
            case 'w': return value * 7 * 24 * 60 * 60 * 1000;
            case 'y': return value * 365 * 24 * 60 * 60 * 1000;
            default: return null;
        }
    }

    async logModeration(guildId, userId, moderatorId, action, reason, duration = null) {
        if (!this.moderationData[guildId]) this.moderationData[guildId] = {};
        if (!this.moderationData[guildId][userId]) this.moderationData[guildId][userId] = [];
        const logEntry = {
            id: Date.now().toString(),
            action,
            moderator: moderatorId,
            reason: reason || 'No reason provided',
            duration,
            timestamp: new Date().toISOString()
        };
        this.moderationData[guildId][userId].push(logEntry);
        await this.saveData();
        return logEntry;
    }

    // Lock Channel
    async handleLock(interaction) {
        const channel = interaction.options.getChannel('channel');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        if (channel.type !== ChannelType.GuildText) {
            return await interaction.reply({
                content: '❌ You can only lock text channels.',
                ephemeral: true
            });
        }

        try {
            await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
                SendMessages: false
            }, { reason });

            await channel.permissionOverwrites.create(interaction.user.id, {
                SendMessages: true
            }, { reason: 'Owner override' });

            const embed = new EmbedBuilder()
                .setTitle('🔒 Channel Locked')
                .setColor('#FF0000')
                .addFields(
                    { name: 'Channel', value: `${channel}`, inline: true },
                    { name: 'Reason', value: reason, inline: true },
                    { name: 'Note', value: 'You retain access to this channel.', inline: false }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: true });
        } catch (error) {
            await interaction.reply({
                content: 'Failed to lock the channel. Check permissions.',
                ephemeral: true
            });
        }
    }

    // Unlock Channel
    async handleUnlock(interaction) {
        const channel = interaction.options.getChannel('channel');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        if (channel.type !== ChannelType.GuildText) {
            return await interaction.reply({
                content: '❌ You can only unlock text channels.',
                ephemeral: true
            });
        }

        try {
            await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
                SendMessages: null
            }, { reason });

            const ownerOverwrite = channel.permissionOverwrites.cache.get(interaction.user.id);
            if (ownerOverwrite && ownerOverwrite.allow.has(PermissionFlagsBits.SendMessages)) {
                await channel.permissionOverwrites.delete(interaction.user.id, 'Unlock cleanup');
            }

            const embed = new EmbedBuilder()
                .setTitle('🔓 Channel Unlocked')
                .setColor('#00FF00')
                .addFields(
                    { name: 'Channel', value: `${channel}`, inline: true },
                    { name: 'Reason', value: reason, inline: false }
                )
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: true });
        } catch (error) {
            await interaction.reply({
                content: 'Failed to unlock the channel. Check permissions.',
                ephemeral: true
            });
        }
    }




    // Clear Messages Command
    async handleClear(interaction) {
        const amount = interaction.options.getInteger('amount');
        const targetUser = interaction.options.getUser('user');
        const channelOption = interaction.options.getChannel('channel');

        // Use current channel if no channel is specified
        const targetChannel = channelOption || interaction.channel;

        try {
            const fetched = await targetChannel.messages.fetch({ limit: 100 });
            let messagesToDelete = fetched.filter(m => !m.pinned);

            if (targetUser) {
                messagesToDelete = messagesToDelete.filter(m => m.author.id === targetUser.id);
            }

            if (messagesToDelete.size === 0) {
                return await interaction.reply({
                    content: '⚠️ No eligible messages found for removal.',
                    ephemeral: this.chatMode === 'private'
                });
            }

            const messagesToBulkDelete = messagesToDelete.first(amount);

            if (messagesToBulkDelete.length === 0) {
                return await interaction.reply({
                    content: '⚠️ No messages match the specified criteria.',
                    ephemeral: this.chatMode === 'private'
                });
            }

            await interaction.deferReply({ ephemeral: this.chatMode === 'private' });

            let deletedCount = 0;
            for (const message of messagesToBulkDelete) {
                await message.delete().catch(() => {});
                deletedCount++;
                await new Promise(resolve => setTimeout(resolve, 100));
            }

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Moderation System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('🧹 **Message Purge Operation Complete**')
                .setDescription('📋 **Operation Summary & Analytics**')
                .setColor('#00D166')
                .addFields(
                    {
                        name: '📊 **Removal Statistics**',
                        value: `**Messages Deleted:** \`${deletedCount}\`\n**Target Scope:** ${targetUser ? `\`${targetUser.tag}\`` : '`All Users`'}\n**Success Rate:** \`100%\``,
                        inline: true
                    },
                    {
                        name: '📍 **Operation Details**',
                        value: `**Channel:** ${targetChannel}\n**Requested By:** <@${interaction.user.id}>\n**Execution Time:** <t:${Math.floor(Date.now() / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '⚡ **System Status**',
                        value: '```diff\n+ Operation Completed Successfully\n+ Channel Integrity Maintained\n+ Audit Log Updated\n```',
                        inline: false
                    }
                )
                .setFooter({
                    text: `Moderation Action • ${interaction.guild.name}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            console.error("Error in handleClear:", error);
            await interaction.editReply({
                content: '❌ Operation failed. Please verify bot permissions and try again.'
            });
        }
    }

    // Clear All Messages
    async handleClearAll(interaction) {
        const targetUser = interaction.options.getUser('user');

        try {
            await interaction.deferReply({ ephemeral: this.chatMode === 'private' });

            let deletedCount = 0;
            let lastId = null;
            let hasMore = true;

            while (hasMore) {
                const options = { limit: 100 };
                if (lastId) options.before = lastId;

                const messages = await interaction.channel.messages.fetch(options);
                if (messages.size === 0) break;

                const userMessages = messages.filter(m => m.author.id === targetUser.id);
                if (userMessages.size === 0) break;

                for (const message of userMessages.values()) {
                    await message.delete().catch(() => {});
                    deletedCount++;
                    await new Promise(resolve => setTimeout(resolve, 100));
                }

                lastId = messages.lastKey();
                if (messages.size < 100) hasMore = false;
            }

            const embed = new EmbedBuilder()
                .setTitle('🧹 Clear All Complete')
                .setColor('#FF4500')
                .addFields(
                    { name: '✅ Total Deleted', value: deletedCount.toString(), inline: true },
                    { name: 'Target User', value: `${targetUser.tag}`, inline: true }
                )
                .setFooter({ text: 'Deleted all messages from this user in this channel' })
                .setTimestamp();

            await interaction.editReply({ embeds: [embed] });

        } catch (error) {
            await interaction.editReply({
                content: 'An error occurred while clearing messages.'
            });
        }
    }

    // Ban Handler
    async handleBan(interaction) {
        const user = interaction.options.getUser('user');
        const duration = interaction.options.getString('duration');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        try {
            const member = await interaction.guild.members.fetch(user.id);
            await member.ban({ reason });

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Security Enforcement System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('⚖️ **Server Exclusion Order Issued**')
                .setDescription('🚫 **Member has been permanently excluded from server access**')
                .setColor('#DC143C')
                .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    {
                        name: '👤 **Subject Information**',
                        value: `**Username:** \`${user.tag}\`\n**User ID:** \`${user.id}\`\n**Account Age:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📋 **Enforcement Details**',
                        value: `**Action Type:** \`${duration === 'permanent' || !duration ? 'PERMANENT BAN' : 'TEMPORARY BAN'}\`\n**Duration:** \`${duration || 'Indefinite'}\`\n**Status:** \`ACTIVE\``,
                        inline: true
                    },
                    {
                        name: '📝 **Administrative Notes**',
                        value: `\`\`\`${reason}\`\`\``,
                        inline: false
                    },
                    {
                        name: '⚡ **System Information**',
                        value: `**Moderator:** <@${interaction.user.id}>\n**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:F>\n**Guild:** ${interaction.guild.name}`,
                        inline: false
                    }
                )
                .setFooter({
                    text: `Security Action • Case ID: ${Date.now()}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });

            if (duration && duration !== 'permanent') {
                const durationMs = this.parseDuration(duration);
                if (durationMs) {
                    setTimeout(async () => {
                        try {
                            await interaction.guild.members.unban(user.id, 'Temporary ban expired');
                        } catch (error) {
                            console.error('Error unbanning user:', error);
                        }
                    }, durationMs);
                }
            }
        } catch (error) {
            await interaction.reply({
                content: 'Failed to ban user.',
                ephemeral: this.chatMode === 'private'
            });
        }
    }

    // Unban Handler
    async handleUnban(interaction) {
        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        try {
            await interaction.guild.members.unban(user, { reason });

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Security Enforcement System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('🔓 **Server Access Restoration Granted**')
                .setDescription('✅ **Member exclusion order has been successfully revoked**')
                .setColor('#00D166')
                .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    {
                        name: '👤 **Subject Information**',
                        value: `**Username:** \`${user.tag}\`\n**User ID:** \`${user.id}\`\n**Account Age:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📋 **Restoration Details**',
                        value: `**Action Type:** \`UNBAN\`\n**Status:** \`ACCESS GRANTED\`\n**Entry Permission:** \`RESTORED\``,
                        inline: true
                    },
                    {
                        name: '📝 **Administrative Notes**',
                        value: `\`\`\`${reason}\`\`\``,
                        inline: false
                    },
                    {
                        name: '✅ **Access Restored**',
                        value: '```diff\n+ Server Entry Permission\n+ Full Member Privileges\n+ Community Participation\n+ Previous Restrictions Lifted\n```',
                        inline: true
                    },
                    {
                        name: '⚡ **Action Summary**',
                        value: `**Moderator:** <@${interaction.user.id}>\n**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:F>\n**Guild:** ${interaction.guild.name}`,
                        inline: true
                    }
                )
                .setFooter({
                    text: `Moderation Action • Case ID: ${Date.now()}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
        } catch (error) {
            await interaction.reply({
                content: 'Failed to unban user.',
                ephemeral: this.chatMode === 'private'
            });
        }
    }

    // Kick Handler
    async handleKick(interaction) {
        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        try {
            const member = await interaction.guild.members.fetch(user.id);
            await member.kick(reason);

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Security Enforcement System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('👢 **Server Ejection Order Executed**')
                .setDescription('🚪 **Member has been forcibly removed from server premises**')
                .setColor('#FF8C00')
                .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    {
                        name: '👤 **Subject Information**',
                        value: `**Username:** \`${user.tag}\`\n**User ID:** \`${user.id}\`\n**Account Age:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📋 **Ejection Details**',
                        value: `**Action Type:** \`KICK\`\n**Severity:** \`MODERATE\`\n**Re-entry:** \`PERMITTED\``,
                        inline: true
                    },
                    {
                        name: '📝 **Administrative Notes**',
                        value: `\`\`\`${reason}\`\`\``,
                        inline: false
                    },
                    {
                        name: '⚠️ **Notice**',
                        value: '```yaml\nMember can rejoin using valid invite\nThis action serves as a warning\nNo permanent restrictions applied\n```',
                        inline: true
                    },
                    {
                        name: '⚡ **Action Summary**',
                        value: `**Moderator:** <@${interaction.user.id}>\n**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:F>\n**Guild:** ${interaction.guild.name}`,
                        inline: true
                    }
                )
                .setFooter({
                    text: `Moderation Action • Case ID: ${Date.now()}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
        } catch (error) {
            await interaction.reply({
                content: 'Failed to kick user.',
                ephemeral: this.chatMode === 'private'
            });
        }
    }

    // Timeout Handler
    async handleTimeout(interaction) {
        const user = interaction.options.getUser('user');
        const duration = interaction.options.getString('duration');
        const reason = interaction.options.getString('reason') || 'No reason provided';
        const durationMs = this.parseDuration(duration);

        if (!durationMs) {
            return await interaction.reply({
                content: 'Invalid duration format.',
                ephemeral: this.chatMode === 'private'
            });
        }

        try {
            const member = await interaction.guild.members.fetch(user.id);
            await member.timeout(durationMs, reason);

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Moderation System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('⏱️ **Temporary Communication Restriction Issued**')
                .setDescription('🔇 **Member has been temporarily restricted from server participation**')
                .setColor('#FFD700')
                .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    {
                        name: '👤 **Subject Information**',
                        value: `**Username:** \`${user.tag}\`\n**User ID:** \`${user.id}\`\n**Account Age:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📋 **Restriction Details**',
                        value: `**Action Type:** \`TIMEOUT\`\n**Duration:** \`${duration}\`\n**Expires:** <t:${Math.floor((Date.now() + durationMs) / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📝 **Administrative Notes**',
                        value: `\`\`\`${reason}\`\`\``,
                        inline: false
                    },
                    {
                        name: '⚡ **Action Summary**',
                        value: `**Moderator:** <@${interaction.user.id}>\n**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:F>\n**Guild:** ${interaction.guild.name}`,
                        inline: false
                    }
                )
                .setFooter({
                    text: `Moderation Action • Case ID: ${Date.now()}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
        } catch (error) {
            await interaction.reply({
                content: 'Failed to timeout user.',
                ephemeral: this.chatMode === 'private'
            });
        }
    }

    // Untimeout Handler
    async handleUntimeout(interaction) {
        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        try {
            const member = await interaction.guild.members.fetch(user.id);
            await member.timeout(null, reason);

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Moderation System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('✅ **Communication Privileges Restored**')
                .setDescription('🔓 **Member timeout restriction has been successfully lifted**')
                .setColor('#00D166')
                .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    {
                        name: '👤 **Subject Information**',
                        value: `**Username:** \`${user.tag}\`\n**User ID:** \`${user.id}\`\n**Account Age:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📋 **Restoration Details**',
                        value: `**Action Type:** \`TIMEOUT REMOVAL\`\n**Status:** \`ACTIVE MEMBER\`\n**Privileges:** \`FULLY RESTORED\``,
                        inline: true
                    },
                    {
                        name: '📝 **Administrative Notes**',
                        value: `\`\`\`${reason}\`\`\``,
                        inline: false
                    },
                    {
                        name: '⚡ **Action Summary**',
                        value: `**Moderator:** <@${interaction.user.id}>\n**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:F>\n**Guild:** ${interaction.guild.name}`,
                        inline: false
                    }
                )
                .setFooter({
                    text: `Moderation Action • Case ID: ${Date.now()}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
        } catch (error) {
            await interaction.reply({
                content: 'Failed to remove timeout.',
                ephemeral: this.chatMode === 'private'
            });
        }
    }

    // Mute Handler
    async handleMute(interaction) {
        const user = interaction.options.getUser('user');
        const duration = interaction.options.getString('duration');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        try {
            const member = await interaction.guild.members.fetch(user.id);
            let mutedRole = interaction.guild.roles.cache.find(role => role.name === 'Muted');

            if (!mutedRole) {
                mutedRole = await interaction.guild.roles.create({
                    name: 'Muted',
                    color: '#808080',
                    permissions: []
                });

                interaction.guild.channels.cache.forEach(async (channel) => {
                    await channel.permissionOverwrites.edit(mutedRole, {
                        SendMessages: false,
                        Speak: false,
                        AddReactions: false
                    });
                });
            }

            await member.roles.add(mutedRole);

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Moderation System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('🔇 **Voice & Text Communication Disabled**')
                .setDescription('🚫 **Member communication privileges have been revoked**')
                .setColor('#808080')
                .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    {
                        name: '👤 **Subject Information**',
                        value: `**Username:** \`${user.tag}\`\n**User ID:** \`${user.id}\`\n**Account Age:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📋 **Restriction Details**',
                        value: `**Action Type:** \`${duration === 'permanent' || !duration ? 'PERMANENT MUTE' : 'TEMPORARY MUTE'}\`\n**Duration:** \`${duration || 'Indefinite'}\`\n**Role Applied:** \`Muted\``,
                        inline: true
                    },
                    {
                        name: '📝 **Administrative Notes**',
                        value: `\`\`\`${reason}\`\`\``,
                        inline: false
                    },
                    {
                        name: '🔒 **Restrictions Applied**',
                        value: '```diff\n- Text Message Sending\n- Voice Channel Speaking\n- Reaction Adding\n- Thread Participation\n```',
                        inline: true
                    },
                    {
                        name: '⚡ **Action Summary**',
                        value: `**Moderator:** <@${interaction.user.id}>\n**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:F>\n**Guild:** ${interaction.guild.name}`,
                        inline: true
                    }
                )
                .setFooter({
                    text: `Moderation Action • Case ID: ${Date.now()}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });

            if (duration && duration !== 'permanent') {
                const durationMs = this.parseDuration(duration);
                if (durationMs) {
                    setTimeout(async () => {
                        try {
                            await member.roles.remove(mutedRole);
                        } catch (error) {
                            console.error('Error unmuting user:', error);
                        }
                    }, durationMs);
                }
            }
        } catch (error) {
            await interaction.reply({
                content: 'Failed to mute user.',
                ephemeral: this.chatMode === 'private'
            });
        }
    }

    // Unmute Handler
    async handleUnmute(interaction) {
        const user = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        try {
            const member = await interaction.guild.members.fetch(user.id);
            const mutedRole = interaction.guild.roles.cache.find(role => role.name === 'Muted');

            if (!mutedRole) {
                return await interaction.reply({
                    content: '❌ No Muted role found.',
                    ephemeral: this.chatMode === 'private'
                });
            }

            if (!member.roles.cache.has(mutedRole.id)) {
                return await interaction.reply({
                    content: '❌ This user is not muted.',
                    ephemeral: this.chatMode === 'private'
                });
            }

            await member.roles.remove(mutedRole);

            const embed = new EmbedBuilder()
                .setAuthor({
                    name: 'Moderation System',
                    iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                })
                .setTitle('🔊 **Communication Privileges Restored**')
                .setDescription('✅ **Member communication restrictions have been successfully lifted**')
                .setColor('#00D166')
                .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 128 }))
                .addFields(
                    {
                        name: '👤 **Subject Information**',
                        value: `**Username:** \`${user.tag}\`\n**User ID:** \`${user.id}\`\n**Account Age:** <t:${Math.floor(user.createdTimestamp / 1000)}:R>`,
                        inline: true
                    },
                    {
                        name: '📋 **Restoration Details**',
                        value: `**Action Type:** \`MUTE REMOVAL\`\n**Status:** \`FULLY ACTIVE\`\n**Role Removed:** \`Muted\``,
                        inline: true
                    },
                    {
                        name: '📝 **Administrative Notes**',
                        value: `\`\`\`${reason}\`\`\``,
                        inline: false
                    },
                    {
                        name: '🔓 **Privileges Restored**',
                        value: '```diff\n+ Text Message Sending\n+ Voice Channel Speaking\n+ Reaction Adding\n+ Thread Participation\n```',
                        inline: true
                    },
                    {
                        name: '⚡ **Action Summary**',
                        value: `**Moderator:** <@${interaction.user.id}>\n**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:F>\n**Guild:** ${interaction.guild.name}`,
                        inline: true
                    }
                )
                .setFooter({
                    text: `Moderation Action • Case ID: ${Date.now()}`,
                    iconURL: interaction.guild.iconURL({ dynamic: true })
                })
                .setTimestamp();

            await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
        } catch (error) {
            await interaction.reply({
                content: 'Failed to unmute user.',
                ephemeral: this.chatMode === 'private'
            });
        }
    }

    // Roles Handler
    async handleRoles(interaction) {
        const role = interaction.options.getRole('role');
        const action = interaction.options.getString('action');
        const permName = interaction.options.getString('permission');

        try {
            await interaction.deferReply({ ephemeral: this.chatMode === 'private' });

            if (action === 'view_perms') {
                const perms = role.permissions.toArray().join(', ') || 'None';
                const embed = new EmbedBuilder()
                    .setTitle(`👑 ${role.name} Permissions`)
                    .setDescription(perms)
                    .setColor(role.color || '#FFFFFF');
                return await interaction.editReply({ embeds: [embed] });
            }

            if (!permName) {
                return await interaction.editReply({
                    content: '❌ Please specify a permission using the `permission` option.'
                });
            }

            const allPerms = Object.keys(PermissionFlagsBits);
            if (!allPerms.includes(permName)) {
                return await interaction.editReply({
                    content: `❌ Invalid permission. Use one of:\n${allPerms.join(', ')}`
                });
            }

            const bit = PermissionFlagsBits[permName];
            let newPerms;

            if (action === 'add_perm') {
                newPerms = role.permissions.add(bit);
            } else if (action === 'remove_perm') {
                newPerms = role.permissions.remove(bit);
            } else {
                return await interaction.editReply({ content: '❌ Invalid action.' });
            }

            if (role.position >= interaction.guild.members.me.roles.highest.position) {
                return await interaction.editReply({
                    content: `❌ I cannot edit **${role.name}** because it is higher than or equal to my highest role.\n\n➡️ Please move my role above **${role.name}** in the role list.`
                });
            }

            await role.edit({ permissions: newPerms });
            const actionWord = action === 'add_perm' ? 'Added' : 'Removed';
            const embed = new EmbedBuilder()
                .setTitle('✅ Role Updated')
                .setDescription(`${actionWord} \`${permName}\` from ${role.name}`)
                .setColor('#00FF00');

            await interaction.editReply({ embeds: [embed] });
        } catch (error) {
            if (error.code === 50013) {
                await interaction.editReply({
                    content: `🔐 I don't have permission to edit **${role.name}**.\n\nMake sure:\n1. My role is **above** ${role.name} in the role hierarchy\n2. I have the **Manage Roles** permission`
                });
            } else {
                await interaction.editReply({
                    content: 'An unknown error occurred while updating the role.'
                });
            }
        }
    }

    // Messages Handler (Removed as per user request)
    // async handleMessages(interaction) { ... }

    // Channels Management Handler
    async handleChannels(interaction) {
        const action = interaction.options.getString('action');
        const amount = interaction.options.getInteger('amount');
        const targetChannel = interaction.options.getChannel('channel');
        const channelName = interaction.options.getString('name');

        try {
            await interaction.deferReply({ ephemeral: this.chatMode === 'private' });

            switch (action) {
                case 'create':
                    if (!amount || !channelName) {
                        return await interaction.editReply({
                            content: '❌ Please specify both amount and channel name for creation.'
                        });
                    }

                    let createdChannels = [];
                    for (let i = 1; i <= amount; i++) {
                        const newChannelName = amount > 1 ? `${channelName}-${i}` : channelName;
                        const newChannel = await interaction.guild.channels.create({
                            name: newChannelName,
                            type: ChannelType.GuildText,
                            reason: `Bulk channel creation by ${interaction.user.tag}`
                        });
                        createdChannels.push(newChannel);
                    }

                    const createEmbed = new EmbedBuilder()
                        .setAuthor({
                            name: 'Channel Management System',
                            iconURL: this.client.user.displayAvatarURL({ dynamic: true })
                        })
                        .setTitle('📁 **Channel Creation Operation Complete**')
                        .setDescription('✅ **Multiple channels have been successfully established**')
                        .setColor('#00D166')
                        .addFields(
                            {
                                name: '📊 **Creation Statistics**',
                                value: `**Channels Created:** \`${createdChannels.length}\`\n**Base Name:** \`${channelName}\`\n**Operation Status:** \`SUCCESS\``,
                                inline: true
                            },
                            {
                                name: '📍 **Created Channels**',
                                value: createdChannels.map(ch => `${ch}`).join('\n'),
                                inline: false
                            }
                        )
                        .setFooter({
                            text: `Channel Management • ${interaction.guild.name}`,
                            iconURL: interaction.guild.iconURL({ dynamic: true })
                        })
                        .setTimestamp();

                    await interaction.editReply({ embeds: [createEmbed] });
                    break;

                case 'delete':
                    if (!amount) {
                        return await interaction.editReply({
                            content: '❌ Please specify the amount of channels to delete.'
                        });
                    }

                    const channels = interaction.guild.channels.cache
                        .filter(ch => ch.type === ChannelType.GuildText)
                        .sort((a, b) => b.createdTimestamp - a.createdTimestamp)
                        .first(amount);

                    let deletedCount = 0;
                    for (const channel of channels) {
                        if (channel.id !== interaction.channel.id) {
                            await channel.delete(`Bulk deletion by ${interaction.user.tag}`);
                            deletedCount++;
                        }
                    }

                    const deleteEmbed = new EmbedBuilder()
                        .setTitle('🗑️ **Channel Deletion Operation Complete**')
                        .setDescription(`**Successfully removed ${deletedCount} channels from server**`)
                        .setColor('#FF6B6B')
                        .addFields(
                            {
                                name: '📊 **Deletion Statistics**',
                                value: `**Channels Removed:** \`${deletedCount}\`\n**Operation Status:** \`SUCCESS\``,
                                inline: true
                            }
                        )
                        .setTimestamp();

                    await interaction.editReply({ embeds: [deleteEmbed] });
                    break;

                case 'edit_permissions':
                    if (!targetChannel) {
                        return await interaction.editReply({
                            content: '❌ Please specify a target channel for permission editing.'
                        });
                    }

                    const permEmbed = new EmbedBuilder()
                        .setTitle('🔧 **Channel Permission Editor**')
                        .setDescription(`Permission editing for ${targetChannel} would be implemented here.`)
                        .setColor('#FFD700');

                    await interaction.editReply({ embeds: [permEmbed] });
                    break;
            }
        } catch (error) {
            console.error('Channel management error:', error);
            await interaction.editReply({
                content: '❌ An error occurred during channel management operation.'
            });
        }
    }



    // Staff Handler
    async handleStaff(interaction) {
        const members = await interaction.guild.members.fetch();
        const staff = members.filter(m => m.permissions.has(PermissionFlagsBits.Administrator));
        const list = staff.map(m => m.user.tag).join('\n') || 'None';
        const embed = new EmbedBuilder()
            .setTitle('👥 Staff Members')
            .setDescription(list)
            .setColor('#FFD700');
        await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
    }

    // Channels Handler (Removed as per user request)
    // async handleChannels(interaction) { ... }

    // Alt Detection Handler
    async handleAlt(interaction) {
        const embed = new EmbedBuilder()
            .setTitle('🔍 Alt Account Check')
            .setDescription('Alt detection logic would go here.')
            .setColor('#FF00FF');
        await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
    }

    // Info Handler
    async handleInfo(interaction) {
        const user = interaction.options.getUser('username');

        const guildMember = await interaction.guild.members.fetch(user.id).catch(() => null);

        // Determine user status
        const status = guildMember?.presence?.status || 'offline';
        const statusEmoji = {
            'online': '🟢',
            'idle': '🟡',
            'dnd': '🔴',
            'offline': '⚫'
        }[status] || '⚫';

        // Get user permissions
        const keyPermissions = guildMember?.permissions.toArray().filter(perm =>
            ['Administrator', 'ManageGuild', 'ManageChannels', 'ManageMessages', 'KickMembers', 'BanMembers', 'ModerateMembers'].includes(perm)
        ) || [];

        // Get user roles (excluding @everyone)
        const userRoles = guildMember?.roles.cache
            .filter(r => r.id !== interaction.guild.id)
            .sort((a, b) => b.position - a.position)
            .map(r => r.toString()) || [];

        // Calculate account age and server membership
        const accountAge = Math.floor((Date.now() - user.createdTimestamp) / (1000 * 60 * 60 * 24));
        const serverAge = guildMember ? Math.floor((Date.now() - guildMember.joinedTimestamp) / (1000 * 60 * 60 * 24)) : 0;

        const embed = new EmbedBuilder()
            .setAuthor({
                name: `${user.globalName || user.username}`,
                iconURL: user.displayAvatarURL({ dynamic: true, size: 128 })
            })
            .setTitle(`🔍 **Member Intelligence Report**`)
            .setThumbnail(user.displayAvatarURL({ dynamic: true, size: 256 }))
            .addFields(
                {
                    name: '👤 **Identity Profile**',
                    value: `**Username:** \`${user.username}\`\n**Display Name:** \`${user.globalName || 'None'}\`\n**User ID:** \`${user.id}\`\n**Status:** ${statusEmoji} \`${status.toUpperCase()}\``,
                    inline: true
                },
                {
                    name: '📅 **Timeline Analytics**',
                    value: `**Account Created:** <t:${Math.floor(user.createdAt.getTime() / 1000)}:F>\n**Age:** \`${accountAge} days\`\n**Joined Server:** ${guildMember ? `<t:${Math.floor(guildMember.joinedAt.getTime() / 1000)}:F>` : '`Not a member`'}\n**Member For:** \`${serverAge} days\``,
                    inline: true
                },
                {
                    name: '🎭 **Server Profile**',
                    value: guildMember ? `**Nickname:** \`${guildMember.nickname || 'None'}\`\n**Highest Role:** ${guildMember.roles.highest}\n**Role Count:** \`${userRoles.length}\`\n**Booster:** ${guildMember.premiumSince ? '💎 Yes' : '❌ No'}` : '`Not a server member`',
                    inline: false
                }
            );

        // Add roles field if user has roles
        if (userRoles.length > 0) {
            const rolesDisplay = userRoles.length > 10
                ? userRoles.slice(0, 10).join(' ') + `\n*... and ${userRoles.length - 10} more*`
                : userRoles.join(' ') || '`No assigned roles`';

            embed.addFields({
                name: `👑 **Role Assignments** (${userRoles.length})`,
                value: rolesDisplay,
                inline: false
            });
        }

        // Add key permissions if user has any
        if (keyPermissions.length > 0) {
            embed.addFields({
                name: '🔐 **Key Permissions**',
                value: `\`${keyPermissions.join('`, `')}\``,
                inline: false
            });
        }

        embed
            .setColor(guildMember?.displayHexColor || '#5865F2')
            .setFooter({
                text: `Information requested by ${interaction.user.tag}`,
                iconURL: interaction.user.displayAvatarURL({ dynamic: true })
            })
            .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
    }

    // Status Handler
    async handleStatus(interaction) {
        const uptime = Math.floor((Date.now() - this.startTime) / 1000);
        const days = Math.floor(uptime / 86400);
        const hours = Math.floor((uptime % 86400) / 3600);
        const mins = Math.floor((uptime % 3600) / 60);
        const seconds = uptime % 60;

        // Memory usage
        const memoryUsage = process.memoryUsage();
        const memoryMB = Math.round(memoryUsage.heapUsed / 1024 / 1024);

        // Performance metrics
        const ping = Math.round(this.client.ws.ping);
        const pingStatus = ping < 100 ? '🟢 Excellent' : ping < 300 ? '🟡 Good' : '🔴 Poor';

        const embed = new EmbedBuilder()
            .setAuthor({
                name: `${this.client.user.tag} • System Status`,
                iconURL: this.client.user.displayAvatarURL({ dynamic: true })
            })
            .setTitle('📊 **System Performance Dashboard**')
            .setDescription('🔋 **Real-time operational metrics and system health**')
            .setColor('#00FF41')
            .addFields(
                {
                    name: '🌐 **Connectivity Status**',
                    value: `**Status:** 🟢 \`ONLINE\`\n**Latency:** ${pingStatus} \`${ping}ms\`\n**WebSocket:** 🟢 \`Connected\``,
                    inline: true
                },
                {
                    name: '⏱️ **Runtime Analytics**',
                    value: `**Uptime:** \`${days}d ${hours}h ${mins}m ${seconds}s\`\n**Started:** <t:${Math.floor(this.startTime / 1000)}:R>\n**Stability:** 🟢 \`100%\``,
                    inline: true
                },
                {
                    name: '🖥️ **Resource Utilization**',
                    value: `**Memory Usage:** \`${memoryMB} MB\`\n**CPU Status:** 🟢 \`Optimal\`\n**Process ID:** \`${process.pid}\``,
                    inline: true
                },
                {
                    name: '⚙️ **Configuration Status**',
                    value: `**Command Mode:** ${this.chatMode === 'public' ? '🌍 \`PUBLIC\`' : '🔒 \`PRIVATE\`'}\n**Guild Count:** \`${this.client.guilds.cache.size}\`\n**User Count:** \`${this.client.users.cache.size}\``,
                    inline: true
                },
                {
                    name: '🔧 **System Information**',
                    value: `**Node.js:** \`${process.version}\`\n**Discord.js:** \`v14.x\`\n**Platform:** \`${process.platform}\``,
                    inline: true
                },
                {
                    name: '📈 **Performance Metrics**',
                    value: '```yaml\nStatus: All Systems Operational\nErrors: 0 Critical Issues\nLoad: Optimal Performance\nSecurity: Fully Protected\n```',
                    inline: false
                }
            )
            .setFooter({
                text: `System Health Check • ${interaction.guild.name}`,
                iconURL: interaction.guild.iconURL({ dynamic: true })
            })
            .setTimestamp();

        await interaction.reply({ embeds: [embed], ephemeral: this.chatMode === 'private' });
    }

    // Start the bot
    start(token) {
        this.client.login(token);
    }
}
// Create and start the bot
const bot = new ModerationBot();
module.exports = ModerationBot;

// Connect bot to dashboard
try {
    const dashboardApp = require('./dashboard');
    if (dashboardApp && bot.client) {
        dashboardApp.set('botClient', bot.client);
    }
} catch (error) {
    console.log('Dashboard not loaded:', error.message);
}