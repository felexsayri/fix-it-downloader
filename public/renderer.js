const { ipcRenderer } = require('electron');

const logArea = document.getElementById('log');

document.getElementById('downloadBtn').addEventListener('click', () => {
    const urlsText = document.getElementById('url').value;
    const format = document.querySelector('input[name="format"]:checked').value;

    const urls = urlsText.split('\n').map(u => u.trim()).filter(url => url !== '');

    if (urls.length === 0) {
        alert('Please enter at least one URL.');
        return;
    }

    // Clear previous log
    logArea.value = '';

    ipcRenderer.send('download-videos', {
        urls,
        format
    });
});

let logBuffer = '';
let renderScheduled = false;

function processLogBuffer() {
    let currentLog = logArea.value;
    const parts = logBuffer.split(/(\r\n|\r|\n)/);

    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];

        if (part === '\r') {
            // Overwrite the current progress line in place
            const lastNewline = currentLog.lastIndexOf('\n');
            if (lastNewline !== -1) {
                currentLog = currentLog.substring(0, lastNewline + 1);
            } else {
                currentLog = '';
            }
        } else if (part === '\n' || part === '\r\n') {
            currentLog += '\n';
        } else if (part) {
            currentLog += part;
        }
    }

    logArea.value = currentLog;
    logArea.scrollTop = logArea.scrollHeight;
    logBuffer = '';
    renderScheduled = false;
}

ipcRenderer.on('download-log', (event, message) => {
    logBuffer += message;
    if (!renderScheduled) {
        renderScheduled = true;
        requestAnimationFrame(processLogBuffer);
    }
});