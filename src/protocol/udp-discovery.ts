/**
 * UDP 设备发现服务
 * 基于 Flix 协议实现设备发现
 */

import dgram from 'dgram';
import os from 'os';
import { v4 as uuidv4 } from 'uuid';
import type { DiscoveryMessage, Device } from '../types/index.js';
import { HTTPClient } from './http-client.js';

export class UDPDiscovery {
  private socket: dgram.Socket | null = null;
  private deviceId: string;
  private deviceName: string;
  private deviceType: string;
  private os: string;
  private port: number;
  private multicastAddress: string;
  private multicastPort: number;
  private scanPorts: number[]; // 要扫描的 HTTP 端口列表
  private discoveredDevices: Map<string, Device> = new Map();
  private onDeviceDiscovered?: (device: Device) => void;
  private broadcastInterval: NodeJS.Timeout | null = null;
  private httpClient: HTTPClient;

  constructor(
    deviceId: string,
    deviceName: string,
    port: number,
    multicastAddress: string = '224.0.0.168',
    multicastPort: number = 8891,
    scanPorts: number[] = [8891]
  ) {
    this.deviceId = deviceId;
    this.deviceName = deviceName;
    this.deviceType = 'desktop';
    this.os = this.detectOS();
    this.port = port;
    this.multicastAddress = multicastAddress;
    this.multicastPort = multicastPort;
    this.scanPorts = scanPorts;
    this.httpClient = new HTTPClient();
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

    // 使用 Flix 的 Ping 消息格式
    const pingMsg = {
      deviceModal: {
        alias: this.deviceName,
        deviceModel: this.os,
        deviceType: this.deviceType,
        fingerprint: this.deviceId,
        port: this.port,
        version: 1,
      },
    };

    const buffer = Buffer.from(JSON.stringify(pingMsg));

    // 发送多次，确保被接收到
    [100, 500, 2000].forEach((delay, index) => {
      setTimeout(() => {
        if (this.socket) {
          this.socket.send(
            buffer,
            0,
            buffer.length,
            this.multicastPort,
            this.multicastAddress,
            (err) => {
              if (err) {
                console.error('[UDP Discovery] Broadcast error:', err);
              } else if (index === 0) {
                console.log('[UDP Discovery] Broadcast Ping sent');
              }
            }
          );
        }
      }, delay);
    });
  }

  /**
   * 处理接收到的消息
   */
  private async handleMessage(msg: Buffer, remoteAddress: string): Promise<void> {
    try {
      const rawMessage = JSON.parse(msg.toString());

      console.log('[UDP Discovery] Received message from', remoteAddress, ':', rawMessage);

      // 检查是否是 Flix 的 Ping 消息
      if (rawMessage.deviceModal) {
        await this.handlePingMessage(rawMessage, remoteAddress);
        return;
      }

      // 检查是否是 Flix 的 Pong 消息
      if (rawMessage.from && rawMessage.to) {
        await this.handlePongMessage(rawMessage, remoteAddress);
        return;
      }

      // 兼容旧的 DiscoveryMessage 格式
      const message: DiscoveryMessage = rawMessage;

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
   * 处理 Flix Ping 消息
   */
  private async handlePingMessage(pingMsg: any, remoteAddress: string): Promise<void> {
    const deviceModal = pingMsg.deviceModal;

    // 忽略自己的消息
    if (deviceModal.fingerprint === this.deviceId) {
      return;
    }

    console.log('[UDP Discovery] Received Ping from', deviceModal.alias);

    // 探测有效端口
    let devicePort = deviceModal.port || this.scanPorts[0] || 8765;
    
    // 如果消息中有端口，先尝试那个端口
    if (deviceModal.port) {
      const probedPort = await this.httpClient.probePorts(remoteAddress, [deviceModal.port]);
      if (probedPort) {
        devicePort = probedPort;
      } else {
        // 如果消息中的端口不通，尝试扫描其他端口
        const otherPorts = this.scanPorts.filter(p => p !== deviceModal.port);
        if (otherPorts.length > 0) {
          const probedOtherPort = await this.httpClient.probePorts(remoteAddress, otherPorts);
          if (probedOtherPort) {
            devicePort = probedOtherPort;
          }
        }
      }
    } else {
      // 消息中没有端口，扫描所有端口
      const probedPort = await this.httpClient.probePorts(remoteAddress, this.scanPorts);
      if (probedPort) {
        devicePort = probedPort;
      }
    }

    // 构建设备信息
    const device: Device = {
      id: deviceModal.fingerprint,
      name: deviceModal.alias,
      type: this.mapDeviceType(deviceModal.deviceType),
      os: this.mapDeviceModel(deviceModal.deviceModel),
      ip: remoteAddress,
      port: devicePort,
      lastSeen: Date.now(),
      paired: false,
      online: true,
    };

    // 更新或添加设备
    this.discoveredDevices.set(device.id, device);

    // 回调通知
    if (this.onDeviceDiscovered) {
      this.onDeviceDiscovered(device);
    }

    // 发送 Pong 响应
    this.sendPong(device);
  }

  /**
   * 处理 Flix Pong 消息
   */
  private async handlePongMessage(pongMsg: any, remoteAddress: string): Promise<void> {
    const fromDevice = pongMsg.from;
    const toDevice = pongMsg.to;

    // 检查是否是发给自己的
    if (toDevice.fingerprint !== this.deviceId) {
      return;
    }

    console.log('[UDP Discovery] Received Pong from', fromDevice.alias);

    // 探测有效端口
    let devicePort = fromDevice.port || this.scanPorts[0] || 8765;
    
    // 如果消息中有端口，先尝试那个端口
    if (fromDevice.port) {
      const probedPort = await this.httpClient.probePorts(remoteAddress, [fromDevice.port]);
      if (probedPort) {
        devicePort = probedPort;
      } else {
        // 如果消息中的端口不通，尝试扫描其他端口
        const otherPorts = this.scanPorts.filter(p => p !== fromDevice.port);
        if (otherPorts.length > 0) {
          const probedOtherPort = await this.httpClient.probePorts(remoteAddress, otherPorts);
          if (probedOtherPort) {
            devicePort = probedOtherPort;
          }
        }
      }
    } else {
      // 消息中没有端口，扫描所有端口
      const probedPort = await this.httpClient.probePorts(remoteAddress, this.scanPorts);
      if (probedPort) {
        devicePort = probedPort;
      }
    }

    // 构建设备信息
    const device: Device = {
      id: fromDevice.fingerprint,
      name: fromDevice.alias,
      type: this.mapDeviceType(fromDevice.deviceType),
      os: this.mapDeviceModel(fromDevice.deviceModel),
      ip: remoteAddress,
      port: devicePort,
      lastSeen: Date.now(),
      paired: false,
      online: true,
    };

    // 更新或添加设备
    this.discoveredDevices.set(device.id, device);

    // 回调通知
    if (this.onDeviceDiscovered) {
      this.onDeviceDiscovered(device);
    }
  }

  /**
   * 发送 Pong 响应
   */
  private sendPong(toDevice: Device): void {
    if (!this.socket) return;

    const pongMsg = {
      from: {
        alias: this.deviceName,
        deviceModel: this.os,
        deviceType: this.deviceType,
        fingerprint: this.deviceId,
        port: this.port,
        version: 1,
      },
      to: {
        alias: toDevice.name,
        deviceModel: toDevice.os,
        deviceType: toDevice.type,
        fingerprint: toDevice.id,
        port: toDevice.port,
        version: 1,
      },
    };

    const buffer = Buffer.from(JSON.stringify(pongMsg));

    this.socket.send(
      buffer,
      0,
      buffer.length,
      this.multicastPort,
      this.multicastAddress,
      (err) => {
        if (err) {
          console.error('[UDP Discovery] Send Pong error:', err);
        } else {
          console.log('[UDP Discovery] Sent Pong to', toDevice.name);
        }
      }
    );
  }

  /**
   * 映射设备类型
   */
  private mapDeviceType(type: string): 'mobile' | 'desktop' | 'web' | 'unknown' {
    const typeMap: Record<string, 'mobile' | 'desktop' | 'web' | 'unknown'> = {
      'desktop': 'desktop',
      'mobile': 'mobile',
      'pad': 'mobile',
      'tablet': 'mobile',
      'phone': 'mobile',
      'web': 'web',
      'headless': 'desktop',
      'server': 'desktop',
    };
    return typeMap[type?.toLowerCase()] || 'unknown';
  }

  /**
   * 映射设备型号到操作系统
   */
  private mapDeviceModel(model: string): 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'unknown' {
    if (!model) return 'unknown';
    
    const modelLower = model.toLowerCase();
    if (modelLower.includes('android')) return 'android';
    if (modelLower.includes('ios') || modelLower.includes('iphone') || modelLower.includes('ipad')) return 'ios';
    if (modelLower.includes('windows')) return 'windows';
    if (modelLower.includes('macos') || modelLower.includes('mac')) return 'macos';
    if (modelLower.includes('linux')) return 'linux';
    
    return 'unknown';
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
   * 端口扫描发现 - 类似 Flix 的 PortDiscoverImpl
   * 扫描本地子网所有 IP 的指定端口，通过 TCP ping_v2 发现设备
   */
  async portScan(): Promise<Device[]> {
    const localIPs = this.getLocalIPs();
    if (localIPs.length === 0) {
      console.log('[Port Scan] No local network interfaces found');
      return [];
    }

    const discovered: Device[] = [];

    for (const localIP of localIPs) {
      // 提取 C 类子网 (e.g., 192.168.1.x)
      const parts = localIP.split('.');
      if (parts.length !== 4) continue;
      const subnet = `${parts[0]}.${parts[1]}.${parts[2]}`;

      console.log(`[Port Scan] Scanning subnet ${subnet}.0/24...`);

      // 分批并发扫描，每批 50 个 IP (类似 flix 的 6 线程 x 50 并发)
      const batchSize = 50;
      for (let start = 1; start <= 254; start += batchSize) {
        const end = Math.min(start + batchSize - 1, 254);
        const promises: Promise<void>[] = [];

        for (let i = start; i <= end; i++) {
          const ip = `${subnet}.${i}`;
          if (ip === localIP) continue; // 跳过自己

          promises.push(
            (async () => {
              for (const port of this.scanPorts) {
                try {
                  const result = await this.httpClient.ping(
                    { id: '', name: '', type: 'unknown', os: 'unknown', ip, port, lastSeen: 0, paired: false, online: false },
                    this.deviceId,
                    this.deviceName
                  );
                  if (result) {
                    result.ip = ip;
                    this.discoveredDevices.set(result.id, result);
                    discovered.push(result);
                    if (this.onDeviceDiscovered) {
                      this.onDeviceDiscovered(result);
                    }
                    break; // 找到了就不继续扫其他端口
                  }
                } catch {
                  // 忽略
                }
              }
            })()
          );
        }

        await Promise.all(promises);
      }
    }

    console.log(`[Port Scan] Found ${discovered.length} devices`);
    return discovered;
  }

  /**
   * 获取本机局域网 IP 地址
   */
  private getLocalIPs(): string[] {
    const interfaces = os.networkInterfaces();
    const ips: string[] = [];
    for (const [, addrs] of Object.entries(interfaces)) {
      if (!addrs) continue;
      for (const addr of addrs) {
        if (addr.family === 'IPv4' && !addr.internal) {
          ips.push(addr.address);
        }
      }
    }
    return ips;
  }

  /**
   * 手动广播一次（用于主动发现）
   */
  broadcastOnce(): void {
    if (!this.socket) return;

    console.log('[UDP Discovery] Sending discovery Ping...');

    // 使用 Flix 的 Ping 消息格式
    const pingMsg = {
      deviceModal: {
        alias: this.deviceName,
        deviceModel: this.os,
        deviceType: this.deviceType,
        fingerprint: this.deviceId,
        port: this.port,
        version: 1,
      },
    };

    const buffer = Buffer.from(JSON.stringify(pingMsg));

    // 发送多次，确保被接收到
    [0, 100, 500, 2000].forEach((delay, index) => {
      setTimeout(() => {
        if (this.socket) {
          this.socket.send(
            buffer,
            0,
            buffer.length,
            this.multicastPort,
            this.multicastAddress,
            (err) => {
              if (err) {
                console.error('[UDP Discovery] Broadcast error:', err);
              } else {
                console.log(`[UDP Discovery] Discovery Ping sent (${index + 1}/4)`);
              }
            }
          );
        }
      }, delay);
    });
  }
}
