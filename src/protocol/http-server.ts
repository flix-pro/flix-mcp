/**
 * HTTP API 服务器
 * 实现 Flix 协议的 HTTP 接口
 */

import express, { Request, Response, NextFunction } from 'express';
import type { ServerConfig, Bubble, TransIntent } from '../types/index.js';

export interface HttpServerHandlers {
  onPing: (deviceId: string, deviceName: string) => Promise<boolean>;
  onBubble: (bubble: Bubble) => Promise<void>;
  onIntent: (intent: TransIntent) => Promise<{ accepted: boolean; transferId?: string; message?: string }>;
  onFileUpload: (transferId: string, file: any) => Promise<void>;
  onFileDownload: (transferId: string, startByte?: number, endByte?: number) => Promise<Buffer>;
}

export class HTTPServer {
  private app: express.Application;
  private server: any = null;
  private port: number;
  private deviceId: string;
  private deviceName: string;
  private handlers?: HttpServerHandlers;

  constructor(config: ServerConfig) {
    this.app = express();
    this.port = config.port;
    this.deviceId = config.deviceId;
    this.deviceName = config.deviceName;
    this.setupMiddleware();
    this.setupRoutes();
  }

  /**
   * 设置中间件
   */
  private setupMiddleware(): void {
    // JSON 解析
    this.app.use(express.json({ limit: '10mb' }));

    // 文件上传解析
    this.app.use(express.raw({ type: 'application/octet-stream', limit: '10gb' }));

    // CORS
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      
      if (req.method === 'OPTIONS') {
        res.sendStatus(200);
      } else {
        next();
      }
    });

    // 日志
    this.app.use((req: Request, res: Response, next: NextFunction) => {
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
      next();
    });
  }

  /**
   * 设置路由
   */
  private setupRoutes(): void {
    // 健康检查
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({ status: 'ok', deviceId: this.deviceId, deviceName: this.deviceName });
    });

    // 设备握手
    this.app.post('/ping_v2', async (req: Request, res: Response) => {
      try {
        const { deviceId, deviceName, timestamp } = req.body;

        if (this.handlers?.onPing) {
          const accepted = await this.handlers.onPing(deviceId, deviceName);
          res.json({
            deviceId: this.deviceId,
            deviceName: this.deviceName,
            accepted,
            timestamp: Date.now(),
          });
        } else {
          res.json({
            deviceId: this.deviceId,
            deviceName: this.deviceName,
            accepted: true,
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        res.status(500).json({ error: (error as Error).message });
      }
    });

    // 接收消息
    this.app.post('/bubble', async (req: Request, res: Response) => {
      try {
        // 支持两种格式：{ bubble: {...} } 和直接发送 bubble 内容
        const bubble = req.body.bubble || req.body;

        if (this.handlers?.onBubble) {
          await this.handlers.onBubble(bubble);
        }

        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: (error as Error).message });
      }
    });

    // 传输意图
    this.app.post('/intent', async (req: Request, res: Response) => {
      try {
        // 支持两种格式：{ intent: {...} } 和直接发送 intent 内容
        let intent = req.body.intent || req.body;

        // 兼容扁平化的格式（fileName, fileSize 等）
        if (!intent.fileInfo && intent.fileName) {
          intent = {
            type: 'send',
            fileInfo: {
              name: intent.fileName,
              size: intent.fileSize || 0,
              mimeType: intent.mimeType || 'application/octet-stream',
              hash: intent.fileHash,
            },
            senderId: intent.senderId || 'unknown',
            receiverId: intent.receiverId || this.deviceId,
            timestamp: Date.now(),
          };
        }

        if (this.handlers?.onIntent) {
          const result = await this.handlers.onIntent(intent);
          res.json(result);
        } else {
          res.json({ accepted: false, message: 'No handler configured' });
        }
      } catch (error) {
        res.status(500).json({ error: (error as Error).message });
      }
    });

    // 文件上传
    this.app.post('/file', async (req: Request, res: Response) => {
      try {
        const transferId = req.query.transferId as string;
        const fileData = req.body;

        if (this.handlers?.onFileUpload) {
          await this.handlers.onFileUpload(transferId, fileData);
        }

        res.json({ success: true });
      } catch (error) {
        res.status(500).json({ error: (error as Error).message });
      }
    });

    // 文件下载
    this.app.get('/file', async (req: Request, res: Response) => {
      try {
        const { transferId, startByte, endByte } = req.query;

        if (this.handlers?.onFileDownload) {
          const fileBuffer = await this.handlers.onFileDownload(
            transferId as string,
            startByte ? parseInt(startByte as string) : undefined,
            endByte ? parseInt(endByte as string) : undefined
          );

          res.header('Content-Type', 'application/octet-stream');
          res.send(fileBuffer);
        } else {
          res.status(404).json({ error: 'File not found' });
        }
      } catch (error) {
        res.status(500).json({ error: (error as Error).message });
      }
    });

    // 错误处理
    this.app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
      console.error('HTTP server error:', err);
      res.status(500).json({ error: err.message });
    });
  }

  /**
   * 设置处理器
   */
  setHandlers(handlers: HttpServerHandlers): void {
    this.handlers = handlers;
  }

  /**
   * 启动服务器
   */
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server = this.app.listen(this.port, () => {
        console.log(`HTTP server listening on port ${this.port}`);
        resolve();
      });

      this.server.on('error', reject);
    });
  }

  /**
   * 停止服务器
   */
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          console.log('HTTP server stopped');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * 获取 Express 应用实例（用于测试）
   */
  getApp(): express.Application {
    return this.app;
  }
}
