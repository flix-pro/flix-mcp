# 使用 Node.js 20 作为基础镜像
FROM node:20-alpine

# 设置工作目录
WORKDIR /app

# 复制 package.json 和 package-lock.json
COPY package*.json ./

# 安装依赖
RUN npm ci --only=production

# 复制源代码
COPY . .

# 构建 TypeScript
RUN npm run build

# 创建下载目录
RUN mkdir -p /app/downloads

# 暴露端口
EXPOSE 8765 5007/udp

# 设置环境变量
ENV NODE_ENV=production
ENV PORT=8765
ENV DOWNLOAD_DIR=/app/downloads

# 启动服务
CMD ["node", "dist/index.js"]
