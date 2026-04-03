// 创建标题为"2"的问卷
const mongoose = require('mongoose');
const Survey = require('./models/Survey');

// 连接数据库
mongoose.connect('mongodb://localhost:27017/survey_system');

async function createSurvey() {
  try {
    // 创建问卷
    const survey = new Survey({
      title: '2',
      description: '测试问卷',
      isAnonymous: false,
      creatorId: '69caac4b9feff2f011f00a8e', // phase2_test_user 的 ID
      questions: [
        {
          id: 'q1',
          type: 'single',
          text: '问题1：请选择一个选项',
          options: [
            { id: 'opt1-1', text: 'to 2' },
            { id: 'opt1-2', text: 'to 3' }
          ],
          jumpRules: [
            { triggerValue: 'to 2', operator: 'equals', targetQuestionId: 'q2' },
            { triggerValue: 'to 3', operator: 'equals', targetQuestionId: 'q3' }
          ]
        },
        {
          id: 'q2',
          type: 'single',
          text: '问题2：请选择一个选项',
          options: [
            { id: 'opt2-1', text: 'to 4' },
            { id: 'opt2-2', text: 'to 5' }
          ],
          visibilityRules: [
            { condition: { type: 'equals', questionId: 'q1', value: 'to 2' }, isVisible: true }
          ],
          jumpRules: [
            { triggerValue: 'to 4', operator: 'equals', targetQuestionId: 'q4' },
            { triggerValue: 'to 5', operator: 'equals', targetQuestionId: 'q5' }
          ]
        },
        {
          id: 'q3',
          type: 'single',
          text: '问题3：请选择一个选项',
          options: [{ id: 'opt3-1', text: '选项1' }, { id: 'opt3-2', text: '选项2' }],
          visibilityRules: [
            { condition: { type: 'equals', questionId: 'q1', value: 'to 3' }, isVisible: true }
          ]
        },
        {
          id: 'q4',
          type: 'single',
          text: '问题4：请选择一个选项',
          options: [{ id: 'opt4-1', text: '选项A' }, { id: 'opt4-2', text: '选项B' }],
          visibilityRules: [
            { condition: { type: 'equals', questionId: 'q2', value: 'to 4' }, isVisible: true }
          ]
        },
        {
          id: 'q5',
          type: 'single',
          text: '问题5：请选择一个选项',
          options: [{ id: 'opt5-1', text: '选项X' }, { id: 'opt5-2', text: '选项Y' }],
          visibilityRules: [
            { condition: { type: 'equals', questionId: 'q2', value: 'to 5' }, isVisible: true }
          ]
        }
      ]
    });

    await survey.save();
    console.log('问卷创建成功！');
    console.log('问卷标题:', survey.title);
    console.log('问卷ID:', survey._id);
    console.log('访问地址: http://localhost:3000/survey.html?id=' + survey._id);

  } catch (error) {
    console.error('创建问卷失败:', error);
  } finally {
    mongoose.disconnect();
  }
}

createSurvey();
