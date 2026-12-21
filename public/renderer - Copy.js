const { ipcRenderer } = require('electron');

document.getElementById('downloadBtn').addEventListener('click', () => {
    const url = document.getElementById('url').value;
    const format = document.querySelector('input[name="format"]:checked').value;

    if (!url) {
        alert('Please enter a URL.');
        return;
    }

    ipcRenderer.send('download-video', { url, format });
});

ipcRenderer.on('download-log', (event, message) => {
    const logArea = document.getElementById('log');
    logArea.value += message + '\n';
    logArea.scrollTop = logArea.scrollHeight;  // Auto scroll to bottom
});
