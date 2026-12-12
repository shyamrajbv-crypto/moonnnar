---
name: news-documentary-video
description: >-
  End-to-end production workflow for creating high-velocity, broadcast-grade
  news documentary code videos (A/B-roll + vintage newspaper cutouts + data
  charts + optional AI voiceover + commercial-friendly news music + mandatory
  audio/visual QA) from any breaking news topic. Use this skill whenever the
  user provides a news event or factual topic and asks to produce a
  news-documentary style code video.
---

# 新闻纪实风格代码视频生产指南（News Documentary Video）

本 Skill 能够根据任意新闻选题，端到端完成 **首次配音引导 → 新闻事实调研 → 倒叙分镜与素材采集 → 配乐/配音混音 → 1080p 高密度动效代码渲染 → 强制视听质检**，稳定产出广播级新闻纪实风格代码视频。

---

## 阶段零：新用户首次引导（配音 API Key 确认）

**在正式开始制作视频前，必须先向用户确认配音方案（尤其面向首次安装的新用户）**：

> 「在开始制作前，先确认一下配音方式：
> 1. **接入语音模型 API Key（带旁白版）**：如果你希望加入 AI 旁白解说（如豆包/火山引擎 TTS、阿里云百炼、Fish Audio、ElevenLabs、OpenAI TTS 等），请提供你的语音服务类型及 API Key（或指定本机已配置好的 TTS 脚本），我会生成带同步语音字幕与音乐自动闪避（Ducking）的完整旁白版；
> 2. **不连接 API Key（纯配乐无旁白版）**：如果你暂时不想配置语音 Key，直接告诉我「不用配音 / 跳过」，我会自动切换为**纯新闻配乐 + 高密度动效大字 + 节奏化转场音效**的无旁白纪实成片，零配置直接出片！」

- **若用户提供语音 Key / TTS 脚本**：执行阶段三完整流程（语音合成 → 无损 VAD 裁静音与逐句能量体检 → 侧链闪避混音 → 声画毫秒级同步 + 底部同步字幕条）。
- **若用户选择不连接语音 Key**：跳过语音合成与底部语音字幕条，将镜头时长按紧凑节奏编排（约 55–65 秒，每幕 3–6 秒零冷场），直接用专业新闻配乐（`NewsSting` + `The Complex`）叠加关键节点音效混音出片。

---

## 阶段一：新闻事实自动调研

收到新闻主题后，**并行执行 3–5 组网络搜索（建议中英文交叉核实）**，集齐以下 5 类事实要素：
1. **精确时间锚点**：事件爆发与转折的准确日期、时间（含时区）及持续天数。
2. **核心冲突与时间线**：导火索、关键人物、争议/调查焦点与局势反转点。
3. **真实量化数据**：逐日收盘价或核心指标曲线、关键涨跌幅、影响规模。
4. **多方人物态度**：至少 3–4 位重量级政商/行业人物的真实引语与明确立场（力挺、克制、质疑/反对）。
5. **纪实结语视角**：提炼 3 条结构性深层思考作为收尾。

---

## 阶段二：倒叙分镜设计与素材采集

### 1. 默认 6 幕倒叙结构（In Medias Res · 零冷场）
全片顶部常驻 **6 章节实时进度条**，按以下节奏推进：
1. **01 突发开场与高潮**：复古旧报纸打字机快讯 → 荧光笔划重点 → 标志性 B-roll 推镜 + 主角 A-roll 肖像与核心数字滚动
2. **02 极速倒带与事件起点**：VHS 倒带转场回到风暴起点 → 手撕旧报纸剪纸 #1
3. **03 导火索、争议与反转**：手撕旧报纸剪纸 #2 + 红线连线 + 荧光笔逐条划亮 + 红色印章砸落微震 → 剪纸 #3 反转节点
4. **04 数据 / 市场冲击波**：现场 B-roll 快切 → 发光红绿动态曲线（或代码科普动画）+ 连环数据勋章弹出
5. **05 关键人物众生相**：3–4 组踩点 A-roll 真实人物肖像快切 + 复古引语剪报 + 荧光笔高亮金句
6. **06 纪实结语**：暗调主空镜 + 3 条结构化结语卡片逐条滑入 + 干脆收尾

### 2. 视觉素材采集
- **A-roll 真实人物肖像**：运行 [fetch_wikimedia_portraits.py](./scripts/fetch_wikimedia_portraits.py) 从维基百科 REST API 下载公开肖像。
- **B-roll 纪实空镜**：使用图像生成工具生成 2–3 张 16:9 35mm 纪录片质感空镜（如高潮现场、调查软木板报纸剪纸平拍、交易大厅/研究场景），**提示词必须明确禁止画面内出现任何可读文字（NO readable text or letters）**。

---

## 阶段三：声音工程（配乐 + 可选配音 + 音效）

### 1. 专业新闻配乐（禁止纯代码慢合成乐）
- 运行 [fetch_commercial_bgm.py](./scripts/fetch_commercial_bgm.py) 下载 **Incompetech（Kevin MacLeod，CC BY 4.0）** 专业原声：`NewsSting.mp3`（0–4.5s 开场突发强音）+ `The_Complex.mp3`（从第 52 秒高能节奏段切入），或 `News_Theme.mp3`。曲目详情见 [style-and-cover-spec.md](./references/style-and-cover-spec.md)。

### 2. 旁白精剪与混音（仅当用户在阶段零启用配音时执行）
- **铁律**：绝不可直接按字级时间戳 `±0.05s` 硬切句间静音（极易切掉低置信度字头/字尾导致漏字发虚）。
- 必须使用 [vad_voice_mix.py](./scripts/vad_voice_mix.py) 执行：
  1. 基于真实音频波形 RMS 能量（`-47 dB` 阈值 + 90ms 前保护 / 140ms 后保护）裁静音；
  2. 输出**全片逐句 RMS / Peak 能量体检表**；
  3. 保持原声不变调轻度提速（`atempo=1.16`）+ `2.8kHz +2.5dB` 人声清晰度激励 + `loudnorm I=-14 LUFS`；
  4. 以 `sidechaincompress (ratio=5.0)` 压低背景音乐，让人声清晰舒适；
  5. 输出毫秒级 `voice_timeline.json`，供视频渲染引擎 100% 声画同步。

### 3. 节点转场音效
- 在开场重音、倒带、剪纸弹出、关键转折提示、红章砸落、数据拐点拉升、大佬切镜处叠加清晰短促的转场音效。

---

## 阶段四：代码渲染引擎（1080p · 30fps）

- 推荐使用 **Python Pillow + NumPy + FFmpeg `rawvideo rgb24` 管道**直接渲染（跨平台稳定、零浏览器挂起风险），且 FFmpeg `stderr` 重定向到日志文件防止管道死锁。
- 严格遵循 [style-and-cover-spec.md](./references/style-and-cover-spec.md) 中的色彩、字体、局部 `textbbox` 贴纸高光与独立 `alpha_composite` 半透明混合规范。

---

## 阶段五：强制质量检测门禁（交付前必过）

交付任何成片前，必须逐项通过 [qa-checklist.md](./references/qa-checklist.md)：
1. **音频体检**（如有旁白）：逐句检查 RMS 能量均在 `-26 dB ~ -18 dB` 之间，无漏字截断，人声显著高于配乐且听感舒适。
2. **视觉抽帧质检**：用 `ffmpeg` 至少抽取 5 个关键时间点截图（开场报纸、所有贴纸高光、数据图表、大佬 A-roll、结语）并肉眼核对：
   - 零中文缺字方框（Tofu）；
   - 所有贴纸荧光笔高光 100% 落在文字正中且随贴纸同步旋转；
   - 标注框、字幕条、底部电讯条彼此零遮挡。
