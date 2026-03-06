1. 项目概述
开发一款基于微信小程序的耳鸣诊疗系统，为患者提供评估、治疗、管理和科普一站式服务。前端界面需严格使用 TDesign Weixin 组件库构建，保证视觉一致性。

2. 目标用户
患者：使用全部功能

医生：通过后台开具处方、发布科普（后台独立，本PRD仅描述前端交互）

管理员：后台维护

3. 功能模块
3.1 耳鸣检测模块
3.1.1 主观评估问卷
功能：VAS评分（0-10） + 耳鸣基础问题（时长、频率等）。

TDesign组件：

Slider：VAS滑动条（范围0-10，步长1，显示当前值）。

RadioGroup / Picker：选择题。

实现提示：

支持单页多题或分步表单。

数据存入本地临时缓存，最终统一提交。

3.1.2 致残量表（THI）
功能：25题，选项“是(4分)”、“有时(2分)”、“否(0分)”，自动计分并分级。

TDesign组件：RadioGroup逐题展示，每题一个Radio选项组。

实现提示：

使用wx:for循环渲染题目。

所有题目答完后计算总分，并跳转报告页。

3.1.3 检测报告
功能：展示THI总分、分级、VAS分值、时间及建议。

TDesign组件：Card承载报告摘要，Tag展示分级标签。

实现提示：

支持生成分享图（canvas绘制）。

自动保存报告至健康管理。

3.2 耳鸣治疗模块
3.2.1 处方列表与详情
功能：患者查看医生开具的处方（后台关联患者ID）。列表展示处方名称、声音类型、时间；详情展示所有参数（频率、响度上限、时长建议、备注）。

TDesign组件：

List：处方列表。

Card：处方详情卡片。

Badge：新处方红点提醒（首页/治疗入口）。

实现提示：

处方状态（有效/过期）通过标签区分。

详情页底部固定“开始播放”按钮。

3.2.2 掩蔽音播放器
功能：根据处方参数播放掩蔽音，支持播放控制、音量调节、定时关闭，记录使用日志。

TDesign组件：

Slider：音量调节（范围0-100）。

Button：播放/暂停、停止。

Picker：定时关闭选项（15/30/60分钟）。

实现提示：

音频通过InnerAudioContext或Web Audio API实时生成（如白噪音）。

播放时长记录：开始、暂停、结束时间上传至后端。

后台播放需配置requiredBackgroundModes: ['audio']。

3.3 健康管理模块
3.3.1 数据总览仪表盘
功能：展示最近检测结果、本周治疗依从性（实际时长/目标时长）。

TDesign组件：

Grid：快速入口（检测记录、治疗记录）。

Progress：依从性进度条。

Tag：分级标签。

实现提示：

数据来源于后端聚合接口。

折线图/柱状图可用echarts-for-weixin，并嵌入Card中。

3.3.2 历史记录与趋势
功能：列表展示历史检测和治疗记录；图表展示THI趋势和治疗时长。

TDesign组件：

Tabs：切换检测/治疗列表。

List或Card：记录条目。

实现提示：

检测记录点击跳转报告详情。

治疗记录点击跳转对应处方详情。

3.4 健康科普模块
3.4.1 科普文章列表
功能：分类展示文章（如病因、治疗、康复），支持搜索。

TDesign组件：

Search：搜索框。

Tabs：分类导航。

Card：文章卡片（带封面图、标题、摘要、阅读量）。

实现提示：

文章列表分页加载。

点击卡片进入文章详情。

3.4.2 文章详情与互动
功能：富文本展示文章内容，支持收藏、点赞、评论。

TDesign组件：

Button（带图标）：收藏、点赞、评论。

Image、Video：富文本内媒体。

实现提示：

收藏/点赞状态本地更新，并调用API。

评论可跳转至评论列表页（可选）。

3.4.3 个性化推送
功能：根据用户画像在科普首页展示“为你推荐”版块。

实现提示：

通过wx.request获取推荐列表。

使用Card横向滑动展示（scroll-view）。

4. 界面设计规范
必须使用TDesign Weixin组件库，引用方式：usingComponents或npm包。

色彩：默认主题色（蓝），可少量使用绿色（健康/成功）、橙色（警告）。

字体：微信默认字体。

布局：遵循TDesign布局指南，合理使用间距、圆角。

5. 数据需求
5.1 核心数据实体
实体	字段（示例）
用户	openId, nickName, phone, gender, birthYear, createTime
检测记录	recordId, userId, testTime, vasScore, thiScore, grade, answers (JSON)
处方	prescriptionId, userId, doctorId, name, soundType, frequency, maxVolume, duration, status
治疗记录	logId, prescriptionId, startTime, endTime, actualDuration, stopReason
科普文章	articleId, title, category, cover, content, author, publishTime, readCount, likeCount
用户互动	userId, articleId, isFavorite, isLiked, readTime
5.2 接口约定
所有API返回JSON，格式：{ code: 0, data: ..., message: '' }。

需携带用户登录态（openId或token）。