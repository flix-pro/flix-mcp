/**
 * Flix MCP Server 主入口
 */

import { v4 as uuidv4 } from 'uuid';
import fs from 'fs-extra';
import path from 'path';
import { FlixMCPServer } from './mcp/index.js';
import type { ServerConfig } from './types/index.js';

// MCP 使用 stdin/stdout 通信 JSON-RPC，所有日志必须走 stderr
const origLog = console.log;
const origInfo = console.info;
console.log = (...args: any[]) => console.error(...args);
console.info = (...args: any[]) => console.error(...args);

async function main() {
  // 加载配置
  const config = await loadConfig();

  // 创建并启动服务器
  const server = new FlixMCPServer(config);

  // 处理退出信号
  process.on('SIGINT', async () => {
    console.log('\nShutting down...');
    await server.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\nShutting down...');
    await server.stop();
    process.exit(0);
  });

  // 启动服务器
  await server.start();
}

async function loadConfig(): Promise<ServerConfig> {
  // 默认配置
  const defaultConfig: ServerConfig = {
    port: 8891,
    deviceName: 'Flix MCP Server',
    deviceId: uuidv4(),
    maxFileSize: 10 * 1024 * 1024 * 1024, // 10GB
    autoReceive: false,
    downloadDir: './downloads',
    requirePairing: false,
    multicastAddress: '224.0.0.168',
    multicastPort: 8891,
    scanPorts: [8891], // Flix 默认端口
  };

  // 尝试加载 .env 文件
  const envPath = path.join(process.cwd(), '.env');
  if (await fs.pathExists(envPath)) {
    const envContent = await fs.readFile(envPath, 'utf-8');
    const lines = envContent.split('\n');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;

      const [key, value] = trimmed.split('=');
      if (!key || !value) continue;

      switch (key.trim()) {
        case 'PORT':
          defaultConfig.port = parseInt(value.trim());
          break;
        case 'DEVICE_NAME':
          defaultConfig.deviceName = value.trim();
          break;
        case 'DEVICE_ID':
          defaultConfig.deviceId = value.trim();
          break;
        case 'MAX_FILE_SIZE':
          defaultConfig.maxFileSize = parseInt(value.trim());
          break;
        case 'AUTO_RECEIVE':
          defaultConfig.autoReceive = value.trim() === 'true';
          break;
        case 'DOWNLOAD_DIR':
          defaultConfig.downloadDir = value.trim();
          break;
        case 'REQUIRE_PAIRING':
          defaultConfig.requirePairing = value.trim() === 'true';
          break;
        case 'MULTICAST_ADDRESS':
          defaultConfig.multicastAddress = value.trim();
          break;
        case 'MULTICAST_PORT':
          defaultConfig.multicastPort = parseInt(value.trim());
          break;
        case 'SCAN_PORTS':
          // 支持逗号分隔的端口列表，如 "8765,8891"
          defaultConfig.scanPorts = value.trim().split(',').map(p => parseInt(p.trim()));
          break;
      }
    }
  }

  // 确保下载目录存在
  await fs.ensureDir(defaultConfig.downloadDir);

  return defaultConfig;
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
