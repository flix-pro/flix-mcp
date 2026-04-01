#!/bin/bash

# Flix MCP Server 完整测试脚本

set -e

echo "🧪 Flix MCP Server 测试套件"
echo "=============================="
echo ""

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 测试计数
PASSED=0
FAILED=0

# 测试函数
test_case() {
    local name=$1
    local command=$2
    local expected=$3
    
    echo -n "测试: $name ... "
    
    result=$(eval "$command" 2>&1)
    
    if echo "$result" | grep -q "$expected"; then
        echo -e "${GREEN}✓ 通过${NC}"
        PASSED=$((PASSED + 1))
        return 0
    else
        echo -e "${RED}✗ 失败${NC}"
        echo "  预期: $expected"
        echo "  实际: $result"
        FAILED=$((FAILED + 1))
        return 1
    fi
}

# 启动服务器
echo "🚀 启动 Flix MCP Server..."
node dist/index.js > /tmp/flix-server.log 2>&1 &
SERVER_PID=$!
echo "服务器 PID: $SERVER_PID"

# 等待服务器启动
sleep 3

echo ""
echo "📡 运行测试..."
echo "--------------"

# 测试 1: 健康检查
test_case "健康检查端点" \
    "curl -s http://localhost:8765/health" \
    '"status":"ok"'

# 测试 2: 设备信息
test_case "设备信息" \
    "curl -s http://localhost:8765/health" \
    '"deviceName":"Flix MCP Server"'

# 测试 3: Ping 端点
test_case "Ping 端点" \
    "curl -s -X POST http://localhost:8765/ping_v2 -H 'Content-Type: application/json' -d '{\"deviceId\":\"test-device\",\"deviceName\":\"Test Device\",\"timestamp\":1234567890}'" \
    '"accepted":true'

# 测试 4: Bubble 端点
test_case "Bubble 消息端点" \
    "curl -s -X POST http://localhost:8765/bubble -H 'Content-Type: application/json' -d '{\"bubble\":{\"id\":\"test-id\",\"type\":\"text\",\"senderId\":\"test-sender\",\"senderName\":\"Test\",\"content\":\"Hello\",\"timestamp\":1234567890,\"read\":false}}'" \
    '"success":true'

# 测试 5: Intent 端点
test_case "Intent 端点" \
    "curl -s -X POST http://localhost:8765/intent -H 'Content-Type: application/json' -d '{\"intent\":{\"type\":\"send\",\"fileInfo\":{\"name\":\"test.txt\",\"size\":100,\"mimeType\":\"text/plain\"},\"senderId\":\"test-sender\",\"receiverId\":\"test-receiver\",\"timestamp\":1234567890}}'" \
    '"accepted"'

echo ""
echo "📊 测试结果"
echo "-----------"
echo -e "${GREEN}通过: $PASSED${NC}"
echo -e "${RED}失败: $FAILED${NC}"

# 检查服务器日志
echo ""
echo "📋 服务器日志 (最后 10 行):"
tail -10 /tmp/flix-server.log

# 停止服务器
echo ""
echo "🛑 停止服务器..."
kill $SERVER_PID 2>/dev/null || true
sleep 1

# 清理
rm -f /tmp/flix-server.log

# 退出状态
if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}✅ 所有测试通过！${NC}"
    exit 0
else
    echo -e "${RED}❌ 有 $FAILED 个测试失败${NC}"
    exit 1
fi
