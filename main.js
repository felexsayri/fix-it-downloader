const {
    app,
    BrowserWindow,
    ipcMain,
    dialog
} = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    const indexPath = path.join(__dirname, 'public', 'index.html');
    win.loadFile(indexPath);
}

app.whenReady().then(() => {
    createWindow();
});

// --- Helper: get binary path (handles dev vs packaged) ---
const getBinaryPath = (relPath) => {
    let basePath = __dirname;
    if (app.isPackaged) {
        basePath = basePath.replace('app.asar', 'app.asar.unpacked');
    }
    return path.join(basePath, 'downloader', relPath);
};

// --- Helper: download a single URL (returns a Promise) ---
function downloadSingle(event, url, format) {
    return new Promise((resolve) => {
        const ytDlpPath = getBinaryPath('yt-dlp.exe');
        const ffmpegPath = getBinaryPath(path.join('ffmpeg-7.1', 'bin', 'ffmpeg.exe'));

        if (!fs.existsSync(ytDlpPath)) {
            event.reply('download-log', `❌ Error: yt-dlp.exe not found at ${ytDlpPath}`);
            resolve(false);
            return;
        }
        if (!fs.existsSync(ffmpegPath)) {
            event.reply('download-log', `❌ Error: ffmpeg.exe not found at ${ffmpegPath}`);
            resolve(false);
            return;
        }

        const baseOutputDir = app.getPath('downloads');
        let outputDir = '';
        let args = [];

        // 🟢 Detection using regex
        const isYouTube = /(?:youtube\.com|youtu\.be|music\.youtube\.com)/i.test(url);
        const isFacebook = /(?:facebook\.com|fb\.watch|m\.facebook\.com)/i.test(url);
        const isDailymotion = /(?:dailymotion\.com|dai\.ly)/i.test(url);

        // 🔴 Validate against format mismatches
        if ((format === 'facebook' || format === 'facebook-mp3') && !isFacebook) {
            dialog.showMessageBoxSync({
                type: 'warning',
                title: 'Invalid Format',
                message: '⚠️ You selected Facebook format, but the link is not from Facebook.\n\nPlease select the correct format.'
            });
            event.reply('download-log', '❌ Mismatched link: Facebook format selected for a non-Facebook URL.');
            resolve(false);
            return;
        }

        if ((format === 'mp4' || format === 'mp3') && !isYouTube) {
            dialog.showMessageBoxSync({
                type: 'warning',
                title: 'Invalid Format',
                message: '⚠️ You selected YouTube format, but the link is not from YouTube.\n\nPlease select the correct format.'
            });
            event.reply('download-log', '❌ Mismatched link: YouTube format selected for a non-YouTube URL.');
            resolve(false);
            return;
        }

        if (format === 'dailymotion' && !isDailymotion) {
            dialog.showMessageBoxSync({
                type: 'warning',
                title: 'Invalid Format',
                message: '⚠️ You selected Dailymotion format, but the link is not from Dailymotion.\n\nPlease select the correct format.'
            });
            event.reply('download-log', '❌ Mismatched link: Dailymotion format selected for a non-Dailymotion URL.');
            resolve(false);
            return;
        }

        // ✅ Common network bypass arguments for anti-bot protections
        const networkBypassArgs = [
            '--no-check-certificates',
            '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            '--referer', 'https://www.dailymotion.com/'
        ];

        // ✅ Build download args
        if (format === 'mp4') {
            outputDir = path.join(baseOutputDir, 'YoutubeMP4');
            args = [
                '--ffmpeg-location', ffmpegPath,
                '--restrict-filenames',
                '-f', 'bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv+ba/b',
                '--merge-output-format', 'mp4',
                '-o', `${outputDir}/%(title).150B.%(ext)s`,
                url
            ];
        } else if (format === 'mp3') {
            outputDir = path.join(baseOutputDir, 'YoutubeMP3');
            args = [
                '--ffmpeg-location', ffmpegPath,
                '--restrict-filenames',
                '-f', 'bestaudio',
                '--extract-audio',
                '--audio-format', 'mp3',
                '-o', `${outputDir}/%(title).150B.%(ext)s`,
                url
            ];
        } else if (format === 'facebook') {
            outputDir = path.join(baseOutputDir, 'Facebook');
            args = [
                '--ffmpeg-location', ffmpegPath,
                '--restrict-filenames',
                '-o', `${outputDir}/Facebook_%(title).150B.%(ext)s`,
                url
            ];
        } else if (format === 'facebook-mp3') {
            outputDir = path.join(baseOutputDir, 'FacebookMP3');
            args = [
                '--ffmpeg-location', ffmpegPath,
                '--restrict-filenames',
                '-f', 'bestaudio',
                '--extract-audio',
                '--audio-format', 'mp3',
                '-o', `${outputDir}/Facebook_%(title).150B.%(ext)s`,
                url
            ];
        } else if (format === 'dailymotion') {
            outputDir = path.join(baseOutputDir, 'Dailymotion');
            args = [
                ...networkBypassArgs,
                '--ffmpeg-location', ffmpegPath,
                '--restrict-filenames',
                '-f', 'b/bv*+ba',
                '--concurrent-fragments', '5',
                '-o', `${outputDir}/Dailymotion_%(title).150B.%(ext)s`,
                url
            ];
        }

        // Ensure output folder exists
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        event.reply('download-log', `\n--- Downloading: ${url} ---`);

        const ytdlp = spawn(ytDlpPath, args);

        ytdlp.stdout.on('data', (data) => {
            console.log('YT-DLP OUT:', data.toString());
            event.reply('download-log', data.toString());
        });

        ytdlp.stderr.on('data', (data) => {
            console.error('YT-DLP ERR:', data.toString());
            event.reply('download-log', data.toString());
        });

        ytdlp.on('close', (code) => {
            if (code === 0) {
                event.reply('download-log', '✅ Successfully downloaded!');
            } else {
                event.reply('download-log', '❌ Download failed. Please check the URL or try again.');
            }

            // Clean up filenames
            try {
                const files = fs.readdirSync(outputDir);
                files.forEach(file => {
                    const oldPath = path.join(outputDir, file);
                    let newFile = file
                        .replace(/[<>:"\/\\|?*#]/g, '')
                        .replace(/__+/g, '_')
                        .replace(/_+\./, '.')
                        .replace(/^_+/, '')
                        .trim();

                    if (newFile !== file) {
                        const newPath = path.join(outputDir, newFile);
                        try {
                            fs.renameSync(oldPath, newPath);
                            event.reply('download-log', `Renamed: ${file} ➔ ${newFile}`);
                        } catch (renameErr) {
                            event.reply('download-log', `Failed to rename: ${file} -> ${newFile} (${renameErr})`);
                        }
                    }
                });
            } catch (readErr) {
                event.reply('download-log', `Error reading output directory: ${readErr}`);
            }

            resolve(code === 0);
        });
    });
}

// --- IPC: receive all URLs at once, download sequentially ---
ipcMain.on('download-videos', async (event, { urls, format }) => {
    // Deduplicate URLs
    const uniqueUrls = [...new Set(urls)];

    const ytDlpPath = getBinaryPath('yt-dlp.exe');
    const ffmpegPath = getBinaryPath(path.join('ffmpeg-7.1', 'bin', 'ffmpeg.exe'));
    event.reply('download-log', `🔍 Binary Paths:\n - yt-dlp: ${ytDlpPath}\n - ffmpeg: ${ffmpegPath}`);

    // Update yt-dlp automatically before running tasks
    event.reply('download-log', `\n🔄 Checking for yt-dlp updates...`);
    await new Promise((resolve) => {
        const updater = spawn(ytDlpPath, ['-U']);
        updater.stdout.on('data', (data) => event.reply('download-log', data.toString()));
        updater.stderr.on('data', (data) => event.reply('download-log', data.toString()));
        updater.on('close', () => resolve());
    });

    event.reply('download-log', `\n📋 Queue: ${uniqueUrls.length} URL(s) to download\n`);

    let success = 0;
    let failed = 0;

    for (let i = 0; i < uniqueUrls.length; i++) {
        event.reply('download-log', `\n⏳ [${i + 1}/${uniqueUrls.length}] Starting...`);
        const ok = await downloadSingle(event, uniqueUrls[i], format);
        if (ok) success++;
        else failed++;
    }

    event.reply('download-log', `\n========================================`);
    event.reply('download-log', `🏁 All done! ✅ ${success} succeeded, ❌ ${failed} failed.`);
    console.log(`All done! ${success} succeeded, ${failed} failed.`);
    event.reply('download-log', `========================================`);
});