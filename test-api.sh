#!/bin/bash

# Flix MCP Server 完整测试脚本

echo "======================================"
echo "  Flix MCP Server 完整功能测试"
echo "======================================"
echo ""

# 测试计数器
TOTAL=0
PASSED=0
FAILED=0

# 测试函数
test_endpoint() {
    local name="$1"
    local url="$2"
    local method="$3"
    local data="$4"
    
    TOTAL=$((TOTAL + 1))
    echo "测试 $TOTAL: $name"
    
    if [ "$method" = "GET" ]; then
        response=$(curl -s "$url")
    else
        response=$(curl -s -X POST "$url" \
            -H "Content-Type: application/json" \
            -d "$data")
    fi
    
    # 检查响应
    if echo "$response" | jq -e . > /dev/null 2>&1; then
        echo "  ✅ 通过"
        echo "  响应: $(echo $response | jq -c .)"
        PASSED=$((PASSED + 1))
    else
        echo "  ❌ 失败"
        echo "  响应: $response"
        FAILED=$((FAILED + 1))
    fi
    echo ""
}

# 等待服务器启动
echo "等待服务器启动..."
sleep 2
echo ""

# 运行测试
test_endpoint "健康检查" \
    "http://localhost:8765/health" \
    "GET"

test_endpoint "Ping 握手" \
    "http://localhost:8765/ping_v2" \
    "POST" \
    '{"id":"test-device-001","name":"Test MacBook","type":"desktop","platform":"macos","version":"1.0.0"}'

test_endpoint "发送文本消息" \
    "http://localhost:8765/bubble" \
    "POST" \
    '{"senderId":"test-device-001","senderName":"Test MacBook","type":"text","content":"Hello from test device!"}'

test_endpoint "文件传输意图（扁平格式）" \
    "http://localhost:8765/intent" \
    "POST" \
    '{"senderId":"test-device-001","senderName":"Test MacBook","fileName":"report.pdf","fileSize":2048,"fileHash":"abc123"}'

test_endpoint "文件传输意图（标准格式）" \
    "http://localhost:8765/intent" \
    "POST" \
    '{"type":"send","fileInfo":{"name":"test.pdf","size":1024,"mimeType":"application/pdf"},"senderId":"test-device-001","receiverId":"server","timestamp":1234567890}'

# 输出总结
echo "======================================"
echo "  测试总结"
echo "======================================"
echo "总测试数: $TOTAL"
echo "通过: $PASSED ✅"
echo "失败: $FAILED ❌"
echo "成功率: $((PASSED * 100 / TOTAL))%"
echo "======================================"

if [ $FAILED -eq 0 ]; then
    echo "🎉 所有测试通过！"
    exit 0
else
    echo "⚠️  部分测试失败"
    exit 1
fi
