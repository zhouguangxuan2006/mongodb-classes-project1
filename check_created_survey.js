// 检查创建的问卷
const mongoose = require('mongoose');
const Survey = require('./models/Survey');

// 连接数据库
mongoose.connect('mongodb://localhost:27017/survey_system');

async function checkSurvey() {
  try {
    // 查找标题为 '2' 的问卷
    const survey = await Survey.findOne({ title: '2' });
    if (!survey) {
      console.log('找不到标题为"2"的问卷');
      return;
    }

    console.log('问卷标题:', survey.title);
    console.log('问卷ID:', survey._id);
    console.log('访问地址: http://localhost:3000/survey.html?id=' + survey._id);
    console.log('========================================');

    // 检查每个问题的跳转规则
    survey.questions.forEach((question, index) => {
      console.log(`问题 ${index + 1} (${question.id}):`);
      console.log(`  类型: ${question.type}`);
      console.log(`  文本: ${question.text}`);
      console.log(`  选项: ${question.options.map(opt => opt.text).join(', ')}`);
      
      if (question.jumpRules && question.jumpRules.length > 0) {
        console.log('  跳转规则:');
        question.jumpRules.forEach((rule, ruleIndex) => {
          console.log(`    ${ruleIndex + 1}. 当选择 "${rule.triggerValue}" 时，跳转到 ${rule.targetQuestionId}`);
        });
      } else {
        console.log('  跳转规则: 无');
      }
      
      if (question.visibilityRules && question.visibilityRules.length > 0) {
        console.log('  显示规则:');
        question.visibilityRules.forEach((rule, ruleIndex) => {
          console.log(`    ${ruleIndex + 1}. 当 ${rule.condition.questionId} == "${rule.condition.value}" 时 ${rule.isVisible ? '显示' : '隐藏'}`);
        });
      } else {
        console.log('  显示规则: 无');
      }
      
      console.log('========================================');
    });

  } catch (error) {
    console.error('检查问卷失败:', error);
  } finally {
    mongoose.disconnect();
  }
}

checkSurvey();
