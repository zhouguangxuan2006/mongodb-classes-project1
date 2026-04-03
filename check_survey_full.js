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
    console.log('\n完整问卷数据:');
    console.log(JSON.stringify(survey, null, 2));
  })
  .catch(err => {
    console.error('查询失败:', err);
  })
  .finally(() => {
    mongoose.connection.close();
  });
