const axios = require('axios');
const { Gladdy } = require('../../lib/command');

Gladdy({ pattern: 'weather', category: 'General', use: '.weather <city>', filename: __filename }, async (_sock, _message, ctx) => {
    const { sock, chatId, message, senderId, args, rawText, userMessage, mentioned, quoted, isGroup, isOwner, isSudo, fromMe } = ctx;
    if (!args) return ctx.reply('⚠️ *Usage*\n\nSpecify a city, e.g. *.weather London*');
    await _m(sock, chatId, args);
});

const _m = async function (sock, chatId, city) {
    try {
        if (!city) {
            await sock.sendMessage(chatId, {
                text: `❓ Missing city\n\nPlease provide a city name to get the weather.\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
            });
            return;
        }

        const apiKey = '4902c0f2550f58298ad4146a92b65e10';
        const response = await axios.get(`https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`);

        const weather = response.data;
        const location = weather.name;
        const description = weather.weather[0].description;
        const temperature = weather.main.temp;
        const feelsLike = weather.main.feels_like;
        const humidity = weather.main.humidity;
        const wind = weather.wind.speed;
        const icon = weather.weather[0].icon;

        const weatherText = `🌦️ Weather report\n\n📍 Location: *${location}*\n🌤️ Condition: *${description}*\n🌡️ Temperature: *${temperature}°C*\n🤗 Feels like: *${feelsLike}°C*\n💧 Humidity: *${humidity}%*\n🌬️ Wind speed: *${wind} m/s*\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`;

        const iconUrl = `http://openweathermap.org/img/wn/${icon}@2x.png`;
        const imageBuffer = (await axios.get(iconUrl, { responseType: 'arraybuffer' })).data;

        await sock.sendMessage(chatId, { image: imageBuffer, caption: weatherText });
    } catch (error) {
        console.error('❌ Error fetching weather:', error);
        await sock.sendMessage(chatId, {
            text: `⚠️ Error\n\nUnable to fetch weather for *${city}*.\nPlease check the city name or try again.\n_ᴘᴏᴡᴇʀᴇᴅ ʙʏ ᴊɪɴᴜ-ɪɪ ʙᴇᴛᴀ_`,
        });
    }
};
