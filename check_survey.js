const mongoose = require('mongoose');
const Survey = require('./models/Survey');

mongoose.connect('mongodb://localhost:27017/survey-system')
  .then(() => {
    console.log('MongoDB连接成功');
    return Survey.findOne({ title: '2' });
  })
  .then(survey => {
    if (!survey) {
      console.log('找不到标题为"2"的问卷');
      return;
    }
    
    console.log('问卷标题:', survey.title);
    console.log('题目数量:', survey.questions.length);
    console.log('题目结构:');
    
    survey.questions.forEach((q, i) => {
      console.log(`题目${i+1}: ${q.id} - ${q.text} (类型: ${q.type})`);
      if (q.visibilityRules && q.visibilityRules.length > 0) {
        console.log('  显示规则:', JSON.stringify(q.visibilityRules, null, 2));
      }
      if (q.jumpRules && q.jumpRules.length > 0) {
        console.log('  跳转规则:', JSON.stringify(q.jumpRules, null, 2));
      }
    });
  })
  .catch(err => {
    console.error('查询失败:', err);
  })
  .finally(() => {
    mongoose.connection.close();
  });
