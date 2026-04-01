# Flix MCP Server - 快速开始指南

## 🚀 5 分钟快速上手

### 1. 安装和构建

```bash
cd /Users/eava/Documents/flutter/flix-mcp
npm install
npm run build
```

### 2. 启动服务器

```bash
npm start
```

服务器将在以下端口启动：
- HTTP API: `http://localhost:8765`
- UDP Discovery: 组播地址 `224.0.0.1:5007`

### 3. 测试运行

```bash
# 检查服务器健康状态
curl http://localhost:8765/health

# 预期输出：
# {"status":"ok","deviceId":"...","deviceName":"Flix MCP Server"}
```

### 4. 与 Claude Desktop 集成

在 Claude Desktop 配置文件中添加：

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`

```json
{
  "mcpServers": {
    "flix": {
      "command": "node",
      "args": ["/Users/eava/Documents/flutter/flix-mcp/dist/index.js"],
      "env": {
        "DEVICE_NAME": "Claude Flix",
        "AUTO_RECEIVE": "true"
      }
    }
  }
}
```

重启 Claude Desktop，然后可以：

```
用户: 发现局域网内的 Flix 设备
Claude: [调用 flix_discover_devices 工具]

用户: 把文件 /path/to/file.pdf 发送到我的 iPad
Claude: [调用 flix_send_file 工具]

用户: 同步剪贴板到我的 iPhone
Claude: [调用 flix_sync_clipboard 工具]
```

### 5. 核心功能演示

#### 发现设备

```bash
# 在另一个终端运行 Flix 客户端，或使用其他 Flix 设备
# MCP 工具会自动发现局域网内的设备
```

#### 发送文件

```typescript
// AI 可以通过以下工具发送文件
flix_send_file({
  deviceId: "target-device-id",
  filePath: "/path/to/file.pdf"
})
```

#### 接收文件

```typescript
// 当其他设备发送文件时
flix_receive_file({
  transferId: "transfer-id"
})
```

## 📁 项目结构

```
flix-mcp/
├── src/
│   ├── types/          # TypeScript 类型定义
│   ├── protocol/       # Flix 协议实现
│   │   ├── udp-discovery.ts   # UDP 设备发现
│   │   ├── http-server.ts     # HTTP API 服务器
│   │   └── http-client.ts     # HTTP 客户端
│   ├── core/           # 核心业务逻辑
│   │   ├── device-manager.ts      # 设备管理
│   │   ├── message-manager.ts     # 消息管理
│   │   ├── file-transfer-manager.ts  # 文件传输
│   │   └── clipboard-manager.ts  # 剪贴板管理
│   ├── mcp/            # MCP 实现
│   │   ├── tools.ts    # MCP Tools 定义
│   │   └── server.ts   # MCP 服务器
│   └── index.ts        # 主入口
├── tests/              # 测试文件
├── dist/               # 构建输出
├── examples/           # 使用示例
└── package.json
```

## 🔧 开发命令

```bash
# 开发模式（自动重载）
npm run dev

# 构建生产版本
npm run build

# 运行测试
npm test

# 代码检查
npm run lint
```

## 🌟 核心特性

✅ **完整的 Flix 协议支持**
- UDP 组播设备发现
- HTTP REST API 通信
- 断点续传文件传输

✅ **15+ MCP Tools**
- 设备发现和管理
- 消息收发
- 文件传输（支持暂停/恢复/取消）
- 剪贴板同步

✅ **生产就绪**
- TypeScript 完整类型支持
- 单元测试覆盖
- Docker 部署支持
- 详细的错误处理

✅ **易于集成**
- 与 Claude Desktop 无缝集成
- 支持自定义配置
- 清晰的 API 文档

## 📚 文档

- [完整使用指南](./USAGE.md)
- [原始设计文档](../FLIX_MCP_DESIGN.md)
- [Flix 协议说明](../protocol.md)

## ⚡ 性能特点

- 支持大文件传输（默认 10GB）
- 断点续传避免重复传输
- 分块传输提高可靠性
- 实时进度反馈

## 🔒 安全特性

- 设备配对验证
- 黑名单机制
- 可配置的自动接收策略
- 文件大小限制

## 🐳 Docker 部署

```bash
# 使用 Docker Compose
docker-compose up -d

# 或手动构建
docker build -t flix-mcp .
docker run -d --network host -v $(pwd)/downloads:/app/downloads flix-mcp
```

## 💡 使用场景

1. **AI 辅助文件管理**
   - "把项目文档发送到我的 iPad"
   - "接收从手机传来的照片"

2. **跨设备协作**
   - 同步剪贴板内容
   - 快速传输文件

3. **自动化工作流**
   - 定期备份文件到其他设备
   - 批量文件分发

## 🎯 下一步

1. ✅ 安装依赖并构建
2. ✅ 启动服务器
3. ✅ 与 Claude Desktop 集成
4. ⏳ 在实际环境中测试
5. ⏳ 根据需求调整配置

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License
