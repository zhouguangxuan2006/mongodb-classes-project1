const mongoose = require('mongoose');

// 连接MongoDB
mongoose.connect('mongodb://localhost:27017/survey-system').then(() => {
  console.log('MongoDB连接成功');
  
  // 导入Survey模型
  const Survey = require('./models/Survey');
  
  // 查找所有问卷
  Survey.find().then(surveys => {
    console.log('总问卷数量:', surveys.length);
    
    // 过滤出标题全是问号的问卷
    const surveysToDelete = surveys.filter(s => {
      const trimmedTitle = s.title.trim();
      return trimmedTitle.length > 0 && trimmedTitle.split('').every(c => c === '?');
    });
    
    console.log('找到标题全是问号的问卷:', surveysToDelete.length);
    surveysToDelete.forEach(s => {
      console.log('标题:', s.title, 'ID:', s._id);
    });
    
    // 如果有符合条件的问卷，删除它们
    if (surveysToDelete.length > 0) {
      const idsToDelete = surveysToDelete.map(s => s._id);
      Survey.deleteMany({ _id: { $in: idsToDelete } }).then(result => {
        console.log('删除成功:', result.deletedCount, '个问卷');
        mongoose.disconnect();
      }).catch(err => {
        console.error('删除失败:', err);
        mongoose.disconnect();
      });
    } else {
      console.log('没有需要删除的问卷');
      mongoose.disconnect();
    }
  }).catch(err => {
    console.error('查找问卷失败:', err);
    mongoose.disconnect();
  });
}).catch(err => {
  console.error('MongoDB连接失败:', err);
});
