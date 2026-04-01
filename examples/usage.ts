/**
 * 使用示例
 * 展示如何使用 Flix MCP Server
 */

import { FlixMCPServer } from './mcp/index.js';
import type { ServerConfig } from './types/index.js';
import { v4 as uuidv4 } from 'uuid';

// 示例 1: 基本使用
async function basicUsage() {
  const config: ServerConfig = {
    port: 8765,
    deviceName: 'My Flix Device',
    deviceId: uuidv4(),
    maxFileSize: 10 * 1024 * 1024 * 1024, // 10GB
    autoReceive: false,
    downloadDir: './downloads',
    requirePairing: false,
    multicastAddress: '224.0.0.1',
    multicastPort: 5007,
  };

  const server = new FlixMCPServer(config);

  // 启动服务器
  await server.start();

  console.log('Flix MCP Server is running!');
  console.log(`Device ID: ${config.deviceId}`);
  console.log(`Device Name: ${config.deviceName}`);
}

// 示例 2: 与 Claude Desktop 集成
function claudeDesktopIntegration() {
  console.log(`
要将 Flix MCP 与 Claude Desktop 集成：

1. 打开 Claude Desktop 配置文件：
   - macOS: ~/Library/Application Support/Claude/claude_desktop_config.json
   - Windows: %APPDATA%\\Claude\\claude_desktop_config.json

2. 添加以下配置：
{
  "mcpServers": {
    "flix": {
      "command": "node",
      "args": ["/path/to/flix-mcp/dist/index.js"],
      "env": {
        "DEVICE_NAME": "Claude Flix",
        "PORT": "8765",
        "AUTO_RECEIVE": "true"
      }
    }
  }
}

3. 重启 Claude Desktop

4. 现在你可以使用以下命令：
   - "使用 flix_discover_devices 发现设备"
   - "使用 flix_send_file 发送文件到设备 xxx"
   - "使用 flix_sync_clipboard 同步剪贴板"
`);
}

// 示例 3: MCP Tool 调用示例
function mcpToolExamples() {
  console.log(`
MCP Tool 调用示例：

1. 发现设备：
{
  "name": "flix_discover_devices",
  "arguments": {
    "timeout": 10
  }
}

2. 发送文本消息：
{
  "name": "flix_send_text",
  "arguments": {
    "deviceId": "device-uuid-here",
    "text": "Hello from MCP!"
  }
}

3. 发送文件：
{
  "name": "flix_send_file",
  "arguments": {
    "deviceId": "device-uuid-here",
    "filePath": "/path/to/file.pdf"
  }
}

4. 接收文件：
{
  "name": "flix_receive_file",
  "arguments": {
    "transferId": "transfer-uuid-here"
  }
}

5. 同步剪贴板：
{
  "name": "flix_sync_clipboard",
  "arguments": {
    "deviceId": "device-uuid-here"
  }
}
`);
}

// 示例 4: Docker 部署
function dockerDeployment() {
  console.log(`
Docker 部署步骤：

1. 构建镜像：
docker build -t flix-mcp .

2. 运行容器：
docker run -d \\
  --name flix-mcp-server \\
  -p 8765:8765 \\
  -p 5007:5007/udp \\
  -v $(pwd)/downloads:/app/downloads \\
  -e DEVICE_NAME="Docker Flix" \\
  flix-mcp

3. 使用 docker-compose：
docker-compose up -d

4. 查看日志：
docker logs -f flix-mcp-server
`);
}

// 示例 5: 编程方式使用核心模块
async function programmaticUsage() {
  const { DeviceManager, MessageManager, FileTransferManager, ClipboardManager } = await import('./core/index.js');
  const { UDPDiscovery, HTTPClient } = await import('./protocol/index.js');

  // 创建设备管理器
  const deviceManager = new DeviceManager(uuidv4(), 'My Device');

  // 创建发现服务
  const discovery = new UDPDiscovery(
    deviceManager['myDeviceId'],
    deviceManager['myDeviceName'],
    8765
  );

  // 启动发现服务
  await discovery.start((device) => {
    console.log('Found device:', device.name, device.ip);
    deviceManager.addOrUpdateDevice(device);
  });

  // 发送消息
  const httpClient = new HTTPClient();
  const devices = deviceManager.getOnlineDevices();

  if (devices.length > 0) {
    const targetDevice = devices[0];
    await httpClient.ping(targetDevice, deviceManager['myDeviceId'], deviceManager['myDeviceName']);
  }

  // 停止服务
  discovery.stop();
}

// 运行示例
if (import.meta.url === `file://${process.argv[1]}`) {
  basicUsage().catch(console.error);
}

export {
  basicUsage,
  claudeDesktopIntegration,
  mcpToolExamples,
  dockerDeployment,
  programmaticUsage,
};
