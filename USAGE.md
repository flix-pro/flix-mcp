# Flix MCP Server 使用指南

## 目录

- [快速开始](#快速开始)
- [配置说明](#配置说明)
- [MCP Tools 详细文档](#mcp-tools-详细文档)
- [与 AI 集成](#与-ai-集成)
- [部署方式](#部署方式)
- [故障排查](#故障排查)

## 快速开始

### 安装

```bash
# 克隆仓库
git clone <repository-url>
cd flix-mcp

# 安装依赖
npm install

# 构建项目
npm run build
```

### 启动服务器

```bash
# 使用默认配置
npm start

# 或指定配置文件
node dist/index.js
```

### 验证运行

```bash
# 检查健康状态
curl http://localhost:8765/health
```

## 配置说明

### 环境变量

创建 `.env` 文件进行配置：

```env
# 服务配置
PORT=8765                          # HTTP 服务端口
DEVICE_NAME=Flix MCP Server        # 设备名称
DEVICE_ID=                         # 设备 ID（可选，默认自动生成）

# 文件传输配置
MAX_FILE_SIZE=10737418240          # 最大文件大小（字节，默认 10GB）
AUTO_RECEIVE=false                 # 是否自动接收文件
DOWNLOAD_DIR=./downloads           # 下载目录

# 安全配置
REQUIRE_PAIRING=false              # 是否需要配对才能通信

# 网络配置
MULTICAST_ADDRESS=224.0.0.1        # UDP 组播地址
MULTICAST_PORT=5007                # UDP 组播端口
```

### 配置文件详解

#### PORT
- 类型: `number`
- 默认值: `8765`
- 说明: HTTP API 服务监听端口

#### DEVICE_NAME
- 类型: `string`
- 默认值: `Flix MCP Server`
- 说明: 在局域网中显示的设备名称

#### MAX_FILE_SIZE
- 类型: `number`
- 默认值: `10737418240` (10GB)
- 说明: 允许传输的最大文件大小

#### AUTO_RECEIVE
- 类型: `boolean`
- 默认值: `false`
- 说明: 是否自动接收文件传输请求
- 注意: 设置为 `true` 可能存在安全风险

#### DOWNLOAD_DIR
- 类型: `string`
- 默认值: `./downloads`
- 说明: 接收文件的保存目录

#### REQUIRE_PAIRING
- 类型: `boolean`
- 默认值: `false`
- 说明: 是否要求设备配对后才能通信
- 建议: 在安全敏感环境中启用

## MCP Tools 详细文档

### 设备管理

#### flix_discover_devices
发现局域网内的 Flix 设备。

**参数:**
```json
{
  "timeout": 10  // 可选，发现超时时间（秒）
}
```

**返回:**
```json
{
  "success": true,
  "count": 2,
  "devices": [
    {
      "id": "device-uuid",
      "name": "iPhone 15",
      "type": "mobile",
      "os": "ios",
      "ip": "192.168.1.100",
      "port": 8765,
      "paired": true,
      "online": true
    }
  ]
}
```

#### flix_get_device
获取指定设备的详细信息。

**参数:**
```json
{
  "deviceId": "device-uuid"
}
```

#### flix_pair_device
与设备配对。

**参数:**
```json
{
  "deviceId": "device-uuid"
}
```

**说明:**
- 配对需要对方设备确认
- 配对后可以建立信任关系
- 如果启用了 `REQUIRE_PAIRING`，只有配对设备才能通信

#### flix_unpair_device
取消与设备的配对。

#### flix_block_device
拉黑设备。

**说明:**
- 被拉黑的设备无法发送消息或文件
- 拉黑会自动取消配对

#### flix_unblock_device
解除设备拉黑。

### 消息传输

#### flix_send_text
发送文本消息到设备。

**参数:**
```json
{
  "deviceId": "device-uuid",
  "text": "Hello from Flix MCP!"
}
```

#### flix_get_messages
获取消息历史。

**参数:**
```json
{
  "deviceId": "device-uuid",  // 可选，筛选指定设备的消息
  "unreadOnly": false         // 可选，只返回未读消息
}
```

### 文件传输

#### flix_send_file
发送文件到设备。

**参数:**
```json
{
  "deviceId": "device-uuid",
  "filePath": "/path/to/file.pdf"
}
```

**返回:**
```json
{
  "success": true,
  "transferId": "transfer-uuid",
  "fileName": "document.pdf",
  "fileSize": 1024000,
  "message": "File transfer started"
}
```

**说明:**
- 文件传输在后台异步进行
- 使用 `flix_get_transfer_status` 查询进度

#### flix_receive_file
接收文件传输。

**参数:**
```json
{
  "transferId": "transfer-uuid"
}
```

**说明:**
- 仅在 `AUTO_RECEIVE=false` 时需要手动调用
- 支持断点续传

#### flix_get_transfer_status
查询传输状态。

**参数:**
```json
{
  "transferId": "transfer-uuid"
}
```

**返回:**
```json
{
  "success": true,
  "transfer": {
    "id": "transfer-uuid",
    "status": "transferring",
    "fileName": "document.pdf",
    "fileSize": 1024000,
    "transferredBytes": 512000,
    "percentage": "50.00%",
    "speed": "5.25 MB/s",
    "error": null
  }
}
```

**状态说明:**
- `pending`: 等待中
- `preparing`: 准备中
- `transferring`: 传输中
- `paused`: 已暂停
- `completed`: 已完成
- `failed`: 失败
- `cancelled`: 已取消

#### flix_cancel_transfer
取消传输。

#### flix_pause_transfer
暂停传输（仅支持发送方）。

#### flix_resume_transfer
恢复传输。

### 剪贴板同步

#### flix_sync_clipboard
同步剪贴板到设备。

**参数:**
```json
{
  "deviceId": "device-uuid"
}
```

**说明:**
- 同步当前剪贴板内容到目标设备
- 支持文本、图片、文件列表

#### flix_get_clipboard
获取当前剪贴板内容。

**返回:**
```json
{
  "success": true,
  "content": {
    "type": "text",
    "text": "Copied text content",
    "hasImage": false,
    "files": null,
    "timestamp": 1234567890,
    "sourceDeviceId": "device-uuid"
  }
}
```

## 与 AI 集成

### Claude Desktop

1. 打开配置文件：
   - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`

2. 添加配置：
```json
{
  "mcpServers": {
    "flix": {
      "command": "node",
      "args": ["/absolute/path/to/flix-mcp/dist/index.js"],
      "env": {
        "DEVICE_NAME": "Claude Flix",
        "AUTO_RECEIVE": "true"
      }
    }
  }
}
```

3. 重启 Claude Desktop

### 使用示例

```
用户: 帮我发现在局域网内的 Flix 设备
Claude: [调用 flix_discover_devices]
发现了 3 个设备...

用户: 把这个 PDF 文件发送到我的 iPad
Claude: [调用 flix_send_file]
文件传输已开始...

用户: 同步我的剪贴板到 iPhone
Claude: [调用 flix_sync_clipboard]
剪贴板已同步...
```

## 部署方式

### 本地部署

```bash
# 安装依赖
npm install

# 构建
npm run build

# 启动
npm start
```

### Docker 部署

```bash
# 构建镜像
docker build -t flix-mcp .

# 运行容器
docker run -d \
  --name flix-mcp-server \
  --network host \
  -v $(pwd)/downloads:/app/downloads \
  -e DEVICE_NAME="Docker Flix" \
  flix-mcp
```

**注意:** 使用 `--network host` 以支持 UDP 组播发现。

### Docker Compose

```bash
docker-compose up -d
```

### systemd 服务（Linux）

创建 `/etc/systemd/system/flix-mcp.service`:

```ini
[Unit]
Description=Flix MCP Server
After=network.target

[Service]
Type=simple
User=flix
WorkingDirectory=/opt/flix-mcp
ExecStart=/usr/bin/node dist/index.js
Restart=on-failure
Environment="DEVICE_NAME=Server Flix"

[Install]
WantedBy=multi-user.target
```

启动服务：
```bash
sudo systemctl enable flix-mcp
sudo systemctl start flix-mcp
```

## 故障排查

### 设备无法发现

**问题:** `flix_discover_devices` 返回空列表

**解决方案:**
1. 检查防火墙设置，确保 UDP 5007 端口开放
2. 确认设备和目标设备在同一局域网
3. 检查路由器是否阻止了组播流量
4. 尝试增加 discovery timeout

### 文件传输失败

**问题:** 文件传输状态为 `failed`

**解决方案:**
1. 检查文件路径是否正确
2. 确认文件大小未超过 `MAX_FILE_SIZE`
3. 检查下载目录权限
4. 查看错误日志：`transfer.error` 字段

### MCP 连接失败

**问题:** Claude Desktop 无法连接到 MCP Server

**解决方案:**
1. 确认 `dist/index.js` 路径正确（使用绝对路径）
2. 检查 Node.js 版本（需要 20+）
3. 查看 Claude Desktop 日志
4. 手动测试：`node dist/index.js`

### 端口被占用

**问题:** `Error: listen EADDRINUSE`

**解决方案:**
1. 更改 `PORT` 环境变量
2. 或停止占用端口的服务：
```bash
# macOS/Linux
lsof -i :8765
kill -9 <PID>

# Windows
netstat -ano | findstr :8765
taskkill /PID <PID> /F
```

### 性能问题

**问题:** 大文件传输缓慢

**解决方案:**
1. 检查网络带宽
2. 调整分块大小（在 `file-transfer-manager.ts` 中）
3. 使用有线网络而非 WiFi
4. 减少同时传输的文件数量

## 安全建议

1. **启用配对验证**
   ```env
   REQUIRE_PAIRING=true
   ```

2. **限制文件大小**
   ```env
   MAX_FILE_SIZE=104857600  # 100MB
   ```

3. **手动接收文件**
   ```env
   AUTO_RECEIVE=false
   ```

4. **使用黑名单**
   - 及时拉黑可疑设备
   - 定期审查配对列表

5. **网络安全**
   - 在可信网络中使用
   - 避免在公共 WiFi 中使用
   - 考虑使用 VPN

## 开发调试

```bash
# 开发模式（自动重载）
npm run dev

# 运行测试
npm test

# 查看覆盖率
npm test -- --coverage

# 代码检查
npm run lint
```

## 更多资源

- [Flix 原始协议文档](../protocol.md)
- [MCP 规范](https://modelcontextprotocol.io/)
- [问题反馈](https://github.com/...)
