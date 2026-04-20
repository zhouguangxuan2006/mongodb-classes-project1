const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const cors = require('cors');

// 导入路由
const authRoutes = require('./routes/auth');
const surveyRoutes = require('./routes/surveys');
const responseRoutes = require('./routes/responses');
const questionRoutes = require('./routes/questions');

// 连接MongoDB
mongoose.connect('mongodb://localhost:27017/survey-system').then(() => {
  console.log('MongoDB连接成功');
  // 检查数据库中的问卷数量
  const Survey = require('./models/Survey');
  Survey.find().then(surveys => {
    console.log('数据库中的问卷数量:', surveys.length);
  }).catch(err => {
    console.error('检查问卷数量失败:', err);
  });
}).catch(err => {
  console.error('MongoDB连接失败:', err);
  console.error('请确保MongoDB服务已启动，并且监听在localhost:27017');
  process.exit(1);
});

const app = express();

// 中间件
app.use(cors());
app.use(bodyParser.json());

// 静态文件服务
app.use(express.static('public'));

// 路由
app.use('/api/auth', authRoutes);
app.use('/api/surveys', surveyRoutes);
app.use('/api/responses', responseRoutes);
app.use('/api/questions', questionRoutes);

// 启动服务器
const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`服务器运行在 http://0.0.0.0:${PORT}`);
  console.log(`访问地址: http://localhost:${PORT}`);
});
