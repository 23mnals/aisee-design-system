# Characters · The See Crew

Brand → Characters 是人物源资产。贴纸属于后续品牌应用衍生，不将人物页命名为贴纸库。所有人物可用于任何功能，不再挂 Analysis / Growth / Post 等归属标签。当前页面为纯英文。

## 当前审阅范围

七十八张人物卡片，按 V5.2 手册第 09 章的十三色组顺序显示，每组六款。每张卡片提供静态 SVG 与相应动作预览。原有六张试稿在当前画廊隐藏，资产和审阅入口保留。

紫色以既有 Social 07 / Account 018 为身份母版：#8D57EA、原生身体与脸部路径。两款共用完全相同的 body/expression，持放大镜仅增加 arms/prop/hands。预览持久保留身体和脸部节点，切换只渐变道具层；眼珠跟随和眨眼是独立展示互动，复制输出为静态所选姿态。头像对应关系记录于 identities.json；源头像库不修改。

## 交互与排版

- 全部人物直接由 SVG 显示及复制原始静态姿态。桌面鼠标停留约 140 ms 播放一次手册动作，移开或播放完毕后复位。触屏点人物即可播，键盘聚焦人物后按 Enter 或空格播。系统偏好减少动态效果时关闭自动悬停播放。
- 名称采用 Karla 14 px、400 常规字重并居中。SVG 复制位于卡片右上角，人物画面可直接点按。
- 画廊内容区宽度达到 1100 px 时每行六款，恰好一个色组。较窄时随预览区宽度切换为五、四、三、二或一列。
- 最后一行未排满时，最后一张卡片右侧保留虚线。
- 暗黑背景选项位于标签行右侧，在 Characters 视图可用。
- 紫色仅悬停人物展示区时倾斜放大，点击下方切换不会触发整体缩放。减少动态效果时关闭跟随、眨眼及动效。
- 四个候选在 layout-options.html：A 缩略图、B 左图右选择、C 全部展开、D 文字标签。用户已选择 A，并要求缩略图只承担选择作用；A 已应用于第一个紫色人物，使用 44px 点击区与约 22px 高的居中人物缩略图。标题为18px，头像统一28px、放在40px高容器内；圆形头像白底与#111111的5%描边。紫色复制按钮归属人物展示区，只有该区悬停或按钮获得键盘焦点时显示，触屏常显。其余角色保留原排版，单变体方向仍待确认。
- 复制图标精确复用 assets/stemui/action-copy.svg。自由搭配滑条复用 v6 已登记的 2px 轨道、18px 黄色圆点与 2px 黑边。

## 资源与搭配

当前紫色提供原生分层 SVG 与 1680×1266 PNG。另五个试稿角色为 1536×1024 PNG 及真实颜色路径/透明遮罩 SVG，纹理有简化。此前试稿仍为 Draft。

Mix & match 复用用户提供的 aisee-brand-kit/v5-2/review/character-workbench.html 原始路径，提供 21 色、五种视线与双轴微调、六种头饰及无、围巾及无、六种手势。复制分层 SVG，状态在两个入口切换时保留。原参考文件未改动。

Mix & match 新增 Body shape 和 Body outline。默认圆拱、关闭描边；尖顶采用 V5.2 的 105° 造型，描边采用 3.4 SVG 单位的手册算法。身体填充、亮部与描边会随轮廓更新，复制的分层 SVG 包含选中的组合。[工作台素材与几何来源](workbench-source.json)

六款头饰按圆拱和尖顶分别校准贴合位置。派对帽的帽口随头型调整角度，皇冠和厨师帽的底边贴住两侧，护目镜绑带沿头侧收口。复制的分层 SVG 保留头饰贴合位置和独立配色。

头饰、服饰和手持道具各自可用 `Original` 或 21 种 AISEE 头像色为可换色部位上色。控件只在对应配件出现时显示。原始几何、黑线与不透明度在换色时保留。

右栏分为 Body、Gaze 和 Accessories。身体形状及描边复用 Segmented Choice。方向预设、配件和配件配色复用 Dropdown。上下滑杆的两个端点按当前横向位置与眼白实际曲线计算，保留一小弧可见瞳孔。方向预设保留原位置，复制 SVG 使用手动设定的视线与配件色。

## 品牌手册 V5.2 柠檬绿人物

来源为 `23mnals/aisee-brand-kit` 的 `v5-2/AISEE-brand-handbook.html`，第 09 章「人物规范」及第 14 章「人物原稿」。全组沿用手册英文名、柠檬绿 `#C9FE12` 和 `0 0 280 211` 画布。

| 人物 | 设计系统 SVG | 手册仓库的原始 SVG |
| --- | --- | --- |
| 标准形象 | [Standard Pose](vectors/lime-standard-v52.svg) | `v5-2/review/character-svg/avatar-c9fe12-standard-brush-review.svg` |
| 招招手 | [Wave Hello](vectors/lime-wave-v52.svg) | `v5-2/review/character-svg/avatar-c9fe12-wave-review.svg` |
| 抱颗星星 | [Hug a Star](vectors/lime-star-v52.svg) | `v5-2/review/character-svg/avatar-c9fe12-star-brush-review.svg` |
| 戴上耳机 | [Put On Headphones](vectors/lime-headphones-v52.svg) | `v5-2/review/character-svg/avatar-c9fe12-headphones-brush-review.svg` |
| 小小超人 | [Little Superhero](vectors/lime-cape-v52.svg) | `v5-2/review/character-svg/avatar-c9fe12-cape-brush-review.svg` |
| 惊喜开箱 | [Unbox a Surprise](vectors/lime-box-v52.svg) | `v5-2/review/character-svg/avatar-c9fe12-box-brush-review.svg` |

六份 SVG 的原始路径、手册资产 ID 和 SHA-256 见[人物清单](characters.json)。招招手继续使用上一轮选定的 2026-11-18 逐稿确认的单臂原稿，另外五份与手册内嵌的静态 SVG 逐字节一致。

### 品牌手册 V5.2 招招手

招招手的手册资产 ID 为 `avatar-lime-wave-review`。这里保留逐稿确认文件的校验记录。

| 文件 | 手册仓库内原始路径 | SHA-256 |
| --- | --- | --- |
| [原生 SVG](vectors/lime-wave-v52.svg) | `v5-2/review/character-svg/avatar-c9fe12-wave-review.svg` | `a66af7e6fd86209bd4eb3903ecafaec6a57415a34683ca92f659248f9280dbfc` |
| [历史透明 PNG，560 × 422 px](assets/lime-wave-v52.png) | `v5-2/review/avatar-c9fe12-wave-review.png` | `272cd020a0541fa8d6ec89ea0a8049132d78539b418de3e84272890790476e53` |

确认凭据为 `v5-2/review/avatar-c9fe12-wave-approval.json`，确认范围与 SVG 哈希同步登记在 [人物清单](characters.json)。当前手册另有笔刷变体，本地展示对应上述逐稿确认文件。

## 品牌手册 V5.2 青柠绿人物与动作

青柠绿 `#A5D500` 依第 09 章顺序收录拿放大镜、认真读书、彩旗出发、派对时刻、咔嚓一下、星际漫游。六份静态原稿与手册内嵌 SVG 逐字节相同，原始路径和哈希见[人物清单](characters.json)。

动作沿用手册第 14 章来源。柠檬绿的小小超人、青柠绿的拿放大镜复用 V6 片段，柠檬绿其余五款复用已纳入手册的 V4 审阅源，青柠绿其余五款复用 V2。每款的来源文件、原稿 SHA-256、片段时间与本地动作 SVG 哈希记录在[人物清单](characters.json)。

## 品牌手册 V5.2 浅芽绿人物与动作

浅芽绿 `#D3F6A8` 依第 09 章顺序收录涂涂画画、夏日漂浮、小芽冒头、捧起奖杯、小小毕业生、暖暖一杯。六份 280 × 211 静态原稿与手册内嵌 SVG 逐字节相同。六段动作和时长与手册第 14 章收录的 V3 一致。[原始路径、动作版本和哈希](characters.json)

## 完整 V5.2 人物集

后十组的六十份静态 SVG 与品牌手册 V5.2 第 09 章人物规范的内嵌文件逐字节一致，并记录了源仓库中的原文件路径。动作取自第 14 章的当前手册版本。「放风筝」「盖个章」「系个蝴蝶结」复用 V6 的原演员矢量与片段时间，其他五十七段与手册的单人动作使用相同的矢量、时长和帧函数。当前取用的手册快照 SHA-256 为 `89a4c610109c244f717e72286c3a8b9574c3d4c513fd5b471a6209a8d64ff6fe`。[完整资产清单](characters.json)

运行 `node brand/characters/build-preview.mjs` 构建设计系统控件并同步内嵌清单及自包含离线页。
