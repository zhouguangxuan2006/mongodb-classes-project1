const mongoose = require('mongoose');

async function checkData() {
  try {
    // 连接MongoDB
    await mongoose.connect('mongodb://localhost:27017/survey-system');
    console.log('MongoDB连接成功');

    // 导入模型
    const Survey = require('./models/Survey');
    const User = require('./models/User');

    // 检查所有用户
    console.log('\n=== 用户列表 ===');
    const users = await User.find();
    users.forEach(user => {
      console.log('用户名:', user.username, 'ID:', user._id);
    });

    // 检查所有问卷
    console.log('\n=== 问卷列表 ===');
    const surveys = await Survey.find().populate('creatorId', 'username');
    console.log('问卷数量:', surveys.length);
    surveys.forEach(survey => {
      console.log('标题:', survey.title, '创建者:', survey.creatorId?.username || '未知', '创建者ID:', survey.creatorId?._id || survey.creatorId);
    });

    // 检查wgc用户的ID
    console.log('\n=== wgc用户信息 ===');
    const wgcUser = await User.findOne({ username: 'wgc' });
    if (wgcUser) {
      console.log('wgc用户ID:', wgcUser._id);
    } else {
      console.log('wgc用户不存在');
    }

    // 断开连接
    await mongoose.disconnect();
  } catch (error) {
    console.error('检查数据失败:', error);
    await mongoose.disconnect();
  }
}

checkData();
