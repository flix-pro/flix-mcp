/**
 * HTTP 客户端
 * 用于与其他 Flix 设备通信
 */

import axios, { AxiosInstance } from 'axios';
import type { Device, Bubble, TransIntent } from '../types/index.js';

export class HTTPClient {
  private client: AxiosInstance;

  constructor(timeout: number = 30000) {
    this.client = axios.create({
      timeout,
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
    });
  }

  /**
   * 发送设备握手 (Flix Ping V2 协议)
   * 发送 Ping{deviceModal}，期望返回 DeviceModal
   */
  async ping(device: Device, myDeviceId: string, myDeviceName: string): Promise<Device | null> {
    try {
      const url = `http://${device.ip}:${device.port}/ping_v2`;
      const os = process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux';
      const response = await this.client.post(url, {
        deviceModal: {
          alias: myDeviceName,
          deviceModel: os,
          deviceType: 'desktop',
          fingerprint: myDeviceId,
          port: device.port,
          version: 1,
        },
      }, { timeout: 200 });

      // Flix 返回 DeviceModal JSON
      const dm = response.data;
      if (dm && dm.fingerprint) {
        return {
          id: dm.fingerprint,
          name: dm.alias || 'Unknown',
          type: this.mapDeviceType(dm.deviceType),
          os: this.mapDeviceModel(dm.deviceModel),
          ip: device.ip,
          port: dm.port || device.port,
          lastSeen: Date.now(),
          paired: false,
          online: true,
        };
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  private mapDeviceType(type: string): 'mobile' | 'desktop' | 'web' | 'unknown' {
    const map: Record<string, 'mobile' | 'desktop' | 'web' | 'unknown'> = {
      mobile: 'mobile', pad: 'mobile', desktop: 'desktop', web: 'web', headless: 'desktop', server: 'desktop',
    };
    return map[type?.toLowerCase()] || 'unknown';
  }

  private mapDeviceModel(model: string): 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'unknown' {
    if (!model) return 'unknown';
    const m = model.toLowerCase();
    if (m.includes('android')) return 'android';
    if (m.includes('ios') || m.includes('iphone') || m.includes('ipad')) return 'ios';
    if (m.includes('windows')) return 'windows';
    if (m.includes('macos') || m.includes('mac')) return 'macos';
    if (m.includes('linux')) return 'linux';
    return 'unknown';
  }

  /**
   * 发送气泡消息
   */
  async sendBubble(device: Device, bubble: Bubble): Promise<boolean> {
    try {
      const url = `http://${device.ip}:${device.port}/bubble`;
      const response = await this.client.post(url, { bubble });

      return response.data.success === true;
    } catch (error) {
      console.error(`Send bubble to device ${device.id} failed:`, error);
      return false;
    }
  }

  /**
   * 发送传输意图
   */
  async sendIntent(device: Device, intent: TransIntent): Promise<{
    accepted: boolean;
    transferId?: string;
    message?: string;
  }> {
    try {
      const url = `http://${device.ip}:${device.port}/intent`;
      const response = await this.client.post(url, { intent });

      return response.data;
    } catch (error) {
      console.error(`Send intent to device ${device.id} failed:`, error);
      return { accepted: false, message: (error as Error).message };
    }
  }

  /**
   * 上传文件
   */
  async uploadFile(
    device: Device,
    transferId: string,
    fileData: Buffer,
    onProgress?: (progress: number) => void
  ): Promise<boolean> {
    try {
      const url = `http://${device.ip}:${device.port}/file?transferId=${transferId}`;

      const response = await this.client.post(url, fileData, {
        headers: {
          'Content-Type': 'application/octet-stream',
        },
        onUploadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = (progressEvent.loaded / progressEvent.total) * 100;
            onProgress(progress);
          }
        },
      });

      return response.data.success === true;
    } catch (error) {
      console.error(`Upload file to device ${device.id} failed:`, error);
      return false;
    }
  }

  /**
   * 下载文件（支持断点续传）
   */
  async downloadFile(
    device: Device,
    transferId: string,
    startByte?: number,
    endByte?: number,
    onProgress?: (progress: number) => void
  ): Promise<Buffer> {
    try {
      let url = `http://${device.ip}:${device.port}/file?transferId=${transferId}`;

      if (startByte !== undefined) {
        url += `&startByte=${startByte}`;
      }
      if (endByte !== undefined) {
        url += `&endByte=${endByte}`;
      }

      const response = await this.client.get(url, {
        responseType: 'arraybuffer',
        onDownloadProgress: (progressEvent) => {
          if (onProgress && progressEvent.total) {
            const progress = (progressEvent.loaded / progressEvent.total) * 100;
            onProgress(progress);
          }
        },
      });

      return Buffer.from(response.data);
    } catch (error) {
      console.error(`Download file from device ${device.id} failed:`, error);
      throw error;
    }
  }

  /**
   * 检查设备是否在线
   */
  async checkOnline(device: Device): Promise<boolean> {
    try {
      const url = `http://${device.ip}:${device.port}/health`;
      const response = await this.client.get(url, { timeout: 5000 });
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  /**
   * 通过 TCP ping (ping_v2) 探测设备端口
   * 与 Flix 的 PingV2Processor.pingV2 行为一致，超时 200ms
   */
  async probePorts(ip: string, ports: number[], myDeviceId?: string, myDeviceName?: string): Promise<number | null> {
    const os = process.platform === 'darwin' ? 'macos' : process.platform === 'win32' ? 'windows' : 'linux';
    for (const port of ports) {
      try {
        const url = `http://${ip}:${port}/ping_v2`;
        const response = await this.client.post(url, {
          deviceModal: {
            alias: myDeviceName || 'Flix MCP',
            deviceModel: os,
            deviceType: 'desktop',
            fingerprint: myDeviceId || 'probe',
            port: port,
            version: 1,
          },
        }, { timeout: 200 });
        if (response.status === 200 && response.data?.fingerprint) {
          console.log(`[HTTP Client] Port ${port} is active for ${ip}`);
          return port;
        }
      } catch (error) {
        // 继续尝试下一个端口
      }
    }
    return null;
  }
}
