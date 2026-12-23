const axios = require('axios');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { uploadImage } = require('../../lib/uploadImage');

async function getQuotedOrOwnImageUrl(sock, message) {
    const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (quoted?.imageMessage) {
        const stream = await downloadContentFromMessage(quoted.imageMessage, 'image');
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);
        return await uploadImage(buffer);
    }

    if (message.message?.imageMessage) {
        const stream = await downloadContentFromMessage(message.message.imageMessage, 'image');
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);
        return await uploadImage(buffer);
    }

    let targetJid;
    const ctx = message.message?.extendedTextMessage?.contextInfo;
    if (ctx?.mentionedJid?.length > 0) {
        targetJid = ctx.mentionedJid[0];
    } else if (ctx?.participant) {
        targetJid = ctx.participant;
    } else {
        targetJid = message.key.participant || message.key.remoteJid;
    }

    try {
        const url = await sock.profilePictureUrl(targetJid, 'image');
        return url;
    } catch {
        return 'https://i.imgur.com/2wzGhpF.png';
    }
}

async function handleHeart(sock, chatId, message) {
    try {
        const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
        const url = `https://api.some-random-api.com/canvas/misc/heart?avatar=${encodeURIComponent(avatarUrl)}`;
        const response = await axios.get(url, { responseType: 'arraybuffer' });
        await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
    } catch (error) {
        console.error('Error in misc heart:', error);
        await sock.sendMessage(chatId, { text: '❌ Failed to create heart image. Try again later.' }, { quoted: message });
    }
}

async function miscCommand(sock, chatId, message, args) {
    const sub = (args[0] || '').toLowerCase();
    const rest = args.slice(1);

    async function simpleAvatarOnly(endpoint) {
        const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
        const url = `https://api.some-random-api.com/canvas/misc/${endpoint}?avatar=${encodeURIComponent(avatarUrl)}`;
        const response = await axios.get(url, { responseType: 'arraybuffer' });
        await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
    }

    try {
        switch (sub) {
            case 'heart':
                await simpleAvatarOnly('heart');
                break;

            case 'horny':
                await simpleAvatarOnly('horny');
                break;
            case 'circle':
                await simpleAvatarOnly('circle');
                break;
            case 'lgbt':
                await simpleAvatarOnly('lgbt');
                break;
            case 'lied':
                await simpleAvatarOnly('lied');
                break;
            case 'lolice':
                await simpleAvatarOnly('lolice');
                break;
            case 'simpcard':
                await simpleAvatarOnly('simpcard');
                break;
            case 'tonikawa':
                await simpleAvatarOnly('tonikawa');
                break;

            case 'its-so-stupid': {
                const dog = rest.join(' ').trim();
                if (!dog) {
                    await sock.sendMessage(chatId, { text: 'Usage: .misc its-so-stupid <text>' }, { quoted: message });
                    return;
                }
                const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
                const url = `https://api.some-random-api.com/canvas/misc/its-so-stupid?dog=${encodeURIComponent(dog)}&avatar=${encodeURIComponent(avatarUrl)}`;
                const response = await axios.get(url, { responseType: 'arraybuffer' });
                await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
                break;
            }

            case 'namecard': {
                const joined = rest.join(' ');
                const [username, birthday, description] = joined.split('|').map((s) => (s || '').trim());
                if (!username || !birthday) {
                    await sock.sendMessage(
                        chatId,
                        { text: 'Usage: .misc namecard username|birthday|description(optional)' },
                        { quoted: message }
                    );
                    return;
                }
                const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
                const params = new URLSearchParams({ username, birthday, avatar: avatarUrl });
                if (description) params.append('description', description);
                const url = `https://api.some-random-api.com/canvas/misc/namecard?${params.toString()}`;
                const response = await axios.get(url, { responseType: 'arraybuffer' });
                await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
                break;
            }

            case 'oogway':
            case 'oogway2': {
                const quote = rest.join(' ').trim();
                if (!quote) {
                    await sock.sendMessage(chatId, { text: `Usage: .misc ${sub} <quote>` }, { quoted: message });
                    return;
                }
                const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
                const url = `https://api.some-random-api.com/canvas/misc/${sub}?quote=${encodeURIComponent(quote)}&avatar=${encodeURIComponent(avatarUrl)}`;
                const response = await axios.get(url, { responseType: 'arraybuffer' });
                await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
                break;
            }

            case 'tweet': {
                const joined = rest.join(' ');
                const [displayname, username, comment, theme] = joined.split('|').map((s) => (s || '').trim());
                if (!displayname || !username || !comment) {
                    await sock.sendMessage(
                        chatId,
                        { text: 'Usage: .misc tweet displayname|username|comment|theme(optional light/dark)' },
                        { quoted: message }
                    );
                    return;
                }
                const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
                const params = new URLSearchParams({ displayname, username, comment, avatar: avatarUrl });
                if (theme) params.append('theme', theme);
                const url = `https://api.some-random-api.com/canvas/misc/tweet?${params.toString()}`;
                const response = await axios.get(url, { responseType: 'arraybuffer' });
                await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
                break;
            }

            case 'youtube-comment': {
                const joined = rest.join(' ');
                const [username, comment] = joined.split('|').map((s) => (s || '').trim());
                if (!username || !comment) {
                    await sock.sendMessage(chatId, { text: 'Usage: .misc youtube-comment username|comment' }, { quoted: message });
                    return;
                }
                const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
                const params = new URLSearchParams({ username, comment, avatar: avatarUrl });
                const url = `https://api.some-random-api.com/canvas/misc/youtube-comment?${params.toString()}`;
                const response = await axios.get(url, { responseType: 'arraybuffer' });
                await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
                break;
            }
            case 'comrade':
            case 'gay':
            case 'glass':
            case 'jail':
            case 'passed':
            case 'triggered': {
                const avatarUrl = await getQuotedOrOwnImageUrl(sock, message);
                const overlay = sub;
                const url = `https://api.some-random-api.com/canvas/overlay/${overlay}?avatar=${encodeURIComponent(avatarUrl)}`;
                const response = await axios.get(url, { responseType: 'arraybuffer' });
                await sock.sendMessage(chatId, { image: Buffer.from(response.data) }, { quoted: message });
                break;
            }

            default:
                await sock.sendMessage(
                    chatId,
                    {
                        text: 'Usage: .misc <heart|horny|circle|lgbt|lesbian|nonbinary|pansexual|transgender|lied|lolice|simpcard|tonikawa|its-so-stupid <text>|namecard u|b|d?|nobitches <text>|oogway <q>|oogway2 <q>|tweet dn|un|c|theme?|youtube-comment un|c>',
                    },
                    { quoted: message }
                );
                break;
        }
    } catch (error) {
        console.error('Error in misc command:', error);
        await sock.sendMessage(chatId, { text: '❌ Failed to generate image. Check your parameters and try again.' }, { quoted: message });
    }
}

const _m = { miscCommand, handleHeart };

module.exports = [
    {
        name: 'heart',
        category: 'Misc',
        usage: '.heart',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.handleHeart(sock, chatId, message);
        },
    },
    {
        name: 'horny',
        category: 'Misc',
        usage: '.horny',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['horny', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'circle',
        category: 'Misc',
        usage: '.circle',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['circle', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'lgbt',
        category: 'Misc',
        usage: '.lgbt',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['lgbt', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'lolice',
        category: 'Misc',
        usage: '.lolice',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['lolice', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'simpcard',
        category: 'Misc',
        usage: '.simpcard',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['simpcard', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'tonikawa',
        category: 'Misc',
        usage: '.tonikawa',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['tonikawa', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'its-so-stupid',
        category: 'Misc',
        usage: '.its-so-stupid',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['its-so-stupid', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'namecard',
        category: 'Misc',
        usage: '.namecard',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['namecard', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'oogway',
        category: 'Misc',
        usage: '.oogway',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['oogway', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'oogway2',
        category: 'Misc',
        usage: '.oogway2',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['oogway2', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'tweet',
        category: 'Misc',
        usage: '.tweet',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['tweet', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'ytcomment',
        category: 'Misc',
        usage: '.ytcomment',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['youtube-comment', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'comrade',
        category: 'Misc',
        usage: '.comrade',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['comrade', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'gay',
        category: 'Misc',
        usage: '.gay',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['gay', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'glass',
        category: 'Misc',
        usage: '.glass',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['glass', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'jail',
        category: 'Misc',
        usage: '.jail',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['jail', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'passed',
        category: 'Misc',
        usage: '.passed',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['passed', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
    {
        name: 'triggered',
        category: 'Misc',
        usage: '.triggered',
        async run(ctx) {
            const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } =
                ctx;
            await _m.miscCommand(sock, chatId, message, ['triggered', ...userMessage.trim().split(/\s+/).slice(1)]);
        },
    },
];
