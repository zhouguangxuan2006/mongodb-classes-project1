// 列出所有问卷
const mongoose = require('mongoose');
const Survey = require('./models/Survey');

// 连接数据库
mongoose.connect('mongodb://localhost:27017/survey_system');

async function listSurveys() {
  try {
    // 查找所有问卷
    const surveys = await Survey.find();
    if (surveys.length === 0) {
      console.log('数据库中没有问卷');
      return;
    }

    console.log(`数据库中有 ${surveys.length} 个问卷:`);
    console.log('========================================');

    surveys.forEach((survey, index) => {
      console.log(`问卷 ${index + 1}:`);
      console.log(`  标题: ${survey.title}`);
      console.log(`  ID: ${survey._id}`);
      console.log(`  问题数量: ${survey.questions.length}`);
      console.log('========================================');
    });

  } catch (error) {
    console.error('列出问卷失败:', error);
  } finally {
    mongoose.disconnect();
  }
}

listSurveys();
