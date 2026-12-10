const { setAntiBadword, getAntiBadword, removeAntiBadword, incrementWarningCount, resetWarningCount } = require('../lib/index');
const fs = require('fs');
const path = require('path');

function loadAntibadwordConfig(groupId) {
    try {
        const configPath = path.join(__dirname, '../data/userGroupData.json');
        if (!fs.existsSync(configPath)) {
            return {};
        }
        const data = JSON.parse(fs.readFileSync(configPath));
        return data.antibadword?.[groupId] || {};
    } catch (error) {
        console.error('❌ Error loading antibadword config:', error.message);
        return {};
    }
}

async function handleAntiBadwordCommand(sock, chatId, message, match) {
    if (!match) {
        return sock.sendMessage(
            chatId,
            {
                text: `🛡️ Antibadword setup

*.antibadword on*
  Enables antibadword filter

*.antibadword set <action>*
  Action: delete / kick / warn

*.antibadword off*
  Disables filter for this group
`,
            },
            { quoted: message }
        );
    }

    if (match === 'on') {
        const existingConfig = await getAntiBadword(chatId, 'on');
        if (existingConfig?.enabled) {
            return sock.sendMessage(chatId, { text: `⚠️ Notice\n\nAntibadword is already enabled.` }, { quoted: message });
        }
        await setAntiBadword(chatId, 'on', 'delete');
        return sock.sendMessage(
            chatId,
            { text: `✅ Activated\n\nAntibadword is now enabled.\nUse *.antibadword set <action>* to customize.` },
            { quoted: message }
        );
    }

    if (match === 'off') {
        const config = await getAntiBadword(chatId, 'on');
        if (!config?.enabled) {
            return sock.sendMessage(chatId, { text: `⚠️ Notice\n\nAntibadword is already disabled.` }, { quoted: message });
        }
        await removeAntiBadword(chatId);
        return sock.sendMessage(chatId, { text: `❌ Disabled\n\nAntibadword has been turned off for this group.` }, { quoted: message });
    }

    if (match.startsWith('set')) {
        const action = match.split(' ')[1];
        if (!action || !['delete', 'kick', 'warn'].includes(action)) {
            return sock.sendMessage(chatId, { text: `⚠️ Invalid action\n\nChoose: delete / kick / warn` }, { quoted: message });
        }
        await setAntiBadword(chatId, 'on', action);
        return sock.sendMessage(chatId, { text: `✅ Action set\n\nAntibadword action: *${action}*` }, { quoted: message });
    }

    return sock.sendMessage(chatId, { text: `❌ Unknown command\n\nUse *.antibadword* to see options.` }, { quoted: message });
}

async function handleBadwordDetection(sock, chatId, message, userMessage, senderId) {
    const config = loadAntibadwordConfig(chatId);
    if (!config.enabled) return;

    if (!chatId.endsWith('@g.us')) return;

    if (message.key.fromMe) return;

    const antiBadwordConfig = await getAntiBadword(chatId, 'on');
    if (!antiBadwordConfig?.enabled) {
        console.log('Antibadword not enabled for this group');
        return;
    }

    const cleanMessage = userMessage
        .toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const badWords = [
        'gandu',
        'madarchod',
        'bhosdike',
        'bsdk',
        'fucker',
        'bhosda',
        'lauda',
        'laude',
        'betichod',
        'chutiya',
        'maa ki chut',
        'behenchod',
        'behen ki chut',
        'tatto ke saudagar',
        'machar ki jhant',
        'jhant ka baal',
        'randi',
        'chuchi',
        'boobs',
        'boobies',
        'tits',
        'idiot',
        'nigga',
        'fuck',
        'dick',
        'bitch',
        'bastard',
        'asshole',
        'asu',
        'awyu',
        'teri ma ki chut',
        'teri maa ki',
        'lund',
        'lund ke baal',
        'mc',
        'lodu',
        'benchod',

        'shit',
        'damn',
        'hell',
        'piss',
        'crap',
        'bastard',
        'slut',
        'whore',
        'prick',
        'motherfucker',
        'cock',
        'cunt',
        'pussy',
        'twat',
        'wanker',
        'douchebag',
        'jackass',
        'moron',
        'retard',
        'scumbag',
        'skank',
        'slutty',
        'arse',
        'bugger',
        'sod off',

        'chut',
        'laude ka baal',
        'madar',
        'behen ke lode',
        'chodne',
        'sala kutta',
        'harami',
        'randi ki aulad',
        'gaand mara',
        'chodu',
        'lund le',
        'gandu saala',
        'kameena',
        'haramzada',
        'chamiya',
        'chodne wala',
        'chudai',
        'chutiye ke baap',

        'fck',
        'fckr',
        'fcker',
        'fuk',
        'fukk',
        'fcuk',
        'btch',
        'bch',
        'bsdk',
        'f*ck',
        'assclown',
        'a**hole',
        'f@ck',
        'b!tch',
        'd!ck',
        'n!gga',
        'f***er',
        's***head',
        'a$$',
        'l0du',
        'lund69',

        'spic',
        'chink',
        'cracker',
        'towelhead',
        'gook',
        'kike',
        'paki',
        'honky',
        'wetback',
        'raghead',
        'jungle bunny',
        'sand nigger',
        'beaner',

        'blowjob',
        'handjob',
        'cum',
        'cumshot',
        'jizz',
        'deepthroat',
        'fap',
        'hentai',
        'MILF',
        'anal',
        'orgasm',
        'dildo',
        'vibrator',
        'gangbang',
        'threesome',
        'porn',
        'sex',
        'xxx',

        'fag',
        'faggot',
        'dyke',
        'tranny',
        'homo',
        'sissy',
        'fairy',
        'lesbo',

        'weed',
        'pot',
        'coke',
        'heroin',
        'meth',
        'crack',
        'dope',
        'bong',
        'kush',
        'hash',
        'trip',
        'rolling',
    ];

    const messageWords = cleanMessage.split(' ');
    let containsBadWord = false;

    for (const word of messageWords) {
        if (word.length < 2) continue;

        if (badWords.includes(word)) {
            containsBadWord = true;
            break;
        }

        for (const badWord of badWords) {
            if (badWord.includes(' ')) {
                if (cleanMessage.includes(badWord)) {
                    containsBadWord = true;
                    break;
                }
            }
        }
        if (containsBadWord) break;
    }

    if (!containsBadWord) return;

    const groupMetadata = await sock.groupMetadata(chatId);
    const botId = sock.user.id.split(':')[0] + '@s.whatsapp.net';
    const bot = groupMetadata.participants.find((p) => p.id === botId);
    if (!bot?.admin) {
        return;
    }

    const participant = groupMetadata.participants.find((p) => p.id === senderId);
    if (participant?.admin) {
        return;
    }

    try {
        await sock.sendMessage(chatId, { delete: message.key });
    } catch (err) {
        console.error('Error deleting message:', err);
        return;
    }

    switch (antiBadwordConfig.action) {
        case 'delete':
            await sock.sendMessage(chatId, {
                text: `⚠️ Warning

@${senderId.split('@')[0]} bad words are not allowed here.
  Message has been removed.
`,
                mentions: [senderId],
            });
            break;

        case 'kick':
            try {
                await sock.groupParticipantsUpdate(chatId, [senderId], 'remove');
                await sock.sendMessage(chatId, {
                    text: `🚫 User removed

@${senderId.split('@')[0]} has been kicked for using bad words.
`,
                    mentions: [senderId],
                });
            } catch (error) {
                console.error('Error kicking user:', error);
            }
            break;

        case 'warn':
            const warningCount = await incrementWarningCount(chatId, senderId);
            if (warningCount >= 3) {
                try {
                    await sock.groupParticipantsUpdate(chatId, [senderId], 'remove');
                    await resetWarningCount(chatId, senderId);
                    await sock.sendMessage(chatId, {
                        text: `🚫 User removed

@${senderId.split('@')[0]} received 3 warnings.
User has been removed from the group.
`,
                        mentions: [senderId],
                    });
                } catch (error) {
                    console.error('Error kicking user after warnings:', error);
                }
            } else {
                await sock.sendMessage(chatId, {
                    text: `⚠️ Warning issued

@${senderId.split('@')[0]} warning ${warningCount}/3 for using bad words.
`,
                    mentions: [senderId],
                });
            }
            break;
    }
}

module.exports = { handleAntiBadwordCommand, handleBadwordDetection };
