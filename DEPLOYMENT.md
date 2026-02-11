# NVH 计划工具 - 云端部署指南

本指南提供了将 NVH 计划管理工具部署到云端的多种方案。

## 方案一：Render 部署（推荐 - 免费且简单）

Render 支持 WebSocket，有慷慨的免费套餐，非常适合这个项目。

### 步骤：

1. **准备 GitHub 仓库**
   ```bash
   cd C:\Users\wupan\nvh-plan-tool
   git init
   git add .
   git commit -m "Initial commit"
   ```

2. **推送到 GitHub**
   - 在 GitHub 上创建新仓库：https://github.com/new
   - 仓库名称：`nvh-plan-tool`
   - 设为 Public 或 Private
   - 不要初始化 README、.gitignore 或 license

   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/nvh-plan-tool.git
   git branch -M main
   git push -u origin main
   ```

3. **在 Render 部署**
   - 访问 https://render.com
   - 点击 "Get Started" 注册/登录（可用 GitHub 登录）
   - 点击 "New +" → "Web Service"
   - 连接你的 GitHub 仓库
   - 配置：
     - **Name**: `nvh-plan-tool`
     - **Environment**: `Node`
     - **Build Command**: `npm install`
     - **Start Command**: `npm start`
     - **Instance Type**: `Free`
   - 点击 "Create Web Service"

4. **等待部署完成**
   - 部署需要 2-5 分钟
   - 完成后会得到一个 URL，如：`https://nvh-plan-tool.onrender.com`

### Render 免费套餐限制：
- ✅ 完全免费
- ✅ 支持 WebSocket
- ✅ 自动 HTTPS
- ⚠️ 15 分钟不活动后会休眠，访问时需要 30 秒唤醒
- ✅ 750 小时/月运行时间

---

## 方案二：Railway 部署（推荐 - 更快速度）

Railway 提供更好的性能，不会休眠。

### 步骤：

1. **准备 GitHub 仓库**（同上，如已完成则跳过）

2. **在 Railway 部署**
   - 访问 https://railway.app
   - 点击 "Start a New Project"
   - 选择 "Deploy from GitHub repo"
   - 授权并选择 `nvh-plan-tool` 仓库
   - Railway 会自动检测配置
   - 点击 "Deploy Now"

3. **配置域名**
   - 部署完成后，在 Settings 中
   - 点击 "Generate Domain"
   - 会得到形如 `nvh-plan-tool.up.railway.app` 的域名

### Railway 免费套餐限制：
- ✅ $5 免费额度/月
- ✅ 支持 WebSocket
- ✅ 不会休眠
- ✅ 更快的响应速度
- ⚠️ 超过免费额度后需付费

---

## 方案三：Vercel 部署（需要修改）

Vercel 主要为静态网站和 Serverless 设计，不太适合此项目的 WebSocket 需求。

**不推荐**，因为：
- WebSocket 支持有限
- 需要改造为 Serverless 架构
- 数据持久化需要外部数据库

---

## 方案四：自有服务器部署（完全控制）

如果你有自己的云服务器（阿里云、腾讯云、AWS EC2 等）。

### 步骤：

1. **连接到服务器**
   ```bash
   ssh user@your-server-ip
   ```

2. **安装 Node.js**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

3. **克隆项目**
   ```bash
   cd /var/www
   git clone https://github.com/YOUR_USERNAME/nvh-plan-tool.git
   cd nvh-plan-tool
   npm install
   ```

4. **使用 PM2 管理进程**
   ```bash
   sudo npm install -g pm2
   pm2 start server.js --name nvh-tool
   pm2 save
   pm2 startup
   ```

5. **配置 Nginx 反向代理**
   ```bash
   sudo nano /etc/nginx/sites-available/nvh-tool
   ```

   添加配置：
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;

       location / {
           proxy_pass http://localhost:3500;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

   启用站点：
   ```bash
   sudo ln -s /etc/nginx/sites-available/nvh-tool /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

6. **配置 SSL（可选但推荐）**
   ```bash
   sudo apt-get install certbot python3-certbot-nginx
   sudo certbot --nginx -d your-domain.com
   ```

---

## 推荐方案对比

| 平台 | 优点 | 缺点 | 适用场景 |
|------|------|------|----------|
| **Render** | 完全免费、简单、支持 WebSocket | 休眠延迟 | 个人使用、小团队 |
| **Railway** | 不休眠、速度快、易用 | 免费额度有限 | 频繁使用、小团队 |
| **自有服务器** | 完全控制、无限制 | 需要运维知识 | 企业使用 |

---

## 部署后注意事项

1. **数据备份**：定期备份 `data/plans.json` 文件
2. **安全性**：如需要，可添加用户认证
3. **监控**：使用平台提供的监控功能查看运行状态
4. **自定义域名**：可以在部署平台绑定自己的域名

---

## 故障排查

### 问题：WebSocket 连接失败
- 确认平台支持 WebSocket
- 检查防火墙设置
- 查看服务器日志

### 问题：数据丢失
- 云平台的文件系统可能不持久化
- 考虑使用数据库（MongoDB、PostgreSQL）
- 定期导出 JSON 备份

### 问题：应用休眠
- 使用 UptimeRobot 等服务定期访问保持唤醒
- 或升级到付费套餐

---

## 需要帮助？

如有问题，请查看：
- Render 文档：https://render.com/docs
- Railway 文档：https://docs.railway.app
- 项目 Issues：https://github.com/YOUR_USERNAME/nvh-plan-tool/issues
