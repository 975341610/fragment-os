# Fragment OS 一键启动

## 双击启动（推荐）
- 直接双击 `start-fragment-os.bat`

## PowerShell 启动
- 在项目目录执行：
  - `./start-fragment-os.ps1`

## 可选参数
- 跳过依赖检查安装：
  - `./start-fragment-os.ps1 -SkipInstall`

## 说明
- 脚本会自动检查 `node` / `npm` 是否可用。
- 首次运行若无 `node_modules` 会自动执行 `npm install`。
- 成功后会执行 `npm run dev` 启动 Electron + Vite。
