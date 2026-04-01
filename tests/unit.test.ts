import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { DeviceManager } from '../src/core/device-manager.js';
import { MessageManager } from '../src/core/message-manager.js';
import { FileTransferManager } from '../src/core/file-transfer-manager.js';
import { ClipboardManager } from '../src/core/clipboard-manager.js';
import type { Device, Bubble, TransIntent, FileInfo } from '../src/types/index.js';
import { v4 as uuidv4 } from 'uuid';

describe('DeviceManager', () => {
  let deviceManager: DeviceManager;
  const myDeviceId = uuidv4();
  const myDeviceName = 'Test Device';

  beforeAll(() => {
    deviceManager = new DeviceManager(myDeviceId, myDeviceName);
  });

  it('should add a device', () => {
    const device: Device = {
      id: uuidv4(),
      name: 'Test Device 2',
      type: 'desktop',
      os: 'macos',
      ip: '192.168.1.100',
      port: 8765,
      lastSeen: Date.now(),
      paired: false,
      online: true,
    };

    deviceManager.addOrUpdateDevice(device);
    const devices = deviceManager.getAllDevices();

    expect(devices.length).toBe(1);
    expect(devices[0].name).toBe('Test Device 2');
  });

  it('should update an existing device', () => {
    const devices = deviceManager.getAllDevices();
    const deviceId = devices[0].id;

    const updatedDevice: Device = {
      id: deviceId,
      name: 'Updated Device',
      type: 'desktop',
      os: 'windows',
      ip: '192.168.1.101',
      port: 8766,
      lastSeen: Date.now(),
      paired: false,
      online: true,
    };

    deviceManager.addOrUpdateDevice(updatedDevice);
    const device = deviceManager.getDevice(deviceId);

    expect(device?.name).toBe('Updated Device');
    expect(device?.os).toBe('windows');
  });

  it('should block a device', () => {
    const devices = deviceManager.getAllDevices();
    const deviceId = devices[0].id;

    deviceManager.blockDevice(deviceId);

    expect(deviceManager.isBlocked(deviceId)).toBe(true);
  });

  it('should unblock a device', () => {
    const devices = deviceManager.getAllDevices();
    const deviceId = devices[0].id;

    deviceManager.unblockDevice(deviceId);

    expect(deviceManager.isBlocked(deviceId)).toBe(false);
  });

  it('should remove a device', () => {
    const devices = deviceManager.getAllDevices();
    const deviceId = devices[0].id;

    deviceManager.removeDevice(deviceId);
    const device = deviceManager.getDevice(deviceId);

    expect(device).toBeUndefined();
  });
});

describe('MessageManager', () => {
  let messageManager: MessageManager;

  beforeAll(() => {
    messageManager = new MessageManager();
  });

  it('should receive a message', () => {
    const bubble: Bubble = {
      id: uuidv4(),
      type: 'text',
      senderId: uuidv4(),
      senderName: 'Sender',
      content: 'Hello World',
      timestamp: Date.now(),
      read: false,
    };

    messageManager.receiveMessage(bubble);
    const messages = messageManager.getAllMessages();

    expect(messages.length).toBe(1);
    expect(messages[0].content).toBe('Hello World');
  });

  it('should mark a message as read', () => {
    const messages = messageManager.getAllMessages();
    const messageId = messages[0].id;

    messageManager.markAsRead(messageId);
    const message = messageManager.getMessage(messageId);

    expect(message?.read).toBe(true);
  });

  it('should get unread messages', () => {
    const unread = messageManager.getUnreadMessages();
    expect(unread.length).toBe(0);
  });

  it('should delete a message', () => {
    const messages = messageManager.getAllMessages();
    const messageId = messages[0].id;

    messageManager.deleteMessage(messageId);
    const message = messageManager.getMessage(messageId);

    expect(message).toBeUndefined();
  });
});

describe('FileTransferManager', () => {
  let fileTransferManager: FileTransferManager;

  beforeAll(async () => {
    fileTransferManager = new FileTransferManager('./test-downloads');
  });

  it('should receive a transfer intent', async () => {
    const fileInfo: FileInfo = {
      name: 'test.txt',
      size: 1024,
      mimeType: 'text/plain',
      hash: 'abc123',
    };

    const intent: TransIntent = {
      type: 'send',
      fileInfo,
      senderId: uuidv4(),
      receiverId: uuidv4(),
      timestamp: Date.now(),
    };

    const result = await fileTransferManager.receiveIntent(intent, true);

    expect(result.accepted).toBe(true);
    expect(result.transferId).toBeDefined();
  });

  it('should get transfer status', () => {
    const transfers = fileTransferManager.getAllTransfers();
    const transferId = transfers[0].id;

    const transfer = fileTransferManager.getTransfer(transferId);

    expect(transfer).toBeDefined();
    expect(transfer?.status).toBe('preparing');
  });

  it('should cancel a transfer', () => {
    const transfers = fileTransferManager.getAllTransfers();
    const transferId = transfers[0].id;

    fileTransferManager.cancelTransfer(transferId);
    const transfer = fileTransferManager.getTransfer(transferId);

    expect(transfer?.status).toBe('cancelled');
  });

  it('should clear completed transfers', () => {
    fileTransferManager.clearCompletedTransfers();
    const transfers = fileTransferManager.getAllTransfers();

    expect(transfers.length).toBe(0);
  });
});

describe('ClipboardManager', () => {
  let clipboardManager: ClipboardManager;

  beforeAll(() => {
    clipboardManager = new ClipboardManager();
  });

  it('should set clipboard content', () => {
    const content = {
      type: 'text' as const,
      text: 'Test clipboard content',
      timestamp: Date.now(),
      sourceDeviceId: uuidv4(),
    };

    clipboardManager.setContent(content);
    const retrieved = clipboardManager.getContent();

    expect(retrieved?.text).toBe('Test clipboard content');
  });

  it('should clear clipboard', () => {
    clipboardManager.clear();
    const content = clipboardManager.getContent();

    expect(content).toBeNull();
  });
});
