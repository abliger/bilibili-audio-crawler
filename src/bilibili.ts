/**
 * B站API封装模块
 * 提供视频信息获取、播放地址获取等功能
 */

import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import {
  BilibiliApiResponse,
  VideoInfo,
  PlayUrlInfo,
  AudioStream,
  AudioQuality,
  AudioQualityDesc,
} from './types';

/**
 * B站API客户端类
 * 封装了B站视频相关的API调用
 */
export class BilibiliClient {
  /** axios实例 */
  private client: AxiosInstance;
  
  /** 基础URL */
  private readonly baseURL = 'https://api.bilibili.com';
  
  /** 默认请求头 */
  private readonly defaultHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Referer': 'https://www.bilibili.com',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
    'Accept-Encoding': 'gzip, deflate, br',
    'Connection': 'keep-alive',
  };

  /**
   * 构造函数
   * @param timeout 请求超时时间（毫秒），默认30000
   */
  constructor(timeout: number = 30000) {
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout,
      headers: this.defaultHeaders,
    });

    // 添加响应拦截器，处理错误
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response) {
          // 服务器返回错误状态码
          console.error(`API请求失败: ${error.response.status} - ${error.response.statusText}`);
          if (error.response.data?.message) {
            console.error(`错误信息: ${error.response.data.message}`);
          }
        } else if (error.request) {
          // 请求已发送但没有收到响应
          console.error('API请求无响应，请检查网络连接');
        } else {
          // 请求配置出错
          console.error(`请求配置错误: ${error.message}`);
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * 从视频URL中提取BV号
   * 支持格式：
   * - https://www.bilibili.com/video/BV1PK4y1b7dt
   * - https://www.bilibili.com/video/BV1PK4y1b7dt/
   * - https://b23.tv/BV1PK4y1b7dt
   * - BV1PK4y1b7dt
   * 
   * @param url 视频URL或BV号
   * @returns BV号
   * @throws Error 如果无法提取BV号
   */
  public extractBvid(url: string): string {
    // 去除首尾空格
    const trimmedUrl = url.trim();
    
    // 如果直接是BV号格式（以BV开头，长度为12）
    if (/^BV[a-zA-Z0-9]{10}$/.test(trimmedUrl)) {
      return trimmedUrl;
    }

    // 从URL中提取BV号
    // 匹配 /BVxxxxxxxxxx 格式
    const bvidMatch = trimmedUrl.match(/\/BV([a-zA-Z0-9]{10})/);
    if (bvidMatch) {
      return `BV${bvidMatch[1]}`;
    }

    // 匹配 b23.tv 短链接中的BV号
    const shortMatch = trimmedUrl.match(/b23\.tv\/(BV[a-zA-Z0-9]{10})/);
    if (shortMatch) {
      return shortMatch[1];
    }

    throw new Error(`无法从URL中提取BV号: ${url}`);
  }

  /**
   * 获取视频详细信息
   * API: https://api.bilibili.com/x/web-interface/view?bvid={bvid}
   * 
   * @param bvid BV号
   * @returns 视频详细信息
   * @throws Error 如果API调用失败
   */
  public async getVideoInfo(bvid: string): Promise<VideoInfo> {
    try {
      const config: AxiosRequestConfig = {
        params: { bvid },
      };

      const response = await this.client.get<BilibiliApiResponse<VideoInfo>>(
        '/x/web-interface/view',
        config
      );

      const { data } = response;

      // 检查API返回状态
      if (data.code !== 0) {
        throw new Error(`获取视频信息失败: ${data.message} (code: ${data.code})`);
      }

      return data.data;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`获取视频信息失败: ${error.message}`);
      }
      throw new Error('获取视频信息时发生未知错误');
    }
  }

  /**
   * 获取视频播放地址
   * API: https://api.bilibili.com/x/player/playurl?bvid={bvid}&cid={cid}&qn=0&fnval=4048&fnver=0&fourk=1
   * 
   * @param bvid BV号
   * @param cid 视频分P ID
   * @returns 播放地址信息
   * @throws Error 如果API调用失败
   */
  public async getPlayUrl(bvid: string, cid: number): Promise<PlayUrlInfo> {
    try {
      const config: AxiosRequestConfig = {
        params: {
          bvid,
          cid,
          qn: 0,
          fnval: 4048,  // 支持DASH格式
          fnver: 0,
          fourk: 1,
        },
      };

      const response = await this.client.get<BilibiliApiResponse<PlayUrlInfo>>(
        '/x/player/playurl',
        config
      );

      const { data } = response;

      // 检查API返回状态
      if (data.code !== 0) {
        throw new Error(`获取播放地址失败: ${data.message} (code: ${data.code})`);
      }

      return data.data;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`获取播放地址失败: ${error.message}`);
      }
      throw new Error('获取播放地址时发生未知错误');
    }
  }

  /**
   * 获取最佳音质音频流
   * 根据音质ID选择最高音质的音频流
   * 
   * @param playUrlInfo 播放地址信息
   * @returns 最佳音质的音频流信息
   * @throws Error 如果没有可用的音频流
   */
  public getBestAudioStream(playUrlInfo: PlayUrlInfo): AudioStream {
    if (!playUrlInfo.dash || !playUrlInfo.dash.audio || playUrlInfo.dash.audio.length === 0) {
      throw new Error('该视频没有可用的音频流');
    }

    const audioStreams = playUrlInfo.dash.audio;

    // 按音质ID排序（ID越大，音质越好）
    const sortedStreams = [...audioStreams].sort((a, b) => b.id - a.id);

    // 返回音质最好的音频流
    const bestStream = sortedStreams[0];
    
    console.log(`找到 ${audioStreams.length} 个音频流，选择最佳音质: ${this.getAudioQualityDesc(bestStream.id)}`);
    
    return bestStream;
  }

  /**
   * 获取音频质量描述
   * 
   * @param qualityId 音质ID
   * @returns 音质描述
   */
  public getAudioQualityDesc(qualityId: number): string {
    return AudioQualityDesc[qualityId] || `未知音质(${qualityId})`;
  }

  /**
   * 获取所有可用的音频流
   * 
   * @param playUrlInfo 播放地址信息
   * @returns 所有可用的音频流数组
   */
  public getAllAudioStreams(playUrlInfo: PlayUrlInfo): AudioStream[] {
    if (!playUrlInfo.dash || !playUrlInfo.dash.audio) {
      return [];
    }

    // 按音质ID降序排列
    return [...playUrlInfo.dash.audio].sort((a, b) => b.id - a.id);
  }

  /**
   * 获取视频完整信息（包括播放地址）
   * 
   * @param url 视频URL或BV号
   * @returns 包含视频信息和音频流的对象
   */
  public async getVideoFullInfo(url: string): Promise<{
    videoInfo: VideoInfo;
    audioStream: AudioStream;
    allAudioStreams: AudioStream[];
  }> {
    // 提取BV号
    const bvid = this.extractBvid(url);
    console.log(`提取到BV号: ${bvid}`);

    // 获取视频信息
    console.log('正在获取视频信息...');
    const videoInfo = await this.getVideoInfo(bvid);
    console.log(`视频标题: ${videoInfo.title}`);
    console.log(`UP主: ${videoInfo.owner.name}`);
    console.log(`视频时长: ${this.formatDuration(videoInfo.duration)}`);

    // 获取cid（使用第一个分P的cid）
    const cid = videoInfo.cid || videoInfo.pages[0]?.cid;
    if (!cid) {
      throw new Error('无法获取视频cid');
    }
    console.log(`视频CID: ${cid}`);

    // 获取播放地址
    console.log('正在获取播放地址...');
    const playUrlInfo = await this.getPlayUrl(bvid, cid);

    // 获取最佳音质音频流
    const audioStream = this.getBestAudioStream(playUrlInfo);
    const allAudioStreams = this.getAllAudioStreams(playUrlInfo);

    return {
      videoInfo,
      audioStream,
      allAudioStreams,
    };
  }

  /**
   * 格式化时长
   * 
   * @param seconds 秒数
   * @returns 格式化后的时长字符串 (HH:MM:SS 或 MM:SS)
   */
  private formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }

  /**
   * 设置Cookie（用于需要登录的接口）
   * 
   * @param cookie Cookie字符串
   */
  public setCookie(cookie: string): void {
    this.client.defaults.headers['Cookie'] = cookie;
  }

  /**
   * 清除Cookie
   */
  public clearCookie(): void {
    delete this.client.defaults.headers['Cookie'];
  }
}

// 导出单例实例，方便直接使用
export const bilibiliClient = new BilibiliClient();

export default BilibiliClient;
