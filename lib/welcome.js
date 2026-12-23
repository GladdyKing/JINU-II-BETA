const { addWelcome, delWelcome, isWelcomeOn, addGoodbye, delGoodBye, isGoodByeOn } = require('../lib/index');
const { delay } = require('@whiskeysockets/baileys');

async function handleWelcome(sock, chatId, message, match) {
    if (!match) {
        return sock.sendMessage(chatId, {
            text: `📥 Welcome setup

✅ *.Welcome on* — enable welcome messages
🛠️ *.Welcome set [your message]* — customize the message
🚫 *.Welcome off* — disable welcomes

*Available variables:*
  • {User} — mentions the new member
  • {Group} — group name
  • {Description} — group description`,
            quoted: message,
        });
    }

    const [command, ...args] = match.split(' ');
    const lowerCommand = command.toLowerCase();
    const customMessage = args.join(' ');

    if (lowerCommand === 'on') {
        if (await isWelcomeOn(chatId)) {
            return sock.sendMessage(chatId, { text: `⚠️ Welcome messages are *already enabled*.`, quoted: message });
        }
        await addWelcome(chatId, true, null);
        return sock.sendMessage(chatId, {
            text: `✅ Welcome messages *enabled*. use *.welcome set [your message]* to customize.`,
            quoted: message,
        });
    }

    if (lowerCommand === 'off') {
        if (!(await isWelcomeOn(chatId))) {
            return sock.sendMessage(chatId, { text: `⚠️ Welcome messages are *already disabled*.`, quoted: message });
        }
        await delWelcome(chatId);
        return sock.sendMessage(chatId, { text: `✅ Welcome messages *disabled* for this group.`, quoted: message });
    }

    if (lowerCommand === 'set') {
        if (!customMessage) {
            return sock.sendMessage(chatId, {
                text: `⚠️ Please provide a custom message. example:\n*.welcome set Welcome to the realm!*`,
                quoted: message,
            });
        }
        await addWelcome(chatId, true, customMessage);
        return sock.sendMessage(chatId, { text: `✅ Custom welcome message *set successfully*.`, quoted: message });
    }

    return sock.sendMessage(chatId, {
        text: `❌ Invalid command.
Use:
• *.Welcome on* — enable
• *.Welcome set [message]* — customize
• *.Welcome off* — disable`,
        quoted: message,
    });
}

async function handleGoodbye(sock, chatId, message, match) {
    const lower = match?.toLowerCase();

    if (!match) {
        return sock.sendMessage(chatId, {
            text: `📤 Goodbye setup

✅ *.Goodbye on* — enable goodbye messages
🛠️ *.Goodbye set [your message]* — customize the message
🚫 *.Goodbye off* — disable goodbyes

*Available variables:*
  • {User} — mentions the leaving member
  • {Group} — group name`,
            quoted: message,
        });
    }

    if (lower === 'on') {
        if (await isGoodByeOn(chatId)) {
            return sock.sendMessage(chatId, { text: `⚠️ Goodbye messages are *already enabled*.`, quoted: message });
        }
        await addGoodbye(chatId, true, null);
        return sock.sendMessage(chatId, {
            text: `✅ Goodbye messages *enabled*. use *.goodbye set [your message]* to customize.`,
            quoted: message,
        });
    }

    if (lower === 'off') {
        if (!(await isGoodByeOn(chatId))) {
            return sock.sendMessage(chatId, { text: `⚠️ Goodbye messages are *already disabled*.`, quoted: message });
        }
        await delGoodBye(chatId);
        return sock.sendMessage(chatId, { text: `✅ Goodbye messages *disabled* for this group.`, quoted: message });
    }

    if (lower.startsWith('set ')) {
        const customMessage = match.substring(4);
        if (!customMessage) {
            return sock.sendMessage(chatId, {
                text: `⚠️ Please provide a custom goodbye message. example:\n*.goodbye set Goodbye!*`,
                quoted: message,
            });
        }
        await addGoodbye(chatId, true, customMessage);
        return sock.sendMessage(chatId, { text: `✅ Custom goodbye message *set successfully*.`, quoted: message });
    }

    return sock.sendMessage(chatId, {
        text: `❌ Invalid command.
Use:
• *.Goodbye on* — enable
• *.Goodbye set [message]* — customize
• *.Goodbye off* — disable`,
        quoted: message,
    });
}

module.exports = { handleWelcome, handleGoodbye };
