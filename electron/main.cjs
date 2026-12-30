const { app, BrowserWindow, session } = require('electron')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const DEV_SERVER_URL = 'http://127.0.0.1:5173'

function createWindow() {
  const indexPath = path.join(__dirname, '..', 'dist', 'index.html')
  const packagedUrl = pathToFileURL(indexPath).href

  const mainWindow = new BrowserWindow({
    width: 1120,
    height: 900,
    minWidth: 360,
    minHeight: 640,
    title: 'WatermarkIn — KTP Watermark Generator',
    backgroundColor: '#f4f7f3',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      webSecurity: true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow.show())

  // The application does not need camera, microphone, location, or notifications.
  mainWindow.webContents.session.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(false)
  })

  // Keep navigation inside the app. No external website is needed by this MVP.
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const allowed = app.isPackaged
      ? targetUrl === packagedUrl
      : targetUrl.startsWith(`${DEV_SERVER_URL}/`) || targetUrl === DEV_SERVER_URL

    if (!allowed) event.preventDefault()
  })

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('WatermarkIn renderer process stopped:', details.reason)
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('WatermarkIn failed to load:', errorCode, errorDescription, validatedURL)
  })

  if (app.isPackaged) {
    mainWindow.loadFile(indexPath)
  } else {
    mainWindow.loadURL(DEV_SERVER_URL)
  }
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.watermarkin.app')

  // Deny all permission checks as a second layer of protection.
  session.defaultSession.setPermissionCheckHandler(() => false)

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
