/**
 * 剪贴板管理器
 * 管理剪贴板同步
 */

import type { ClipboardContent, Device, Bubble } from '../types/index.js';
import { HTTPClient } from '../protocol/index.js';
import { v4 as uuidv4 } from 'uuid';

export class ClipboardManager {
  private content: ClipboardContent | null = null;
  private httpClient: HTTPClient;

  constructor() {
    this.httpClient = new HTTPClient();
  }

  /**
   * 设置剪贴板内容
   */
  setContent(content: ClipboardContent): void {
    this.content = content;
  }

  /**
   * 获取剪贴板内容
   */
  getContent(): ClipboardContent | null {
    return this.content;
  }

  /**
   * 同步剪贴板到设备
   */
  async syncToDevice(device: Device, myDeviceId: string, myDeviceName: string): Promise<boolean> {
    if (!this.content) {
      throw new Error('No clipboard content to sync');
    }

    // 构建消息
    let bubbleContent: string;

    if (this.content.type === 'text') {
      bubbleContent = JSON.stringify({
        type: 'clipboard',
        contentType: 'text',
        text: this.content.text,
        timestamp: this.content.timestamp,
      });
    } else if (this.content.type === 'image') {
      bubbleContent = JSON.stringify({
        type: 'clipboard',
        contentType: 'image',
        image: this.content.image,
        timestamp: this.content.timestamp,
      });
    } else {
      bubbleContent = JSON.stringify({
        type: 'clipboard',
        contentType: 'files',
        files: this.content.files,
        timestamp: this.content.timestamp,
      });
    }

    const bubble: Bubble = {
      id: uuidv4(),
      type: 'text',
      senderId: myDeviceId,
      senderName: myDeviceName,
      content: bubbleContent,
      timestamp: Date.now(),
      read: false,
    };

    return await this.httpClient.sendBubble(device, bubble);
  }

  /**
   * 从消息接收剪贴板内容
   */
  receiveFromMessage(content: string, sourceDeviceId: string): void {
    try {
      const data = JSON.parse(content);

      if (data.type !== 'clipboard') {
        return;
      }

      const clipboardContent: ClipboardContent = {
        type: data.contentType,
        text: data.text,
        image: data.image,
        files: data.files,
        timestamp: data.timestamp || Date.now(),
        sourceDeviceId,
      };

      this.content = clipboardContent;
    } catch (error) {
      console.error('Parse clipboard content error:', error);
    }
  }

  /**
   * 清除剪贴板
   */
  clear(): void {
    this.content = null;
  }
}
