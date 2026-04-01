/**
 * UDP 设备发现服务
 * 基于 Flix 协议实现设备发现
 */

import dgram from 'dgram';
import { v4 as uuidv4 } from 'uuid';
import type { DiscoveryMessage, Device } from '../types/index.js';

export class UDPDiscovery {
  private socket: dgram.Socket | null = null;
  private deviceId: string;
  private deviceName: string;
  private deviceType: string;
  private os: string;
  private port: number;
  private multicastAddress: string;
  private multicastPort: number;
  private discoveredDevices: Map<string, Device> = new Map();
  private onDeviceDiscovered?: (device: Device) => void;
  private broadcastInterval: NodeJS.Timeout | null = null;

  constructor(
    deviceId: string,
    deviceName: string,
    port: number,
    multicastAddress: string = '224.0.0.1',
    multicastPort: number = 5007
  ) {
    this.deviceId = deviceId;
    this.deviceName = deviceName;
    this.deviceType = 'desktop';
    this.os = this.detectOS();
    this.port = port;
    this.multicastAddress = multicastAddress;
    this.multicastPort = multicastPort;
  }

  /**
   * 检测操作系统
   */
  private detectOS(): string {
    const platform = process.platform;
    if (platform === 'win32') return 'windows';
    if (platform === 'darwin') return 'macos';
    if (platform === 'linux') return 'linux';
    return 'unknown';
  }

  /**
   * 启动发现服务
   */
  async start(onDeviceDiscovered?: (device: Device) => void): Promise<void> {
    this.onDeviceDiscovered = onDeviceDiscovered;

    return new Promise((resolve, reject) => {
      try {
        // 创建 UDP socket
        this.socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

        // 监听消息
        this.socket.on('message', (msg, rinfo) => {
          this.handleMessage(msg, rinfo.address);
        });

        // 监听错误
        this.socket.on('error', (err) => {
          console.error('UDP discovery error:', err);
        });

        // 绑定端口
        this.socket.bind(this.multicastPort, () => {
          if (this.socket) {
            // 加入组播组
            this.socket.setBroadcast(true);
            this.socket.addMembership(this.multicastAddress);
            
            // 开始定期广播
            this.startBroadcast();
            
            resolve();
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 停止发现服务
   */
  stop(): void {
    if (this.broadcastInterval) {
      clearInterval(this.broadcastInterval);
      this.broadcastInterval = null;
    }

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }

  /**
   * 开始广播
   */
  private startBroadcast(): void {
    // 立即广播一次
    this.broadcast();

    // 定期广播（每 5 秒）
    this.broadcastInterval = setInterval(() => {
      this.broadcast();
    }, 5000);
  }

  /**
   * 广播设备信息
   */
  private broadcast(): void {
    if (!this.socket) return;

    const message: DiscoveryMessage = {
      version: '1.0.0',
      deviceId: this.deviceId,
      deviceName: this.deviceName,
      deviceType: this.deviceType as any,
      os: this.os as any,
      port: this.port,
      timestamp: Date.now(),
    };

    const buffer = Buffer.from(JSON.stringify(message));

    this.socket.send(
      buffer,
      0,
      buffer.length,
      this.multicastPort,
      this.multicastAddress,
      (err) => {
        if (err) {
          console.error('Broadcast error:', err);
        }
      }
    );
  }

  /**
   * 处理接收到的消息
   */
  private handleMessage(msg: Buffer, remoteAddress: string): void {
    try {
      const message: DiscoveryMessage = JSON.parse(msg.toString());

      // 忽略自己的消息
      if (message.deviceId === this.deviceId) {
        return;
      }

      // 构建设备信息
      const device: Device = {
        id: message.deviceId,
        name: message.deviceName,
        type: message.deviceType,
        os: message.os,
        ip: remoteAddress,
        port: message.port,
        lastSeen: Date.now(),
        paired: false, // 需要通过配对确认
        online: true,
      };

      // 更新或添加设备
      this.discoveredDevices.set(device.id, device);

      // 回调通知
      if (this.onDeviceDiscovered) {
        this.onDeviceDiscovered(device);
      }
    } catch (error) {
      console.error('Parse discovery message error:', error);
    }
  }

  /**
   * 获取已发现的设备列表
   */
  getDiscoveredDevices(): Device[] {
    const now = Date.now();
    const devices: Device[] = [];

    // 过滤超时设备（30 秒未响应）
    this.discoveredDevices.forEach((device) => {
      if (now - device.lastSeen < 30000) {
        devices.push(device);
      } else {
        // 标记为离线
        device.online = false;
        devices.push(device);
      }
    });

    return devices;
  }

  /**
   * 清除设备列表
   */
  clearDevices(): void {
    this.discoveredDevices.clear();
  }

  /**
   * 手动广播一次
   */
  broadcastOnce(): void {
    this.broadcast();
  }
}
