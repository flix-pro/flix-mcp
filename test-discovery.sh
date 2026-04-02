#!/bin/bash

echo "======================================"
echo "  Flix 设备发现测试"
echo "======================================"
echo ""

# 清理旧进程
lsof -ti:8765 | xargs kill -9 2>/dev/null
lsof -ti:5007 | xargs kill -9 2>/dev/null

echo "✅ 清理旧进程完成"
echo ""

# 启动 MCP Server
echo "🚀 启动 Flix MCP Server..."
cd /Users/eava/Documents/flutter/flix-mcp
node dist/index.js > /tmp/flix-mcp-test.log 2>&1 &
SERVER_PID=$!
sleep 3

echo "✅ 服务器已启动 (PID: $SERVER_PID)"
echo ""

# 测试设备发现
echo "📡 测试设备发现..."
echo ""

# 调用 MCP 工具发现设备
node -e "
const { FlixMCPServer } = require('./dist/mcp/server.js');

async function testDiscovery() {
  const server = new FlixMCPServer({
    deviceId: 'test-discovery-' + Date.now(),
    deviceName: 'Test Discovery',
    port: 8767
  });

  try {
    await server.start();
    console.log('');
    console.log('🔍 开始设备发现...');
    
    // 等待 5 秒收集设备
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    const devices = server['deviceManager'].getOnlineDevices();
    console.log('');
    console.log('📋 发现的设备:');
    if (devices.length === 0) {
      console.log('  未发现设备');
      console.log('');
      console.log('💡 提示:');
      console.log('  1. 确保局域网内有其他 Flix 设备正在运行');
      console.log('  2. 检查防火墙是否阻止了 UDP 5007 端口');
      console.log('  3. 确保在同一网络下');
    } else {
      devices.forEach((device, i) => {
        console.log(\`  \${i + 1}. \${device.name} (\${device.os})\`);
        console.log(\`     ID: \${device.id}\`);
        console.log(\`     IP: \${device.ip}:\${device.port}\`);
        console.log(\`     类型: \${device.type}\`);
        console.log(\`     在线: \${device.online ? '是' : '否'}\`);
      });
    }
    console.log('');
    console.log('✅ 设备发现测试完成');
  } catch (error) {
    console.error('❌ 错误:', error.message);
  } finally {
    process.exit(0);
  }
}

testDiscovery();
" &

TEST_PID=$!
sleep 8
kill $TEST_PID 2>/dev/null

echo ""
echo "======================================"
echo "  测试完成"
echo "======================================"
echo ""
echo "📄 日志文件: /tmp/flix-mcp-test.log"
echo ""
echo "💡 查看实时日志:"
echo "   tail -f /tmp/flix-mcp-test.log"
echo ""

# 清理
read -p "按回车键停止服务器..."
kill $SERVER_PID 2>/dev/null
echo "✅ 服务器已停止"
