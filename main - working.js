const {
    app,
    BrowserWindow,
    ipcMain,
    dialog
} = require('electron'); // 👈  Import 'dialog' (for a better user experience - optional)
const {
    spawn
} = require('child_process');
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

ipcMain.on('download-video', (event, {
    url,
    format
}) => {
    const ytDlpPath = path.join(__dirname, 'Downloader', 'yt-dlp.exe');
    const ffmpegPath = path.join(__dirname, 'Downloader', 'ffmpeg-7.1', 'bin', 'ffmpeg.exe');
    const baseOutputDir = app.getPath('downloads'); // 👈 Get user's Downloads directory
    let outputDir = '';
    let args = [];

    // 🟢 Create proper subfolders based on format
    if (format === 'mp4') {
        outputDir = path.join(baseOutputDir, 'YoutubeMP4');
        args = [
            '--ffmpeg-location', ffmpegPath,
            '--restrict-filenames',
            '-f', 'mp4',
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
            '--restrict-filenames',
            '-f', 'best',
            '-o', `${outputDir}/Facebook_%(title).150B.%(ext)s`,
            url
        ];
    }

    // Make sure the output folder exists
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, {
            recursive: true
        });
    }

    event.reply('download-log', `\n--- Downloading: ${url} ---`);

    const ytdlp = spawn(ytDlpPath, args);

    ytdlp.stdout.on('data', (data) => {
        event.reply('download-log', data.toString());
    });

    ytdlp.stderr.on('data', (data) => {
        event.reply('download-log', data.toString());
    });

    ytdlp.on('close', (code) => {
        if (code === 0) {
            event.reply('download-log', '✅ Successfully downloaded!');
        } else {
            event.reply('download-log', '❌ Download failed. Please check the URL or try again.');
        }

        // ✅ Clean up filenames after download
        fs.readdir(outputDir, (err, files) => {
            if (err) {
                event.reply('download-log', `Error reading output directory: ${err}`);
                return;
            }

            files.forEach(file => {
                const oldPath = path.join(outputDir, file);
                let newFile = file
                    .replace(/[<>:"/\\|?*#]/g, '')
                    .replace(/__+/g, '_')
                    .replace(/_+\./, '.')
                    .replace(/^_+/, '')
                    .trim();

                if (newFile !== file) {
                    const newPath = path.join(outputDir, newFile);
                    fs.rename(oldPath, newPath, (err) => {
                        if (err) {
                            event.reply('download-log', `Failed to rename: ${file} -> ${newFile} (${err})`);
                        } else {
                            event.reply('download-log', `Renamed: ${file} ➔ ${newFile}`);
                        }
                    });
                }
            });
        });
    });
});