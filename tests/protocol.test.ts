import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { UDPDiscovery } from '../src/protocol/udp-discovery.js';
import { HTTPServer } from '../src/protocol/http-server.js';
import { HTTPClient } from '../src/protocol/http-client.js';
import type { ServerConfig, Device, Bubble } from '../src/types/index.js';
import { v4 as uuidv4 } from 'uuid';

describe('UDPDiscovery', () => {
  let discovery: UDPDiscovery;
  const config = {
    deviceId: uuidv4(),
    deviceName: 'Test Device',
    port: 8765,
  };

  beforeAll(async () => {
    discovery = new UDPDiscovery(config.deviceId, config.deviceName, config.port);
  });

  afterAll(() => {
    discovery.stop();
  });

  it('should start discovery service', async () => {
    await discovery.start();
    // 服务应该正常启动，无错误
    expect(true).toBe(true);
  });

  it('should broadcast once', () => {
    discovery.broadcastOnce();
    // 广播应该正常执行，无错误
    expect(true).toBe(true);
  });

  it('should get discovered devices', () => {
    const devices = discovery.getDiscoveredDevices();
    expect(Array.isArray(devices)).toBe(true);
  });

  it('should stop discovery service', () => {
    discovery.stop();
    // 服务应该正常停止，无错误
    expect(true).toBe(true);
  });
});

describe('HTTPServer', () => {
  let server: HTTPServer;
  const config: ServerConfig = {
    port: 18765, // 使用测试端口
    deviceName: 'Test Server',
    deviceId: uuidv4(),
    maxFileSize: 1024 * 1024,
    autoReceive: false,
    downloadDir: './test-downloads',
    requirePairing: false,
    multicastAddress: '224.0.0.1',
    multicastPort: 5008,
  };

  beforeAll(async () => {
    server = new HTTPServer(config);
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  it('should start HTTP server', async () => {
    // 服务器应该正常启动
    const response = await fetch(`http://localhost:${config.port}/health`);
    const data = await response.json();

    expect(data.status).toBe('ok');
    expect(data.deviceId).toBe(config.deviceId);
  });

  it('should handle ping request', async () => {
    const response = await fetch(`http://localhost:${config.port}/ping_v2`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: uuidv4(),
        deviceName: 'Client',
        timestamp: Date.now(),
      }),
    });

    const data = await response.json();
    expect(data.accepted).toBe(true);
  });

  it('should handle bubble request', async () => {
    const bubble: Bubble = {
      id: uuidv4(),
      type: 'text',
      senderId: uuidv4(),
      senderName: 'Sender',
      content: 'Test message',
      timestamp: Date.now(),
      read: false,
    };

    const response = await fetch(`http://localhost:${config.port}/bubble`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bubble }),
    });

    const data = await response.json();
    expect(data.success).toBe(true);
  });
});

describe('HTTPClient', () => {
  let client: HTTPClient;
  let server: HTTPServer;
  const config: ServerConfig = {
    port: 18766,
    deviceName: 'Test Server',
    deviceId: uuidv4(),
    maxFileSize: 1024 * 1024,
    autoReceive: false,
    downloadDir: './test-downloads',
    requirePairing: false,
    multicastAddress: '224.0.0.1',
    multicastPort: 5009,
  };

  beforeAll(async () => {
    client = new HTTPClient();
    server = new HTTPServer(config);
    await server.start();
  });

  afterAll(async () => {
    await server.stop();
  });

  it('should check if device is online', async () => {
    const device: Device = {
      id: config.deviceId,
      name: config.deviceName,
      type: 'desktop',
      os: 'macos',
      ip: 'localhost',
      port: config.port,
      lastSeen: Date.now(),
      paired: false,
      online: true,
    };

    const online = await client.checkOnline(device);
    expect(online).toBe(true);
  });

  it('should ping device', async () => {
    const device: Device = {
      id: config.deviceId,
      name: config.deviceName,
      type: 'desktop',
      os: 'macos',
      ip: 'localhost',
      port: config.port,
      lastSeen: Date.now(),
      paired: false,
      online: true,
    };

    const accepted = await client.ping(device, uuidv4(), 'Client');
    expect(accepted).toBe(true);
  });

  it('should send bubble', async () => {
    const device: Device = {
      id: config.deviceId,
      name: config.deviceName,
      type: 'desktop',
      os: 'macos',
      ip: 'localhost',
      port: config.port,
      lastSeen: Date.now(),
      paired: false,
      online: true,
    };

    const bubble: Bubble = {
      id: uuidv4(),
      type: 'text',
      senderId: uuidv4(),
      senderName: 'Client',
      content: 'Test from client',
      timestamp: Date.now(),
      read: false,
    };

    const success = await client.sendBubble(device, bubble);
    expect(success).toBe(true);
  });
});
