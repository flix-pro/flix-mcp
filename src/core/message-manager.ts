/**
 * 消息管理器
 * 管理消息的接收、发送、存储
 */

import { v4 as uuidv4 } from 'uuid';
import type { Bubble, Device } from '../types/index.js';
import { HTTPClient } from '../protocol/index.js';

export class MessageManager {
  private messages: Map<string, Bubble> = new Map();
  private httpClient: HTTPClient;
  private maxMessages: number;

  constructor(maxMessages: number = 100) {
    this.httpClient = new HTTPClient();
    this.maxMessages = maxMessages;
  }

  /**
   * 接收消息
   */
  receiveMessage(bubble: Bubble): void {
    // 添加到消息池
    this.messages.set(bubble.id, bubble);

    // 检查消息数量限制
    if (this.messages.size > this.maxMessages) {
      // 删除最旧的消息
      const oldestKey = this.messages.keys().next().value;
      if (oldestKey) {
        this.messages.delete(oldestKey);
      }
    }
  }

  /**
   * 发送文本消息
   */
  async sendText(device: Device, text: string, senderId: string, senderName: string): Promise<boolean> {
    const bubble: Bubble = {
      id: uuidv4(),
      type: 'text',
      senderId,
      senderName,
      content: text,
      timestamp: Date.now(),
      read: false,
    };

    const success = await this.httpClient.sendBubble(device, bubble);

    if (success) {
      // 也保存到本地消息池
      this.messages.set(bubble.id, bubble);
    }

    return success;
  }

  /**
   * 发送 URL
   */
  async sendUrl(
    device: Device,
    url: string,
    title: string | undefined,
    description: string | undefined,
    senderId: string,
    senderName: string
  ): Promise<boolean> {
    const bubble: Bubble = {
      id: uuidv4(),
      type: 'url',
      senderId,
      senderName,
      content: JSON.stringify({ url, title, description }),
      timestamp: Date.now(),
      read: false,
    };

    const success = await this.httpClient.sendBubble(device, bubble);

    if (success) {
      this.messages.set(bubble.id, bubble);
    }

    return success;
  }

  /**
   * 获取消息
   */
  getMessage(messageId: string): Bubble | undefined {
    return this.messages.get(messageId);
  }

  /**
   * 获取所有消息
   */
  getAllMessages(): Bubble[] {
    return Array.from(this.messages.values()).sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * 获取未读消息
   */
  getUnreadMessages(): Bubble[] {
    return this.getAllMessages().filter((m) => !m.read);
  }

  /**
   * 获取与指定设备的消息
   */
  getMessagesWithDevice(deviceId: string): Bubble[] {
    return this.getAllMessages().filter((m) => m.senderId === deviceId);
  }

  /**
   * 标记消息为已读
   */
  markAsRead(messageId: string): void {
    const message = this.messages.get(messageId);
    if (message) {
      message.read = true;
      this.messages.set(messageId, message);
    }
  }

  /**
   * 标记所有消息为已读
   */
  markAllAsRead(): void {
    this.messages.forEach((message, id) => {
      message.read = true;
      this.messages.set(id, message);
    });
  }

  /**
   * 删除消息
   */
  deleteMessage(messageId: string): void {
    this.messages.delete(messageId);
  }

  /**
   * 清除所有消息
   */
  clearMessages(): void {
    this.messages.clear();
  }

  /**
   * 获取消息数量
   */
  getMessageCount(): number {
    return this.messages.size;
  }

  /**
   * 获取未读消息数量
   */
  getUnreadCount(): number {
    return this.getUnreadMessages().length;
  }
}
