# APK 构建说明（Capacitor + GitHub Actions）

本仓库为「部落小工具」的**纯网页 / PWA 发布版**。这里已为你添加 Capacitor Android 壳工程配置与 GitHub Actions 云端打包流程，无需在本机安装 Android Studio / SDK 即可构建 APK。

> **功能范围提示**：由于本仓库不包含官方 App 的原生 `AndroidApp` 桥接层（约 30 个原生方法），打包出的 APK 为网页套壳版本：
> - 正常可用：网页版全部界面、账号进度/图鉴/统计/云同步，以及通过 `https://coctool.top` 拉取的数据与图片。
> - 不可用（已由 `shim.js` 隐藏或降级）：桌面小组件、系统通知调度、WebDAV 备份、一键启动游戏、系统闹钟/日历、切换应用图标、后台保活服务等。

## 一、云端自动打 APK（推荐）

1. 将新增文件提交并推送到 GitHub 仓库的 `main` 分支：
   - `.gitignore`
   - `package.json`
   - `capacitor.config.json`
   - `scripts/prepare-web.mjs`
   - `scripts/gen-android-icons.py`
   - `.github/workflows/build-apk.yml`
2. 推送后 GitHub Actions 会自动触发 **Build Android APK** 工作流（也可在仓库 **Actions** 页面手动点击 **Run workflow**）。
3. 构建完成后（约 2～4 分钟），进入对应运行记录底部的 **Artifacts**，下载 `coctimer-v1.6.2-debug.apk` 解压后即可在 Android 手机安装。

## 二、常见自定义项

- **包名 / 应用名**：编辑 [capacitor.config.json](capacitor.config.json) 中的 `appId` 与 `appName`。
- **版本号**：编辑 [package.json](package.json) 中的 `version`（`versionCode` 在 CI 中自动使用 `github.run_number`）。
- **应用图标**：自动使用 `assets/img/pwa-512x512.png` 和 `assets/img/maskable-icon-512x512.png` 生成各分辨率 Android 图标。
- **Service Worker**：`scripts/prepare-web.mjs` 仅在打包输出 `www/` 中替换 `service-worker.js` 为清理脚本，避免 APK 升级后仍命中旧缓存；仓库根目录的网页版 `service-worker.js` 不会被修改。

## 三、配置正式签名 Release APK（可选）

如果希望在 **Run workflow** 时选择 `release` 并生成正式签名 APK，请在 GitHub 仓库 **Settings → Secrets and variables → Actions** 中添加以下 4 个 Secrets：

- `ANDROID_KEYSTORE_BASE64`：`.jks` / `.keystore` 文件的 Base64 编码
- `ANDROID_KEYSTORE_PASSWORD`：Keystore 密码
- `ANDROID_KEY_ALIAS`：Key 别名
- `ANDROID_KEY_PASSWORD`：Key 密码

未配置上述 Secrets 而选择 `release` 时，工作流会自动提示警告并回退为构建 `debug` APK。

## 四、以后如需本地构建

若本机安装了 Android Studio / Android SDK（并配置好 `ANDROID_HOME` 及 JDK 21 的 `JAVA_HOME`）：

```bash
npm install
npm run cap:add
npm run cap:sync
cd android
# Windows PowerShell:
.\gradlew.bat assembleDebug
```

APK 输出位置：`android/app/build/outputs/apk/debug/app-debug.apk`。
