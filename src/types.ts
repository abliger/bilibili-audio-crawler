/**
 * B站API类型定义文件
 * 定义了视频信息、播放地址等相关数据类型
 */

/**
 * B站API通用响应结构
 */
export interface BilibiliApiResponse<T> {
  code: number;
  message: string;
  ttl: number;
  data: T;
}

/**
 * 视频信息 - 所有者信息
 */
export interface VideoOwner {
  mid: number;
  name: string;
  face: string;
}

/**
 * 视频信息 - 统计信息
 */
export interface VideoStat {
  aid: number;
  view: number;
  danmaku: number;
  reply: number;
  favorite: number;
  coin: number;
  share: number;
  now_rank: number;
  his_rank: number;
  like: number;
  dislike: number;
}

/**
 * 视频信息 - 分P信息
 */
export interface VideoPage {
  cid: number;
  page: number;
  from: string;
  part: string;
  duration: number;
  vid: string;
  weblink: string;
  dimension: {
    width: number;
    height: number;
    rotate: number;
  };
}

/**
 * 视频信息 - 维度信息
 */
export interface VideoDimension {
  width: number;
  height: number;
  rotate: number;
}

/**
 * 视频详细信息（从view API获取）
 */
export interface VideoInfo {
  bvid: string;
  aid: number;
  videos: number;
  tid: number;
  tname: string;
  copyright: number;
  pic: string;
  title: string;
  pubdate: number;
  ctime: number;
  desc: string;
  desc_v2: Array<{
    raw_text: string;
    type: number;
    biz_id: number;
  }>;
  state: number;
  duration: number;
  mission_id?: number;
  rights: Record<string, number>;
  owner: VideoOwner;
  stat: VideoStat;
  argue_info: {
    argue_msg: string;
    argue_type: number;
    argue_link: string;
  };
  dynamic: string;
  cid: number;
  dimension: VideoDimension;
  premiere: null | unknown;
  teenage_mode: number;
  is_chargeable_season: boolean;
  is_story: boolean;
  is_upower_exclusive: boolean;
  is_upower_play: boolean;
  enable_vt: number;
  vt_display: string;
  no_cache: boolean;
  pages: VideoPage[];
  subtitle: {
    allow_submit: boolean;
    list: unknown[];
  };
  is_season_display: boolean;
  user_garb: {
    url_image_ani_cut: string;
  };
  honor_reply: {
    honor: Array<{
      aid: number;
      type: number;
      desc: string;
      weekly_recommend_num: number;
    }>;
  };
  like_icon: string;
  need_jump_bv: boolean;
  disable_show_up_info: boolean;
}

/**
 * 音频流信息
 */
export interface AudioStream {
  id: number;
  baseUrl: string;
  backupUrl: string[];
  bandwidth: number;
  mimeType: string;
  codecs: string;
  segment_base?: {
    initialization: string;
    index_range: string;
  };
  size?: number;
}

/**
 * 视频流信息
 */
export interface VideoStream {
  id: number;
  baseUrl: string;
  backupUrl: string[];
  bandwidth: number;
  mimeType: string;
  codecs: string;
  width?: number;
  height?: number;
  frameRate?: string;
  sar?: string;
  startWithSap?: number;
  segment_base?: {
    initialization: string;
    index_range: string;
  };
  size?: number;
}

/**
 * DASH播放信息
 */
export interface DashInfo {
  duration: number;
  minBufferTime: number;
  min_buffer_time: number;
  video: VideoStream[];
  audio: AudioStream[];
  dolby?: unknown;
  flac?: unknown;
}

/**
 * 播放地址信息（从playurl API获取）
 */
export interface PlayUrlInfo {
  from: string;
  result: string;
  message: string;
  quality: number;
  format: string;
  timelength: number;
  accept_format: string;
  accept_description: string[];
  accept_quality: number[];
  video_codecid: number;
  seek_param: string;
  seek_type: string;
  dash: DashInfo;
  support_formats: Array<{
    quality: number;
    format: string;
    description: string;
    display_desc: string;
    superscript: string;
    codecs: string[];
  }>;
  high_format: null | unknown;
  last_play_time: number;
  last_play_cid: number;
}

/**
 * 下载配置选项
 */
export interface DownloadOptions {
  /** 输出目录 */
  outputDir: string;
  /** 是否显示下载进度 */
  showProgress?: boolean;
  /** 文件名（不含扩展名） */
  filename?: string;
  /** 是否转换为MP3 */
  convertToMp3?: boolean;
  /** 请求超时时间（毫秒） */
  timeout?: number;
}

/**
 * 下载结果
 */
export interface DownloadResult {
  /** 是否成功 */
  success: boolean;
  /** 文件路径 */
  filePath?: string;
  /** 文件大小（字节） */
  fileSize?: number;
  /** 错误信息 */
  error?: string;
  /** 视频标题 */
  title?: string;
  /** BV号 */
  bvid?: string;
}

/**
 * HTTP请求配置
 */
export interface RequestConfig {
  headers?: Record<string, string>;
  timeout?: number;
  responseType?: 'arraybuffer' | 'json' | 'text';
}

/**
 * 音频质量选项
 */
export enum AudioQuality {
  /** 64K */
  LOW = 30216,
  /** 132K */
  MEDIUM = 30232,
  /** 192K（最高音质） */
  HIGH = 30280,
  /** 杜比全景声 */
  DOLBY = 30250,
  /** Hi-Res无损 */
  HI_RES = 30251,
}

/**
 * 音频质量描述
 */
export const AudioQualityDesc: Record<number, string> = {
  [AudioQuality.LOW]: '64K',
  [AudioQuality.MEDIUM]: '132K',
  [AudioQuality.HIGH]: '192K',
  [AudioQuality.DOLBY]: '杜比全景声',
  [AudioQuality.HI_RES]: 'Hi-Res无损',
};
