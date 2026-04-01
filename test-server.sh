#!/bin/bash

# 测试 Flix MCP Server 是否能正常启动

echo "🔍 测试 Flix MCP Server..."

# 检查 dist 目录是否存在
if [ ! -d "dist" ]; then
    echo "❌ dist 目录不存在，请先运行 npm run build"
    exit 1
fi

# 检查主文件是否存在
if [ ! -f "dist/index.js" ]; then
    echo "❌ dist/index.js 不存在"
    exit 1
fi

# 测试健康检查端点（需要先启动服务器）
echo ""
echo "📋 项目文件检查通过！"
echo ""
echo "✅ 构建成功，以下文件已生成："
find dist -type f -name "*.js" | head -10
echo ""
echo "🎯 下一步："
echo "1. 运行 'npm start' 启动服务器"
echo "2. 访问 http://localhost:8765/health 检查服务状态"
echo "3. 配置 Claude Desktop 集成"
echo ""
