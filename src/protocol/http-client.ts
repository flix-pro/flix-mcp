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
   * 发送设备握手
   */
  async ping(device: Device, myDeviceId: string, myDeviceName: string): Promise<boolean> {
    try {
      const url = `http://${device.ip}:${device.port}/ping_v2`;
      const response = await this.client.post(url, {
        deviceId: myDeviceId,
        deviceName: myDeviceName,
        timestamp: Date.now(),
      });

      return response.data.accepted === true;
    } catch (error) {
      console.error(`Ping device ${device.id} failed:`, error);
      return false;
    }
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
}
