# Fix-IT Downloader

A Windows desktop app (Electron) for downloading videos and audio from YouTube, Facebook and Dailymotion, with support for multiple links at once. It uses [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/).

## Download

Get the installer from the [Releases](../../releases) page.

## Run from source

1. Install dependencies:
   ```
   npm install
   ```
2. Add the binaries, which are not stored in this repo:
   - `downloader/yt-dlp.exe`: from the [yt-dlp releases](https://github.com/yt-dlp/yt-dlp/releases)
   - `downloader/ffmpeg-7.1/bin/ffmpeg.exe` (plus the DLLs in that `bin` folder): from an FFmpeg 7.1 Windows shared build
3. Start the app:
   ```
   npm start
   ```

## Build the installer

```
npm run dist
```

The installer is written to `dist/`.
