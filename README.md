# B站视频音频下载器

一个基于TypeScript的B站视频音频下载爬虫程序，支持下载B站视频的最高音质音频。

## 功能特性

- ✅ 从B站视频URL自动提取BV号
- ✅ 获取视频详细信息和播放地址
- ✅ 下载最高音质的音频（支持192K、杜比全景声、Hi-Res无损）
- ✅ 实时显示下载进度
- ✅ 可选：使用ffmpeg转换为MP3格式
- ✅ 完整的TypeScript类型定义
- ✅ 清晰的错误处理和提示

## 技术栈

- **TypeScript** - 类型安全的JavaScript超集
- **Axios** - HTTP客户端
- **Node.js** - 运行环境
- **FFmpeg** (可选) - 音频格式转换

## 项目结构

```
bilibili-audio-crawler/
├── src/
│   ├── index.ts        # 主程序入口
│   ├── bilibili.ts     # B站API封装模块
│   ├── downloader.ts   # 文件下载模块
│   └── types.ts        # TypeScript类型定义
├── package.json        # 项目配置和依赖
├── tsconfig.json       # TypeScript配置
└── README.md           # 使用说明
```

## 快速开始

### 1. 安装依赖

```bash
cd bilibili-audio-crawler
npm install
```

### 2. 运行程序

#### 开发模式（推荐）

```bash
# 基本用法
npm run dev -- "https://www.bilibili.com/video/BV1PK4y1b7dt/"

# 使用BV号
npm run dev -- BV1PK4y1b7dt

# 转换为MP3格式（需要ffmpeg）
npm run dev -- "https://www.bilibili.com/video/BV1PK4y1b7dt/" --mp3

# 指定输出目录
npm run dev -- "https://www.bilibili.com/video/BV1PK4y1b7dt/" -o ./music

# 组合使用
npm run dev -- "https://www.bilibili.com/video/BV1PK4y1b7dt/" -o ./music --mp3
```

#### 编译后运行

```bash
# 编译TypeScript
npm run build

# 运行编译后的程序
npm start -- "https://www.bilibili.com/video/BV1PK4y1b7dt/"
```

### 3. 安装FFmpeg（可选）

如果需要将下载的音频转换为MP3格式，需要安装FFmpeg：

**macOS:**
```bash
brew install ffmpeg
```

**Windows:**
1. 下载FFmpeg: https://ffmpeg.org/download.html
2. 解压并添加到系统PATH

**Linux (Ubuntu/Debian):**
```bash
sudo apt-get update
sudo apt-get install ffmpeg
```

## 命令行参数

| 参数 | 说明 | 示例 |
|------|------|------|
| `<视频URL>` | B站视频URL或BV号（必需） | `BV1PK4y1b7dt` |
| `-o, --output <目录>` | 指定输出目录 | `-o ./downloads` |
| `--mp3` | 下载后转换为MP3格式 | `--mp3` |
| `-t, --timeout <毫秒>` | 设置请求超时时间 | `-t 300000` |
| `-h, --help` | 显示帮助信息 | `-h` |

## 支持的URL格式

程序支持以下格式的视频URL：

- `https://www.bilibili.com/video/BV1PK4y1b7dt`
- `https://www.bilibili.com/video/BV1PK4y1b7dt/`
- `https://b23.tv/BV1PK4y1b7dt`
- `BV1PK4y1b7dt` (直接输入BV号)

## API说明

### B站API调用流程

1. **获取视频信息**
   - API: `GET https://api.bilibili.com/x/web-interface/view?bvid={bvid}`
   - 返回: 视频标题、cid、UP主信息等

2. **获取播放地址**
   - API: `GET https://api.bilibili.com/x/player/playurl?bvid={bvid}&cid={cid}&fnval=4048`
   - 返回: DASH格式的音频/视频流地址

3. **下载音频**
   - 从DASH信息中提取音频URL
   - 使用HTTP Range请求下载文件

### HTTP Headers

所有API请求都需要设置以下Headers：

```
User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36
Referer: https://www.bilibili.com
```

## 音频质量

程序会自动选择最高音质的音频流：

| 音质ID | 描述 | 比特率 |
|--------|------|--------|
| 30251 | Hi-Res无损 | 最高 |
| 30250 | 杜比全景声 | 高 |
| 30280 | 高音质 | 192K |
| 30232 | 标准音质 | 132K |
| 30216 | 流畅音质 | 64K |

## 代码示例

### 作为模块使用

```typescript
import { BilibiliClient } from './bilibili';
import { AudioDownloader } from './downloader';

async function downloadAudio() {
  // 创建客户端
  const bilibiliClient = new BilibiliClient();
  const downloader = new AudioDownloader();

  // 获取视频信息
  const { videoInfo, audioStream } = await bilibiliClient.getVideoFullInfo(
    'https://www.bilibili.com/video/BV1PK4y1b7dt/'
  );

  console.log(`视频标题: ${videoInfo.title}`);
  console.log(`UP主: ${videoInfo.owner.name}`);

  // 下载音频
  const result = await downloader.downloadAudio(audioStream, {
    outputDir: './downloads',
    filename: videoInfo.title,
    convertToMp3: true,
  });

  if (result.success) {
    console.log(`下载成功: ${result.filePath}`);
  }
}

downloadAudio().catch(console.error);
```

## 常见问题

### Q: 下载失败，提示"无法从URL中提取BV号"

请确保提供的URL格式正确，支持以下格式：
- `https://www.bilibili.com/video/BV1PK4y1b7dt/`
- `BV1PK4y1b7dt`

### Q: 提示"该视频没有可用的音频流"

可能原因：
1. 该视频需要登录才能访问
2. 视频被删除或下架
3. 视频是纯视频（无音频轨道）

### Q: MP3转换失败

请确保已正确安装FFmpeg并添加到系统PATH：
```bash
ffmpeg -version
```

### Q: 下载速度慢

- 检查网络连接
- 尝试使用代理（设置环境变量`HTTP_PROXY`）
- 增加超时时间：`-t 600000`

## 注意事项

1. **仅供学习交流使用**，请勿用于商业用途
2. 请遵守B站的用户协议和相关法律法规
3. 下载的音频文件仅供个人使用，请勿传播
4. 频繁请求可能导致IP被暂时封禁，请合理使用

## 许可证

MIT License

## 更新日志

### v1.0.0
- 初始版本发布
- 支持B站视频音频下载
- 支持MP3格式转换
- 支持多种URL格式
- 完整的TypeScript类型定义
