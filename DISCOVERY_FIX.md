# Flix 设备发现修复说明

## 问题描述

`flix_discover_devices` 工具无法有效发现 Flix 客户端设备。

## 根本原因

### 原实现的问题

1. **消息格式不兼容** - 使用自定义的 `DiscoveryMessage` 格式，而 Flix 使用 `Ping-Pong` 协议
2. **没有响应机制** - 只广播自己的存在，不响应其他设备的 Ping 消息
3. **单向通信** - 缺少 Pong 响应，导致对方不知道我们收到了他们的消息

### Flix 的 Ping-Pong 协议

Flix 使用标准的 Ping-Pong 发现机制：

```
设备 A 加入网络 → 发送 Ping
设备 B 收到 Ping → 记录 A，回复 Pong
设备 A 收到 Pong → 记录 B
```

**消息格式**：

```json
// Ping 消息
{
  "deviceModal": {
    "alias": "设备名称",
    "deviceModel": "操作系统",
    "deviceType": "desktop|mobile",
    "fingerprint": "设备唯一ID",
    "port": 8765,
    "version": 1
  }
}

// Pong 消息
{
  "from": { /* 发送者设备信息 */ },
  "to": { /* 接收者设备信息 */ }
}
```

## 修复内容

### 1. 实现完整的 Ping-Pong 协议

**修改文件**: `src/protocol/udp-discovery.ts`

#### 新增功能：

- `handlePingMessage()` - 处理 Flix 的 Ping 消息
- `handlePongMessage()` - 处理 Flix 的 Pong 消息  
- `sendPong()` - 发送 Pong 响应
- `mapDeviceType()` - 映射设备类型
- `mapDeviceModel()` - 映射设备型号到操作系统

#### 修改功能：

- `broadcast()` - 使用 Flix 的 Ping 消息格式
- `broadcastOnce()` - 发送多次 Ping 确保被发现

### 2. 兼容性改进

- 支持三种消息格式：
  1. Flix Ping 格式
  2. Flix Pong 格式
  3. 旧的 DiscoveryMessage 格式（向后兼容）

### 3. 发现流程优化

```
主动发现流程：
1. MCP 工具调用 flix_discover_devices
2. 发送多次 Ping (0ms, 100ms, 500ms, 2000ms)
3. 监听 Pong 响应
4. 收集并返回设备列表

被动发现流程：
1. 收到其他设备的 Ping
2. 记录设备信息
3. 发送 Pong 响应
4. 双方互相发现
```

## 测试方法

### 1. 自动测试脚本

```bash
cd /Users/eava/Documents/flutter/flix-mcp
./test-discovery.sh
```

### 2. 手动测试

```bash
# 启动 MCP Server
npm start

# 在另一个终端查看日志
tail -f /tmp/flix-mcp-test.log

# 应该看到：
# [UDP Discovery] Received Ping from xxx
# [UDP Discovery] Sent Pong to xxx
# [UDP Discovery] Received Pong from xxx
```

### 3. 使用 Flix 客户端测试

1. 启动 Flix 应用（iOS/Android/macOS）
2. 启动 Flix MCP Server
3. 在 Flix 中应该能看到 "Flix MCP Server" 设备
4. 在 MCP 这边应该能看到 Flix 设备

## 预期结果

### 成功标志

1. **日志输出**：
   ```
   [UDP Discovery] Broadcast Ping sent
   [UDP Discovery] Received Ping from iPhone
   [UDP Discovery] Sent Pong to iPhone
   [UDP Discovery] Received Pong from iPhone
   ```

2. **设备列表**：
   ```json
   {
     "success": true,
     "count": 1,
     "devices": [
       {
         "id": "xxx-xxx-xxx",
         "name": "iPhone",
         "type": "mobile",
         "os": "ios",
         "ip": "192.168.1.100",
         "port": 8765,
         "online": true
       }
     ]
   }
   ```

### 失败排查

如果仍然无法发现设备：

1. **检查网络**：
   ```bash
   # 确保在同一局域网
   ping <flix设备IP>
   ```

2. **检查防火墙**：
   ```bash
   # macOS 允许 UDP 5007
   sudo pfctl -f /etc/pf.conf
   ```

3. **检查端口**：
   ```bash
   # 确保 UDP 5007 未被占用
   lsof -i UDP:5007
   ```

4. **查看详细日志**：
   ```bash
   tail -f /tmp/flix-mcp-test.log
   ```

## 技术细节

### 组播配置

- **组播地址**: `224.0.0.1`
- **组播端口**: `5007`
- **协议**: UDP
- **编码**: UTF-8 JSON

### 消息发送策略

为了确保消息被接收，采用多次发送策略：

```javascript
const delays = [0, 100, 500, 2000]; // 毫秒
delays.forEach(delay => {
  setTimeout(() => sendPing(), delay);
});
```

这解决了：
- 网络延迟导致的丢包
- 对方还未准备好接收
- 临时网络拥堵

### 设备超时机制

- 设备 30 秒未响应 → 标记为离线
- 每次收到 Ping/Pong → 更新 lastSeen 时间
- getDiscoveredDevices() 自动过滤离线设备

## 相关文件

- `src/protocol/udp-discovery.ts` - UDP 发现服务
- `src/core/device-manager.ts` - 设备管理器
- `src/mcp/tools.ts` - MCP 工具接口
- `test-discovery.sh` - 测试脚本

## 参考资料

- Flix 源码：`/Users/eava/Documents/flutter/flix/lib/network/discover/`
- Flix 协议：`/Users/eava/Documents/flutter/flix/lib/network/protocol/ping_pong.dart`
