# 目标 5：后端安全与契约重构验证记录

- 日期：2026-12-19
- 范围：用户接口安全、收藏归属与更新、评分更新、上传路径/魔数校验、CORS 白名单、旧接口删除及前端对应调用修正
- 测试方式：将现有 `anicomgo` 克隆为临时库 `anicomgo_goal5_test`（不改动原库），使用重新打包的后端 jar 启动，上传目录指向临时目录，使用 `curl.exe` 执行接口测试；测试结束后删除临时库、上传目录与临时文件。

## 1. 构建与基线测试

| 检查 | 命令 | 结果 |
|---|---|---|
| 后端打包 | `mvn -s .mvn\local-settings.xml -DskipTests package` | **BUILD SUCCESS**，23.845s，68 个源文件编译通过，jar 生成成功 |
| 后端基线测试 | `mvn -s .mvn\local-settings.xml test` | **BUILD SUCCESS**，`Tests run: 1, Failures: 0, Errors: 0`（Spring 上下文加载成功） |
| 前端构建 | `npm run build` | **BUILD EXIT=0**，3081 模块，JS 1247.03 kB / gzip 397.80 kB |
| 前端 lint | `npm run lint` | 60 errors / 1 warning（较目标 2 减少 1 条，剩余历史问题在目标 8/9/10 清理） |

## 2. 接口实测结果（HTTP 状态 + 业务响应码）

### 2.1 收藏越权修复与评分更新

```text
匿名 GET /collections
HTTP=401  {"code":401,"message":"请先登录","data":null}

A 创建收藏 {"animeId":1}
HTTP=200  新增收藏成功（收藏记录 id=6）

A 查询 GET /collections?page=1&size=10&animeId=1
HTTP=200  total=1 records=1 id=6

B 查询 GET /collections?page=1&size=10
HTTP=200  total=0 records=0          # 只能看到自己的收藏

B 查询 GET /collections?page=1&size=10&animeId=1
HTTP=200  total=0 records=0

B 查询 GET /collections/anime/1
HTTP=200  code=404 收藏不存在

A 更新 PUT /collections/anime/1 {"progress":3,"rating":4}
code=200  id=6 progress=3 rating=4

A 仅更新评分 PUT /collections/anime/1 {"rating":5}
code=200  id=6 progress=3 rating=5 idUnchanged=True   # 不再先删后建

A 进度越界 {"progress":999}        code=400 观看进度不能超过总集数
A 评分越界 {"rating":6}            code=400 评分不能大于 5
A 空请求体 {}                       code=400 观看进度和评分不能同时为空
```

### 2.2 用户安全 DTO 与密码泄露修复

```text
PUT /users/me
code=200 username=goaltest_a bio=goal5 bio avatarUrl=/uploads/avatar/demo.jpg hasPasswordField=False
GET /auth/me
code=200 username=goaltest_a bio=goal5 bio hasPasswordField=False hasCreatedAt=True

管理员 GET /admin/users?page=1&size=20&username=goaltest
HTTP=200 code=200 total=2 hasPasswordField=False hasCreatedAt=True sample=goaltest_b
管理员 GET /admin/users/{idB}
HTTP=200 code=200 username=goaltest_b hasPasswordField=False
普通用户 GET /admin/users
HTTP=403 code=403
```

### 2.3 旧接口删除验证

| 请求 | 结果 |
|---|---|
| 管理员 `GET /users?page=1&size=5` | HTTP 200，响应体 `code=404, message=接口不存在` |
| 管理员 `GET /users/{id}` | HTTP 200，响应体 `code=404, message=接口不存在` |
| 管理员 `POST /users/me/avatar` | HTTP 200，响应体 `code=404, message=接口不存在` |
| 匿名 `GET /users` | HTTP 401，`请先登录` |

> 说明：项目统一响应包设计为业务异常通过响应体 `code` 表达，未登录/无权限由 Spring Security 设置 HTTP 401/403。旧接口映射已彻底删除，匿名访问受保护路径返回 401，管理员访问已删除路径返回 404 业务码。

### 2.4 上传相对路径与魔数校验

```text
合法 JPEG（frieren.jpg，type=avatar）
code=200 url=/uploads/avatar/2026/c0cbb95b-ab2b-44af-9dfe-092d3961a1bb.jpg
GET 该 URL：HTTP 200  Content-Type=image/jpeg  size=309100（与源文件 309100 字节一致）

伪造 .jpg（文本内容 + Content-Type: image/jpeg）
{"code":400,"message":"文件类型或内容不受支持","data":null}

JPEG 内容伪装为 .png（Content-Type: image/png）
{"code":400,"message":"文件类型或内容不受支持","data":null}

非法业务类型 type=bad
{"code":400,"message":"文件类型参数不合法","data":null}

匿名上传
{"code":401,"message":"请先登录","data":null}  HTTP 401

上传目录最终文件数：1（仅合法 JPEG 落盘）
```

### 2.5 CORS 白名单

```text
Origin: http://localhost:5173
HTTP/1.1 200 | Access-Control-Allow-Origin: http://localhost:5173

Origin: http://evil.example
HTTP/1.1 403
```

## 3. 环境清理与数据保护

- 临时库 `anicomgo_goal5_test` 已删除，仅保留原有 `anicomgo` 与 `anicomgo_test`。
- 旧库 `anicomgo` 复核未变：`users=3, animes=4, collections=3, comments=3`。
- 临时上传目录已删除，`backend/uploads` 不存在（运行期默认使用相对目录 `uploads`，由 `.gitignore` 排除）。
- `backend/target`、`frontend/dist` 为本地构建产物，未纳入 Git。

## 4. 本次变更文件

**后端**
- 删除：`dto/user/AvatarUploadResponse.java`、`service/AvatarStorageService.java`、`service/impl/AvatarStorageServiceImpl.java`
- 新增：`dto/collection/UpdateCollectionRequest.java`、`service/FileStorageService.java`、`service/impl/FileStorageServiceImpl.java`
- 修改：`common/config/{CorsConfig,SecurityConfig,UploadConfig,UploadProperties}.java`、`common/exception/GlobalExceptionHandler.java`、`controller/{AdminController,CollectionsController,UploadController,UsersController}.java`、`dto/auth/UserProfileResponse.java`、`service/{CollectionsService,UsersService}.java`、`service/impl/{AuthServiceImpl,CollectionsServiceImpl,UsersServiceImpl}.java`、`application.yml`、`.env.example`

**前端**
- `services/authService.ts`：恢复会话改调 `GET /auth/me`
- `services/userService.ts`：收藏更新改用 `PUT /collections/anime/{animeId}`；用户 DTO 映射（驼峰→前端模型）
- `services/fileService.ts`：上传支持 `type` 参数（common/avatar/poster）
- `context/AuthContext.tsx`：新增 `updateUser` 同步本地登录用户
- `pages/ProfilePage.tsx`：上传头像使用 `type=avatar`，资料更新提交 `{username, avatarUrl, bio}` 并同步上下文；支持 WebP
- `pages/AnimeDetailPage.tsx`：评分更新改为新契约
- `pages/admin/AnimeMgt.tsx`：海报上传使用 `type=poster`
