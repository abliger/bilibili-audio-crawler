#!/usr/bin/env node

/**
 * B站视频音频下载器 - 主程序入口
 * 
 * 功能：
 * 1. 从B站视频URL提取BV号
 * 2. 获取视频信息和播放地址
 * 3. 下载音频文件（m4s格式）
 * 4. 可选：转换为MP3格式
 * 
 * 使用方法：
 * - 开发模式: npm run dev -- <视频URL>
 * - 编译后: npm run build && npm start -- <视频URL>
 * - 直接运行: npx ts-node src/index.ts <视频URL>
 */

import * as path from 'path';
import { BilibiliClient } from './bilibili';
import { AudioDownloader } from './downloader';
import { DownloadResult } from './types';

/**
 * 程序配置
 */
interface AppConfig {
  /** 视频URL */
  videoUrl: string;
  /** 输出目录 */
  outputDir: string;
  /** 是否转换为MP3 */
  convertToMp3: boolean;
  /** 请求超时时间（毫秒） */
  timeout: number;
}

/**
 * 主程序类
 */
class BilibiliAudioDownloader {
  private bilibiliClient: BilibiliClient;
  private audioDownloader: AudioDownloader;

  constructor() {
    this.bilibiliClient = new BilibiliClient();
    this.audioDownloader = new AudioDownloader();
  }

  /**
   * 解析命令行参数
   * 
   * @returns 程序配置
   */
  public parseArgs(): AppConfig {
    const args = process.argv.slice(2);
    
    // 显示帮助信息
    if (args.includes('-h') || args.includes('--help')) {
      this.showHelp();
      process.exit(0);
    }

    // 查找视频URL（第一个非选项参数）
    const videoUrl = args.find(arg => !arg.startsWith('-'));
    
    if (!videoUrl) {
      console.error('错误: 请提供B站视频URL或BV号');
      this.showHelp();
      process.exit(1);
    }

    return {
      videoUrl,
      outputDir: this.getArgValue(args, '-o', '--output') || './downloads',
      convertToMp3: args.includes('--mp3'),
      timeout: parseInt(this.getArgValue(args, '-t', '--timeout') || '300000', 10),
    };
  }

  /**
   * 获取命令行参数值
   * 
   * @param args 参数数组
   * @param shortName 短选项名
   * @param longName 长选项名
   * @returns 参数值
   */
  private getArgValue(args: string[], shortName: string, longName: string): string | undefined {
    const shortIndex = args.indexOf(shortName);
    const longIndex = args.indexOf(longName);
    
    const index = shortIndex !== -1 ? shortIndex : longIndex;
    
    if (index !== -1 && index + 1 < args.length) {
      return args[index + 1];
    }
    
    return undefined;
  }

  /**
   * 显示帮助信息
   */
  private showHelp(): void {
    console.log(`
B站视频音频下载器

使用方法:
  npm run dev -- <视频URL> [选项]
  npm start -- <视频URL> [选项]

参数:
  <视频URL>              B站视频URL或BV号（必需）
                         例如: https://www.bilibili.com/video/BV1PK4y1b7dt/
                         或: BV1PK4y1b7dt

选项:
  -o, --output <目录>    指定输出目录（默认: ./downloads）
  --mp3                  下载后转换为MP3格式（需要ffmpeg）
  -t, --timeout <毫秒>   设置请求超时时间（默认: 300000）
  -h, --help             显示帮助信息

示例:
  npm run dev -- "https://www.bilibili.com/video/BV1PK4y1b7dt/"
  npm run dev -- BV1PK4y1b7dt --mp3
  npm run dev -- "https://www.bilibili.com/video/BV1PK4y1b7dt/" -o ./music --mp3
`);
  }

  /**
   * 运行下载程序
   * 
   * @param config 程序配置
   */
  public async run(config: AppConfig): Promise<void> {
    console.log('='.repeat(60));
    console.log('  B站视频音频下载器');
    console.log('='.repeat(60));
    console.log(`\n视频URL: ${config.videoUrl}`);
    console.log(`输出目录: ${path.resolve(config.outputDir)}`);
    console.log(`转换MP3: ${config.convertToMp3 ? '是' : '否'}`);
    console.log('');

    try {
      // 检查ffmpeg（如果需要转换MP3）
      if (config.convertToMp3) {
        const hasFfmpeg = await this.audioDownloader.checkFfmpeg();
        if (!hasFfmpeg) {
          console.warn('警告: 未检测到ffmpeg，MP3转换将被跳过');
          console.warn('如需转换MP3，请先安装ffmpeg: https://ffmpeg.org/download.html\n');
        }
      }

      // 获取视频完整信息
      const { videoInfo, audioStream, allAudioStreams } = 
        await this.bilibiliClient.getVideoFullInfo(config.videoUrl);

      // 显示所有可用音质
      console.log('\n可用音质:');
      allAudioStreams.forEach((stream, index) => {
        const quality = this.bilibiliClient.getAudioQualityDesc(stream.id);
        const marker = index === 0 ? ' (已选择)' : '';
        console.log(`  ${index + 1}. ${quality}${marker}`);
      });

      // 生成安全的文件名
      const safeFilename = this.audioDownloader.sanitizeFilename(videoInfo.title);
      
      // 下载音频
      const result: DownloadResult = await this.audioDownloader.downloadAudio(
        audioStream,
        {
          outputDir: config.outputDir,
          filename: safeFilename,
          convertToMp3: config.convertToMp3,
          showProgress: true,
          timeout: config.timeout,
        }
      );

      // 处理下载结果
      if (result.success) {
        console.log('\n' + '='.repeat(60));
        console.log('  下载成功！');
        console.log('='.repeat(60));
        console.log(`\n文件路径: ${result.filePath}`);
        console.log(`文件大小: ${this.formatFileSize(result.fileSize || 0)}`);
        console.log(`\n视频信息:`);
        console.log(`  标题: ${videoInfo.title}`);
        console.log(`  UP主: ${videoInfo.owner.name}`);
        console.log(`  BV号: ${videoInfo.bvid}`);
        console.log('');
      } else {
        console.error('\n' + '='.repeat(60));
        console.error('  下载失败！');
        console.error('='.repeat(60));
        console.error(`\n错误信息: ${result.error}`);
        process.exit(1);
      }
    } catch (error) {
      console.error('\n' + '='.repeat(60));
      console.error('  程序执行出错！');
      console.error('='.repeat(60));
      
      if (error instanceof Error) {
        console.error(`\n错误: ${error.message}`);
        
        // 提供更详细的错误提示
        if (error.message.includes('无法从URL中提取BV号')) {
          console.error('\n提示: 请确保提供的是有效的B站视频URL或BV号');
          console.error('  有效格式示例:');
          console.error('  - https://www.bilibili.com/video/BV1PK4y1b7dt/');
          console.error('  - BV1PK4y1b7dt');
        } else if (error.message.includes('没有可用的音频流')) {
          console.error('\n提示: 该视频可能没有音频或需要登录才能访问');
        } else if (error.message.includes('网络')) {
          console.error('\n提示: 请检查网络连接是否正常');
        }
      } else {
        console.error('\n发生未知错误');
      }
      
      process.exit(1);
    }
  }

  /**
   * 格式化文件大小
   * 
   * @param bytes 字节数
   * @returns 格式化后的字符串
   */
  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const k = 1024;
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${units[i]}`;
  }
}

/**
 * 程序入口
 */
async function main(): Promise<void> {
  const downloader = new BilibiliAudioDownloader();
  const config = downloader.parseArgs();
  await downloader.run(config);
}

// 运行主程序
main().catch((error) => {
  console.error('程序异常退出:', error);
  process.exit(1);
});

export { BilibiliAudioDownloader };
export default BilibiliAudioDownloader;
