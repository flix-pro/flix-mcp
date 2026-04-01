/**
 * 文件传输管理器
 * 管理文件传输、断点续传
 */

import { v4 as uuidv4 } from 'uuid';
import fs from 'fs-extra';
import path from 'path';
import crypto from 'crypto';
import type { FileTransfer, TransIntent, FileInfo, Device } from '../types/index.js';
import { HTTPClient } from '../protocol/index.js';

export interface TransferProgress {
  transferId: string;
  transferredBytes: number;
  totalBytes: number;
  speed: number;
  percentage: number;
}

export class FileTransferManager {
  private transfers: Map<string, FileTransfer> = new Map();
  private httpClient: HTTPClient;
  private downloadDir: string;
  private maxFileSize: number;
  private onProgress?: (progress: TransferProgress) => void;

  constructor(downloadDir: string, maxFileSize: number = 10 * 1024 * 1024 * 1024) {
    this.httpClient = new HTTPClient();
    this.downloadDir = downloadDir;
    this.maxFileSize = maxFileSize;
    this.ensureDownloadDir();
  }

  /**
   * 确保下载目录存在
   */
  private async ensureDownloadDir(): Promise<void> {
    try {
      await fs.ensureDir(this.downloadDir);
    } catch (error) {
      console.error('Create download directory error:', error);
    }
  }

  /**
   * 设置进度回调
   */
  setProgressCallback(callback: (progress: TransferProgress) => void): void {
    this.onProgress = callback;
  }

  /**
   * 计算文件哈希（用于断点续传）
   */
  private async calculateFileHash(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('md5');
      const stream = fs.createReadStream(filePath);

      stream.on('data', (data) => hash.update(data));
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  /**
   * 创建发送意图
   */
  async createSendIntent(
    device: Device,
    filePath: string,
    senderId: string,
    senderName: string
  ): Promise<FileTransfer> {
    // 检查文件是否存在
    const exists = await fs.pathExists(filePath);
    if (!exists) {
      throw new Error(`File not found: ${filePath}`);
    }

    // 获取文件信息
    const stats = await fs.stat(filePath);
    if (stats.size > this.maxFileSize) {
      throw new Error(`File too large: ${stats.size} > ${this.maxFileSize}`);
    }

    const fileName = path.basename(filePath);
    const hash = await this.calculateFileHash(filePath);
    const mimeType = this.getMimeType(fileName);

    const fileInfo: FileInfo = {
      name: fileName,
      size: stats.size,
      mimeType,
      hash,
    };

    const intent: TransIntent = {
      type: 'send',
      fileInfo,
      senderId,
      receiverId: device.id,
      timestamp: Date.now(),
    };

    const transfer: FileTransfer = {
      id: uuidv4(),
      intent,
      status: 'pending',
      transferredBytes: 0,
      totalBytes: stats.size,
      speed: 0,
      localPath: filePath,
    };

    this.transfers.set(transfer.id, transfer);
    return transfer;
  }

  /**
   * 发送文件
   */
  async sendFile(transferId: string, device: Device): Promise<boolean> {
    const transfer = this.transfers.get(transferId);
    if (!transfer) {
      throw new Error(`Transfer ${transferId} not found`);
    }

    if (!transfer.localPath) {
      throw new Error('Local file path not set');
    }

    try {
      // 发送传输意图
      const intentResult = await this.httpClient.sendIntent(device, transfer.intent);

      if (!intentResult.accepted) {
        transfer.status = 'failed';
        transfer.error = intentResult.message || 'Intent rejected';
        return false;
      }

      // 更新传输 ID（如果对方返回了新的 ID）
      if (intentResult.transferId) {
        this.transfers.delete(transferId);
        transfer.id = intentResult.transferId;
        this.transfers.set(transfer.id, transfer);
      }

      // 开始传输
      transfer.status = 'transferring';
      transfer.startTime = Date.now();

      // 读取文件
      const fileData = await fs.readFile(transfer.localPath);

      // 分块传输（支持大文件）
      const chunkSize = 1024 * 1024; // 1MB
      let offset = 0;

      while (offset < fileData.length) {
        // 检查状态
        const currentTransfer = this.transfers.get(transfer.id);
        if (!currentTransfer || currentTransfer.status === 'cancelled') {
          return false;
        }

        if (currentTransfer.status === 'paused') {
          // 等待恢复
          await new Promise((resolve) => setTimeout(resolve, 1000));
          continue;
        }

        const chunk = fileData.slice(offset, offset + chunkSize);
        const success = await this.httpClient.uploadFile(device, transfer.id, chunk, (progress) => {
          const totalProgress = ((offset + chunk.length * (progress / 100)) / fileData.length) * 100;
          this.updateProgress(transfer, offset + chunk.length, totalProgress);
        });

        if (!success) {
          transfer.status = 'failed';
          transfer.error = 'Upload failed';
          return false;
        }

        offset += chunkSize;
        transfer.transferredBytes = Math.min(offset, fileData.length);
      }

      transfer.status = 'completed';
      transfer.endTime = Date.now();
      return true;
    } catch (error) {
      transfer.status = 'failed';
      transfer.error = (error as Error).message;
      return false;
    }
  }

  /**
   * 接收文件意图
   */
  async receiveIntent(intent: TransIntent, autoAccept: boolean = false): Promise<{
    accepted: boolean;
    transferId?: string;
    message?: string;
  }> {
    // 检查文件大小
    if (intent.fileInfo.size > this.maxFileSize) {
      return { accepted: false, message: 'File too large' };
    }

    const transfer: FileTransfer = {
      id: uuidv4(),
      intent,
      status: autoAccept ? 'preparing' : 'pending',
      transferredBytes: 0,
      totalBytes: intent.fileInfo.size,
      speed: 0,
    };

    this.transfers.set(transfer.id, transfer);

    return {
      accepted: autoAccept,
      transferId: transfer.id,
      message: autoAccept ? 'Auto accepted' : 'Waiting for user confirmation',
    };
  }

  /**
   * 接收文件
   */
  async receiveFile(transferId: string, device: Device): Promise<string> {
    const transfer = this.transfers.get(transferId);
    if (!transfer) {
      throw new Error(`Transfer ${transferId} not found`);
    }

    try {
      transfer.status = 'transferring';
      transfer.startTime = Date.now();

      // 检查断点续传
      const filePath = path.join(this.downloadDir, transfer.intent.fileInfo.name);
      let startByte = 0;

      if (await fs.pathExists(filePath)) {
        const stats = await fs.stat(filePath);
        startByte = stats.size;
        transfer.transferredBytes = startByte;
      }

      // 下载文件
      const fileData = await this.httpClient.downloadFile(
        device,
        transferId,
        startByte,
        undefined,
        (progress) => {
          const totalProgress = ((startByte + (transfer.totalBytes - startByte) * (progress / 100)) / transfer.totalBytes) * 100;
          this.updateProgress(transfer, startByte + (transfer.totalBytes - startByte) * (progress / 100), totalProgress);
        }
      );

      // 写入文件（追加模式支持断点续传）
      if (startByte > 0) {
        await fs.appendFile(filePath, fileData);
      } else {
        await fs.writeFile(filePath, fileData);
      }

      // 验证文件哈希
      const hash = await this.calculateFileHash(filePath);
      if (transfer.intent.fileInfo.hash && hash !== transfer.intent.fileInfo.hash) {
        await fs.unlink(filePath);
        throw new Error('File hash mismatch');
      }

      transfer.status = 'completed';
      transfer.endTime = Date.now();
      transfer.localPath = filePath;

      return filePath;
    } catch (error) {
      transfer.status = 'failed';
      transfer.error = (error as Error).message;
      throw error;
    }
  }

  /**
   * 更新进度
   */
  private updateProgress(transfer: FileTransfer, transferredBytes: number, percentage: number): void {
    const now = Date.now();
    const elapsed = (now - (transfer.startTime || now)) / 1000;
    const speed = elapsed > 0 ? transferredBytes / elapsed : 0;

    transfer.transferredBytes = transferredBytes;
    transfer.speed = speed;

    if (this.onProgress) {
      this.onProgress({
        transferId: transfer.id,
        transferredBytes,
        totalBytes: transfer.totalBytes,
        speed,
        percentage,
      });
    }
  }

  /**
   * 暂停传输
   */
  pauseTransfer(transferId: string): void {
    const transfer = this.transfers.get(transferId);
    if (transfer && transfer.status === 'transferring') {
      transfer.status = 'paused';
    }
  }

  /**
   * 恢复传输
   */
  resumeTransfer(transferId: string): void {
    const transfer = this.transfers.get(transferId);
    if (transfer && transfer.status === 'paused') {
      transfer.status = 'transferring';
    }
  }

  /**
   * 取消传输
   */
  cancelTransfer(transferId: string): void {
    const transfer = this.transfers.get(transferId);
    if (transfer && (transfer.status === 'pending' || transfer.status === 'transferring' || transfer.status === 'paused')) {
      transfer.status = 'cancelled';
      transfer.endTime = Date.now();
    }
  }

  /**
   * 获取传输状态
   */
  getTransfer(transferId: string): FileTransfer | undefined {
    return this.transfers.get(transferId);
  }

  /**
   * 获取所有传输
   */
  getAllTransfers(): FileTransfer[] {
    return Array.from(this.transfers.values());
  }

  /**
   * 获取活动传输
   */
  getActiveTransfers(): FileTransfer[] {
    return this.getAllTransfers().filter(
      (t) => t.status === 'pending' || t.status === 'transferring' || t.status === 'paused'
    );
  }

  /**
   * 清除已完成的传输
   */
  clearCompletedTransfers(): void {
    this.transfers.forEach((transfer, id) => {
      if (transfer.status === 'completed' || transfer.status === 'cancelled') {
        this.transfers.delete(id);
      }
    });
  }

  /**
   * 获取 MIME 类型
   */
  private getMimeType(fileName: string): string {
    const ext = path.extname(fileName).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.txt': 'text/plain',
      '.pdf': 'application/pdf',
      '.doc': 'application/msword',
      '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.xls': 'application/vnd.ms-excel',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.ppt': 'application/vnd.ms-powerpoint',
      '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.mp4': 'video/mp4',
      '.mp3': 'audio/mpeg',
      '.zip': 'application/zip',
      '.rar': 'application/x-rar-compressed',
    };

    return mimeTypes[ext] || 'application/octet-stream';
  }
}
