# 知习 / Knowledge Matrix · Android v1.0.0
适合小米平板 7 的离线个人知识掌握应用。Android 8.0 及以上；建议 Android System WebView 已更新。包名 com.houwenn.knowledgematrix（versionCode 100）。横竖屏响应式网页界面封装为独立 Activity，不依赖云端站点或电脑服务。

## 下载 APK
[知习 Android v1.0.0 已签名 APK](https://github.com/houwenn/Knowledge-Matrix/raw/main/release/zhixi-v1.0.0.apk)（可直接传输至小米平板 7 安装）。

## 安装与学习
另行下载已签名的 APK，将其传至平板，使用文件管理器打开并安装。若系统要求，仅允许当前文件管理器安装未知来源应用。完成后可关闭该授权。在无网络时，可打开知识地图、阅读入库正文、练习、查看学习记录、保存笔记、导入有权使用的试题 JSON；点击原始资料链接会交由系统浏览器打开。学习记录存储在应用私有 SQLite 目录，退出、重启及相同签名的覆盖升级不会清空。卸载或清除数据会删除本地学习记录；目前不与云端同步。当前初始资料与 Web v1.0 相同，尚非七年完整真题：52 知识节点、55 依赖、50 资料（19 章开放教材）、59 练习（2 道公开原题摘录、1 道回忆题摘录、31 道真题考点改编、5 道考情、20 道教材练习）。指定商业教材只有章节目录和整理摘要，不含全书正文。参见 data/OPEN-LICENSE.md。

## 架构与技术栈
- app/src/main/java/.../MainActivity.java：Android 原生宿主、WebView 安全资源拦截、文件选择器、系统浏览器跳转、Android SQLite 适配器。
- KnowledgeEngine.java：真正的 Java 后端逻辑；结构化查询、选择题判分、案例题自评、知识掌握度、备注、关键词关联、批量导入。
- app/src/main/assets/web：本地前端资源。调用 JavaScript bridge，不走网络 HTTP，无 INTERNET 权限。
- app/src/main/assets/seed.sqlite：初始数据库，首次启动复制到私有数据库目录。
- data/：结构化源文件、数据库结构、许可；scripts/ingest.py 为公开资料采集脚本，scripts/make_seed.py 根据源文件生成 data/seed.sqlite。更新种子后复制到 app/src/main/assets/seed.sqlite；已有用户数据库更新需要专门迁移，不应直接覆盖。
- Android SDK 35，minSdk 26，targetSdk 34，Java 17（Android Studio/Gradle 8.9、AGP 8.7.3）。
- 没有广告 SDK、在线 AI API、联网同步服务或外部数据收集。

## 开发构建
使用 Android Studio 打开该目录，配置 JDK 17 和 Android SDK 35。命令行可使用 Gradle wrapper：Linux/macOS `./gradlew assembleDebug`；Windows `gradlew.bat assembleDebug`。调试 APK 输出 app/build/outputs/apk/debug/。已附 GitHub Actions 调试构建工作流（不含签名密钥）。已交付正式安装包以 Android SDK 官方 aapt2、D8、zipalign 和 apksigner 构建并签名。对应命令流程见 scripts/build-apk.sh。Gradle 配置已提供但当前云端实际执行的是 SDK 命令行构建，不宣称 Gradle 流程已实测。

正式升级必须保持包名及原签名，增加 versionCode；从单独交付的私人签名备份还原 keystore，设置环境变量 ZHIXI_KEYSTORE、ZHIXI_STOREPASS 后运行 `./gradlew assembleRelease`（或 scripts/build-apk.sh）。绝不要上传 keystore 或密码到公开 GitHub 仓库。

## 验证
Chrome/Android WebView 界面使用网页正式版 CSS，经过本次 Java 知识引擎 + SQLite 测试，包括初始数据、选择题判分、案例自评、全文阅读、笔记、导入、防重复和服务重启持久化。APK v2/v3 签名、文件对齐、Android manifest 已验证。tests/EngineSmoke.java 为 JVM 实测，tests/tablet_ui_smoke.py 在 1200×800 横屏及 800×1200 竖屏，以真实 Java 知识引擎桥接测试通过（判分、教材阅读、重新加载持久化、无横向溢出）；需要 Java、ECJ/JDK 及 SQLite JDBC、SLF4J API（可使用 Java Web v1.0 工程 lib），测试浏览器需安装 chromium/playwright。实际小米平板安装和原生 WebView 真机体验仍需首次设备验证。
