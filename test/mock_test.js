// 模拟测试文件
// 由于沙箱环境限制，无法启动MongoDB服务，所以创建此模拟测试文件

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// 模拟数据库
let users = [];
let surveys = [];
let responses = [];

// 模拟用户注册
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 检查用户名是否已存在
    const existingUser = users.find(user => user.username === username);
    if (existingUser) {
      return res.status(400).json({ message: '用户名已存在' });
    }
    
    // 模拟密码加密
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // 创建新用户
    const user = {
      _id: `user_${Date.now()}`,
      username,
      password: hashedPassword,
      createdAt: new Date()
    };
    users.push(user);
    
    // 生成JWT令牌
    const token = jwt.sign({ _id: user._id, username: user.username }, 'your-secret-key', { expiresIn: '24h' });
    
    res.status(201).json({ user, token });
  } catch (error) {
    res.status(500).json({ message: '注册失败', error: error.message });
  }
});

// 模拟用户登录
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 查找用户
    const user = users.find(user => user.username === username);
    if (!user) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }
    
    // 验证密码
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }
    
    // 生成JWT令牌
    const token = jwt.sign({ _id: user._id, username: user.username }, 'your-secret-key', { expiresIn: '24h' });
    
    res.json({ user, token });
  } catch (error) {
    res.status(500).json({ message: '登录失败', error: error.message });
  }
});

// 模拟认证中间件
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

// 模拟创建问卷
app.post('/api/surveys', auth, async (req, res) => {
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
    const survey = {
      _id: `survey_${Date.now()}`,
      title,
      description,
      creatorId: req.user._id,
      isAnonymous,
      createdAt: new Date(),
      updatedAt: new Date(),
      questions
    };
    
    surveys.push(survey);
    res.status(201).json(survey);
  } catch (error) {
    res.status(500).json({ message: '创建问卷失败', error: error.message });
  }
});

// 模拟提交问卷回答
app.post('/api/responses', async (req, res) => {
  try {
    const { surveyId, answers, respondentId } = req.body;
    
    // 查找问卷
    const survey = surveys.find(s => s._id === surveyId);
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 验证是否需要登录
    if (!survey.isAnonymous && !respondentId) {
      return res.status(401).json({ message: '该问卷需要登录才能填写' });
    }
    
    // 验证答案
    const validationErrors = [];
    const answerMap = {};
    
    // 将答案转换为Map，方便查找
    if (Array.isArray(answers)) {
      answers.forEach(answer => {
        answerMap[answer.questionId] = answer.value;
      });
    }
    
    // 只验证当前回答的题目
    for (const answer of answers) {
      const question = survey.questions.find(q => q.id === answer.questionId);
      if (!question) continue;
      
      const answerValue = answer.value;
      
      // 验证必填项
      if (question.isRequired && (!answerValue || (Array.isArray(answerValue) && answerValue.length === 0))) {
        validationErrors.push(`题目 ${question.text} 是必填项`);
        continue;
      }
      
      // 验证单选题
      if (question.type === 'single') {
        if (answerValue && !question.options.some(opt => opt.id === answerValue)) {
          validationErrors.push(`题目 ${question.text} 的答案无效`);
        }
      }
      
      // 验证多选题
      if (question.type === 'multiple') {
        if (answerValue && Array.isArray(answerValue)) {
          // 验证选项有效性
          for (const optionId of answerValue) {
            if (!question.options.some(opt => opt.id === optionId)) {
              validationErrors.push(`题目 ${question.text} 的答案包含无效选项`);
              break;
            }
          }
          
          // 验证选择数量
          if (question.validation) {
            if (question.validation.minSelections && answerValue.length < question.validation.minSelections) {
              validationErrors.push(`题目 ${question.text} 至少需要选择 ${question.validation.minSelections} 个选项`);
            }
            if (question.validation.maxSelections && answerValue.length > question.validation.maxSelections) {
              validationErrors.push(`题目 ${question.text} 最多只能选择 ${question.validation.maxSelections} 个选项`);
            }
          }
        }
      }
      
      // 验证文本填空
      if (question.type === 'text') {
        if (answerValue && question.validation) {
          if (question.validation.minLength && answerValue.length < question.validation.minLength) {
            validationErrors.push(`题目 ${question.text} 的答案长度至少为 ${question.validation.minLength} 个字符`);
          }
          if (question.validation.maxLength && answerValue.length > question.validation.maxLength) {
            validationErrors.push(`题目 ${question.text} 的答案长度最多为 ${question.validation.maxLength} 个字符`);
          }
        }
      }
      
      // 验证数字填空
      if (question.type === 'number') {
        if (answerValue !== undefined && answerValue !== null) {
          const numValue = Number(answerValue);
          if (isNaN(numValue)) {
            validationErrors.push(`题目 ${question.text} 的答案必须是数字`);
          } else {
            if (question.validation) {
              if (question.validation.isInteger && !Number.isInteger(numValue)) {
                validationErrors.push(`题目 ${question.text} 的答案必须是整数`);
              }
              if (question.validation.minValue !== undefined && numValue < question.validation.minValue) {
                validationErrors.push(`题目 ${question.text} 的答案必须大于或等于 ${question.validation.minValue}`);
              }
              if (question.validation.maxValue !== undefined && numValue > question.validation.maxValue) {
                validationErrors.push(`题目 ${question.text} 的答案必须小于或等于 ${question.validation.maxValue}`);
              }
            }
          }
        }
      }
    }
    
    // 如果有验证错误，返回错误信息
    if (validationErrors.length > 0) {
      return res.status(400).json({ message: '验证失败', errors: validationErrors });
    }
    
    // 计算下一个题目ID
    let nextQuestionId = null;
    if (answers && answers.length > 0) {
      const lastAnswer = answers[answers.length - 1];
      const lastQuestion = survey.questions.find(q => q.id === lastAnswer.questionId);
      
      if (lastQuestion && lastQuestion.logicRules && lastQuestion.logicRules.length > 0) {
        for (const rule of lastQuestion.logicRules) {
          let conditionMet = false;
          const answerValue = lastAnswer.value;
          
          switch (rule.condition.type) {
            case 'equals':
              conditionMet = answerValue === rule.condition.value;
              break;
            case 'greaterThan':
              conditionMet = Number(answerValue) > Number(rule.condition.value);
              break;
            case 'lessThan':
              conditionMet = Number(answerValue) < Number(rule.condition.value);
              break;
            case 'contains':
              conditionMet = Array.isArray(answerValue) && answerValue.includes(rule.condition.value);
              break;
            default:
              break;
          }
          
          if (conditionMet) {
            nextQuestionId = rule.nextQuestionId;
            break;
          }
        }
      }
      
      // 如果没有匹配的跳转规则，返回下一个顺序的题目
      if (!nextQuestionId) {
        const currentIndex = survey.questions.findIndex(q => q.id === lastAnswer.questionId);
        if (currentIndex < survey.questions.length - 1) {
          nextQuestionId = survey.questions[currentIndex + 1].id;
        }
      }
    } else {
      // 如果是第一次提交，返回第一个题目
      if (survey.questions.length > 0) {
        nextQuestionId = survey.questions[0].id;
      }
    }
    
    // 保存回答
    const response = {
      _id: `response_${Date.now()}`,
      surveyId,
      respondentId,
      answers,
      submittedAt: new Date()
    };
    
    responses.push(response);
    
    res.json({ 
      message: '回答提交成功', 
      response, 
      nextQuestionId 
    });
  } catch (error) {
    res.status(500).json({ message: '提交回答失败', error: error.message });
  }
});

// 模拟获取统计数据
app.get('/api/responses/:surveyId/stats', auth, async (req, res) => {
  try {
    const { surveyId } = req.params;
    
    // 查找问卷
    const survey = surveys.find(s => s._id === surveyId);
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 模拟统计数据
    const stats = [];
    
    for (const question of survey.questions) {
      let questionStats = {
        questionId: question.id,
        questionText: question.text,
        questionType: question.type,
        stats: {}
      };
      
      if (question.type === 'single' || question.type === 'multiple') {
        // 模拟单选/多选占比
        const optionsStats = {};
        question.options.forEach(option => {
          optionsStats[option.id] = {
            text: option.text,
            count: Math.floor(Math.random() * 10) + 1,
            percentage: `${(Math.random() * 100).toFixed(2)}%`
          };
        });
        questionStats.stats = optionsStats;
      } else if (question.type === 'number') {
        // 模拟数字填空的平均值
        questionStats.stats = {
          average: (Math.random() * 100).toFixed(2),
          count: Math.floor(Math.random() * 20) + 1
        };
      }
      
      stats.push(questionStats);
    }
    
    res.json({ survey, stats });
  } catch (error) {
    res.status(500).json({ message: '获取统计数据失败', error: error.message });
  }
});

// 启动模拟服务器
const PORT = 3001;
app.listen(PORT, () => {
  console.log(`模拟服务器运行在端口 ${PORT}`);
  console.log('测试API：');
  console.log('1. 注册用户：POST http://localhost:3001/api/auth/register');
  console.log('2. 登录用户：POST http://localhost:3001/api/auth/login');
  console.log('3. 创建问卷：POST http://localhost:3001/api/surveys (需要Authorization header)');
  console.log('4. 提交回答：POST http://localhost:3001/api/responses');
  console.log('5. 获取统计：GET http://localhost:3001/api/responses/:surveyId/stats (需要Authorization header)');
});
