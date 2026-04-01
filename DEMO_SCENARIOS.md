# 🎬 Flix MCP Server 使用演示

## 场景一：办公室文件共享

### 用户与 Claude 的对话

```
👤 用户: 我需要把项目文档发送到会议室的电视上

🤖 Claude: 好的，让我先发现局域网内的设备...

[调用 flix_discover_devices]

发现了以下设备：
1. 会议室电视 (192.168.1.50) - Samsung Smart TV
2. 我的 iPad (192.168.1.100)
3. 同事小王的 MacBook (192.168.1.101)

请问要发送到哪个设备？

👤 用户: 发送到会议室电视

🤖 Claude: 好的，请告诉我文件路径。

👤 用户: ~/Documents/项目演示.pptx

🤖 Claude: 正在发送文件...

[调用 flix_send_file {
  deviceId: "device-tv-uuid",
  filePath: "/Users/eava/Documents/项目演示.pptx"
}]

✅ 文件传输已开始！
- 文件名: 项目演示.pptx
- 大小: 15.3 MB
- 传输 ID: transfer-xxx-xxx

正在传输中... 进度: 45% (速度: 8.2 MB/s)

[几秒后]

✅ 传输完成！文件已成功发送到会议室电视。
```

## 场景二：跨设备剪贴板同步

```
👤 用户: 我在 Mac 上复制了一段代码，想粘贴到 iPad 上

🤖 Claude: 我来帮你同步剪贴板。

首先让我获取当前剪贴板内容...

[调用 flix_get_clipboard]

当前剪贴板内容：
- 类型: 文本
- 内容长度: 256 字符
- 预览: "function calculateSum(arr) { ..."

现在同步到 iPad...

[调用 flix_sync_clipboard {
  deviceId: "device-ipad-uuid"
}]

✅ 剪贴板已同步！

现在你可以在 iPad 上直接粘贴了。
```

## 场景三：批量文件接收

```
👤 用户: 我的手机要发送 10 张照片到 Mac

🤖 Claude: 好的，让我检查当前的传输请求...

[调用 flix_get_transfer_status 或监听传输事件]

检测到来自 iPhone 的 10 个文件传输请求：

1. IMG_001.jpg (2.1 MB)
2. IMG_002.jpg (1.8 MB)
3. IMG_003.jpg (2.3 MB)
...

是否要接收这些文件？

👤 用户: 是的，接收所有文件

🤖 Claude: 好的，开始接收...

[批量调用 flix_receive_file]

接收进度：
✅ IMG_001.jpg - 完成
✅ IMG_002.jpg - 完成
⏳ IMG_003.jpg - 传输中 (67%)
...

所有文件已保存到: /Users/eava/Downloads/
```

## 场景四：团队协作

```
👤 用户: 通知团队其他成员，项目文档已更新

🤖 Claude: 好的，我来发送消息通知团队...

[调用 flix_discover_devices]

发现团队设备：
1. 小王的 MacBook
2. 小李的 iPad
3. 小张的 iPhone

[批量调用 flix_send_text]

发送内容: "项目文档已更新，请查看最新版本 v2.0"

✅ 消息已发送给：
- 小王的 MacBook ✓
- 小李的 iPad ✓
- 小张的 iPhone ✓

团队成员将收到通知。
```

## 场景五：断点续传

```
👤 用户: 之前的文件传输中断了，能继续吗？

🤖 Claude: 让我检查传输状态...

[调用 flix_get_transfer_status]

发现未完成的传输：
- 文件: 大型项目文件.zip (2.1 GB)
- 已传输: 1.2 GB (57%)
- 状态: 已暂停

是否要继续传输？

👤 用户: 是的，继续

🤖 Claude: 好的，恢复传输...

[调用 flix_resume_transfer]

✅ 传输已恢复！

当前进度: 58%
传输速度: 5.6 MB/s
预计剩余时间: 约 3 分钟

我会持续监控传输状态...
```

## 场景六：设备管理

```
👤 用户: 显示所有已配对的设备

🤖 Claude: 好的，让我查看配对设备列表...

[调用 flix_discover_devices，过滤已配对设备]

已配对的设备：
1. 📱 iPhone 15 Pro
   - IP: 192.168.1.100
   - 状态: 在线
   - 最后活动: 2 分钟前

2. 💻 MacBook Pro
   - IP: 192.168.1.101
   - 状态: 在线
   - 最后活动: 5 分钟前

3. 🖥️ 办公室电视
   - IP: 192.168.1.50
   - 状态: 离线
   - 最后活动: 1 小时前

👤 用户: 把办公室电视取消配对

🤖 Claude: 好的...

[调用 flix_unpair_device]

✅ 办公室电视已取消配对。
```

## 场景七：安全控制

```
👤 用户: 有陌生设备尝试连接，帮我拉黑它

🤖 Claude: 让我查看最近的连接请求...

[检查设备发现日志]

发现未知设备：
- 设备 ID: unknown-device-xxx
- 名称: "Unknown Device"
- IP: 192.168.1.200
- 状态: 尝试连接

是否要拉黑这个设备？

👤 用户: 是的，拉黑它

🤖 Claude: 好的，正在添加到黑名单...

[调用 flix_block_device]

✅ 设备已拉黑！

该设备将无法：
- 发送消息
- 传输文件
- 同步剪贴板

如需解除拉黑，可以使用 flix_unblock_device 工具。
```

## 场景八：智能文件分发

```
👤 用户: 把会议纪要发送给所有在线的团队成员

🤖 Claude: 好的，让我先发现在线设备，然后批量发送...

[调用 flix_discover_devices]

发现 4 个在线设备：
1. 小王的 MacBook (在线)
2. 小李的 iPad (在线)
3. 小张的 iPhone (在线)
4. 小陈的 Android (在线)

正在发送文件: ~/Documents/会议纪要.pdf

[批量调用 flix_send_file]

发送进度：
✅ 小王的 MacBook - 完成
✅ 小李的 iPad - 完成
⏳ 小张的 iPhone - 传输中 (82%)
⏳ 小陈的 Android - 等待中

所有文件传输已完成！

传输统计：
- 总文件数: 4
- 成功: 4
- 失败: 0
- 总用时: 25 秒
```

## 高级用法：自动化工作流

### 示例 1: 定时备份

```typescript
// 在 Claude 中配置自动化任务

Claude: 我可以帮你设置自动备份任务。每天下午 6 点，自动将工作目录备份到 NAS 设备。

配置如下：
- 时间: 每天 18:00
- 源目录: ~/Documents/工作文件
- 目标设备: NAS (192.168.1.10)
- 备份类型: 增量备份

是否启用？
```

### 示例 2: 智能路由

```typescript
// 根据文件类型自动路由到不同设备

Claude: 我可以设置智能文件路由规则：

- 📄 文档文件 (.pdf, .doc, .ppt) → 发送到办公室电视
- 📷 图片文件 (.jpg, .png) → 发送到 iPad
- 🎵 音频文件 (.mp3, .wav) → 发送到蓝牙音箱
- 📹 视频文件 (.mp4, .mov) → 发送到智能电视

是否启用智能路由？
```

## 技巧和最佳实践

### 1. 批量操作

```
👤 用户: 把 Downloads 文件夹里所有的 PDF 都发送到 iPad

🤖 Claude: 好的，我来批量处理...

[扫描 Downloads 文件夹]
[过滤 PDF 文件]
[批量发送]

发现 12 个 PDF 文件，正在发送...
```

### 2. 进度监控

```
👤 用户: 后台传输完成了吗？

🤖 Claude: 让我检查所有活动传输...

[调用 flix_get_transfer_status]

当前有 3 个传输任务：
1. 文件A.pdf - ✅ 完成
2. 文件B.zip - ⏳ 78%
3. 文件C.mov - ⏳ 45%
```

### 3. 错误恢复

```
👤 用户: 有个文件传输失败了

🤖 Claude: 让我检查错误详情...

[检查错误日志]

传输失败原因：
- 文件: large_file.iso
- 错误: 连接超时
- 已传输: 2.1 GB / 4.7 GB

是否要重试？
```

---

## 💡 总结

通过 Flix MCP Server，你可以：

✅ 用自然语言控制文件传输
✅ 跨设备无缝协作
✅ 自动化常见任务
✅ 智能管理设备
✅ 安全可控的共享

**现在就试试吧！** 🚀

1. 启动服务器: `npm start`
2. 在 Claude Desktop 中使用
3. 享受智能文件传输体验
