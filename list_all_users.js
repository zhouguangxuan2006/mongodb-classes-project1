// 列出所有用户
const mongoose = require('mongoose');
const User = require('./models/User');

// 连接数据库
mongoose.connect('mongodb://localhost:27017/survey_system');

async function listUsers() {
  try {
    // 查找所有用户
    const users = await User.find();
    if (users.length === 0) {
      console.log('数据库中没有用户');
      return;
    }

    console.log(`数据库中有 ${users.length} 个用户:`);
    console.log('========================================');

    users.forEach((user, index) => {
      console.log(`用户 ${index + 1}:`);
      console.log(`  用户名: ${user.username}`);
      console.log(`  ID: ${user._id}`);
      console.log('========================================');
    });

  } catch (error) {
    console.error('列出用户失败:', error);
  } finally {
    mongoose.disconnect();
  }
}

listUsers();
