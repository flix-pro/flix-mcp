#!/bin/bash

# 测试 MCP 协议

echo "======================================"
echo "  MCP 协议测试"
echo "======================================"
echo ""

# 测试 1: 列出可用工具
echo "测试 1: 列出可用工具 (listTools)"
request='{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
echo "请求: $request"
echo "响应:"
echo "$request" | node dist/index.js 2>&1 | head -20
echo ""

# 测试 2: 发现设备
echo "测试 2: 发现设备 (flix_discover_devices)"
request='{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"flix_discover_devices","arguments":{}}}'
echo "请求: $request"
echo "响应:"
echo "$request" | timeout 5 node dist/index.js 2>&1 | head -20
echo ""

echo "======================================"
echo "  MCP 协议测试完成"
echo "======================================"
