const { ipcRenderer } = require('electron');

setTimeout(() => {
    console.log("Sending download request...");
    ipcRenderer.send('download-videos', {
        urls: ['https://www.youtube.com/watch?v=jNQXAC9IVRw'],
        format: 'mp3'
    });
}, 2000);

ipcRenderer.on('download-log', (event, message) => {
    console.log("LOG:", message);
});
