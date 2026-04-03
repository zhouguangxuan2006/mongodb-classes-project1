const mongoose = require('mongoose');
const Survey = require('./models/Survey');

mongoose.connect('mongodb://localhost:27017/survey-system')
  .then(async () => {
    console.log('Connected to MongoDB');
    
    // 找到标题为"2"的问卷
    const survey = await Survey.findOne({title: '2'});
    
    if (!survey) {
      console.log('Survey not found');
      process.exit(1);
    }
    
    console.log('Found survey:', survey.title);
    
    // 更新问题 1 的跳转规则
    const q1 = survey.questions.find(q => q.id === 'q1');
    if (q1) {
      q1.jumpRules = [
        {
          triggerValue: 'to 2',
          operator: 'equals',
          targetQuestionId: 'q2'
        },
        {
          triggerValue: 'to 3',
          operator: 'equals',
          targetQuestionId: 'q3'
        }
      ];
      // 清空 visibilityRules
      q1.visibilityRules = [];
      console.log('Updated q1 jump rules');
    }
    
    // 更新问题 2 的跳转规则
    const q2 = survey.questions.find(q => q.id === 'q2');
    if (q2) {
      q2.jumpRules = [
        {
          triggerValue: 'to 4',
          operator: 'equals',
          targetQuestionId: 'q4'
        },
        {
          triggerValue: 'to 5',
          operator: 'equals',
          targetQuestionId: 'q5'
        }
      ];
      // 清空 visibilityRules
      q2.visibilityRules = [];
      console.log('Updated q2 jump rules');
    }
    
    // 更新问题 3、4、5 的 visibilityRules，确保它们正确显示
    const q3 = survey.questions.find(q => q.id === 'q3');
    if (q3) {
      q3.visibilityRules = [
        {
          condition: {
            type: 'equals',
            questionId: 'q1',
            value: 'to 3'
          },
          isVisible: true
        }
      ];
      console.log('Updated q3 visibility rules');
    }
    
    const q4 = survey.questions.find(q => q.id === 'q4');
    if (q4) {
      q4.visibilityRules = [
        {
          condition: {
            type: 'equals',
            questionId: 'q2',
            value: 'to 4'
          },
          isVisible: true
        }
      ];
      console.log('Updated q4 visibility rules');
    }
    
    const q5 = survey.questions.find(q => q.id === 'q5');
    if (q5) {
      q5.visibilityRules = [
        {
          condition: {
            type: 'equals',
            questionId: 'q2',
            value: 'to 5'
          },
          isVisible: true
        }
      ];
      console.log('Updated q5 visibility rules');
    }
    
    // 保存修改后的问卷
    await survey.save();
    console.log('Survey updated successfully');
    console.log('Jump rules:');
    console.log('Q1: to 2 -> Q2, to 3 -> Q3');
    console.log('Q2: to 4 -> Q4, to 5 -> Q5');
    
    process.exit(0);
  })
  .catch(err => {
    console.error('Error:', err);
    process.exit(1);
  });
