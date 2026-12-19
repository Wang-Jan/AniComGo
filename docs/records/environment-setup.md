# 目标 7 软件环境安装记录（WSL2 + Ubuntu + Valkey + Docker Engine + Nginx）

- 日期：2026-12-19 ～ 2026-12-20
- 目的：为 Redis 缓存与后续部署准备本机中间件环境。
- 方案调整：原计划安装 Docker Desktop，但实测官方安装包 619MB、直连速度约 0.17MB/s（预计约 1 小时），且其许可为专有软件；改为 **WSL2 + Ubuntu 24.04 + 开源 Valkey 7.2 + 开源 Docker Engine/Compose + Nginx**。该方案更符合指导书“Redis 7.2 或 Valkey、开源免费”的要求，且完全脚本化、无 GUI 登录步骤。

## 1. 最终环境清单

| 组件 | 版本/位置 | 状态 |
|---|---|---|
| WSL | 3.0.5.0（内核 6.18.58.1-1，WSLg 1.0.79） | 已安装并生效 |
| WSL Linux 发行版 | Ubuntu 24.04 LTS（Noble Numbat），WSL2 | 已导入 `C:\Users\31216\AppData\Local\WSL\Ubuntu-24.04` |
| Ubuntu 默认用户 | `root`（通过 `/etc/wsl.conf` 设置 `[user] default=root`） | 已生效 |
| systemd | `systemctl is-system-running` = `running` | 已启用 |
| 缓存中间件 | **Valkey Server 7.2.14**（`valkey-server 7.2.14+dfsg1-0ubuntu0.1`，Redis 7.2 分支的开源 BSD-3 替代） | `active / enabled`，监听 `127.0.0.1:6379` |
| 容器引擎 | Docker Engine 29.1.3（`docker.io 29.1.3-0ubuntu3~24.04.2`） | `active / enabled` |
| Compose 插件 | Docker Compose v2.40.3 | 已安装 |
| Nginx | nginx 1.24.0（Ubuntu 包） | `active / enabled`，监听 80 |
| MySQL | 本机 Windows MySQL 8.0.44 | 运行中；`anicomgo` 已重置为 13 表新库 |

## 2. 安装过程摘要

1. 提权启用 Windows 功能（DISM 返回 3010，需重启）：
   - `Microsoft-Windows-Subsystem-Linux` → Enabled
   - `VirtualMachinePlatform` → Enabled
2. 通过 winget 安装 `Microsoft.WSL 3.0.5`。下载由 AppInstaller 完成（Stage 成功），因功能待重启导致 winget 注册环节挂起；**重启 Windows 后自动注册成功**，`wsl --version` 正常。
3. WSL 发行版安装：`wsl --install -d Ubuntu-24.04 --web-download` 因 `raw.githubusercontent.com` 访问超时失败，改用官方 rootfs 手动导入：
   - 下载：`https://mirror.nju.edu.cn/ubuntu-cloud-images/wsl/releases/24.04/current/ubuntu-noble-wsl-amd64-wsl.rootfs.tar.gz`（356,739,129 字节，约 6MB/s，66 秒完成）
   - SHA256 校验：`8251e27ffff381a4af5f41dcb94d867de3e0d9774a9241908ab34555d99315ea`（与官方 SHA256SUMS 一致）
   - 导入：`wsl --import Ubuntu-24.04 C:\Users\31216\AppData\Local\WSL\Ubuntu-24.04 <rootfs.tar.gz> --version 2`
   - 导入结果：`Ubuntu 24.04 LTS`，内核 `6.18.58.1-microsoft-standard-WSL2`
4. 配置 `/etc/wsl.conf`（`systemd=true`、默认用户 root、自动挂载与 DNS）并将 apt 源切换为南京大学镜像 `http://mirror.nju.edu.cn/ubuntu`（原 `archive.ubuntu.com` 在国内较慢）。
5. 在 Ubuntu 内安装：
   ```bash
   apt-get update
   apt-get install -y --no-install-recommends valkey-server nginx docker.io docker-compose-v2
   ```
6. `wsl --shutdown` 后重新启动，systemd 自动拉起 `valkey-server`、`docker`、`nginx`。

## 3. 实测验证结果

```text
=== WSL ===
Ubuntu-24.04  Stopped/运行中   VERSION 2
WSL 版本: 3.0.5.0 | 内核: 6.18.58.1-1

=== 服务状态（Ubuntu 内） ===
systemctl is-system-running -> running
valkey-server: active / enabled
docker:        active / enabled
nginx:         active / enabled
valkey-cli ping -> PONG
valkey-server --version -> Server v=7.2.14
docker --version -> Docker version 29.1.3
docker compose version -> Docker Compose version v2.40.3
nginx -v -> nginx version: nginx/1.24.0 (Ubuntu)
docker info -> ServerVersion 29.1.3, storage=overlayfs, cgroup=systemd

=== Windows 侧访问 WSL 服务 ===
TCP 127.0.0.1:6379 -> PING 返回 +PONG
http://127.0.0.1/ (Nginx 默认页) -> HTTP 200 (615 bytes)
```

## 4. 日常启停说明

WSL2 的 systemd 会在发行版启动时自动启动 Valkey、Docker、Nginx。Windows 重启后只需先触发一次 WSL 启动：

```powershell
# 启动 WSL（systemd 自动启动其中服务）
wsl -d Ubuntu-24.04 -u root -- true

# 常用检查/控制
wsl -d Ubuntu-24.04 -u root -- valkey-cli ping
wsl -d Ubuntu-24.04 -u root -- systemctl status valkey-server --no-pager
wsl -d Ubuntu-24.04 -u root -- systemctl restart valkey-server
wsl -d Ubuntu-24.04 -u root -- systemctl stop valkey-server
wsl -d Ubuntu-24.04 -u root -- docker ps
wsl -d Ubuntu-24.04 -u root -- bash -lc "cd /mnt/c/Users/31216/Desktop/AniComGo && docker compose ..."
```

- 后端默认连接 `localhost:6379`（Valkey），无需密码（仅本机开发；WSL 内 Valkey 绑定 `127.0.0.1`，通过 WSL2 localhost 转发供 Windows 访问）。
- Docker 镜像与数据位于 WSL 发行版虚拟磁盘内；Windows 项目目录挂载在 `/mnt/c/Users/31216/Desktop/AniComGo`。
- 若需彻底卸载环境：`wsl --unregister Ubuntu-24.04`，不会影响 Windows 系统。

### 4.1 WSL 空闲关闭导致 Valkey 停止的修复

实测发现 Windows 端执行一次性 `wsl` 命令后，若没有保持 WSL 前台会话，WSL2 虚拟机可能在空闲后自动关闭，导致 `localhost:6379` 连接被拒绝（后端会记录 Lettuce `Connection refused` 并按缓存降级逻辑回源数据库）。

- 已在 `C:\Users\31216\.wslconfig` 增加：
  ```ini
  [wsl2]
  vmIdleTimeout=86400000
  ```
  将 VM 空闲关闭延长到 24 小时；`wsl --shutdown` 后重新启动验证 `valkey-cli ping -> PONG`，Windows `127.0.0.1:6379` 可连接。
- 长跑测试或演示时，可额外保持一个 WSL 会话：
  ```powershell
  Start-Process wsl.exe -ArgumentList '-d','Ubuntu-24.04','-u','root','--','sleep','infinity' -WindowStyle Hidden
  ```
  演示结束后结束该进程即可（目标 12 会在部署脚本中统一处理服务拉起与健康检查）。

## 5. 旧库重置与清理

- 旧库 `anicomgo` 已先备份到 `C:\Users\31216\AppData\Local\Temp\anicomgo_legacy_backup_20261219_232833.sql`（本地临时备份，未入库），随后用 `database/schema.sql` + `database/seed.sql` 重建。
- 新库校验：`users=2, animes=5, anime_tags=11, characters=15, voice_actors=12, collections=0, comments=0`。
- 默认配置（不设置 `DB_URL`）启动后端并请求 `GET /animes/1` 返回 `code=200 title=孤独摇滚！ tags=日常,音乐 studios=CloverWorks chars=3 vas=3`，说明新库与默认配置可用。
- 安装用 rootfs 压缩包（约 357MB）、Docker Desktop 半成品下载与临时脚本已删除；旧库备份保留供需要时回滚。
