// 测试用例

// 1. 注册用户
const registerUser = {
  url: 'http://localhost:3000/api/auth/register',
  method: 'POST',
  data: {
    username: 'testuser',
    password: 'password123'
  }
};

// 2. 登录用户
const loginUser = {
  url: 'http://localhost:3000/api/auth/login',
  method: 'POST',
  data: {
    username: 'testuser',
    password: 'password123'
  }
};

// 3. 创建带有跳转规则的问卷（选A跳到第3题）
const createSurveyWithJump = {
  url: 'http://localhost:3000/api/surveys',
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_TOKEN_HERE'
  },
  data: {
    title: '测试问卷',
    description: '包含跳转规则的测试问卷',
    isAnonymous: false,
    questions: [
      {
        id: 'q1',
        type: 'single',
        text: '你喜欢什么颜色？',
        isRequired: true,
        options: [
          { id: 'opt1', text: '红色' },
          { id: 'opt2', text: '蓝色' },
          { id: 'opt3', text: '绿色' }
        ],
        logicRules: [
          {
            condition: {
              type: 'equals',
              value: 'opt1'
            },
            nextQuestionId: 'q3'
          }
        ]
      },
      {
        id: 'q2',
        type: 'text',
        text: '你为什么喜欢这个颜色？',
        isRequired: false
      },
      {
        id: 'q3',
        type: 'number',
        text: '你的年龄是多少？',
        isRequired: true,
        validation: {
          minValue: 0,
          maxValue: 120,
          isInteger: true
        }
      }
    ]
  }
};

// 4. 测试数字填空校验（输入150，应该返回错误）
const testNumberValidation = {
  url: 'http://localhost:3000/api/responses',
  method: 'POST',
  data: {
    surveyId: 'SURVEY_ID_HERE',
    respondentId: 'USER_ID_HERE',
    answers: [
      {
        questionId: 'q3',
        value: 150
      }
    ]
  }
};

// 5. 提交问卷回答（用于统计测试）
const submitResponse1 = {
  url: 'http://localhost:3000/api/responses',
  method: 'POST',
  data: {
    surveyId: 'SURVEY_ID_HERE',
    respondentId: 'USER_ID_HERE',
    answers: [
      {
        questionId: 'q1',
        value: 'opt1'
      },
      {
        questionId: 'q3',
        value: 25
      }
    ]
  }
};

const submitResponse2 = {
  url: 'http://localhost:3000/api/responses',
  method: 'POST',
  data: {
    surveyId: 'SURVEY_ID_HERE',
    respondentId: 'USER_ID_HERE',
    answers: [
      {
        questionId: 'q1',
        value: 'opt2'
      },
      {
        questionId: 'q2',
        value: '蓝色很平静'
      },
      {
        questionId: 'q3',
        value: 30
      }
    ]
  }
};

const submitResponse3 = {
  url: 'http://localhost:3000/api/responses',
  method: 'POST',
  data: {
    surveyId: 'SURVEY_ID_HERE',
    respondentId: 'USER_ID_HERE',
    answers: [
      {
        questionId: 'q1',
        value: 'opt3'
      },
      {
        questionId: 'q2',
        value: '绿色代表自然'
      },
      {
        questionId: 'q3',
        value: 35
      }
    ]
  }
};

// 6. 获取统计数据
const getStats = {
  url: 'http://localhost:3000/api/responses/SURVEY_ID_HERE/stats',
  method: 'GET',
  headers: {
    'Authorization': 'Bearer YOUR_TOKEN_HERE'
  }
};

// 导出测试用例
module.exports = {
  registerUser,
  loginUser,
  createSurveyWithJump,
  testNumberValidation,
  submitResponse1,
  submitResponse2,
  submitResponse3,
  getStats
};
