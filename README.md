# 技能图谱 · Skill Atlas

一款面向 DeepSeek Harness（DSH）的 Skill 可视化管理插件。它把散落在 DSH 与 Codex 目录里的 Skills 汇成一张可读、可改、可协作的工作台：**左边选 Skill，中间看用途图谱并局部编写，右边和 AI 一起把 Skill 写清楚**；也可以直接粘贴 GitHub 链接安装 Skill。

> 兼容目标：DSH `^0.4.0-rc.1`（已验证 0.4.0-rc.1）。界面语言：简体中文、English（跟随 DSH 语言设置）。

## 它解决什么

管理 Skill 不应该只是在文件树里翻 `SKILL.md`。Skill Atlas 把每个 Skill 变成一张“用途图谱”：

- **根节点**：这个 Skill 叫什么、有多少章节、正文多长。
- **描述与触发时机**：它做什么、什么时候该用；来自 frontmatter。
- **章节节点**：`SKILL.md` 的 Markdown 标题树。父节点只拥有自己的引言文字，子章节保持原位。
- **资源节点**：`scripts/`、`references/`、`assets/` 等附带文件一览（只读，不执行）。

点击描述、触发时机或章节的卡片（以及任意子章节），下方立即出现**局部编辑器**：描述、触发时机、版本、某个章节的标题与引言，都可以单独修改并保存。保存会精确写回原 `SKILL.md` 的对应片段，而不是整篇重排。资源卡片只读列出附带文件，不提供编辑。

## 六个核心能力

### 1. 图形化看清 Skill 的用途

图谱自动从 `SKILL.md` 生成，不需要手写额外的节点配置。内容较长时卡片只显示摘要；点击可编辑节点可在下方查看、编辑完整文字，资源节点只读。窗口变窄时自动切换为单列。图谱不引入外部图表库，也不访问网络。

### 2. 局部编写与精确保存

- **描述 / whenToUse / version**：点击根节点或对应卡片，按 frontmatter 字段保存。
- **章节节点**：修改一个标题及其自己的引言文字；子章节、相邻章节、代码围栏内容和无关文字保持不变。
- **无标题正文**：没有 Markdown 标题的 Skill 会得到一个“正文”节点。
- **完整文档**：右上角“完整文档”打开整篇 `SKILL.md` 编辑器。保存前重新校验必填字段；`name` 不可通过此入口改变，需要改名请新建。如果下方节点编辑器有未保存的草稿，打开完整文档前会先弹出放弃草稿确认，不会静默丢失。
- **安全写入**：保存前用 SHA-256 校验文件版本，外部已修改时返回冲突而不是静默覆盖；使用同目录临时文件 + 原子重命名；保留 CRLF/LF 与 BOM；单个 `SKILL.md` 上限 2 MiB。
- **Ctrl / ⌘ + S** 在局部编辑器与完整文档编辑器中均可保存。

### 3. 右侧 AI 编写伙伴

右侧栏直接使用 DSH 当前默认模型，通过 Host 的 `llm.stream` 调用，**不需要另外填写 API Key**。请求沿用完整模型选择（provider、model、reasoning effort），不额外限制 `maxTokens` 或覆盖温度，输出长度等参数由 DSH 的模型适配器默认值决定，与 DSH 自己的对话一致。

- AI 能看到当前 Skill 的完整内容、DSH/Codex 可用性、版本、GitHub 状态，以及你在图谱里选中的节点——包括尚未保存的草稿文字。
- 可以从空状态快捷按钮开始：找出最值得改的地方、优化当前节点、检查歧义与遗漏、补一个示例。
- 当 AI 建议具体修改时，它返回一个结构化的修改提案。界面并排显示修改目标、**当前文字**与**修改后文字**供你对比，只有你点击「应用此修改」才会写入文件。
- 应用前会再次校验文件版本，避免把基于旧内容的建议覆盖到新文件上。编辑器有未保存草稿时，应用会被阻止并提示先保存/还原。
- 提案支持：`description`、`whenToUse`、`version`、单个章节正文（可带新标题）、追加新章节、完整文档。
- 对话只保存在当前浏览器（按 Skill 隔离）；清空对话前会二次确认，输入框中的未发送草稿会单独保留。不会上传到除你配置的模型提供方之外的任何服务。

### 4. 同时看清可用性与版本

列表中的每一行，以及选中 Skill 的顶部状态条，都会显示：

| 状态 | 判断口径 |
|---|---|
| **DSH 是否可用** | 合并 DSH `ctx.skills.list()` 在当前根上下文返回的注册表条目，以及 DSH 本机文件提供方扫描的目录：项目根 `.dsh/skills`、`.agents/skills`，用户 `$DSH_HOME/skills`、`$DSH_AGENTS_HOME/skills`。还会检查 `disable-model-invocation` 与 `user-invocable` 两个调用开关。 |
| **Codex 是否可用** | 位于 Codex 可发现目录：仓库 `.agents/skills`、用户 `~/.agents/skills`、管理目录 `/etc/codex/skills`（非 Windows）、内置 `.system`，并兼容本机旧式 `$CODEX_HOME/skills`。Codex 侧只判断“位于可发现目录且 frontmatter 含 name + description”，不读取 Codex 的禁用配置。 |
| **GitHub 同步** | 对 Skill 所在目录/文件做路径限定的 `git status`；需要仓库在 `github.com` 有远端；通过 `git ls-remote` 对比当前分支远端 HEAD 与本地 HEAD，并结合上游领先/落后计数区分“已同步 / 有本地修改 / 待推送 / 有更新 / 已分叉 / 未同步 / 未确认”。不是 Git 客户端：不会 fetch、pull、commit 或 push。内置/只读 Skill 显示“内置只读”。 |
| **版本** | 读取 `version`，其次 `metadata.version`；没有标注时显示“未标注”。点击根节点即可写入或修改 `frontmatter.version`。 |

补充口径：

- DSH 内置 Skills 以 DSH 的 Skill 服务在根上下文实际返回的条目为准；只为可见条目读取 frontmatter，不会为了展示去猜测安装包版本。仅在某个 agent preset 作用域内注册的内置 Skills（例如预设私有技能）不一定会出现在这里。没有声明版本的 Skill 如实显示“未标注”。
- 同名 Skill 出现在多个位置时会合并为一行，并列出每个副本；`DSH` 与 `Codex` 的可用性按副本汇总。被更高优先级同名 Skill 覆盖的 DSH 副本会标注出来。
- GitHub 同步状态针对**当前主副本**（优先可写、优先 DSH 用户目录）。其他副本的状态可在「位置」弹窗查看。
- 私有仓库依赖本机 Git 凭据；无法连接时显示“未确认”，不会弹出凭据输入。未安装 `git` 时显示“缺少 Git”。
- 需要在 GitHub 上真正发布或更新时，请使用你惯用的 Git 工具；本插件只做状态检测，不会偷偷联网推送。

### 5. 新建、位置管理与彻底删除

- **新建 Skill**：选择位置，填写 name、description、whenToUse、version 和可选初始正文，生成合法的 `SKILL.md`。默认选中共享 Agent 目录 `~/.agents/skills`，创建后 DSH 与 Codex 都能发现。
- **位置**：查看同名 Skill 的所有副本、路径、DSH/Codex 可用性、可写/只读、Git 状态。
- **彻底删除**：
  1. 弹窗列出该 Skill 的全部可写副本，默认全选；只读/内置副本单独列出并明确不会被删除。
  2. 明确列出将被递归删除的目录（含 `scripts/`、`references/`、`assets/` 等全部文件），说明不会进入回收站。
  3. 必须输入完整 Skill 名称后按钮才可用；后端再次校验名称与路径归属。
  4. 删除所选副本并验证其确实不存在；同时清除该 Skill 在当前浏览器里的 AI 对话记录。插件不保留隐藏备份或回收站副本。
  5. 如果同名 Skill 在 DSH 与 Codex 位置各有一份可写副本，默认会一起选中并删除；只有当没有任何副本保留时，完成提示才是“已彻底删除”。若你取消勾选，或仍有只读副本，界面会明确说明该 Skill 还有副本保留。
  6. 符号链接副本只删除链接本身，不跟随删除链接指向的外部目录。

只有位于受管理且可写的 Skill 根目录中的条目才可删除。出现在列表中的 DSH 内置 / 引擎只读条目、Codex `.system` 内置 Skills，以及任何受保护的副本都会被拒绝修改和删除。

### 6. 从 GitHub 链接安装 Skill

点左侧栏的「从 GitHub 安装」。弹窗会尝试读取剪贴板里的第一个 `github.com` / `raw.githubusercontent.com` 链接，发现后**自动填入并开始解析**；如果剪贴板没有链接或浏览器拒绝读取，直接粘贴到输入框，再点「解析链接」即可。

支持的链接形式：

- `https://github.com/owner/repo`（默认分支；如果仓库根有 `SKILL.md` 就是这个 Skill，否则递归列出仓库里的 Skills）
- `https://github.com/owner/repo/tree/<分支或标签>/<文件夹>`（文件夹本身有 `SKILL.md` 时只列出它，否则列出其下全部 `SKILL.md`）
- `https://github.com/owner/repo/blob/<分支或标签>/<路径>/SKILL.md`（含 `?plain=1`、`#L…`）
- `https://raw.githubusercontent.com/owner/repo/<分支或标签>/<路径>/SKILL.md`
- 分支名带 `/`、tag，以及完整 40 位提交 SHA 的链接；不支持的页面链接（如 Issues、Releases）会给出明确提示

解析流程和安全边界：

- 解析前只接受 **HTTPS** 的 `github.com` / `raw.githubusercontent.com` 链接；拒绝带账号密码的 URL、非 GitHub 域名和不安全路径片段。
- 使用本机 `git` 浅克隆（`--depth 1`）到系统临时目录，解析完成、失败或取消后立即删除；不会把仓库加入当前工作区。关闭弹窗或修改链接时会通知 Host 并中止正在进行的 Git 命令。仓库较大或网络较慢时可能需要半分钟以上，Git 命令有 30 秒（引用查询）与 90 秒（克隆）超时。
- 预览列出仓库、分支/标签、路径、提交、每个候选的 `name` / `description` / `version` / 文件数 / 大小，以及不可安装原因：frontmatter 不合法、缺少描述、与现有 Skill 同名、仓库内重名、超过限制等。候选右侧可展开，查看 `SKILL.md` 内容节选（最多 12,000 字符）和文件清单（最多前 60 个；安装时复制完整集合）。
- 一次最多列出 80 个候选；单个 Skill 最多 1800 个文件、25 MB，`SKILL.md` 最多 2 MiB；超出范围的候选会标为不可安装。解析阶段不执行仓库脚本。
- **安装第三方 Skill 意味着信任它的说明和随附脚本。** 安装后 `SKILL.md` 会指导 Agent，随附脚本可能按说明被调用；请先展开预览确认内容和来源，再安装你信任的仓库。
- 可勾选多个 Skill 批量安装；默认全选所有可安装项。目标位置沿用「新建 Skill」的根目录选项，默认是共享 Agent 目录（DSH 与 Codex 都能发现）。
- 安装前后端重新克隆并校验：必须与预览时的提交一致（分支刚更新会提示「重新解析」），再次检查重名与有效期。若目标目录已存在或安装失败，会**回滚整批**，不会留下半装好的 Skill。
- 只复制普通文件和目录：跳过符号链接、`.git`、`node_modules`（POSIX 上保留可执行位）。不初始化 Git 子模块，也不拉取 Git LFS 大文件（它们会保持指针文件）。
- 同名冲突默认拒绝安装，不会静默覆盖；冲突候选会标出现有位置和恢复提示。想更新已有 Skill，请先在列表里彻底删除旧副本，再重新解析安装。

## 怎么打开

安装并在当前 profile 启用 `dsh-skill-atlas` 后，DSH 左侧栏会出现一个**技能图谱**图标（从一个根节点分出三条分支的节点地图）。点击它即可打开全宽主面板；它不是设置页的子标签，不依赖某个会话。面板左侧顶部有「新建 Skill」和「从 GitHub 安装」两个入口。

面板是 `main` 面板（key `skill-atlas`），同时注册了 `sidebar.panellist` 入口。左侧列表可以搜索名称、描述、路径，或按全部 / 可编辑 / DSH / Codex 筛选。顶部刷新按钮会重新扫描目录并查询 GitHub 远端。

## 数据与隐私

- 读取的路径：DSH 与 Codex 的 Skill 根目录（见上）、DSH 的 Skill 注册表，以及 DSH `workingDirectory.defaultDirectory`（面板底部简称为“默认目录”）。在这个目录下查找项目级 Skill 时，项目根是包含 `.git` 的最近祖先；没有则使用这个默认目录。
- 写入的路径：只在你通过弹窗确认的 Skill 文件、新建目录或 GitHub 安装目标中写入，且每次操作都会重新扫描验证路径确实属于受管理根目录。GitHub 安装只写入所选根目录下的 `<skill-name>/` 直接子文件夹；克隆的仓库只在系统临时目录短暂存在，随后删除。
- AI 对话：请求经过 DSH 当前默认 LLM 提供方；对话历史存在当前浏览器的 `localStorage`（键 `skill-atlas:chat:v1:<skill-name>`），不写入 Skill 目录。清空对话或彻底删除 Skill 会清除它。
- 联网：AI 请求由 DSH 的 LLM 服务发出；GitHub 同步检测在需要时执行 `git ls-remote` 到仓库远端；安装功能只访问你提供的 GitHub 仓库（`git ls-remote` / 浅 `git clone`）。插件自身没有遥测、CDN 资源或其它网络请求。
- 插件**不执行** Skill 目录里的任何脚本；脚本只是作为资源被列出或安装。安装后的 Skill 可能指导 Agent 调用随附脚本，所以安装第三方 Skill 前请先展开预览确认内容与来源。

## 安装与卸载

本仓库就是一个本地 DSH bundle，已包含构建好的 client 产物（`lib/client.js`）。

安装步骤：

1. `git clone https://github.com/JackWangSIA/dsh-skill-atlas.git`
2. 在 DSH 的 **Plugins** 页面使用 **Add plugin** 选择克隆下来的目录；或在拥有插件管理工具的环境里对它执行 `plugin_manager install_bundle`。
3. 启用 `dsh-skill-atlas`，左侧栏会出现「技能图谱」入口。

不要在 profile 里手工编辑 `cordis.patch.yml`。如果修改了插件源码，请先按下方「开发」一节重新构建，再重新加载插件。

卸载 bundle 只会停用并移除插件本身，**不会删除你的任何 Skill**。反过来，卸载插件也不会恢复已经被你确认删除的 Skill。

## 开发

```powershell
cd dsh-skill-atlas
pnpm install
pnpm run build    # 构建 lib/client.js
pnpm test         # 运行 Node 内置测试
pnpm run check    # 清单、本地化、静态资源与构建产物检查
```

源码结构：

```text
lib/index.js             Host 入口：注册 /api/skill-atlas 路由
lib/host/core.js         Skill 解析、局部编辑、提案解析、远程地址脱敏
lib/host/installer.js    GitHub 链接解析、浅克隆、候选发现、安全复制与回滚
lib/host/service.js      目录扫描、DSH/Codex 状态、Git 状态、AI 对话、创建与删除
src/client.jsx           Client 入口：locale、样式、侧栏图标、main 面板
src/app.jsx              面板 React 组件
src/styles.js            全部主题 token 样式
src/i18n.js              zh / en 文案字典
test/                    Node 内置测试
```

Client 由 `scripts/build.mjs` 用 esbuild 打成 DSH 的懒加载模块（`window.__ModuleLoader__.load`），React 由浏览器模块表提供，不重复打包。

## 已知边界

- 当前面板用于查找项目级 Skill 的目录是 DSH `workingDirectory.defaultDirectory`，**不会**跟随你正在查看的会话或侧边栏中的其他工作区切换，也没有额外的多工作区选择器。用户级根（`$DSH_HOME/skills`、`~/.agents/skills`、`~/.codex/skills`）不受影响；如果项目 Skill 位于别的工作区，请把它放到共享 Agent 目录或 DSH 用户目录。
- 自定义 DSH 技能根（`customSkillDirs`）如存在于引擎注册表中，会以只读 DSH 条目展示；Skill Atlas 只直接扫描上列默认根目录，不替它们擦写或删除。
- DSH 的目录监视器通常会自动发现更改；Skill Atlas 自己不常驻轮询，手工刷新会重新读取磁盘。
- 根上下文之外的 DSH 预设私有 Skills 不一定会被列出；Skill Atlas 不修改 agent preset，也不会把预设私有技能误标为用户可删除的文件。
- GitHub 安装依赖本机 `git` 和网络；私有仓库使用系统已有的 Git 凭据，不弹出账号密码提示。仓库很大时初次解析可能较慢，超过 Git 超时时间会报错并清理临时目录。
- 安装只接受单仓库的 GitHub 页面或 raw 链接；私有仓库需要本机已有可用的 Git 凭据。不会解析网页抓取、Release 附件、任意 Git 主机或 zip URL。
- Codex 的 `[[skills.config]]` 禁用项不会被解析进可用性判断；“未发现”只表示不在可发现目录中。
- 版本号只是 frontmatter 的字符串字段，不参与 SemVer 比较或升级流程。
- AI 修改以文件写入为边界；同一节点内的文字改动保留 Markdown 原样，不保证规范化排版。
- 完整文档编辑器不改变 `name`。要重命名，请新建后删除旧 Skill。

## 许可

[MIT](LICENSE)
