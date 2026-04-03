const mongoose = require('mongoose');
const Survey = require('./models/Survey');
const User = require('./models/User');
const bcrypt = require('bcrypt');

// 连接数据库
mongoose.connect('mongodb://localhost:27017/survey-system')
  .then(async () => {
    console.log('MongoDB连接成功');
    
    // 检查用户是否存在
    let user = await User.findOne({ username: 'zgx' });
    if (!user) {
      console.log('创建用户 zgx...');
      const hashedPassword = await bcrypt.hash('123456', 10);
      user = new User({
        username: 'zgx',
        password: hashedPassword
      });
      await user.save();
      console.log('用户创建成功:', user);
    } else {
      console.log('用户已存在:', user);
    }
    
    // 创建问卷
    const survey = new Survey({
      title: '测试问卷',
      description: '根据用户逻辑创建的测试问卷',
      creatorId: user._id,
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
            {
              condition: {
                type: 'equals',
                questionId: 'q1',
                value: 'to 2'
              },
              isVisible: true
            }
          ],
          jumpRules: [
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
          ]
        },
        {
          id: 'q3',
          type: 'single',
          text: '问题3：请选择一个选项',
          options: [
            { id: 'opt3-1', text: '选项1' },
            { id: 'opt3-2', text: '选项2' }
          ],
          visibilityRules: [
            {
              condition: {
                type: 'equals',
                questionId: 'q1',
                value: 'to 3'
              },
              isVisible: true
            }
          ]
        },
        {
          id: 'q4',
          type: 'single',
          text: '问题4：请选择一个选项',
          options: [
            { id: 'opt4-1', text: '选项A' },
            { id: 'opt4-2', text: '选项B' }
          ],
          visibilityRules: [
            {
              condition: {
                type: 'equals',
                questionId: 'q2',
                value: 'to 4'
              },
              isVisible: true
            }
          ]
        },
        {
          id: 'q5',
          type: 'single',
          text: '问题5：请选择一个选项',
          options: [
            { id: 'opt5-1', text: '选项X' },
            { id: 'opt5-2', text: '选项Y' }
          ],
          visibilityRules: [
            {
              condition: {
                type: 'equals',
                questionId: 'q2',
                value: 'to 5'
              },
              isVisible: true
            }
          ]
        }
      ]
    });
    
    await survey.save();
    console.log('问卷创建成功:', survey);
    console.log('问卷ID:', survey._id);
    console.log('访问地址:', `http://localhost:3000/survey.html?id=${survey._id}`);
    
    mongoose.disconnect();
  })
  .catch(err => {
    console.error('错误:', err);
    mongoose.disconnect();
  });
