# Shrug

Shrug 是一个基于 Web 的 SSH 客户端，支持终端连接、远程文件管理、SFTP 文件传输、端口转发和多目标配置。项目可以作为浏览器应用运行，也可以通过 Electron 打包为桌面应用。

仓库内部包名、环境变量和兼容标识仍使用 `webssh_rs` / `WEBSSH_RS_*` 命名。

## 技术栈

- **前端**：React 19、TypeScript、Rsbuild、ui-sdk、lucide-react、@ant-design/icons、Zustand、@wterm、Socket.IO Client
- **后端**：Rust、Axum、Tokio、SeaORM、SQLite、russh、socketioxide
- **桌面端**：Electron，启动 Rust 后端并加载其 HTTP 界面
- **格式化与检查**：Biome

## 项目结构

```text
.
├── src-client/       # React 前端
├── src-server/       # Axum 后端和 Rust 测试
├── src-electron/     # Electron 桌面应用
├── scripts/          # 根目录开发和构建编排脚本
├── agents/           # 与具体 AI 工具无关的开发角色说明
├── biome.json        # Biome 配置
└── package.json      # 根目录命令
```

后端的主要模块位于 `src-server/src/apis/`，包括 SSH、SFTP、本地文件系统、目标管理、收藏目录、偏好设置和传输任务。前端组件位于 `src-client/src/components/`。

## 环境要求

- Node.js 22 或更高版本
- pnpm 10 或更高版本
- Rust stable toolchain
- 桌面开发或打包需要 Node.js、Rust 和 Electron builder 所需的平台工具链

## 安装

在仓库根目录执行开发或构建命令即可。编排脚本会按需安装 `src-client/` 和 `src-electron/` 的依赖：

```bash
pnpm dev
```

Electron 依赖单独安装在 `src-electron/`，前端依赖单独安装在 `src-client/`。

如果 Electron runtime 尚未下载，可手动执行：

```bash
cd src-electron
pnpm install
```

## 开发

### 桌面模式

启动前端开发服务器、Rust 后端和 Electron 桌面窗口：

```bash
pnpm dev
```

The Electron embedded server uses port `10086` by default. Set
`WEBSSH_RS_SERVER_PORT` in the root `.env` file to choose another fixed port.
If that port is unavailable, the desktop app falls back to an available port.

### 浏览器模式

只启动 Rust 后端和前端开发服务器，然后在浏览器访问 `http://localhost:<客户端端口>`：

```bash
pnpm run dev:browser
```

### Mock 模式

只启动前端开发服务器，并使用内置 mock API，不启动 Rust 后端：

```bash
pnpm run dev:mock
```

如需修改前端开发端口，可复制 `.env.template` 为根目录的 `.env` 后调整 `WEBSSH_RS_CLIENT_PORT`。

开发脚本会加载项目根目录的 `.env` 文件。桌面模式和浏览器模式默认使用固定的 `10086` 端口，也可以通过 `WEBSSH_RS_SERVER_PORT` 修改；如果端口被占用，server 会回退到系统分配的可用端口。前端开发服务器默认使用 3000 端口，也可以通过 `WEBSSH_RS_CLIENT_PORT` 修改。

### 单独运行前端

```bash
cd src-client
pnpm dev
```

单独运行前端时，默认会把 `/api` 和 `/api/ssh` 代理到 `127.0.0.1:10086`。如果后端使用其他端口，需要先设置环境变量：

```bash
WEBSSH_RS_SERVER_PORT=18080 pnpm dev
```

## 构建和检查

根目录命令：

```bash
pnpm build                # 构建前端、Rust server 并打包 Electron 应用
pnpm build:debug          # 构建带源码映射和 DevTools 的 debug Electron 应用
pnpm build:nobundle       # 构建前端、Rust server 和 Electron unpacked 目录
pnpm gen-icons             # 从设计稿生成 Electron 图标资源
pnpm gen-docs             # 生成 OpenAPI 文档
```

前端命令：

```bash
cd src-client
pnpm build                # 构建前端到 dist/
pnpm preview              # 预览前端生产构建
pnpm test                 # 运行前端测试
pnpm check                # Biome 检查并自动修复
pnpm format               # Biome 格式化
```

后端命令：

```bash
cd src-server
cargo run                 # 启动后端，默认使用系统分配的动态端口
cargo test                # 运行 Rust 测试
cargo fmt --check         # 检查 Rust 格式
```

生产构建时，前端静态文件会被编译进 Rust 后端。构建后的后端可以直接提供前端页面和 API。

## 配置

后端支持以下环境变量：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `WEBSSH_RS_SERVER_PORT` | `10086`（Electron、浏览器开发、独立 server） | 后端监听端口 |
| `WEBSSH_RS_CLIENT_PORT` | `3000` | 前端开发服务器端口（`pnpm dev`） |
| `WEBSSH_RS_DB_PATH` | 系统数据目录下的 `webssh_rs_server/db.sqlite` | SQLite 数据库路径；Electron 会使用应用数据目录中的 `db.sqlite` |
| `WEBSSH_RS_CHECK_SERVER_KEY` | `accept-new` | SSH 主机密钥策略，可选 `accept-new`、`strict`、`disabled` |
| `WEBSSH_RS_TRANSFER_TASK_CONCURRENCY` | `3` | 并行传输任务数量，必须是正整数 |
| `WEBSSH_RS_TRANSFER_CHUNK_SIZE` | `10485760` | 传输分块大小，单位为字节，必须是正整数 |
| `WEBSSH_RS_MAX_FORWARDING_CHANNELS_PER_TARGET` | `100` | 每个 SSH 目标允许的并行 TCP 转发 channel 数量，必须是正整数 |

例如：

```bash
WEBSSH_RS_SERVER_PORT=18080 \
WEBSSH_RS_CHECK_SERVER_KEY=strict \
cargo run --manifest-path src-server/Cargo.toml
```

## API 和文档

后端 API 统一使用 `/api` 前缀，主要接口分组如下：

- `/api/health`：健康检查
- `/api/ssh`：SSH 终端和命令执行
- `/api/ssh_connection`：SSH 连接管理
- `/api/sftp`：远程目录、文件和 SFTP 操作
- `/api/fs`：本地文件系统操作
- `/api/target`：SSH 目标配置
- `/api/favorite_directory`：收藏目录
- `/api/transfer`：上传、下载和传输任务
- `/api/app_state`：应用状态

启动后端后，可以访问：

- `http://127.0.0.1:10086/api-docs`：ReDoc API 文档
- `http://127.0.0.1:10086/api-docs/openapi.json`：OpenAPI JSON

如果端口通过 `WEBSSH_RS_SERVER_PORT` 修改，请将地址中的 `10086` 替换为实际端口。

## 数据库和迁移

后端使用 SQLite 和 SeaORM。服务启动时会自动创建数据库目录、连接数据库并执行迁移。迁移文件位于 `src-server/src/migrations/`。

## 发布

GitHub Actions 会在推送 `v*` 格式的 tag 后构建并创建 GitHub Release，构建目标包括：

- macOS Apple Silicon：`.dmg`
- Windows：NSIS `.exe`
- Linux：`.AppImage`、`.deb` 和 `.rpm`

发布示例：

```bash
pnpm release 0.5.0
git push origin main
git tag v0.5.0
git push origin v0.5.0
```

工作流文件位于 `.github/workflows/release.yml`。Windows 使用 NSIS `.exe`；当前不配置代码签名，Electron 自动更新仅在已配置发布源时启用。

## 许可证

许可证信息见仓库根目录的 [LICENSE](LICENSE) 文件。
