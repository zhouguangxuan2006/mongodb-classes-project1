const mongoose = require('mongoose');
const Survey = require('./models/Survey');

// 连接 MongoDB
mongoose.connect('mongodb://localhost:27017/survey_system').then(() => {
  console.log('MongoDB 连接成功');
  
  // 检查问卷数据
  console.log('\n=== 问卷数据（不使用 populate）===');
  Survey.find().then(surveys => {
    console.log('问卷数量:', surveys.length);
    surveys.forEach(survey => {
      console.log(`问卷: ${survey.title}`);
      console.log(`  creatorId 类型: ${typeof survey.creatorId}`);
      console.log(`  creatorId 值: ${survey.creatorId}`);
      console.log(`  creatorId 是 ObjectId: ${survey.creatorId instanceof mongoose.Types.ObjectId}`);
    });
    
    // 使用 populate
    console.log('\n=== 问卷数据（使用 populate）===');
    Survey.find().populate('creatorId', 'username').then(populatedSurveys => {
      populatedSurveys.forEach(survey => {
        console.log(`问卷: ${survey.title}`);
        console.log(`  creatorId:`, survey.creatorId);
      });
      
      mongoose.disconnect();
    }).catch(err => {
      console.error('使用 populate 获取问卷失败:', err);
      mongoose.disconnect();
    });
  }).catch(err => {
    console.error('获取问卷失败:', err);
    mongoose.disconnect();
  });
}).catch(err => {
  console.error('MongoDB 连接失败:', err);
});