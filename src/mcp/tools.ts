/**
 * MCP Tools 实现
 * 为 AI 模型提供标准化的 Flix 操作接口
 */

import type {
  McpToolArgs,
  McpToolResult,
  Device,
  FileTransfer,
} from '../types/index.js';
import type {
  DeviceManager,
  MessageManager,
  FileTransferManager,
  ClipboardManager,
} from '../core/index.js';
import type { UDPDiscovery } from '../protocol/index.js';

export class FlixMCPTools {
  private deviceManager: DeviceManager;
  private messageManager: MessageManager;
  private fileTransferManager: FileTransferManager;
  private clipboardManager: ClipboardManager;
  private discovery: UDPDiscovery;
  private myDeviceId: string;
  private myDeviceName: string;

  constructor(
    deviceManager: DeviceManager,
    messageManager: MessageManager,
    fileTransferManager: FileTransferManager,
    clipboardManager: ClipboardManager,
    discovery: UDPDiscovery,
    myDeviceId: string,
    myDeviceName: string
  ) {
    this.deviceManager = deviceManager;
    this.messageManager = messageManager;
    this.fileTransferManager = fileTransferManager;
    this.clipboardManager = clipboardManager;
    this.discovery = discovery;
    this.myDeviceId = myDeviceId;
    this.myDeviceName = myDeviceName;
  }

  /**
   * 工具注册表
   */
  getTools() {
    return [
      // 设备管理工具
      {
        name: 'flix_discover_devices',
        description: 'Discover Flix devices in the local network',
        inputSchema: {
          type: 'object',
          properties: {
            timeout: {
              type: 'number',
              description: 'Discovery timeout in seconds (default: 10)',
            },
          },
        },
        handler: this.discoverDevices.bind(this),
      },
      {
        name: 'flix_get_device',
        description: 'Get detailed information about a specific device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Device ID to get information for',
            },
          },
          required: ['deviceId'],
        },
        handler: this.getDevice.bind(this),
      },
      {
        name: 'flix_pair_device',
        description: 'Pair with a Flix device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Device ID to pair with',
            },
          },
          required: ['deviceId'],
        },
        handler: this.pairDevice.bind(this),
      },
      {
        name: 'flix_unpair_device',
        description: 'Unpair from a Flix device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Device ID to unpair from',
            },
          },
          required: ['deviceId'],
        },
        handler: this.unpairDevice.bind(this),
      },
      {
        name: 'flix_block_device',
        description: 'Block a Flix device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Device ID to block',
            },
          },
          required: ['deviceId'],
        },
        handler: this.blockDevice.bind(this),
      },
      {
        name: 'flix_unblock_device',
        description: 'Unblock a Flix device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Device ID to unblock',
            },
          },
          required: ['deviceId'],
        },
        handler: this.unblockDevice.bind(this),
      },

      // 消息传输工具
      {
        name: 'flix_send_text',
        description: 'Send a text message to a Flix device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Target device ID',
            },
            text: {
              type: 'string',
              description: 'Text message to send',
            },
          },
          required: ['deviceId', 'text'],
        },
        handler: this.sendText.bind(this),
      },
      {
        name: 'flix_get_messages',
        description: 'Get message history',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Filter messages by device ID (optional)',
            },
            unreadOnly: {
              type: 'boolean',
              description: 'Only return unread messages (default: false)',
            },
          },
        },
        handler: this.getMessages.bind(this),
      },

      // 文件传输工具
      {
        name: 'flix_send_file',
        description: 'Send a file to a Flix device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Target device ID',
            },
            filePath: {
              type: 'string',
              description: 'Local file path to send',
            },
          },
          required: ['deviceId', 'filePath'],
        },
        handler: this.sendFile.bind(this),
      },
      {
        name: 'flix_receive_file',
        description: 'Accept and receive a file transfer',
        inputSchema: {
          type: 'object',
          properties: {
            transferId: {
              type: 'string',
              description: 'Transfer ID to receive',
            },
          },
          required: ['transferId'],
        },
        handler: this.receiveFile.bind(this),
      },
      {
        name: 'flix_get_transfer_status',
        description: 'Get file transfer status',
        inputSchema: {
          type: 'object',
          properties: {
            transferId: {
              type: 'string',
              description: 'Transfer ID to check',
            },
          },
          required: ['transferId'],
        },
        handler: this.getTransferStatus.bind(this),
      },
      {
        name: 'flix_cancel_transfer',
        description: 'Cancel an ongoing file transfer',
        inputSchema: {
          type: 'object',
          properties: {
            transferId: {
              type: 'string',
              description: 'Transfer ID to cancel',
            },
          },
          required: ['transferId'],
        },
        handler: this.cancelTransfer.bind(this),
      },
      {
        name: 'flix_pause_transfer',
        description: 'Pause an ongoing file transfer',
        inputSchema: {
          type: 'object',
          properties: {
            transferId: {
              type: 'string',
              description: 'Transfer ID to pause',
            },
          },
          required: ['transferId'],
        },
        handler: this.pauseTransfer.bind(this),
      },
      {
        name: 'flix_resume_transfer',
        description: 'Resume a paused file transfer',
        inputSchema: {
          type: 'object',
          properties: {
            transferId: {
              type: 'string',
              description: 'Transfer ID to resume',
            },
          },
          required: ['transferId'],
        },
        handler: this.resumeTransfer.bind(this),
      },

      // 剪贴板同步工具
      {
        name: 'flix_sync_clipboard',
        description: 'Sync clipboard content to a Flix device',
        inputSchema: {
          type: 'object',
          properties: {
            deviceId: {
              type: 'string',
              description: 'Target device ID',
            },
          },
          required: ['deviceId'],
        },
        handler: this.syncClipboard.bind(this),
      },
      {
        name: 'flix_get_clipboard',
        description: 'Get current clipboard content',
        inputSchema: {
          type: 'object',
          properties: {},
        },
        handler: this.getClipboard.bind(this),
      },
    ];
  }

  // ==================== 设备管理工具实现 ====================

  private async discoverDevices(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const timeout = (args.timeout as number) || 10;

      // 同时进行组播发现和端口扫描（类似 Flix 的双重发现机制）
      this.discovery.broadcastOnce();

      // 并行：等待组播响应 + 端口扫描
      await Promise.all([
        new Promise((resolve) => setTimeout(resolve, timeout * 1000)),
        this.discovery.portScan().catch((err: Error) => {
          console.error('[Discover] Port scan error:', err);
        }),
      ]);

      const devices = this.deviceManager.getOnlineDevices();

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: true,
                count: devices.length,
                devices: devices.map((d) => ({
                  id: d.id,
                  name: d.name,
                  type: d.type,
                  os: d.os,
                  ip: d.ip,
                  port: d.port,
                  paired: d.paired,
                  online: d.online,
                })),
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async getDevice(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;
      const device = this.deviceManager.getDevice(deviceId);

      if (!device) {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: false,
                error: 'Device not found',
              }),
            },
          ],
          isError: true,
        };
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: true,
                device: {
                  id: device.id,
                  name: device.name,
                  type: device.type,
                  os: device.os,
                  ip: device.ip,
                  port: device.port,
                  model: device.model,
                  osVersion: device.osVersion,
                  appVersion: device.appVersion,
                  paired: device.paired,
                  online: device.online,
                  lastSeen: device.lastSeen,
                },
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async pairDevice(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;
      const success = await this.deviceManager.pairDevice(deviceId);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success,
              deviceId,
              message: success ? 'Device paired successfully' : 'Pairing failed',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async unpairDevice(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;
      this.deviceManager.unpairDevice(deviceId);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              deviceId,
              message: 'Device unpaired successfully',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async blockDevice(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;
      this.deviceManager.blockDevice(deviceId);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              deviceId,
              message: 'Device blocked successfully',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async unblockDevice(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;
      this.deviceManager.unblockDevice(deviceId);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              deviceId,
              message: 'Device unblocked successfully',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  // ==================== 消息传输工具实现 ====================

  private async sendText(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;
      const text = args.text as string;

      const device = this.deviceManager.getDevice(deviceId);
      if (!device) {
        throw new Error('Device not found');
      }

      const success = await this.messageManager.sendText(
        device,
        text,
        this.myDeviceId,
        this.myDeviceName
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success,
              deviceId,
              message: success ? 'Text sent successfully' : 'Failed to send text',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async getMessages(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string | undefined;
      const unreadOnly = (args.unreadOnly as boolean) || false;

      let messages;
      if (deviceId) {
        messages = this.messageManager.getMessagesWithDevice(deviceId);
      } else if (unreadOnly) {
        messages = this.messageManager.getUnreadMessages();
      } else {
        messages = this.messageManager.getAllMessages();
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: true,
                count: messages.length,
                messages: messages.map((m) => ({
                  id: m.id,
                  type: m.type,
                  senderId: m.senderId,
                  senderName: m.senderName,
                  content: m.content.substring(0, 200), // 限制长度
                  timestamp: m.timestamp,
                  read: m.read,
                })),
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  // ==================== 文件传输工具实现 ====================

  private async sendFile(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;
      const filePath = args.filePath as string;

      const device = this.deviceManager.getDevice(deviceId);
      if (!device) {
        throw new Error('Device not found');
      }

      // 创建传输意图
      const transfer = await this.fileTransferManager.createSendIntent(
        device,
        filePath,
        this.myDeviceId,
        this.myDeviceName
      );

      // 异步发送文件（不等待完成）
      this.fileTransferManager.sendFile(transfer.id, device).catch((err) => {
        console.error('File transfer error:', err);
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              transferId: transfer.id,
              fileName: transfer.intent.fileInfo.name,
              fileSize: transfer.intent.fileInfo.size,
              message: 'File transfer started',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async receiveFile(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const transferId = args.transferId as string;

      const transfer = this.fileTransferManager.getTransfer(transferId);
      if (!transfer) {
        throw new Error('Transfer not found');
      }

      const device = this.deviceManager.getDevice(transfer.intent.senderId);
      if (!device) {
        throw new Error('Source device not found');
      }

      const filePath = await this.fileTransferManager.receiveFile(transferId, device);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              transferId,
              filePath,
              message: 'File received successfully',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async getTransferStatus(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const transferId = args.transferId as string;
      const transfer = this.fileTransferManager.getTransfer(transferId);

      if (!transfer) {
        throw new Error('Transfer not found');
      }

      const percentage =
        transfer.totalBytes > 0
          ? ((transfer.transferredBytes / transfer.totalBytes) * 100).toFixed(2)
          : '0.00';

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: true,
                transfer: {
                  id: transfer.id,
                  status: transfer.status,
                  fileName: transfer.intent.fileInfo.name,
                  fileSize: transfer.intent.fileInfo.size,
                  transferredBytes: transfer.transferredBytes,
                  percentage: `${percentage}%`,
                  speed: `${(transfer.speed / 1024 / 1024).toFixed(2)} MB/s`,
                  error: transfer.error,
                },
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async cancelTransfer(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const transferId = args.transferId as string;
      this.fileTransferManager.cancelTransfer(transferId);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              transferId,
              message: 'Transfer cancelled',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async pauseTransfer(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const transferId = args.transferId as string;
      this.fileTransferManager.pauseTransfer(transferId);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              transferId,
              message: 'Transfer paused',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async resumeTransfer(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const transferId = args.transferId as string;
      this.fileTransferManager.resumeTransfer(transferId);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: true,
              transferId,
              message: 'Transfer resumed',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  // ==================== 剪贴板同步工具实现 ====================

  private async syncClipboard(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const deviceId = args.deviceId as string;

      const device = this.deviceManager.getDevice(deviceId);
      if (!device) {
        throw new Error('Device not found');
      }

      const success = await this.clipboardManager.syncToDevice(
        device,
        this.myDeviceId,
        this.myDeviceName
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success,
              deviceId,
              message: success ? 'Clipboard synced successfully' : 'Failed to sync clipboard',
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }

  private async getClipboard(args: McpToolArgs): Promise<McpToolResult> {
    try {
      const content = this.clipboardManager.getContent();

      if (!content) {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                success: true,
                content: null,
                message: 'Clipboard is empty',
              }),
            },
          ],
        };
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: true,
                content: {
                  type: content.type,
                  text: content.text,
                  // 不返回大量图片数据
                  hasImage: !!content.image,
                  files: content.files,
                  timestamp: content.timestamp,
                  sourceDeviceId: content.sourceDeviceId,
                },
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              success: false,
              error: (error as Error).message,
            }),
          },
        ],
        isError: true,
      };
    }
  }
}
