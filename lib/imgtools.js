const { execFile } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

let _sharp;
function getSharp() {
    if (_sharp !== undefined) return _sharp;
    try {
        _sharp = require('sharp');
    } catch {
        _sharp = null;
    }
    return _sharp;
}

async function getJimp() {
    const m = require('jimp');
    return m.Jimp || m.default || m;
}

function ffmpegBin() {
    try {
        return require('ffmpeg-static');
    } catch {
        return 'ffmpeg';
    }
}

async function toPng(buf) {
    const sharp = getSharp();
    if (sharp) return sharp(buf).png().toBuffer();
    const tmp = path.join(os.tmpdir(), `img_${Date.now()}_${Math.random().toString(36).slice(2)}`);
    const inF = tmp + '.in',
        outF = tmp + '.png';
    fs.writeFileSync(inF, buf);
    try {
        await new Promise((res, rej) => execFile(ffmpegBin(), ['-y', '-i', inF, '-frames:v', '1', outF], (e) => (e ? rej(e) : res())));
        return fs.readFileSync(outF);
    } catch (e) {
        try {
            const Jimp = await getJimp();
            const img = await Jimp.read(buf);
            return await img.getBuffer('image/png');
        } catch {
            throw new Error('Image conversion unavailable (install ffmpeg or sharp): ' + e.message);
        }
    } finally {
        for (const f of [inF, outF])
            try {
                fs.unlinkSync(f);
            } catch {}
    }
}

async function blur(buf, radius = 10) {
    const sharp = getSharp();
    if (sharp) {
        const resized = await sharp(buf).resize(800, 800, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
        return sharp(resized).blur(radius).toBuffer();
    }
    const Jimp = await getJimp();
    const img = await Jimp.read(buf);
    if (img.width > 800 || img.height > 800) img.scaleToFit({ w: 800, h: 800 });
    img.blur(radius);
    return img.getBuffer('image/jpeg');
}

async function solidPng(r, g, b, size = 400) {
    const sharp = getSharp();
    if (sharp)
        return sharp({ create: { width: size, height: size, channels: 3, background: { r, g, b } } })
            .png()
            .toBuffer();
    const Jimp = await getJimp();
    const color = ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0;
    const img = new Jimp({ width: size, height: size, color });
    return img.getBuffer('image/png');
}

module.exports = { toPng, blur, solidPng, getSharp };
