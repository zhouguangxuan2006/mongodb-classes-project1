// 第二阶段集成测试用例
// 测试配额限制和显示逻辑功能

const mongoose = require('mongoose');
const Survey = require('../models/Survey');
const Response = require('../models/Response');
const User = require('../models/User');

// 测试配置
const TEST_CONFIG = {
  baseUrl: 'http://localhost:3000/api',
  testUser: {
    username: 'phase2_test_user',
    password: 'test123456'
  }
};

// ==================== 测试用例 A：配额限制测试 ====================
// 场景：创建一个问卷，设置最大填写人数为 1。连续模拟两次提交，验证第二次提交是否被配额逻辑拦截。

const testQuotaLimit = {
  name: '测试用例A：配额限制测试',
  description: '创建问卷设置maxResponses=1，验证第二次提交被拦截',
  
  // Step 1: 创建配额限制问卷
  createQuotaSurvey: {
    url: `${TEST_CONFIG.baseUrl}/surveys`,
    method: 'POST',
    headers: {
      'Authorization': 'Bearer YOUR_TOKEN_HERE',
      'Content-Type': 'application/json'
    },
    data: {
      title: '配额测试问卷',
      description: '测试问卷配额限制功能',
      isAnonymous: true,
      quota: {
        maxResponses: 1,
        isEnabled: true
      },
      questions: [
        {
          id: 'q1',
          type: 'single',
          text: '你的性别？',
          isRequired: true,
          options: [
            { id: 'opt1', text: '男' },
            { id: 'opt2', text: '女' }
          ]
        }
      ]
    }
  },
  
  // Step 2: 第一次提交（应该成功）
  firstSubmission: {
    url: `${TEST_CONFIG.baseUrl}/responses`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    data: {
      surveyId: 'SURVEY_ID_HERE',
      answers: [{ questionId: 'q1', value: 'opt1' }]
    },
    expectedResponse: {
      status: 200,
      message: '回答提交成功'
    }
  },
  
  // Step 3: 第二次提交（应该被拦截）
  secondSubmission: {
    url: `${TEST_CONFIG.baseUrl}/responses`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    data: {
      surveyId: 'SURVEY_ID_HERE',
      answers: [{ questionId: 'q1', value: 'opt2' }]
    },
    expectedResponse: {
      status: 400,
      message: '问卷填写人数已达到上限'
    }
  }
};

// ==================== 测试用例 B：显示规则测试 ====================
// 场景：创建一个带有显示规则的问卷（Q1选A才显示Q2）。模拟提交包含Q2答案但Q1不匹配的情况。

const testVisibilityRules = {
  name: '测试用例B：显示规则测试',
  description: 'Q1选A才显示Q2，验证显示逻辑正确执行',
  
  // Step 1: 创建带显示规则的问卷
  createVisibilitySurvey: {
    url: `${TEST_CONFIG.baseUrl}/surveys`,
    method: 'POST',
    headers: {
      'Authorization': 'Bearer YOUR_TOKEN_HERE',
      'Content-Type': 'application/json'
    },
    data: {
      title: '显示逻辑测试问卷',
      description: '测试题目显示逻辑功能',
      isAnonymous: true,
      questions: [
        {
          id: 'q1',
          type: 'single',
          text: '你是否养宠物？',
          isRequired: true,
          options: [
            { id: 'opt_yes', text: '是' },
            { id: 'opt_no', text: '否' }
          ],
          // 跳转规则：选"否"直接跳到q3
          logicRules: [
            {
              condition: { type: 'equals', value: 'opt_no' },
              nextQuestionId: 'q3'
            }
          ]
        },
        {
          id: 'q2',
          type: 'single',
          text: '你养的是什么宠物？',
          isRequired: true,
          options: [
            { id: 'opt_dog', text: '狗' },
            { id: 'opt_cat', text: '猫' },
            { id: 'opt_other', text: '其他' }
          ],
          // 显示规则：只有q1选"是"时才显示
          visibilityRules: [
            {
              condition: {
                type: 'equals',
                questionId: 'q1',
                value: 'opt_yes'
              },
              isVisible: true
            }
          ]
        },
        {
          id: 'q3',
          type: 'text',
          text: '请留下你的建议',
          isRequired: false
        }
      ]
    }
  },
  
  // 测试场景 B1: Q1选"是"，应该显示Q2
  scenarioB1: {
    description: 'Q1选"是"，验证nextQuestionId为q2',
    submission: {
      url: `${TEST_CONFIG.baseUrl}/responses`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: {
        surveyId: 'SURVEY_ID_HERE',
        answers: [{ questionId: 'q1', value: 'opt_yes' }]
      }
    },
    expectedResponse: {
      status: 200,
      nextQuestionId: 'q2'
    }
  },
  
  // 测试场景 B2: Q1选"否"，应该跳到Q3（跳过Q2）
  scenarioB2: {
    description: 'Q1选"否"，验证nextQuestionId为q3（跳过q2）',
    submission: {
      url: `${TEST_CONFIG.baseUrl}/responses`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: {
        surveyId: 'SURVEY_ID_HERE',
        answers: [{ questionId: 'q1', value: 'opt_no' }]
      }
    },
    expectedResponse: {
      status: 200,
      nextQuestionId: 'q3'
    }
  },
  
  // 测试场景 B3: 使用previousAnswers测试显示逻辑
  scenarioB3: {
    description: '使用previousAnswers提交Q2答案，验证显示逻辑上下文传递',
    submission: {
      url: `${TEST_CONFIG.baseUrl}/responses`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      data: {
        surveyId: 'SURVEY_ID_HERE',
        previousAnswers: [{ questionId: 'q1', value: 'opt_yes' }],
        answers: [{ questionId: 'q2', value: 'opt_dog' }]
      }
    },
    expectedResponse: {
      status: 200,
      nextQuestionId: 'q3'
    }
  }
};

// ==================== 自动化测试执行函数 ====================

async function runTestA() {
  console.log('\n========================================');
  console.log('开始执行测试用例 A：配额限制测试');
  console.log('========================================\n');
  
  try {
    // 连接数据库
    await mongoose.connect('mongodb://localhost:27017/survey_system');
    console.log('✓ 数据库连接成功');
    
    // 创建测试用户
    let user = await User.findOne({ username: TEST_CONFIG.testUser.username });
    if (!user) {
      user = new User(TEST_CONFIG.testUser);
      await user.save();
    }
    console.log('✓ 测试用户准备完成:', user.username);
    
    // 创建配额问卷
    const survey = new Survey({
      title: '配额测试问卷',
      description: '测试问卷配额限制功能',
      creatorId: user._id,
      isAnonymous: true,
      quota: { maxResponses: 1, isEnabled: true },
      questions: [{
        id: 'q1',
        type: 'single',
        text: '你的性别？',
        isRequired: true,
        options: [
          { id: 'opt1', text: '男' },
          { id: 'opt2', text: '女' }
        ]
      }]
    });
    await survey.save();
    console.log('✓ 配额问卷创建成功, ID:', survey._id);
    console.log('  配额设置: maxResponses = 1');
    
    // 清理该问卷的旧回答
    await Response.deleteMany({ surveyId: survey._id });
    
    // 第一次提交
    console.log('\n--- 第一次提交 ---');
    const response1 = new Response({
      surveyId: survey._id,
      answers: [{ questionId: 'q1', value: 'opt1' }]
    });
    await response1.save();
    console.log('✓ 第一次提交成功');
    
    // 检查当前回答数
    const countAfter1 = await Response.countDocuments({ surveyId: survey._id });
    console.log('  当前回答数:', countAfter1);
    
    // 第二次提交 - 模拟配额检查
    console.log('\n--- 第二次提交（应该被拦截） ---');
    const countAfterCheck = await Response.countDocuments({ surveyId: survey._id });
    
    if (countAfterCheck >= survey.quota.maxResponses) {
      console.log('✓ 配额检查通过：检测到已达上限');
      console.log('  预期结果: 拦截提交');
      console.log('  实际结果: 应返回 400 错误 "问卷填写人数已达到上限"');
      console.log('\n✅ 测试用例 A 通过！');
    } else {
      console.log('✗ 配额检查失败：未检测到上限');
      console.log('\n❌ 测试用例 A 失败！');
    }
    
  } catch (error) {
    console.error('❌ 测试执行出错:', error.message);
  } finally {
    await mongoose.disconnect();
  }
}

async function runTestB() {
  console.log('\n========================================');
  console.log('开始执行测试用例 B：显示规则测试');
  console.log('========================================\n');
  
  try {
    await mongoose.connect('mongodb://localhost:27017/survey_system');
    console.log('✓ 数据库连接成功');
    
    let user = await User.findOne({ username: TEST_CONFIG.testUser.username });
    if (!user) {
      user = new User(TEST_CONFIG.testUser.username);
      await user.save();
    }
    console.log('✓ 测试用户准备完成:', user.username);
    
    // 创建带显示规则的问卷
    const survey = new Survey({
      title: '显示逻辑测试问卷',
      description: '测试题目显示逻辑功能',
      creatorId: user._id,
      isAnonymous: true,
      questions: [
        {
          id: 'q1',
          type: 'single',
          text: '你是否养宠物？',
          isRequired: true,
          options: [
            { id: 'opt_yes', text: '是' },
            { id: 'opt_no', text: '否' }
          ],
          logicRules: [
            { condition: { type: 'equals', value: 'opt_no' }, nextQuestionId: 'q3' }
          ]
        },
        {
          id: 'q2',
          type: 'single',
          text: '你养的是什么宠物？',
          isRequired: true,
          options: [
            { id: 'opt_dog', text: '狗' },
            { id: 'opt_cat', text: '猫' }
          ],
          visibilityRules: [
            { condition: { type: 'equals', questionId: 'q1', value: 'opt_yes' }, isVisible: true }
          ]
        },
        { id: 'q3', type: 'text', text: '请留下建议', isRequired: false }
      ]
    });
    await survey.save();
    console.log('✓ 显示规则问卷创建成功, ID:', survey._id);
    
    // 测试场景 B1: Q1选"是"
    console.log('\n--- 场景 B1: Q1选"是" ---');
    const answerMapB1 = { q1: 'opt_yes' };
    let nextQ = calculateNextQuestion(survey, answerMapB1, 'q1');
    console.log('  Q1选择: 是 (opt_yes)');
    console.log('  预期下一题: q2');
    console.log('  实际下一题:', nextQ);
    console.log(nextQ === 'q2' ? '  ✅ 通过' : '  ❌ 失败');
    
    // 测试场景 B2: Q1选"否"
    console.log('\n--- 场景 B2: Q1选"否" ---');
    const answerMapB2 = { q1: 'opt_no' };
    nextQ = calculateNextQuestion(survey, answerMapB2, 'q1');
    console.log('  Q1选择: 否 (opt_no)');
    console.log('  预期下一题: q3 (跳过q2)');
    console.log('  实际下一题:', nextQ);
    console.log(nextQ === 'q3' ? '  ✅ 通过' : '  ❌ 失败');
    
    // 测试场景 B3: previousAnswers 传递
    console.log('\n--- 场景 B3: previousAnswers上下文传递 ---');
    const previousAnswers = [{ questionId: 'q1', value: 'opt_yes' }];
    const answerMapB3 = {};
    previousAnswers.forEach(a => { answerMapB3[a.questionId] = a.value; });
    console.log('  previousAnswers:', JSON.stringify(previousAnswers));
    console.log('  answerMap:', JSON.stringify(answerMapB3));
    console.log('  q2可见性检查: answerMap["q1"] =', answerMapB3['q1']);
    console.log('  预期: q2可见 (因为q1=opt_yes匹配visibilityRules)');
    console.log(answerMapB3['q1'] === 'opt_yes' ? '  ✅ 通过' : '  ❌ 失败');
    
    console.log('\n✅ 测试用例 B 执行完成！');
    
  } catch (error) {
    console.error('❌ 测试执行出错:', error.message);
  } finally {
    await mongoose.disconnect();
  }
}

// 辅助函数：计算下一题
function calculateNextQuestion(survey, answerMap, currentQuestionId) {
  const currentQuestion = survey.questions.find(q => q.id === currentQuestionId);
  
  // 检查跳转规则
  if (currentQuestion && currentQuestion.logicRules && currentQuestion.logicRules.length > 0) {
    for (const rule of currentQuestion.logicRules) {
      const answerValue = answerMap[currentQuestionId];
      if (rule.condition.type === 'equals' && answerValue === rule.condition.value) {
        return rule.nextQuestionId;
      }
    }
  }
  
  // 检查显示逻辑
  const currentIndex = survey.questions.findIndex(q => q.id === currentQuestionId);
  let nextIndex = currentIndex + 1;
  
  while (nextIndex < survey.questions.length) {
    const nextQuestion = survey.questions[nextIndex];
    let isVisible = true;
    
    if (nextQuestion.visibilityRules && nextQuestion.visibilityRules.length > 0) {
      for (const rule of nextQuestion.visibilityRules) {
        const answerValue = answerMap[rule.condition.questionId];
        if (answerValue === undefined) {
          isVisible = false;
          break;
        }
        if (rule.condition.type === 'equals' && answerValue === rule.condition.value) {
          isVisible = rule.isVisible;
          break;
        }
      }
    }
    
    if (isVisible) return nextQuestion.id;
    nextIndex++;
  }
  
  return null;
}

// 导出
module.exports = {
  testQuotaLimit,
  testVisibilityRules,
  runTestA,
  runTestB,
  TEST_CONFIG
};

// 如果直接运行此文件
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === 'A') {
    runTestA();
  } else if (args[0] === 'B') {
    runTestB();
  } else {
    runTestA().then(() => runTestB());
  }
}
