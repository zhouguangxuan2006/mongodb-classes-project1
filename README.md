# 问卷系统

## 项目概述

本项目是一个功能完整的在线问卷系统，采用**题目中心化架构**，为用户提供便捷的问卷创建、填写和统计分析功能。系统支持题目库管理、跨问卷复用、逻辑跳转、配额管理和数据分析，适用于各种调研场景。

### 核心功能

- **用户认证**：支持用户注册和登录，使用 JWT 进行身份验证
- **题目库管理**：独立的题目模型，支持跨问卷复用和共享机制（第二部分修改）
- **题目版本化**：Copy-on-Write 机制，支持版本追踪和回滚（第二部分修改）
- **问卷管理**：支持创建、编辑、删除问卷，题目采用引用模式（第二部分修改）
- **动态跳转**：支持基于用户回答的逻辑跳转
- **配额管理**：支持问卷填写人数限制和选项名额限制
- **统计分析**：支持基础频次统计、多维度交叉统计和跨问卷统计（第二部分修改）
- **URL 分发**：支持通过唯一 URL 分享问卷
- **身份验证**：支持用户身份识别和权限管理
- **题目共享**：支持将题目共享给其他用户（第二部分修改）
- **使用追踪**：记录题目被使用的次数和位置（第二部分修改）

## 技术栈

- **前端**：HTML5, Tailwind CSS, JavaScript
- **后端**：Node.js 18+, Express.js 5+
- **数据库**：MongoDB 6+, Mongoose 9+
- **认证**：JWT (JSON Web Token)
- **其他**：bcrypt (密码加密), cors (跨域支持), axios (HTTP客户端)

## 项目结构

```
D:\Data\DataBase Basic\lab\lab1\
├── middleware/          # 中间件目录
│   └── auth.js          # 身份验证中间件
├── models/              # 数据模型目录
│   ├── Question.js       # 题目模型（题目中心化架构）（第二部分修改）
│   ├── Response.js       # 问卷回答模型
│   ├── Survey.js         # 问卷模型（题目引用模式）（第二部分修改）
│   └── User.js           # 用户模型
├── public/              # 前端静态文件目录
│   ├── index.html        # 主页面（管理后台）（第二部分修改）
│   ├── survey.html       # 问卷填写页面
│   ├── question_versions.html  # 版本历史页面（第二部分修改）
│   └── question_detail.html    # 跨问卷统计页面（第二部分修改）
├── routes/              # 后端路由目录
│   ├── auth.js           # 认证路由
│   ├── questions.js      # 题目库路由（新增）（第二部分修改）
│   ├── responses.js      # 问卷回答路由
│   └── surveys.js        # 问卷管理路由（支持题目引用）
├── test/                # 测试目录
│   ├── mock_test.js      # 模拟测试
│   ├── test_cases.js     # 测试用例
│   ├── test_phase2.js    # 第二部分测试（第二部分修改）
├── README.md             # 项目说明文件
├── EXPERIMENT_REPORT.md  # 实验报告
├── package-lock.json     # npm 依赖锁定文件
├── package.json          # npm 项目配置文件
├── run_tests.js          # 运行测试脚本
└── server.js             # 服务器入口文件（新增题目路由）（第二部分修改）
```

## 0. 题目中心化架构（第二部分修改）

### 0.1 架构设计说明

在第二部分，我们将系统从**嵌套模式（Embedding）**重构为**引用模式（Referencing）**，实现了题目中心化架构。

#### 为什么选择引用模式而非嵌套模式？

**嵌套模式的问题**：
- ❌ **数据冗余**：同一题目在多个问卷中重复存储
- ❌ **一致性差**：修改题目需要更新所有包含该题目的问卷
- ❌ **无法复用**：每次创建问卷都要重新创建题目
- ❌ **难以管理**：没有统一的题目库，无法追踪题目使用情况

**引用模式的优势**：
- ✅ **跨问卷复用**：题目独立存储，多个问卷可引用同一题目
- ✅ **数据一致性**：修改题目后，所有引用该题目的问卷自动更新
- ✅ **存储高效**：避免数据冗余，减少存储空间
- ✅ **题目库建设**：支持题目积累、分类、搜索和共享
- ✅ **引用追踪**：usageCount 字段记录题目被引用次数
- ✅ **权限灵活**：isShared 字段控制题目是否共享给其他用户

#### 实际场景对比

**场景 1：10 个问卷都包含"您的性别是？"**
- 嵌套模式：创建 10 次，存储 10 份相同数据
- 引用模式：创建 1 次，10 个问卷引用同一个题目 ID

**场景 2：修改题目文本**
- 嵌套模式：需要更新 10 个问卷，容易遗漏
- 引用模式：修改 1 次，所有问卷自动生效

**场景 3：构建题目库**
- 嵌套模式：无法形成题目库，每次从零开始
- 引用模式：积累题目库，支持搜索、筛选、复用

#### 数据模型对比

**旧结构（嵌套模式）**:
```javascript
{
  title: "问卷标题",
  questions: [{
    id: "q1",
    text: "题目内容",
    type: "single",
    options: [...],
    jumpRules: [...]
  }]
}
```

**新结构（引用模式）**:
```javascript
// Question 模型（独立集合）
{
  _id: ObjectId,
  text: "题目内容",
  creatorId: ObjectId,
  isShared: false,
  usageCount: 0,
  options: [...],
  jumpRules: [...]
}

// Survey 模型
{
  title: "问卷标题",
  questions: [{
    questionId: ObjectId,  // 引用 Question
    order: 0,
    jumpRules: [...]
  }]
}
```

### 0.2 新增 API

**题目库接口**：
- `GET /api/questions/bank` - 获取题目库（我的 + 共享）
- `GET /api/questions/my/questions` - 我创建的题目
- `GET /api/questions/shared/questions` - 共享题目
- `POST /api/questions` - 创建题目
- `PUT /api/questions/:id` - 更新题目
- `DELETE /api/questions/:id` - 删除题目

### 0.3 数据迁移

运行迁移脚本将现有问卷中的题目迁移到 Question 模型：

```bash
node migrate_questions.js
```

回滚脚本（删除未使用的题目）：
```bash
node rollback_questions.js
```

### 0.4 前端更新

详见 [FRONTEND_UPDATE_GUIDE.md](./FRONTEND_UPDATE_GUIDE.md)

---

## 1. 题目版本化系统（第二部分修改）

### 1.1 版本化特性

在题目中心化架构的基础上，第二部分实现了**题目版本化系统**，支持：

- **版本字段**：version 和 parentQuestionId 追踪题目演变
- **锁定机制**：发布问卷后自动锁定题目
- **Copy-on-Write**：修改锁定题目时自动创建副本
- **版本历史**：查看和管理题目的所有版本
- **回滚功能**：回滚到指定版本
- **兼容性保证**：旧问卷保持旧版本，数据完全隔离

### 1.2 核心概念

**版本控制**：
- 每个题目有 version 字段（从 1 开始）
- parentQuestionId 指向父版本题目
- 形成版本链：v1 → v2 → v3 → ...

**锁定机制**：
- 问卷发布后（isPublished: true），题目自动锁定
- 锁定的题目无法直接修改
- 尝试修改会触发 Copy-on-Write

**Copy-on-Write**：
- 修改锁定题目时，系统创建新副本
- 新版本 version = 旧版本 + 1
- 新版本的 parentQuestionId 指向旧版本
- **不自动更新问卷**，保持旧问卷指向旧版本

### 1.3 使用示例

**发布问卷**：
```bash
POST /api/surveys/:id/publish
```

**修改题目（触发 Copy-on-Write）**：
```bash
PUT /api/questions/:id
{
  "text": "新的题目文本"
}

// 响应
{
  "action": "copy_on_write",
  "newQuestionId": "...",
  "version": 2
}
```

**查看版本历史**：
```bash
GET /api/questions/:id/versions
```

**回滚到指定版本**：
```bash
POST /api/questions/:id/rollback
{
  "targetVersion": 1
}
```

### 1.4 兼容性保证

**场景**：
```
T1: 创建题目 Q1 (v1)
T2: 创建问卷 S1，使用 Q1(v1)
T3: 发布问卷 S1（Q1 被锁定）
T4: 修改 Q1 → 创建 Q2 (v2)
T5: S1 仍使用 Q1(v1)
T6: 创建问卷 S2，使用 Q2(v2)

结果：
- S1 的数据基于 Q1(v1)
- S2 的数据基于 Q2(v2)
- 两个问卷的数据完全隔离
```

### 1.5 详细文档

详见 [VERSIONING_SYSTEM.md](./VERSIONING_SYSTEM.md)

---

## 2. 测试代码说明

### 2.1 自动化测试脚本

#### 0.1.1 主测试脚本 (run_tests.js)
运行完整的 API 测试流程，包括：
- 用户注册测试
- 用户登录测试
- 创建问卷测试
- 提交回答测试
- 统计数据测试

**运行方式**：
```bash
node run_tests.js
```

#### 0.1.2 测试用例 (test/test_cases.js)
包含完整的测试用例定义：
- 注册用户测试用例
- 登录用户测试用例
- 创建带跳转规则的问卷测试用例
- 提交问卷回答测试用例
- 获取统计数据测试用例

#### 0.1.3 第二阶段测试 (test/test_phase2.js)
包含第二阶段的测试用例，主要测试：
- 配额管理功能
- 交叉统计功能
- 权限管理功能

### 0.2 逻辑测试脚本

#### 0.2.1 跳转逻辑测试 (test_jump_logic.js)
测试问卷跳转逻辑的正确性：
- 模拟问卷数据结构
- 测试 `goToNextQuestion()` 函数
- 测试 `isQuestionVisible()` 函数
- 测试 `matchJumpRule()` 函数
- 包含多个测试场景

**运行方式**：
```bash
node test_jump_logic.js
```

#### 0.2.2 浏览器逻辑测试 (test_browser_logic.js)
模拟浏览器环境的问卷填写逻辑：
- 测试树状图跳转逻辑
- 测试 `isLeafQuestion()` 函数
- 测试 `isCurrentQuestionLast()` 函数
- 测试路径管理 (`pathStack`)
- 详细的调试日志输出

**运行方式**：
```bash
node test_browser_logic.js
```

#### 0.2.3 问卷逻辑测试 (test_survey_logic.js)
测试问卷的整体逻辑：
- 问卷创建逻辑
- 跳转规则验证
- 显示规则验证

### 0.3 数据检查脚本

#### 0.3.1 通用检查脚本
- `check_data.js` - 检查数据库连接和基本数据
- `check_survey.js` - 检查问卷数据
- `check_survey_data.js` - 检查问卷回答数据

#### 0.3.2 专项检查脚本
- `check_survey_details.js` - 检查问卷详情
- `check_survey_full.js` - 检查完整问卷
- `check_survey_jump_rules.js` - 检查跳转规则
- `check_survey_title_2.js` - 检查标题为"2"的问卷

#### 0.3.3 列表检查脚本
- `list_all_surveys.js` - 列出所有问卷
- `list_all_users.js` - 列出所有用户

### 0.4 工具脚本

#### 0.4.1 创建问卷脚本
- `create_survey.js` - 创建测试问卷
- `create_survey_title_2.js` - 创建标题为"2"的问卷

#### 0.4.2 修复脚本
- `fix_isCurrentQuestionLast.py` - 修复叶子节点判断
- `fix_survey_html.js` - 修复 survey.html 问题
- `fix_survey_node.js` - 修复问卷节点问题

#### 0.4.3 更新脚本
- `update_jump_rules.js` - 更新问卷跳转规则

#### 0.4.4 清理脚本
- `delete_question_mark_surveys.js` - 删除标题带问号的问卷


## 1. 核心代码

### 1.1 后端代码

#### 1.1.1 服务器主文件 (server.js)（第二部分修改）

```javascript
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');

// 导入路由
const authRoutes = require('./routes/auth');
const surveyRoutes = require('./routes/surveys');
const responseRoutes = require('./routes/responses');
const questionRoutes = require('./routes/questions');

// 连接MongoDB
mongoose.connect('mongodb://localhost:27017/survey-system').then(() => {
  console.log('MongoDB连接成功');
  // 检查数据库中的问卷数量
  const Survey = require('./models/Survey');
  Survey.find().then(surveys => {
    console.log('数据库中的问卷数量:', surveys.length);
  }).catch(err => {
    console.error('检查问卷数量失败:', err);
  });
}).catch(err => {
  console.error('MongoDB连接失败:', err);
  console.error('请确保MongoDB服务已启动，并且监听在localhost:27017');
  process.exit(1);
});

const app = express();

// 中间件
app.use(cors());
app.use(bodyParser.json());

// 静态文件服务
app.use(express.static('public'));

// 路由
app.use('/api/auth', authRoutes);
app.use('/api/surveys', surveyRoutes);
app.use('/api/responses', responseRoutes);
app.use('/api/questions', questionRoutes);

// 启动服务器
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
});
```

#### 1.1.2 认证路由 (routes/auth.js)

```javascript
const express = require('express');
const router = express.Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');

// 注册
router.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 检查用户名是否已存在
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ message: '用户名已存在' });
    }
    
    // 创建新用户
    const user = new User({ username, password });
    await user.save();
    
    res.status(201).json({ message: '注册成功' });
  } catch (error) {
    res.status(500).json({ message: '注册失败', error });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 查找用户
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }
    
    // 验证密码
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }
    
    // 生成token
    const token = jwt.sign({ _id: user._id, username: user.username }, 'your-secret-key', { expiresIn: '7d' });
    
    res.json({ token, user: { _id: user._id, username: user.username } });
  } catch (error) {
    res.status(500).json({ message: '登录失败', error });
  }
});

module.exports = router;
```

#### 1.1.3 问卷路由 (routes/surveys.js)

```javascript
const express = require('express');
const router = express.Router();
const Survey = require('../models/Survey');
const auth = require('../middleware/auth');

// 创建问卷
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, isAnonymous, questions } = req.body;
    
    // 验证题目结构
    if (!Array.isArray(questions)) {
      return res.status(400).json({ message: '题目列表必须是数组' });
    }
    
    // 验证跳转规则的合法性
    const questionIds = questions.map(q => q.id);
    for (const question of questions) {
      if (question.logicRules && Array.isArray(question.logicRules)) {
        for (const rule of question.logicRules) {
          if (!questionIds.includes(rule.nextQuestionId)) {
            return res.status(400).json({ message: `跳转规则中引用了不存在的题目ID: ${rule.nextQuestionId}` });
          }
        }
      }
    }
    
    // 创建问卷
    const survey = new Survey({
      title,
      description,
      creatorId: req.user._id,
      isAnonymous,
      quota: req.body.quota,
      questions
    });
    
    await survey.save();
    // 重新查询以获取完整的创建者信息
    const populatedSurvey = await Survey.findById(survey._id).populate('creatorId', 'username');
    res.status(201).json(populatedSurvey);
  } catch (error) {
    res.status(500).json({ message: '创建问卷失败', error });
  }
});

// 获取所有问卷列表（所有登录用户可见）
router.get('/', auth, async (req, res) => {
  try {
    // 直接返回所有问卷，不进行任何过滤，先不使用populate方法
    const surveys = await Survey.find();
    res.json(surveys);
  } catch (error) {
    res.status(500).json({ message: '获取问卷列表失败', error });
  }
});

// 获取单个问卷详情（所有登录用户可见）
router.get('/:id', auth, async (req, res) => {
  try {
    const survey = await Survey.findById(req.params.id).populate('creatorId', 'username');
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    res.json(survey);
  } catch (error) {
    res.status(500).json({ message: '获取问卷详情失败', error });
  }
});

// 更新问卷
router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description, isAnonymous, questions } = req.body;
    
    // 验证题目结构
    if (!Array.isArray(questions)) {
      return res.status(400).json({ message: '题目列表必须是数组' });
    }
    
    // 验证跳转规则的合法性
    const questionIds = questions.map(q => q.id);
    for (const question of questions) {
      if (question.logicRules && Array.isArray(question.logicRules)) {
        for (const rule of question.logicRules) {
          if (!questionIds.includes(rule.nextQuestionId)) {
            return res.status(400).json({ message: `跳转规则中引用了不存在的题目ID: ${rule.nextQuestionId}` });
          }
        }
      }
    }
    
    // 更新问卷
    const survey = await Survey.findOneAndUpdate(
      { _id: req.params.id, creatorId: req.user._id },
      { title, description, isAnonymous, quota: req.body.quota, questions },
      { new: true }
    ).populate('creatorId', 'username');
    
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    res.json(survey);
  } catch (error) {
    res.status(500).json({ message: '更新问卷失败', error });
  }
});

// 删除问卷
router.delete('/:id', auth, async (req, res) => {
  try {
    const survey = await Survey.findOneAndDelete({ _id: req.params.id, creatorId: req.user._id });
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    res.json({ message: '问卷删除成功' });
  } catch (error) {
    res.status(500).json({ message: '删除问卷失败', error });
  }
});

module.exports = router;
```

#### 1.1.4 回答路由 (routes/responses.js)

```javascript
const express = require('express');
const router = express.Router();
const Response = require('../models/Response');
const Survey = require('../models/Survey');
const auth = require('../middleware/auth');

// 提交问卷回答
router.post('/', auth, async (req, res) => {
  try {
    const { surveyId, answers } = req.body;
    
    // 验证问卷是否存在
    const survey = await Survey.findById(surveyId);
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 问卷配额检查
    if (survey.quota && survey.quota.isEnabled && survey.quota.maxResponses) {
      try {
        const responseCount = await Response.countDocuments({ surveyId });
        if (responseCount >= survey.quota.maxResponses) {
          return res.status(400).json({ message: '问卷填写人数已达到上限' });
        }
      } catch (txError) {
        // 回退到非事务模式
        const responseCount = await Response.countDocuments({ surveyId });
        if (responseCount >= survey.quota.maxResponses) {
          return res.status(400).json({ message: '问卷填写人数已达到上限' });
        }
      }
    }
    
    // 检查选项配额
    for (const answer of answers) {
      const question = survey.questions.find(q => q.id === answer.questionId);
      if (!question) continue;
      
      if (question.type === 'single' && answer.value) {
        const option = question.options.find(opt => opt.id === answer.value);
        if (option && option.optionQuota && option.optionQuota.isEnabled) {
          const optionCount = await Response.countDocuments({
            surveyId,
            'answers': {
              $elemMatch: {
                questionId: answer.questionId,
                value: answer.value
              }
            }
          });
          
          if (optionCount >= option.optionQuota.maxSelections) {
            return res.status(400).json({ message: `选项 "${option.text}" 的名额已用完` });
          }
        }
      } else if (question.type === 'multiple' && Array.isArray(answer.value)) {
        for (const value of answer.value) {
          const option = question.options.find(opt => opt.id === value);
          if (option && option.optionQuota && option.optionQuota.isEnabled) {
            const optionCount = await Response.countDocuments({
              surveyId,
              'answers': {
                $elemMatch: {
                  questionId: answer.questionId,
                  value: {
                    $in: [value]
                  }
                }
              }
            });
            
            if (optionCount >= option.optionQuota.maxSelections) {
              return res.status(400).json({ message: `选项 "${option.text}" 的名额已用完` });
            }
          }
        }
      }
    }
    
    // 创建回答
    const response = new Response({
      surveyId,
      userId: req.user._id,
      answers,
      submittedAt: new Date()
    });
    
    await response.save();
    res.status(201).json({ message: '提交成功' });
  } catch (error) {
    res.status(500).json({ message: '提交失败', error });
  }
});

// 获取问卷的统计数据
router.get('/stats/:surveyId', auth, async (req, res) => {
  try {
    const { surveyId } = req.params;
    
    // 验证问卷是否存在
    const survey = await Survey.findById(surveyId);
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 验证用户是否是问卷创建者
    if (survey.creatorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '只有创建者可以查看统计数据' });
    }
    
    // 获取所有回答
    const responses = await Response.find({ surveyId });
    
    // 基础统计
    const stats = survey.questions.map(question => {
      const questionStats = {
        questionId: question.id,
        questionText: question.text,
        type: question.type,
        totalResponses: responses.length,
        options: []
      };
      
      if (question.type === 'single' || question.type === 'multiple') {
        question.options.forEach(option => {
          const count = responses.filter(response => {
            const answer = response.answers.find(a => a.questionId === question.id);
            if (!answer) return false;
            if (question.type === 'single') {
              return answer.value === option.id;
            } else if (question.type === 'multiple') {
              return Array.isArray(answer.value) && answer.value.includes(option.id);
            }
            return false;
          }).length;
          
          questionStats.options.push({
            optionId: option.id,
            optionText: option.text,
            count,
            percentage: responses.length > 0 ? (count / responses.length) * 100 : 0
          });
        });
      }
      
      return questionStats;
    });
    
    res.json({ stats, totalResponses: responses.length });
  } catch (error) {
    res.status(500).json({ message: '获取统计数据失败', error });
  }
});

// 交叉统计
router.get('/cross-stats/:surveyId', auth, async (req, res) => {
  try {
    const { surveyId } = req.params;
    const { question1Id, question2Id } = req.query;
    
    // 验证问卷是否存在
    const survey = await Survey.findById(surveyId);
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 验证用户是否是问卷创建者
    if (survey.creatorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '只有创建者可以查看统计数据' });
    }
    
    // 验证题目是否存在
    const question1 = survey.questions.find(q => q.id === question1Id);
    const question2 = survey.questions.find(q => q.id === question2Id);
    if (!question1 || !question2) {
      return res.status(400).json({ message: '题目不存在' });
    }
    
    // 获取所有回答
    const responses = await Response.find({ surveyId });
    
    // 构建交叉统计
    const crossStats = {
      question1: {
        id: question1.id,
        text: question1.text,
        type: question1.type
      },
      question2: {
        id: question2.id,
        text: question2.text,
        type: question2.type
      },
      data: []
    };
    
    // 处理问题1的选项
    if (question1.type === 'single' || question1.type === 'multiple') {
      question1.options.forEach(option1 => {
        const option1Stats = {
          option1Id: option1.id,
          option1Text: option1.text,
          options2: []
        };
        
        // 处理问题2的选项
        if (question2.type === 'single' || question2.type === 'multiple') {
          question2.options.forEach(option2 => {
            const count = responses.filter(response => {
              // 检查问题1的答案
              const answer1 = response.answers.find(a => a.questionId === question1Id);
              if (!answer1) return false;
              let match1 = false;
              if (question1.type === 'single') {
                match1 = answer1.value === option1.id;
              } else if (question1.type === 'multiple') {
                match1 = Array.isArray(answer1.value) && answer1.value.includes(option1.id);
              }
              
              if (!match1) return false;
              
              // 检查问题2的答案
              const answer2 = response.answers.find(a => a.questionId === question2Id);
              if (!answer2) return false;
              let match2 = false;
              if (question2.type === 'single') {
                match2 = answer2.value === option2.id;
              } else if (question2.type === 'multiple') {
                match2 = Array.isArray(answer2.value) && answer2.value.includes(option2.id);
              }
              
              return match2;
            }).length;
            
            option1Stats.options2.push({
              option2Id: option2.id,
              option2Text: option2.text,
              count
            });
          });
        }
        
        crossStats.data.push(option1Stats);
      });
    }
    
    res.json(crossStats);
  } catch (error) {
    res.status(500).json({ message: '获取交叉统计数据失败', error });
  }
});

module.exports = router;
```

#### 1.1.5 认证中间件 (middleware/auth.js)

```javascript
const jwt = require('jsonwebtoken');

const auth = (req, res, next) => {
  try {
    const token = req.header('Authorization').replace('Bearer ', '');
    const decoded = jwt.verify(token, 'your-secret-key');
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: '认证失败' });
  }
};

module.exports = auth;
```

### 1.2 数据模型 (MongoDB Schema)

#### 1.2.1 题目模型 (models/Question.js)（第二部分修改）

```javascript
const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['single', 'multiple', 'text', 'number']
  },
  creatorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  isShared: {
    type: Boolean,
    default: false
  },
  usageCount: {
    type: Number,
    default: 0
  },
  version: {
    type: Number,
    default: 1
  },
  parentQuestionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Question'
  },
  options: [
    {
      id: {
        type: String,
        required: true
      },
      text: {
        type: String,
        required: true
      }
    }
  ],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// 更新updatedAt字段
questionSchema.pre('save', function() {
  this.updatedAt = new Date();
});

// 创建副本（Copy-on-Write）
questionSchema.methods.createCopy = async function() {
  // 查找根版本
  let rootQuestion = this;
  while (rootQuestion.parentQuestionId) {
    rootQuestion = await mongoose.model('Question').findById(rootQuestion.parentQuestionId);
  }
  
  // 查找该根版本的所有子版本
  const allVersions = await mongoose.model('Question').find({
    $or: [
      { _id: rootQuestion._id },
      { parentQuestionId: rootQuestion._id },
      { parentQuestionId: { $in: await mongoose.model('Question').find({ parentQuestionId: rootQuestion._id }).distinct('_id') } }
    ]
  });
  
  // 计算最大版本号
  const maxVersion = Math.max(...allVersions.map(q => q.version));
  
  const copy = new mongoose.model('Question')({
    text: this.text,
    type: this.type,
    creatorId: this.creatorId,
    isShared: this.isShared,
    options: JSON.parse(JSON.stringify(this.options)),
    version: maxVersion + 1,
    parentQuestionId: this._id
  });
  
  return await copy.save();
};

// 获取所有版本
questionSchema.methods.getAllVersions = async function() {
  const versions = [];
  let current = this;
  
  while (current) {
    versions.push(current);
    if (current.parentQuestionId) {
      current = await mongoose.model('Question').findById(current.parentQuestionId);
    } else {
      break;
    }
  }
  
  return versions.reverse();
};

// 检查题目是否被锁定（是否在已发布的问卷中使用）
questionSchema.methods.isLocked = async function() {
  const Survey = require('./Survey');
  const surveys = await Survey.find({
    isPublished: true,
    'questions.questionId': this._id
  });
  return surveys.length > 0;
};

const Question = mongoose.model('Question', questionSchema);

module.exports = Question;
```

#### 1.2.2 用户模型 (models/User.js)

```javascript
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// 密码加密
userSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

// 验证密码
userSchema.methods.comparePassword = async function(password) {
  return await bcrypt.compare(password, this.password);
};

const User = mongoose.model('User', userSchema);

module.exports = User;
```

#### 1.2.3 问卷模型 (models/Survey.js)（第二部分修改）

```javascript
const mongoose = require('mongoose');
const User = require('./User');

const surveySchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  description: {
    type: String
  },
  creatorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  isAnonymous: {
    type: Boolean,
    default: false
  },
  quota: {
    maxResponses: Number,
    isEnabled: Boolean
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  questions: [
    {
      id: {
        type: String,
        required: true
      },
      type: {
        type: String,
        required: true,
        enum: ['single', 'multiple', 'text', 'number']
      },
      text: {
        type: String,
        required: true
      },
      isRequired: {
        type: Boolean,
        default: false
      },
      options: [
        {
          id: {
            type: String,
            required: true
          },
          text: {
            type: String,
            required: true
          },
          optionQuota: {
            maxSelections: Number,
            isEnabled: Boolean
          }
        }
      ],
      validation: {
        minLength: Number,
        maxLength: Number,
        minValue: Number,
        maxValue: Number,
        isInteger: Boolean,
        minSelections: Number,
        maxSelections: Number
      },
      logicRules: [
        {
          condition: {
            type: {
              type: String,
              enum: ['equals', 'greaterThan', 'lessThan', 'contains']
            },
            value: mongoose.Schema.Types.Mixed
          },
          nextQuestionId: {
            type: String,
            required: true
          }
        }
      ],
      visibilityRules: [
        {
          condition: {
            type: {
              type: String,
              enum: ['equals', 'greaterThan', 'lessThan', 'contains']
            },
            questionId: String,
            value: mongoose.Schema.Types.Mixed
          },
          isVisible: Boolean
        }
      ]
    }
  ]
});

// 更新updatedAt字段
surveySchema.pre('save', function() {
  this.updatedAt = new Date();
});

const Survey = mongoose.model('Survey', surveySchema);

module.exports = Survey;
```

#### 1.2.4 回答模型 (models/Response.js)

```javascript
const mongoose = require('mongoose');

const responseSchema = new mongoose.Schema({
  surveyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Survey',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  answers: [
    {
      questionId: {
        type: String,
        required: true
      },
      value: mongoose.Schema.Types.Mixed
    }
  ],
  submittedAt: {
    type: Date,
    default: Date.now
  }
});

const Response = mongoose.model('Response', responseSchema);

module.exports = Response;
```

### 1.3 前端核心逻辑

#### 1.3.1 树状图跳转逻辑

前端使用树状图结构实现问卷跳转逻辑，主要实现在 `public/survey.html` 中：

```javascript
// 跳转到下一题
function goToNextQuestion() {
    // 验证当前题目
    if (!validateCurrentQuestion()) {
        return;
    }
    
    // 收集当前题目的答案
    const currentAnswer = collectCurrentAnswer();
    
    // 查找跳转规则
    const currentQuestion = currentSurvey.questions.find(q => q.id === currentQuestionId);
    let nextQuestionId = null;
    
    // 优先使用 jumpRules
    if (currentQuestion && currentQuestion.jumpRules && currentQuestion.jumpRules.length > 0) {
        for (const rule of currentQuestion.jumpRules) {
            if (matchJumpRule(currentAnswer, rule)) {
                const targetQuestion = currentSurvey.questions.find(q => q.id === rule.targetQuestionId);
                if (targetQuestion && isQuestionVisible(targetQuestion)) {
                    nextQuestionId = rule.targetQuestionId;
                    break;
                }
            }
        }
    }
    
    // 如果没有匹配到跳转规则，按顺序查找下一个可见的题目
    if (!nextQuestionId) {
        const currentIndex = currentSurvey.questions.findIndex(q => q.id === currentQuestionId);
        for (let i = currentIndex + 1; i < currentSurvey.questions.length; i++) {
            const nextQuestion = currentSurvey.questions[i];
            if (isQuestionVisible(nextQuestion)) {
                nextQuestionId = nextQuestion.id;
                break;
            }
        }
    }
    
    // 更新当前题目和路径
    if (nextQuestionId) {
        currentQuestionId = nextQuestionId;
        pathStack.push(currentQuestionId);
        renderCurrentQuestion();
    }
}
```

**核心特性**：
- 使用 `pathStack` 记录遍历路径
- 支持基于 `jumpRules` 的跳转
- 支持基于 `visibilityRules` 的可见性判断
- 自动判断何时显示"下一题"按钮，何时显示"提交"按钮

测试脚本：
- `test_jump_logic.js` - 完整的跳转逻辑测试
- `test_browser_logic.js` - 浏览器环境测试

### 1.4 配置说明

#### 1.4.1 依赖包 (package.json)

```json
{
  "name": "lab1",
  "version": "1.0.0",
  "description": "",
  "main": "index.js",
  "scripts": {
    "test": "echo \"Error: no test specified\" && exit 1"
  },
  "keywords": [],
  "author": "",
  "license": "ISC",
  "type": "commonjs",
  "dependencies": {
    "bcrypt": "^6.0.0",
    "body-parser": "^2.2.2",
    "cors": "^2.8.6",
    "express": "^5.2.1",
    "jsonwebtoken": "^9.0.3",
    "mongoose": "^9.3.3"
  }
}
```

## 2. 文档

### 2.1 系统说明

本系统是一个在线问卷系统，支持以下功能：

1. **用户认证**：支持用户注册和登录，使用JWT进行身份验证。
2. **问卷管理**：支持创建、查看、更新和删除问卷。
3. **问卷填写**：支持填写问卷，包括单选题、多选题、文本题和数字题。
4. **逻辑规则**：支持题目跳转逻辑和显示逻辑。
5. **配额控制**：支持问卷最大填写人数限制和选项名额限制。
6. **统计分析**：支持基础频次统计和多维度交叉统计。
7. **权限管理**：所有登录用户可以查看所有问卷，但只有创建者可以修改和查看统计结果。

### 2.2 数据库设计

#### 2.2.1 集合设计

1. **users 集合**：存储用户信息
   - `_id`：用户ID（ObjectId）
   - `username`：用户名（String，唯一，必填）
   - `password`：密码（String，必填，加密存储）
   - `createdAt`：创建时间（Date，默认当前时间）

2. **surveys 集合**：存储问卷信息
   - `_id`：问卷ID（ObjectId）
   - `title`：问卷标题（String，必填）
   - `description`：问卷描述（String）
   - `creatorId`：创建者ID（ObjectId，引用users集合，必填）
   - `isAnonymous`：是否允许匿名填写（Boolean，默认false）
   - `quota`：问卷配额设置（Object）
     - `maxResponses`：最大填写人数（Number）
     - `isEnabled`：是否启用配额（Boolean）
   - `createdAt`：创建时间（Date，默认当前时间）
   - `updatedAt`：更新时间（Date，默认当前时间）
   - `questions`：题目列表（Array）
     - `id`：题目ID（String，必填）
     - `type`：题目类型（String，必填，枚举值：single, multiple, text, number）
     - `text`：题目内容（String，必填）
     - `isRequired`：是否必填（Boolean，默认false）
     - `options`：选项列表（Array，仅单选题和多选题使用）
       - `id`：选项ID（String，必填）
       - `text`：选项内容（String，必填）
       - `optionQuota`：选项配额设置（Object）
         - `maxSelections`：最大选择次数（Number）
         - `isEnabled`：是否启用配额（Boolean）
     - `validation`：验证规则（Object）
       - `minLength`：最小长度（Number）
       - `maxLength`：最大长度（Number）
       - `minValue`：最小值（Number）
       - `maxValue`：最大值（Number）
       - `isInteger`：是否整数（Boolean）
       - `minSelections`：最小选择数（Number）
       - `maxSelections`：最大选择数（Number）
     - `logicRules`：跳转规则（Array）
       - `condition`：条件（Object）
         - `type`：条件类型（String，枚举值：equals, greaterThan, lessThan, contains）
         - `value`：条件值（Mixed）
       - `nextQuestionId`：下一题ID（String，必填）
     - `visibilityRules`：显示规则（Array）
       - `condition`：条件（Object）
         - `type`：条件类型（String，枚举值：equals, greaterThan, lessThan, contains）
         - `questionId`：依赖题目ID（String）
         - `value`：条件值（Mixed）
       - `isVisible`：是否显示（Boolean）

3. **questions 集合**：存储题目信息（第二部分修改）
   - `_id`：题目ID（ObjectId）
   - `text`：题目内容（String，必填）
   - `type`：题目类型（String，必填，枚举值：single, multiple, text, number）
   - `creatorId`：创建者ID（ObjectId，引用users集合，必填）
   - `isShared`：是否共享（Boolean，默认false）
   - `usageCount`：使用次数（Number，默认0）
   - `version`：版本号（Number，默认1）
   - `parentQuestionId`：父版本题目ID（ObjectId，引用questions集合）
   - `options`：选项列表（Array，仅单选题和多选题使用）
     - `id`：选项ID（String，必填）
     - `text`：选项内容（String，必填）
   - `createdAt`：创建时间（Date，默认当前时间）
   - `updatedAt`：更新时间（Date，默认当前时间）

4. **responses 集合**：存储问卷回答
   - `_id`：回答ID（ObjectId）
   - `surveyId`：问卷ID（ObjectId，引用surveys集合，必填）
   - `userId`：用户ID（ObjectId，引用users集合，必填）
   - `answers`：回答列表（Array）
     - `questionId`：题目ID（String，必填）
     - `value`：回答值（Mixed）
   - `submittedAt`：提交时间（Date，默认当前时间）

#### 2.2.2 索引设计

- **users 集合**：在`username`字段上创建唯一索引，提高查询效率。
- **surveys 集合**：在`creatorId`字段上创建索引，提高查询效率。
- **questions 集合**：在`creatorId`和`parentQuestionId`字段上创建索引，提高查询效率。
- **responses 集合**：在`surveyId`字段上创建索引，提高查询效率。

### 2.3 API 说明

#### 2.3.1 认证相关 API

1. **注册**
   - 路径：`POST /api/auth/register`
   - 请求体：`{"username": "用户名", "password": "密码"}`
   - 响应：成功返回 `{"message": "注册成功"}`，失败返回错误信息。

2. **登录**
   - 路径：`POST /api/auth/login`
   - 请求体：`{"username": "用户名", "password": "密码"}`
   - 响应：成功返回 `{"token": "JWT token", "user": {"_id": "用户ID", "username": "用户名"}}`，失败返回错误信息。

#### 2.3.2 问卷相关 API

1. **创建问卷**
   - 路径：`POST /api/surveys`
   - 请求头：`Authorization: Bearer JWT token`
   - 请求体：问卷信息，包含标题、描述、是否匿名、配额设置和题目列表。
   - 响应：成功返回创建的问卷信息，失败返回错误信息。

2. **获取所有问卷**
   - 路径：`GET /api/surveys`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：返回所有问卷列表。

3. **获取单个问卷**
   - 路径：`GET /api/surveys/:id`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回问卷详情，失败返回错误信息。

4. **更新问卷**
   - 路径：`PUT /api/surveys/:id`
   - 请求头：`Authorization: Bearer JWT token`
   - 请求体：更新的问卷信息。
   - 响应：成功返回更新后的问卷信息，失败返回错误信息。

5. **删除问卷**
   - 路径：`DELETE /api/surveys/:id`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回 `{"message": "问卷删除成功"}`，失败返回错误信息。

#### 2.3.3 回答相关 API

1. **提交问卷回答**
   - 路径：`POST /api/responses`
   - 请求头：`Authorization: Bearer JWT token`
   - 请求体：`{"surveyId": "问卷ID", "answers": [{"questionId": "题目ID", "value": "回答值"}]}`
   - 响应：成功返回 `{"message": "提交成功"}`，失败返回错误信息。

2. **获取问卷统计数据**
   - 路径：`GET /api/responses/stats/:surveyId`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回问卷的统计数据，失败返回错误信息。

3. **获取交叉统计数据**
   - 路径：`GET /api/responses/cross-stats/:surveyId?question1Id=题目1ID&question2Id=题目2ID`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回交叉统计数据，失败返回错误信息。

#### 2.3.4 题目相关 API（第二部分修改）

1. **获取题目库**
   - 路径：`GET /api/questions/bank`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回题目库（我的 + 共享），失败返回错误信息。

2. **获取我创建的题目**
   - 路径：`GET /api/questions/my/questions`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回我创建的题目列表，失败返回错误信息。

3. **获取共享题目**
   - 路径：`GET /api/questions/shared/questions`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回共享题目列表，失败返回错误信息。

4. **创建题目**
   - 路径：`POST /api/questions`
   - 请求头：`Authorization: Bearer JWT token`
   - 请求体：题目信息，包含题目内容、类型、选项等。
   - 响应：成功返回创建的题目信息，失败返回错误信息。

5. **更新题目**
   - 路径：`PUT /api/questions/:id`
   - 请求头：`Authorization: Bearer JWT token`
   - 请求体：更新的题目信息。
   - 响应：成功返回更新后的题目信息，失败返回错误信息。

6. **删除题目**
   - 路径：`DELETE /api/questions/:id`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回 `{"message": "题目删除成功"}`，失败返回错误信息。

7. **获取题目版本历史**
   - 路径：`GET /api/questions/:id/versions`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回题目所有版本，失败返回错误信息。

8. **获取题目使用情况**
   - 路径：`GET /api/questions/:id/usage`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回使用该题目的问卷列表，失败返回错误信息。

9. **获取跨问卷统计数据**
   - 路径：`GET /api/questions/:id/cross-survey-stats`
   - 请求头：`Authorization: Bearer JWT token`
   - 响应：成功返回该题目的跨问卷统计数据，失败返回错误信息。

### 2.4 关键逻辑说明

#### 2.4.1 树状图跳转逻辑

系统采用树状图结构实现问卷跳转，相比传统的线性遍历方式有以下优势：

1. **跳转逻辑直观**：每个题目作为树的节点，跳转规则作为边，结构清晰
2. **路径管理简单**：使用 `pathStack` 记录遍历路径，支持回退操作
3. **可见性控制精确**：基于 `visibilityRules` 精确控制题目显示
4. **叶子节点判断**：自动判断是否到达最后一题，决定显示"下一题"还是"提交"按钮

**实现原理**：
```
问题 1 (根节点)
├── 选择"to 2" → 问题 2
│   ├── 选择"to 4" → 问题 4 (叶子节点，提交)
│   └── 选择"to 5" → 问题 5 (叶子节点，提交)
└── 选择"to 3" → 问题 3 (叶子节点，提交)
```

#### 2.4.2 显示逻辑

显示逻辑用于控制题目是否显示，基于前题的回答结果。当用户回答某个题目后，系统会检查其他题目的显示规则，如果满足条件，则显示或隐藏相应的题目。

#### 2.4.3 问卷配额限制

问卷配额限制用于控制问卷的最大填写人数。当问卷的填写人数达到配额限制时，系统会拒绝新的填写请求。

#### 2.4.4 选项名额限制

选项名额限制用于控制特定选项的最大选择次数。当某个选项的选择次数达到名额限制时，系统会拒绝新的选择请求。

#### 2.4.5 多维度交叉统计

多维度交叉统计用于分析不同题目之间的关联关系，例如"看选A的人里，有多少人同时选了B"。系统会根据用户选择的两个题目，生成交叉统计表格，显示不同选项组合的数量。

#### 2.4.6 权限管理

系统采用基于JWT的身份验证机制，所有登录用户可以查看所有问卷，但只有创建者可以修改和查看统计结果。这确保了问卷数据的安全性和隐私性。

## 3. 运行说明

1. **启动MongoDB服务**：确保MongoDB服务已启动，并且监听在localhost:27017。

2. **安装依赖**：在项目根目录下运行 `npm install` 安装所有依赖。

3. **启动服务器**：在项目根目录下运行 `node server.js` 启动服务器。

4. **访问前端**：打开浏览器，访问 `http://localhost:3000` 即可使用问卷系统。

5. **测试账号**：
   - 用户名：wgc，密码：123456
   - 用户名：zgx，密码：123456

## 4. 注意事项

1. **安全性**：本系统使用JWT进行身份验证，但JWT密钥（your-secret-key）应在生产环境中更换为更安全的密钥。

2. **性能**：对于大型问卷或大量回答的情况，可能需要优化数据库查询和统计逻辑，以提高性能。

3. **可扩展性**：本系统的设计考虑了可扩展性，可以根据需要添加更多功能，例如问卷模板、导出功能等。

4. **兼容性**：本系统使用了较新的Node.js和MongoDB版本，确保在运行环境中安装了兼容的版本。

## 5. 开发环境搭建

### 5.1 前提条件

- Node.js 18+ 
- MongoDB 6+ 
- npm 8+ 

### 5.2 安装步骤

1. **克隆项目**：
   ```bash
   git clone <项目地址>
   cd <项目目录>
   ```

2. **安装依赖**：
   ```bash
   npm install
   ```

3. **启动MongoDB服务**：
   确保MongoDB服务已启动，并且监听在localhost:27017。

4. **启动开发服务器**：
   ```bash
   npm start
   ```

5. **访问应用**：
   打开浏览器，访问 `http://localhost:3000`

## 6. 部署说明

### 6.1 生产环境部署

1. **环境准备**：
   - 安装Node.js 18+ 
   - 安装MongoDB 6+ 
   - 配置环境变量（可选）

2. **代码部署**：
   - 将代码上传到服务器
   - 安装依赖：`npm install --production`
   - 启动应用：`node server.js`

3. **推荐配置**：
   - 使用PM2管理进程：`pm2 start server.js`
   - 使用Nginx作为反向代理
   - 配置HTTPS

### 6.2 环境变量

| 变量名 | 说明 | 默认值 |
|-------|------|-------|
| PORT | 服务器端口 | 3000 |
| MONGODB_URI | MongoDB连接字符串 | mongodb://localhost:27017/survey-system |
| JWT_SECRET | JWT密钥 | your-secret-key |

## 7. 使用流程

### 7.1 管理员流程

1. **登录系统**：访问 `http://localhost:3000`，使用测试账号登录
2. **题目库管理**：
   - 点击"题目库"进入题目管理页面
   - 创建新题目并设置是否共享
   - 查看和管理已创建的题目
   - 查看题目版本历史和使用情况
3. **创建问卷**：点击"创建问卷"按钮，填写问卷标题、描述，从题目库中选择题目（可选择特定版本）
4. **配置规则**：为题目添加跳转规则和显示规则
5. **设置配额**：设置问卷填写人数限制和选项名额限制
6. **发布问卷**：发布后题目会自动锁定，修改时会创建新版本
7. **获取链接**：创建成功后，获取问卷的唯一URL
8. **查看统计**：
   - 在问卷列表页，点击"查看统计"按钮查看问卷回答统计
   - 在题目库中，点击题目查看跨问卷统计数据

### 7.2 填写者流程

1. **访问问卷**：通过唯一URL访问问卷
2. **填写问卷**：按照页面提示填写问卷，系统会根据回答自动跳转
3. **提交问卷**：填写完成后，点击"提交"按钮提交问卷
4. **查看结果**：提交成功后，会显示提交成功提示

## 8. 常见问题

### 8.1 登录失败
- 检查用户名和密码是否正确
- 检查网络连接是否正常
- 检查服务器是否运行

### 8.2 问卷创建失败
- 检查题目ID是否唯一
- 检查跳转规则是否引用了存在的题目
- 检查必填项是否填写

### 8.3 统计数据不准确
- 检查问卷是否有回答数据
- 检查用户是否是问卷创建者
- 检查数据库连接是否正常

### 8.4 问卷填写失败
- 检查问卷是否达到填写人数上限
- 检查选项是否达到名额上限
- 检查网络连接是否正常

### 8.5 题目修改失败
- 检查题目是否已被锁定（在已发布的问卷中使用）
- 检查用户是否有修改权限
- 检查网络连接是否正常

### 8.6 跨问卷统计数据不准确
- 检查题目是否在多个问卷中使用
- 检查用户是否是题目创建者
- 检查数据库连接是否正常

## 9. 贡献指南

### 9.1 代码规范
- 遵循JavaScript标准风格
- 使用ES6+语法
- 代码注释清晰
- 提交信息简洁明了

### 9.2 提交流程
1. Fork项目
2. 创建特性分支
3. 提交代码
4. 发起Pull Request

## 10. 许可证

本项目采用MIT许可证，详见LICENSE文件。

## 11. 联系方式

- 项目维护者：周光轩
- 邮箱：3083310342@qq.com

---

感谢使用问卷系统！如果您有任何问题或建议，欢迎联系我们。
