#!/bin/sh
# Installs a standalone yt-dlp (no python needed) into ./bin and checks it. Run: sh setup-ytdlp.sh
mkdir -p bin
URL=https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux
if command -v curl >/dev/null 2>&1; then curl -L "$URL" -o bin/yt-dlp; else wget -O bin/yt-dlp "$URL"; fi
chmod +x bin/yt-dlp
./bin/yt-dlp --version && echo "yt-dlp OK" || echo "yt-dlp failed to run (try yt-dlp instead of yt-dlp_linux, or check ffmpeg/network)"
command -v ffmpeg >/dev/null 2>&1 && echo "ffmpeg OK" || echo "WARNING: ffmpeg missing, mp3 conversion will fail"
