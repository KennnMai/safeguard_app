const { app, BrowserWindow } = require('electron');
const sound = require('sound-play'); 
const path = require('path');
const fs = require('fs');  // 添加fs模块

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  // 获取HTML文件路径
  const indexPath = path.join(__dirname, 'build', 'index.html');
  
  // 调试信息
  console.log('=== 调试信息 ===');
  console.log('当前目录:', __dirname);
  console.log('HTML文件路径:', indexPath);
  console.log('文件是否存在:', fs.existsSync(indexPath));
  
  if (fs.existsSync(indexPath)) {
    console.log('文件大小:', fs.statSync(indexPath).size, 'bytes');
    // 读取并显示文件前几行
    const content = fs.readFileSync(indexPath, 'utf8').substring(0, 500);
    console.log('文件内容（前500字符）:', content);
    
    // 使用loadFile加载
    mainWindow.loadFile(indexPath);
  } else {
    console.error('错误: index.html文件不存在！');
    // 显示错误页面
    mainWindow.loadURL('data:text/html,<h1>错误：找不到index.html文件</h1><p>请先运行 npm run build</p>');
  }

  // 强制打开开发者工具
  mainWindow.webContents.openDevTools();
}

app.whenReady().then(() => {
  createWindow();
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});