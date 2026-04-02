/**
 * MCP 服务器
 * 实现标准 MCP 协议接口
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import type { Device, Bubble, TransIntent, ServerConfig } from '../types/index.js';
import { UDPDiscovery, HTTPServer } from '../protocol/index.js';
import { DeviceManager, MessageManager, FileTransferManager, ClipboardManager } from '../core/index.js';
import { FlixMCPTools } from './tools.js';

export class FlixMCPServer {
  private server: Server;
  private config: ServerConfig;
  private discovery: UDPDiscovery;
  private httpServer: HTTPServer;
  private deviceManager: DeviceManager;
  private messageManager: MessageManager;
  private fileTransferManager: FileTransferManager;
  private clipboardManager: ClipboardManager;
  private tools: FlixMCPTools;

  constructor(config: ServerConfig) {
    this.config = config;

    // 初始化 MCP Server
    this.server = new Server(
      {
        name: 'flix-mcp',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // 初始化各组件
    this.discovery = new UDPDiscovery(
      config.deviceId,
      config.deviceName,
      config.port,
      config.multicastAddress,
      config.multicastPort,
      config.scanPorts || [8891]
    );

    this.httpServer = new HTTPServer(config);

    this.deviceManager = new DeviceManager(config.deviceId, config.deviceName);
    this.messageManager = new MessageManager();
    this.fileTransferManager = new FileTransferManager(config.downloadDir, config.maxFileSize);
    this.clipboardManager = new ClipboardManager();

    this.tools = new FlixMCPTools(
      this.deviceManager,
      this.messageManager,
      this.fileTransferManager,
      this.clipboardManager,
      this.discovery,
      config.deviceId,
      config.deviceName
    );

    this.setupHandlers();
    this.setupHTTPHandlers();
  }

  /**
   * 设置 MCP 处理器
   */
  private setupHandlers(): void {
    // 列出工具
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      const tools = this.tools.getTools();

      return {
        tools: tools.map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema,
        })),
      };
    });

    // 调用工具
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      const tools = this.tools.getTools();
      const tool = tools.find((t) => t.name === name);

      if (!tool) {
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                success: false,
                error: `Unknown tool: ${name}`,
              }),
            },
          ],
          isError: true,
        };
      }

      const result = await tool.handler(args || {});
      // 确保返回符合 MCP 规范的格式
      return result as any;
    });
  }

  /**
   * 设置 HTTP 处理器
   */
  private setupHTTPHandlers(): void {
    this.httpServer.setHandlers({
      onPing: async (deviceId: string, deviceName: string) => {
        // 检查是否在黑名单
        if (this.deviceManager.isBlocked(deviceId)) {
          return false;
        }

        // 如果需要配对，检查是否已配对
        if (this.config.requirePairing && !this.deviceManager.isPaired(deviceId)) {
          return false;
        }

        return true;
      },

      onBubble: async (bubble: Bubble) => {
        // 检查是否在黑名单
        if (this.deviceManager.isBlocked(bubble.senderId)) {
          return;
        }

        // 检查是否是剪贴板内容
        try {
          const content = JSON.parse(bubble.content);
          if (content.type === 'clipboard') {
            this.clipboardManager.receiveFromMessage(bubble.content, bubble.senderId);
          }
        } catch {
          // 不是 JSON，普通消息
        }

        // 保存消息
        this.messageManager.receiveMessage(bubble);
      },

      onIntent: async (intent: TransIntent) => {
        // 检查是否在黑名单
        if (this.deviceManager.isBlocked(intent.senderId)) {
          return { accepted: false, message: 'Device is blocked' };
        }

        // 如果需要配对，检查是否已配对
        if (this.config.requirePairing && !this.deviceManager.isPaired(intent.senderId)) {
          return { accepted: false, message: 'Device not paired' };
        }

        // 接收意图
        const result = await this.fileTransferManager.receiveIntent(
          intent,
          this.config.autoReceive
        );

        return result;
      },

      onFileUpload: async (transferId: string, fileData: any) => {
        // 文件上传由 FileTransferManager 处理
        console.log(`File upload for transfer ${transferId}`);
      },

      onFileDownload: async (transferId: string, startByte?: number, endByte?: number) => {
        // 文件下载由 FileTransferManager 处理
        const transfer = this.fileTransferManager.getTransfer(transferId);
        if (!transfer || !transfer.localPath) {
          throw new Error('Transfer or file not found');
        }

        const fs = await import('fs-extra');
        const buffer = await fs.readFile(transfer.localPath);

        if (startByte !== undefined) {
          return buffer.slice(startByte, endByte);
        }

        return buffer;
      },
    });
  }

  /**
   * 启动服务器
   */
  async start(): Promise<void> {
    // 启动设备发现
    await this.discovery.start((device: Device) => {
      this.deviceManager.addOrUpdateDevice(device);
    });

    // 启动 HTTP 服务器
    await this.httpServer.start();

    // 连接 MCP 传输
    const transport = new StdioServerTransport();
    await this.server.connect(transport);

    console.log(`Flix MCP Server started`);
    console.log(`Device ID: ${this.config.deviceId}`);
    console.log(`Device Name: ${this.config.deviceName}`);
    console.log(`Port: ${this.config.port}`);
  }

  /**
   * 停止服务器
   */
  async stop(): Promise<void> {
    this.discovery.stop();
    await this.httpServer.stop();
    console.log('Flix MCP Server stopped');
  }
}
