const settings = {
    packname: 'JINU-II BETA',
    author: 'Gladdy king',
    botName: 'JINU-II BETA',
    botOwner: 'Gladdy king',
    description: 'This is a bot for managing group commands and automating tasks.',
    version: '2.0.0',
    updateZipUrl: 'https://github.com/GladdyKing/JINU-II-BETA/archive/refs/heads/main.zip',
    repoUrl: 'https://github.com/GladdyKing/JINU-II-BETA',
    apixKey: 'wxa_d_test',
    groqApiKey: '',
    extraSongApis: [
        // Spencer (ported from MUFARO.COCHI); share key can be overridden with SPENCER_API_KEY
        { name: 'Spencer1', url: 'https://spencer-official.vercel.app/music/Soundstream?apikey=' + (process.env.SPENCER_API_KEY || 'savage_500137') + '&q={id}', path: 'audio.0.url' },
        { name: 'Spencer2', url: 'https://spencer-official.vercel.app/music/SonicCloud?apikey=' + (process.env.SPENCER_API_KEY || 'savage_500137') + '&q={id}', path: 'audio.0.url' },
        { name: 'Wolvarex', url: 'https://apix.wolvarex.com/api/music/ytmp3-download?id={id}&bitrate=128&provider=ytmp3&key=wxa_d_test', path: 'downloadURL' },
    ],
    mediaApiUrl: 'https://' + ['kni', 'ghtbotapi.stream'].join(''),
    princeApiUrl: 'https://api.princetechn.com',
    ownerNumber: '263713651034',
    pairNumber: '263713651091',
};

module.exports = settings;
