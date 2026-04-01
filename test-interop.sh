#!/bin/bash

# Flix MCP Server 与 Flix 客户端互通测试

set -e

echo "🔗 Flix MCP Server <-> Flix 客户端互通测试"
echo "============================================"
echo ""

# 颜色定义
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# 测试计数
PASSED=0
FAILED=0

# 检查 Flix 应用
FLIX_APP="/Users/eava/Documents/flutter/flix/build/macos/Build/Products/Release/flix.app"
if [ ! -d "$FLIX_APP" ]; then
    echo -e "${RED}错误: 未找到 Flix 应用${NC}"
    echo "请先构建 Flix 应用:"
    echo "  cd /Users/eava/Documents/flutter/flix"
    echo "  flutter build macos --release"
    exit 1
fi

echo -e "${GREEN}✓ 找到 Flix 应用: $FLIX_APP${NC}"
echo ""

# 启动 MCP Server
echo "🚀 启动 Flix MCP Server..."
node dist/index.js > /tmp/flix-mcp-server.log 2>&1 &
MCP_PID=$!
echo "MCP Server PID: $MCP_PID"
sleep 3

# 检查服务器是否启动
if curl -s http://localhost:8765/health > /dev/null; then
    echo -e "${GREEN}✓ MCP Server 启动成功${NC}"
else
    echo -e "${RED}✗ MCP Server 启动失败${NC}"
    kill $MCP_PID 2>/dev/null || true
    exit 1
fi

echo ""
echo "📱 测试说明:"
echo "------------"
echo "1. Flix MCP Server 已启动在端口 8765"
echo "2. UDP 组播地址: 224.0.0.1:5007"
echo "3. 设备名称: Flix MCP Server"
echo ""
echo "接下来需要手动测试:"
echo ""
echo "步骤 1: 启动 Flix 客户端"
echo "  open \"$FLIX_APP\""
echo ""
echo "步骤 2: 在 Flix 客户端中查看是否能发现 'Flix MCP Server' 设备"
echo ""
echo "步骤 3: 尝试从 Flix 发送消息到 MCP Server"
echo "  - 发送文本消息"
echo "  - 发送文件"
echo ""
echo "步骤 4: 查看服务器日志"
echo "  tail -f /tmp/flix-mcp-server.log"
echo ""
echo "步骤 5: 测试完成后，按 Ctrl+C 停止服务器"
echo ""

# 询问是否自动打开 Flix
read -p "是否自动打开 Flix 应用？(y/n) " -n 1 -r
echo ""
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "打开 Flix 应用..."
    open "$FLIX_APP"
    sleep 2
    echo -e "${GREEN}✓ Flix 应用已启动${NC}"
fi

echo ""
echo "📊 实时监控"
echo "-----------"
echo "MCP Server 日志 (按 Ctrl+C 停止):"
echo ""

# 实时显示日志
trap "echo ''; echo '停止服务器...'; kill $MCP_PID 2>/dev/null; echo -e '${GREEN}✓ 服务器已停止${NC}'; exit 0" INT TERM

tail -f /tmp/flix-mcp-server.log &
TAIL_PID=$!

# 等待用户中断
wait $TAIL_PID
