# 星焰考试看板（仓库总览）

星焰考试看板的完整源码与资源仓库，包含前端项目与视觉资源。

| 站点 | 地址 |
| --- | --- |
| 主站 | <https://eb.yanhuoyiyou.cn/> |
| 香港节点 | <https://eb.starflameleap.com/> |
| 仓库（GitHub） | <https://github.com/StarFlame-Studio/StarFlame-Examboard> |
| 仓库（Gitee） | <https://gitee.com/starflame-studio/starflame-examboard> |

## 目录结构

```
星焰考试看板/
├── 星焰考试看板前端/          # 前端主项目（Vue 3 + Vuetify 3 + Vite）
│   ├── src/                  # 页面、组件、配置存储与设置
│   ├── public/               # 图标等静态资源
│   ├── scripts/              # 构建辅助脚本（如有）
│   ├── dist/                 # 生产构建产物（与线上部署内容一致）
│   ├── index.html
│   ├── package.json
│   └── README.md             # 前端项目详细说明（视觉来源、字段结构、参数联动）
├── logo/                     # 设计稿、图标对比与原始 SVG 资源
└── 星焰考试看板后端/          # 预留目录（当前未使用）
```

## 开发与构建

```bash
cd 星焰考试看板前端
npm install
npm run dev        # http://localhost:3031
npm run typecheck
npm run build      # 产物输出到 dist/
```

## 部署

`dist/` 为纯静态产物，上传即可：

| 节点 | 站点根目录 |
| --- | --- |
| 主站 60.205.124.80 | `/www/wwwroot/星焰考试看板/星焰考试看板前端/` |
| 香港 189.105.80.134 | `/www/wwwroot/星焰考试看板/星焰考试看板前端/` |

## 与星焰作业板的联动

作业板「考试配置」页点击打开考试看板时，会通过 URL 参数把配置与课铃偏移带给本看板，本看板在挂载前应用并进入全屏看板路由：

| 参数 | 含义 |
| --- | --- |
| `cfg` | base64url(JSON) 考试配置 |
| `off` | 当前课铃偏移（秒） |
| `aon` | `1/0` 是否开启每日自动偏移 |
| `aoff` | 每日自动偏移增量（秒） |
| `base` | 自动偏移起算日 `YYYY-MM-DD` |

浏览器 `postMessage` 类型：`starflame-exam-board:exit`（网页内退出到作业板）、`starflame-exam-board:reenter`（作业板重新进入全屏）。

## 时间的两个口径

| 用途 | 取值 |
| --- | --- |
| 屏幕时钟、日期 | 服务器校时后的**真实时间**，不含任何用户偏移 |
| 考试开始/结束判断、倒计时、「剩余时间」 | 真实时间 + 设置里的**时间偏移/自动偏移**（即作业板传来的课铃偏移 `off`/`aoff`） |

偏移只作用于考试状态与倒计时，屏幕上的时钟始终是真实时间；倒计时精确到秒，逐秒刷新。

## 变更记录

- 2026-12-16：倒计时（距开考 / 剩余时间）改为精确到秒；时间偏移改为只影响考试开始、结束判断，屏幕时钟不再随偏移变化。
- 2026-12-15：首次上传仓库；包含与作业板联调的打开链接参数、全屏重进与每日偏移累计改动。
