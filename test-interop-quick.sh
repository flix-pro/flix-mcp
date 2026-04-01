#!/bin/bash

# 快速互通测试脚本（自动化版本）

set -e

echo "🧪 Flix MCP Server 快速互通测试"
echo "================================="
echo ""

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 检查 Flix 应用
FLIX_APP="/Users/eava/Documents/flutter/flix/build/macos/Build/Products/Release/flix.app"
if [ ! -d "$FLIX_APP" ]; then
    echo -e "${RED}错误: 未找到 Flix 应用${NC}"
    exit 1
fi

echo -e "${GREEN}✓ 找到 Flix 应用${NC}"

# 启动 MCP Server
echo "🚀 启动 MCP Server..."
node dist/index.js > /tmp/flix-mcp-server.log 2>&1 &
MCP_PID=$!
sleep 3

# 验证服务器
if curl -s http://localhost:8765/health | grep -q '"status":"ok"'; then
    echo -e "${GREEN}✓ MCP Server 运行正常${NC}"
else
    echo -e "${RED}✗ MCP Server 启动失败${NC}"
    kill $MCP_PID 2>/dev/null || true
    exit 1
fi

# 获取设备 ID
DEVICE_ID=$(curl -s http://localhost:8765/health | grep -o '"deviceId":"[^"]*"' | cut -d'"' -f4)
echo "设备 ID: $DEVICE_ID"
echo ""

# 模拟 Flix 客户端请求
echo "📡 模拟 Flix 客户端请求..."
echo ""

# 测试 1: Ping
echo "1. 测试 Ping (握手)..."
PING_RESULT=$(curl -s -X POST http://localhost:8765/ping_v2 \
    -H 'Content-Type: application/json' \
    -d "{\"deviceId\":\"test-flix-client\",\"deviceName\":\"Test Flix Client\",\"timestamp\":$(date +%s000)}")

if echo "$PING_RESULT" | grep -q '"accepted":true'; then
    echo -e "${GREEN}✓ Ping 测试通过${NC}"
else
    echo -e "${RED}✗ Ping 测试失败${NC}"
fi
echo ""

# 测试 2: 发送消息
echo "2. 测试 Bubble (消息)..."
BUBBLE_RESULT=$(curl -s -X POST http://localhost:8765/bubble \
    -H 'Content-Type: application/json' \
    -d "{\"bubble\":{\"id\":\"test-msg-001\",\"type\":\"text\",\"senderId\":\"test-flix-client\",\"senderName\":\"Test Flix Client\",\"content\":\"Hello from Flix Client!\",\"timestamp\":$(date +%s000),\"read\":false}}")

if echo "$BUBBLE_RESULT" | grep -q '"success":true'; then
    echo -e "${GREEN}✓ Bubble 测试通过${NC}"
else
    echo -e "${RED}✗ Bubble 测试失败${NC}"
fi
echo ""

# 测试 3: 发送文件意图
echo "3. 测试 Intent (文件传输意图)..."
INTENT_RESULT=$(curl -s -X POST http://localhost:8765/intent \
    -H 'Content-Type: application/json' \
    -d "{\"intent\":{\"type\":\"send\",\"fileInfo\":{\"name\":\"test-document.pdf\",\"size\":1024000,\"mimeType\":\"application/pdf\"},\"senderId\":\"test-flix-client\",\"receiverId\":\"$DEVICE_ID\",\"timestamp\":$(date +%s000)}}")

if echo "$INTENT_RESULT" | grep -q '"accepted"'; then
    echo -e "${GREEN}✓ Intent 测试通过${NC}"
    TRANSFER_ID=$(echo "$INTENT_RESULT" | grep -o '"transferId":"[^"]*"' | cut -d'"' -f4)
    echo "传输 ID: $TRANSFER_ID"
else
    echo -e "${RED}✗ Intent 测试失败${NC}"
fi
echo ""

# 查看服务器日志
echo "📋 服务器日志 (最后 20 行):"
echo "----------------------------"
tail -20 /tmp/flix-mcp-server.log
echo ""

# 停止服务器
echo "🛑 停止服务器..."
kill $MCP_PID 2>/dev/null || true
sleep 1
rm -f /tmp/flix-mcp-server.log

echo ""
echo -e "${GREEN}✅ 快速互通测试完成！${NC}"
echo ""
echo "🎯 下一步:"
echo "---------"
echo "1. 运行完整的互通测试脚本: ./test-interop.sh"
echo "2. 或手动启动 Flix 应用进行测试:"
echo "   open \"$FLIX_APP\""
echo "3. 在 Flix 中查看是否能发现 'Flix MCP Server' 设备"
