/**
 * Flix 数据模型和类型定义
 * 基于 Flix 协议文档实现
 */

// ==================== 设备相关 ====================

/**
 * 设备信息
 */
export interface Device {
  /** 设备唯一标识（UUID） */
  id: string;
  /** 设备名称 */
  name: string;
  /** 设备类型 */
  type: 'mobile' | 'desktop' | 'web' | 'unknown';
  /** 操作系统 */
  os: 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'unknown';
  /** IP 地址 */
  ip: string;
  /** 端口号 */
  port: number;
  /** 设备型号 */
  model?: string;
  /** 系统版本 */
  osVersion?: string;
  /** 应用版本 */
  appVersion?: string;
  /** 最后发现时间 */
  lastSeen: number;
  /** 是否已配对 */
  paired: boolean;
  /** 是否在线 */
  online: boolean;
}

/**
 * 设备发现消息（UDP 组播）
 */
export interface DiscoveryMessage {
  /** 协议版本 */
  version: string;
  /** 设备 ID */
  deviceId: string;
  /** 设备名称 */
  deviceName: string;
  /** 设备类型 */
  deviceType: Device['type'];
  /** 操作系统 */
  os: Device['os'];
  /** 端口号 */
  port: number;
  /** 时间戳 */
  timestamp: number;
}

// ==================== 消息相关 ====================

/**
 * 气泡消息（Bubble）
 */
export interface Bubble {
  /** 消息 ID */
  id: string;
  /** 消息类型 */
  type: 'text' | 'file' | 'image' | 'url';
  /** 发送者设备 ID */
  senderId: string;
  /** 发送者名称 */
  senderName: string;
  /** 消息内容 */
  content: string;
  /** 文件信息（如果是文件类型） */
  fileInfo?: FileInfo;
  /** 时间戳 */
  timestamp: number;
  /** 是否已读 */
  read: boolean;
}

/**
 * 文件信息
 */
export interface FileInfo {
  /** 文件名 */
  name: string;
  /** 文件大小（字节） */
  size: number;
  /** MIME 类型 */
  mimeType: string;
  /** 文件哈希（用于断点续传） */
  hash?: string;
  /** 缩略图（base64，用于图片） */
  thumbnail?: string;
}

/**
 * 文本消息内容
 */
export interface TextContent {
  text: string;
}

/**
 * URL 消息内容
 */
export interface UrlContent {
  url: string;
  title?: string;
  description?: string;
  image?: string;
}

// ==================== 文件传输相关 ====================

/**
 * 传输意图（TransIntent）
 */
export interface TransIntent {
  /** 意图类型 */
  type: 'send' | 'receive';
  /** 文件信息 */
  fileInfo: FileInfo;
  /** 发送者设备 ID */
  senderId: string;
  /** 接收者设备 ID */
  receiverId: string;
  /** 时间戳 */
  timestamp: number;
}

/**
 * 文件传输状态
 */
export type TransferStatus = 
  | 'pending'      // 等待中
  | 'preparing'    // 准备中
  | 'transferring' // 传输中
  | 'paused'       // 已暂停
  | 'completed'    // 已完成
  | 'failed'       // 失败
  | 'cancelled';   // 已取消

/**
 * 文件传输任务
 */
export interface FileTransfer {
  /** 传输 ID */
  id: string;
  /** 传输意图 */
  intent: TransIntent;
  /** 传输状态 */
  status: TransferStatus;
  /** 已传输字节数 */
  transferredBytes: number;
  /** 总字节数 */
  totalBytes: number;
  /** 传输速度（字节/秒） */
  speed: number;
  /** 开始时间 */
  startTime?: number;
  /** 结束时间 */
  endTime?: number;
  /** 错误信息 */
  error?: string;
  /** 本地文件路径 */
  localPath?: string;
}

// ==================== 剪贴板相关 ====================

/**
 * 剪贴板内容
 */
export interface ClipboardContent {
  /** 内容类型 */
  type: 'text' | 'image' | 'files';
  /** 文本内容 */
  text?: string;
  /** 图片数据（base64） */
  image?: string;
  /** 文件路径列表 */
  files?: string[];
  /** 时间戳 */
  timestamp: number;
  /** 来源设备 ID */
  sourceDeviceId: string;
}

// ==================== 配置相关 ====================

/**
 * 服务器配置
 */
export interface ServerConfig {
  /** 服务端口 */
  port: number;
  /** 设备名称 */
  deviceName: string;
  /** 设备 ID */
  deviceId: string;
  /** 最大文件大小（字节） */
  maxFileSize: number;
  /** 是否自动接收文件 */
  autoReceive: boolean;
  /** 下载目录 */
  downloadDir: string;
  /** 是否需要配对 */
  requirePairing: boolean;
  /** UDP 组播地址 */
  multicastAddress: string;
  /** UDP 组播端口 */
  multicastPort: number;
  /** 扫描设备时要尝试的 HTTP 端口列表 */
  scanPorts?: number[];
}

// ==================== MCP 相关 ====================

/**
 * MCP Tool 调用参数
 */
export interface McpToolArgs {
  [key: string]: any;
}

/**
 * MCP Tool 调用结果
 */
export interface McpToolResult {
  content: Array<{
    type: 'text';
    text: string;
  }>;
  isError?: boolean;
}

// ==================== API 请求/响应 ====================

/**
 * /ping_v2 请求
 */
export interface PingRequest {
  /** 设备 ID */
  deviceId: string;
  /** 设备名称 */
  deviceName: string;
  /** 时间戳 */
  timestamp: number;
}

/**
 * /ping_v2 响应
 */
export interface PingResponse {
  /** 设备 ID */
  deviceId: string;
  /** 设备名称 */
  deviceName: string;
  /** 是否接受 */
  accepted: boolean;
  /** 时间戳 */
  timestamp: number;
}

/**
 * /bubble 请求
 */
export interface BubbleRequest {
  /** 气泡消息 */
  bubble: Bubble;
}

/**
 * /intent 请求
 */
export interface IntentRequest {
  /** 传输意图 */
  intent: TransIntent;
}

/**
 * /intent 响应
 */
export interface IntentResponse {
  /** 是否接受 */
  accepted: boolean;
  /** 传输 ID */
  transferId?: string;
  /** 消息 */
  message?: string;
}

/**
 * /file 请求参数
 */
export interface FileRequest {
  /** 传输 ID */
  transferId: string;
  /** 文件哈希 */
  fileHash: string;
  /** 起始字节（断点续传） */
  startByte?: number;
  /** 结束字节 */
  endByte?: number;
}
