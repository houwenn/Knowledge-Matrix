# 知习 / Knowledge Matrix · Android v1.2.0
适合小米平板 7 的离线个人知识掌握应用。Android 8.0 及以上；建议 Android System WebView 已更新。包名 com.houwenn.knowledgematrix（versionCode 120）。横竖屏响应式网页界面封装为独立 Activity，不依赖云端站点或电脑服务。

## v1.2 下载与更新

- [下载正式签名 APK v1.2.0](https://raw.githubusercontent.com/houwenn/Knowledge-Matrix/main/release/zhixi-v1.2.0.apk)。原包名原签名覆盖安装，保留学习记录和整卷草稿。
- 单行工具栏、默认专注、固定底部答案操作；案例答题框适应剩余高度。筛选和答题卡按需展开。
- 依据用户提供的第4版扫描教材，核对 16 章 74 节目录和印刷/PDF 页码，识别各节首页，独立撰写 74 节学习摘要。新增 51 节点、67 条先修依赖，103 节点均有关联教材小节；32 道原创教材自测，非真题。
- 新增教材章节索引、节内练习、答题后复习教材入口。迁移使用 TextbookV12.java（源数据为 data/textbook-*.tsv），保持既有 ID；扫描版原书及 OCR 文本**不进入公开仓库或安装包**。本版并非全书逐页校订。
- 初始数据共 103 节点、122 先修关系、124 资料、91 道练习；真实试题仍为 2 道公开原题摘录和 1 道回忆题摘录，完整历年卷 0 科次。

## v1.1 下载与更新

- [下载正式签名 APK v1.1.0](https://raw.githubusercontent.com/houwenn/Knowledge-Matrix/main/release/zhixi-v1.1.0.apk)；[保留 v1.0.0](https://raw.githubusercontent.com/houwenn/Knowledge-Matrix/main/release/zhixi-v1.0.0.apk)。
- 原签名覆盖安装，不卸载旧版；旧数据库自动增量迁移，保留学习记录。
- 专项练习：紧凑导航、专注模式、抽屉筛选和答题卡。
- 试卷中心：按年份/科目展示真实原题入库覆盖度，不再作为外部资源索引。支持整卷答题、草稿恢复、交卷判分、案例自评、个人原卷/回忆卷 JSON 导入。教材练习独立展示。
- 本版仍为 59 道初始练习，近七年完整原卷暂为 0 科次。数据补齐目标与教材书目见 [DATA-SOURCES.md](DATA-SOURCES.md)。

## 安装与学习
另行下载已签名的 APK，将其传至平板，使用文件管理器打开并安装。若系统要求，仅允许当前文件管理器安装未知来源应用。完成后可关闭该授权。在无网络时，可打开知识地图、阅读入库正文、练习、查看学习记录、保存笔记、导入有权使用的试题 JSON；点击原始资料链接会交由系统浏览器打开。学习记录存储在应用私有 SQLite 目录，退出、重启及相同签名的覆盖升级不会清空。卸载或清除数据会删除本地学习记录；目前不与云端同步。初始种子为 Web v1.0 数据；v1.2 启动后通过幂等迁移增加章节、知识节点与原创自测，统计见上文。指定教材只收录独立学习摘要与页码，不含全书正文。参见 data/OPEN-LICENSE.md。

## 架构与技术栈
- app/src/main/java/.../MainActivity.java：Android 原生宿主、WebView 安全资源拦截、文件选择器、系统浏览器跳转、Android SQLite 适配器。
- KnowledgeEngine.java：真正的 Java 后端逻辑；结构化查询、选择题判分、案例题自评、知识掌握度、备注、关键词关联、批量导入；增量创建 paper_sessions 和 paper_session_items，独立存储每次整卷作答。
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

- v1.1 新增 tests/PaperSessionSmoke.java：原题覆盖、75/5 题的原卷导入验证（临时合成测试夹具）、退出恢复、交卷判分、案例自评、旧库迁移和外键完整性。

- v1.2 新增 tests/TextbookMigrationSmoke.java，验证旧答题、笔记、整卷作答进度与原题 ID 保留、74 节关联、122 依赖及重复启动无新增重复项。
