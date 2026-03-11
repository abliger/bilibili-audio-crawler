/**
 * 文件下载模块
 * 提供音频文件下载、进度显示、文件保存等功能
 */

import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import * as fs from 'fs-extra';
import * as path from 'path';
import { spawn } from 'child_process';
import { DownloadOptions, DownloadResult, AudioStream } from './types';

/**
 * 文件下载器类
 * 负责下载音频文件并保存到本地
 */
export class AudioDownloader {
  /** 默认请求头 */
  private readonly defaultHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': 'https://www.bilibili.com',
    'Accept': '*/*',
    'Accept-Encoding': 'identity',  // 不使用压缩，便于获取文件大小
    'Connection': 'keep-alive',
  };

  /** 默认配置 */
  private readonly defaultOptions: Required<DownloadOptions> = {
    outputDir: './downloads',
    showProgress: true,
    filename: '',
    convertToMp3: false,
    timeout: 300000,  // 5分钟超时
  };

  /**
   * 构造函数
   */
  constructor() {}

  /**
   * 下载音频文件
   * 
   * @param audioStream 音频流信息
   * @param options 下载选项
   * @returns 下载结果
   */
  public async downloadAudio(
    audioStream: AudioStream,
    options: Partial<DownloadOptions> = {}
  ): Promise<DownloadResult> {
    // 合并配置选项
    const config: Required<DownloadOptions> = {
      ...this.defaultOptions,
      ...options,
    };

    try {
      // 确保输出目录存在
      await fs.ensureDir(config.outputDir);

      // 生成文件名
      const filename = config.filename || `audio_${Date.now()}`;
      const m4sPath = path.join(config.outputDir, `${filename}.m4s`);

      console.log(`\n开始下载音频...`);
      console.log(`音质: ${audioStream.codecs}`);
      console.log(`输出路径: ${m4sPath}`);

      // 下载文件
      const downloadResult = await this.downloadFile(
        audioStream.baseUrl,
        m4sPath,
        config.showProgress,
        config.timeout
      );

      if (!downloadResult.success) {
        return downloadResult;
      }

      // 如果需要转换为MP3
      if (config.convertToMp3) {
        const mp3Path = path.join(config.outputDir, `${filename}.mp3`);
        const convertResult = await this.convertToMp3(m4sPath, mp3Path);
        
        if (convertResult) {
          // 删除原始m4s文件
          await fs.remove(m4sPath);
          return {
            success: true,
            filePath: mp3Path,
            fileSize: (await fs.stat(mp3Path)).size,
          };
        } else {
          console.warn('MP3转换失败，保留原始m4s文件');
          return {
            success: true,
            filePath: m4sPath,
            fileSize: downloadResult.fileSize,
          };
        }
      }

      return {
        success: true,
        filePath: m4sPath,
        fileSize: downloadResult.fileSize,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      return {
        success: false,
        error: `下载失败: ${errorMessage}`,
      };
    }
  }

  /**
   * 下载文件（支持进度显示）
   * 
   * @param url 文件URL
   * @param outputPath 输出路径
   * @param showProgress 是否显示进度
   * @param timeout 超时时间
   * @returns 下载结果
   */
  private async downloadFile(
    url: string,
    outputPath: string,
    showProgress: boolean = true,
    timeout: number = 300000
  ): Promise<DownloadResult> {
    try {
      const config: AxiosRequestConfig = {
        method: 'GET',
        url,
        headers: this.defaultHeaders,
        timeout,
        responseType: 'stream',
      };

      const response: AxiosResponse<NodeJS.ReadableStream> = await axios(config);

      // 获取文件大小
      const totalLength = parseInt(response.headers['content-length'] || '0', 10);
      
      if (showProgress && totalLength > 0) {
        console.log(`文件大小: ${this.formatFileSize(totalLength)}`);
      }

      // 创建写入流
      const writer = fs.createWriteStream(outputPath);

      // 设置进度追踪
      let downloadedLength = 0;
      let lastProgressUpdate = 0;
      const progressInterval = 1000; // 每秒更新一次进度

      return new Promise((resolve, reject) => {
        // 处理数据流
        response.data.on('data', (chunk: Buffer) => {
          downloadedLength += chunk.length;

          // 显示进度
          if (showProgress && totalLength > 0) {
            const now = Date.now();
            if (now - lastProgressUpdate >= progressInterval) {
              const progress = (downloadedLength / totalLength) * 100;
              const speed = downloadedLength / ((now - lastProgressUpdate) / 1000);
              process.stdout.write(
                `\r进度: ${progress.toFixed(1)}% | ` +
                `${this.formatFileSize(downloadedLength)} / ${this.formatFileSize(totalLength)} | ` +
                `速度: ${this.formatFileSize(speed)}/s`
              );
              lastProgressUpdate = now;
            }
          }
        });

        // 完成处理
        response.data.on('end', async () => {
          if (showProgress) {
            console.log('\n下载完成！');
          }
          
          // 等待写入完成
          writer.end();
          
          // 获取文件大小
          const stats = await fs.stat(outputPath);
          
          resolve({
            success: true,
            filePath: outputPath,
            fileSize: stats.size,
          });
        });

        // 错误处理
        response.data.on('error', (error: Error) => {
          writer.destroy();
          fs.remove(outputPath).catch(() => {});
          reject(error);
        });

        writer.on('error', (error) => {
          fs.remove(outputPath).catch(() => {});
          reject(error);
        });

        // 将数据流管道到文件
        response.data.pipe(writer);
      });
    } catch (error) {
      // 清理失败的文件
      await fs.remove(outputPath).catch(() => {});
      
      const errorMessage = error instanceof Error ? error.message : '未知错误';
      return {
        success: false,
        error: `文件下载失败: ${errorMessage}`,
      };
    }
  }

  /**
   * 使用ffmpeg将m4s转换为mp3
   * 
   * @param inputPath 输入文件路径（m4s格式）
   * @param outputPath 输出文件路径（mp3格式）
   * @returns 是否转换成功
   */
  public async convertToMp3(inputPath: string, outputPath: string): Promise<boolean> {
    return new Promise((resolve) => {
      // 检查ffmpeg是否可用
      const ffmpeg = spawn('ffmpeg', ['-version']);
      
      ffmpeg.on('error', () => {
        console.warn('未检测到ffmpeg，跳过MP3转换');
        console.warn('如需转换MP3，请先安装ffmpeg: https://ffmpeg.org/download.html');
        resolve(false);
      });

      ffmpeg.on('close', (code) => {
        if (code !== 0) {
          console.warn('ffmpeg检查失败，跳过MP3转换');
          resolve(false);
          return;
        }

        // ffmpeg可用，执行转换
        console.log('\n正在转换为MP3格式...');
        
        const convertProcess = spawn('ffmpeg', [
          '-i', inputPath,
          '-vn',  // 不处理视频
          '-ar', '44100',  // 音频采样率
          '-ac', '2',  // 声道数
          '-b:a', '192k',  // 比特率
          '-y',  // 覆盖输出文件
          outputPath,
        ]);

        let errorOutput = '';

        convertProcess.stderr.on('data', (data) => {
          errorOutput += data.toString();
        });

        convertProcess.on('close', (convertCode) => {
          if (convertCode === 0) {
            console.log('MP3转换完成！');
            resolve(true);
          } else {
            console.error(`MP3转换失败 (exit code: ${convertCode})`);
            if (errorOutput) {
              console.error('错误信息:', errorOutput.slice(0, 500));
            }
            resolve(false);
          }
        });

        convertProcess.on('error', (error) => {
          console.error('ffmpeg执行错误:', error.message);
          resolve(false);
        });
      });
    });
  }

  /**
   * 检查ffmpeg是否已安装
   * 
   * @returns 是否已安装
   */
  public async checkFfmpeg(): Promise<boolean> {
    return new Promise((resolve) => {
      const ffmpeg = spawn('ffmpeg', ['-version']);
      
      ffmpeg.on('error', () => {
        resolve(false);
      });

      ffmpeg.on('close', (code) => {
        resolve(code === 0);
      });
    });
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

  /**
   * 清理文件名（移除非法字符）
   * 
   * @param filename 原始文件名
   * @returns 清理后的文件名
   */
  public sanitizeFilename(filename: string): string {
    // 移除或替换Windows和Unix系统中的非法字符
    return filename
      .replace(/[<>:"/\\|?*]/g, '_')  // 替换非法字符
      .replace(/\s+/g, ' ')  // 合并多个空格
      .trim()  // 去除首尾空格
      .substring(0, 200);  // 限制长度
  }
}

// 导出单例实例
export const audioDownloader = new AudioDownloader();

export default AudioDownloader;
