-- 003_ai_skill.sql —— 个人版工装夹具：Skill 技能驱动表与内置默认技能

CREATE TABLE IF NOT EXISTS T_GA_AiSkill (
  FID INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  trigger_keywords TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  prompt_template TEXT NOT NULL,
  use_kb INTEGER NOT NULL DEFAULT 1,
  use_memory INTEGER NOT NULL DEFAULT 1,
  enabled INTEGER NOT NULL DEFAULT 1,
  is_builtin INTEGER NOT NULL DEFAULT 0,
  hit_count INTEGER NOT NULL DEFAULT 0,
  FCreateDate TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  FModifyTime TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

INSERT INTO T_GA_AiSkill (name, trigger_keywords, description, prompt_template, use_kb, use_memory, enabled, is_builtin)
SELECT '工装夹具选型与定位顾问', '选型,推荐,用什么夹具,定位,夹紧,压板,液压夹具,气动夹具,三爪', '根据工件结构、加工工序与精度要求，结合知识库定位规范与用户习惯记忆推荐工装夹具方案。',
'请严格按「工装夹具选型与定位顾问」SOP 输出：
1. 明确推荐工装夹具类型、定位基准面（六点定位原则）与夹紧方式（手动/气动/液压）；
2. 给出关键装夹注意事项（夹紧力方向、防变形支撑、防干涉要求）；
3. 核对当前本地库存中是否有可用/在库工装夹具；
4. 标注引用的知识库文档与用户偏好记忆。', 1, 1, 1, 1
WHERE NOT EXISTS (SELECT 1 FROM T_GA_AiSkill WHERE name = '工装夹具选型与定位顾问');

INSERT INTO T_GA_AiSkill (name, trigger_keywords, description, prompt_template, use_kb, use_memory, enabled, is_builtin)
SELECT '夹紧异常与精度偏差诊断', '松动,偏位,偏差,变形,夹不紧,漏气,漏油,振刀,报修,异常', '结合维修手册与装夹经验，结构化排查夹紧失效、定位偏差及工件变形根因并给出整改措施。',
'请严格按「夹紧异常与精度偏差诊断」SOP 输出：
1. 列出最可能的 3 个根因（按概率排序：定位销/面磨损、夹紧力不足/油气压异常、切屑干扰/刚性不足）；
2. 给出可落地的现场排查与复测步骤；
3. 如涉及具体工装夹具编号，提示是否需要发起故障报修或停用隔离。', 1, 1, 1, 1
WHERE NOT EXISTS (SELECT 1 FROM T_GA_AiSkill WHERE name = '夹紧异常与精度偏差诊断');

INSERT INTO T_GA_AiSkill (name, trigger_keywords, description, prompt_template, use_kb, use_memory, enabled, is_builtin)
SELECT '工装寿命与备件预警', '预警,保养,到期,寿命,巡检,健康度,备件,复检', '基于本地工装夹具台账实时统计，识别保养到期与低寿命风险工装并生成行动清单。',
'请严格按「工装寿命与备件预警」SOP 输出：
1. 汇总当前台账总数、在库/生产占用与预警数量；
2. 逐条列出保养到期或剩余寿命低于阈值的重点工装夹具编号；
3. 结合用户规则给出下一步优先处理建议（保养登记 / 备件更换 / 复检）。', 1, 1, 1, 1
WHERE NOT EXISTS (SELECT 1 FROM T_GA_AiSkill WHERE name = '工装寿命与备件预警');

INSERT INTO T_GA_AiSkill (name, trigger_keywords, description, prompt_template, use_kb, use_memory, enabled, is_builtin)
SELECT '夹具日常点检与保养顾问', '规范,指南,标准,流程,怎么处理,注意事项,点检,保养项,润滑', '优先检索本地知识库点检与保养规范，给出带出处引用的标准操作清单。',
'请严格按「夹具日常点检与保养顾问」SOP 输出：
1. 优先依据本地知识库检索到的片段回答，不得编造未提及的参数或周期；
2. 用分点清单清晰呈现点检项目、验收标准及润滑保养要求；
3. 在末尾标明引用的知识库文档名称。', 1, 1, 1, 1
WHERE NOT EXISTS (SELECT 1 FROM T_GA_AiSkill WHERE name = '夹具日常点检与保养顾问');
