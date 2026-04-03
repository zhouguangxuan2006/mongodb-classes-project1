// 运行测试脚本
const axios = require('axios');
const testCases = require('./test/test_cases');

async function runTests() {
  console.log('开始运行测试...');
  
  try {
    // 1. 注册用户
    console.log('\n1. 测试注册用户...');
    const registerResponse = await axios(testCases.registerUser);
    console.log('注册成功:', registerResponse.data);
    
    // 2. 登录用户
    console.log('\n2. 测试登录用户...');
    const loginResponse = await axios(testCases.loginUser);
    console.log('登录成功:', loginResponse.data);
    const token = loginResponse.data.token;
    
    // 3. 创建带有跳转规则的问卷
    console.log('\n3. 测试创建带有跳转规则的问卷...');
    const createSurveyRequest = {
      ...testCases.createSurveyWithJump,
      headers: {
        'Authorization': `Bearer ${token}`
      }
    };
    const createSurveyResponse = await axios(createSurveyRequest);
    console.log('创建问卷成功:', createSurveyResponse.data);
    const surveyId = createSurveyResponse.data._id;
    
    // 4. 提交问卷回答
    console.log('\n4. 测试提交问卷回答...');
    const submitResponse1Request = {
      ...testCases.submitResponse1,
      data: {
        ...testCases.submitResponse1.data,
        surveyId: surveyId,
        respondentId: loginResponse.data.user._id
      }
    };
    const submitResponse1Response = await axios(submitResponse1Request);
    console.log('提交回答1成功:', submitResponse1Response.data);
    
    const submitResponse2Request = {
      ...testCases.submitResponse2,
      data: {
        ...testCases.submitResponse2.data,
        surveyId: surveyId,
        respondentId: loginResponse.data.user._id
      }
    };
    const submitResponse2Response = await axios(submitResponse2Request);
    console.log('提交回答2成功:', submitResponse2Response.data);
    
    const submitResponse3Request = {
      ...testCases.submitResponse3,
      data: {
        ...testCases.submitResponse3.data,
        surveyId: surveyId,
        respondentId: loginResponse.data.user._id
      }
    };
    const submitResponse3Response = await axios(submitResponse3Request);
    console.log('提交回答3成功:', submitResponse3Response.data);
    
    // 5. 获取统计数据
    console.log('\n5. 测试获取统计数据...');
    const getStatsRequest = {
      url: `http://localhost:3001/api/responses/${surveyId}/stats`,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    };
    const getStatsResponse = await axios(getStatsRequest);
    console.log('获取统计数据成功:');
    console.log(JSON.stringify(getStatsResponse.data, null, 2));
    
    console.log('\n所有测试通过！');
  } catch (error) {
    console.error('测试失败:', error.message);
    if (error.response) {
      console.error('响应数据:', error.response.data);
    }
  }
}

// 运行测试
runTests();
