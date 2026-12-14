# 在本地查询早期投资机构与创业福利

这个只读 MCP 服务从仓库附带的[公开数据快照](data/manifest.json)中查找投递入口、商业计划书格式和云服务商的申请条件。查询时无需密钥，也不会联网。客户端仍可能保存对话或将提示词发送给模型。请只输入公开的机构名称或主题，不要粘贴商业计划书、邮箱、邀请码或私人链接。

## 安装与试用

使用 Node.js 22 或更新版本，在仓库根目录运行以下命令。首次安装依赖需要联网，之后可以离线使用。

```sh
cd research
npm ci --ignore-scripts --no-audit --no-fund
npm run verify
npm test
node search.mjs find_pitch_routes '{"query":"Precursor Ventures"}'
node search.mjs find_pitch_routes '{"channel":"pitch_email","guideOnly":true,"limit":3}'
node search.mjs find_pitch_routes '{"historicalStage":"pre-seed","ledOnly":true,"guideOnly":true}'
node search.mjs find_co_investors '{"backer":"Kima Ventures","repeatOnly":true}'
node search.mjs find_startup_credits '{"query":"AWS"}'
node search.mjs find_backer_mentions '{"organization":"Y Combinator","provider":"Plivo"}'
node search.mjs read_creditable_program
```

在 MCP 客户端中添加 stdio 服务。将示例路径换成本机的绝对路径。在 research 目录运行 `node -p "require('node:path').resolve('server.mjs')"` 可以查看实际路径。

```json
{
  "mcpServers": {
    "creditable-local-research": {
      "command": "node",
      "args": ["/absolute/path/to/creditable-mcp/research/server.mjs"]
    }
  }
}
```

| 工具 | 用法 |
| --- | --- |
| `find_pitch_routes` | 输入机构英文名称，或用 `format` 筛选 `link`、`upload`、`email`、`video`、`form`、`optional`。用 `channel` 选择申请表 `application`、加速器项目 `accelerator_application`、邮件 `pitch_email` 或私信 `direct_message`。请查看各条记录的核对日期 `checked`，并到官网确认当前要求。 |
| `find_co_investors` | 按已知投资方（`backer`）、领投方（`lead`）、公开披露的公司（`company`）或轮次（`historicalStage`）查询。可用 `repeatOnly` 筛选至少两轮共同投资，或用 `deckOnly` 筛选有材料说明的领投方。 |
| `find_startup_credits` | 输入服务商或类别，查询公开项目的条件和官网。 |
| `find_backer_mentions` | 指定 `organization`，可加 `provider`。保留服务商原文中的机构名称及批次，避免混淆同名机构。 |
| `read_creditable_program` | 查看 Creditable 项目条款、组队方式和申请链接，无需输入参数。 |

前四个工具默认每页返回 4 条，最多 8 条。使用返回的 `nextOffset` 作为下次查询的 `offset`。资料主要为英文，可直接让助手用中文解释并附上原始链接。

[共同投资查询](https://creditable.vc/first-check/co-investors)涵盖 252 轮融资、468 家出发机构和 109 家公开了投递方式的领投或联合领投机构。594 组关系有方向性，联合领投可能双向出现。合并数据时请按 `roundId` 去重。以 Kima Ventures 为例，开启 `repeatOnly` 后会查到 Seedcamp 及七次共同投资的资料。共同投资记录不代表可以获得引荐。

例如，查询 Precursor Ventures 可以查到该机构支持的 PDF 链接类型。查询 Plivo 与 Y Combinator 会在同一条记录中显示两个不同的批次。历史领投记录不能推断当前投资偏好。服务商列出某家机构也不代表每家被投公司都能获得额度。

2026 年 12 月 14 日的快照收录 195 家机构的 196 个公开入口、106 份材料要求、46 篇投递指南、61 个创业福利项目，以及涉及 859 家机构的 1,206 条服务商记录。历史融资样本截至 2026 年 11 月 11 日。详见[英文说明和来源](README.md#coverage-attribution-and-updates)。部分服务商线索来自 [Startup Credits](https://startupcredits.fyi/data/) 2026 年 12 月 8 日的数据，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用，经过筛选、核验和重新整理。

服务不会发送申请或邮件，也不会领取额度。申请 Creditable 的渠道是[公开表单](https://creditable.vc/apply)。申请免费，商业计划书可选。[结伴申请](https://creditable.vc/refer)时每人独立提交。入选者可自愿另签协议，以 7% 股权换取每月 200 美元的 AI 套餐、建设者社群及创业福利申请支持。服务商决定是否批准额度。
