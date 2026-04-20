const express = require('express');
const router = express.Router();
const User = require('../models/User');
const jwt = require('jsonwebtoken');

// 注册
router.post('/register', async (req, res) => {
  try {
    console.log('注册请求:', req.body);
    const { username, password } = req.body;
    
    // 检查用户名是否已存在
    const existingUser = await User.findOne({ username });
    console.log('检查用户是否存在:', existingUser);
    if (existingUser) {
      return res.status(400).json({ message: '用户名已存在' });
    }
    
    // 创建新用户
    const user = new User({ username, password });
    console.log('创建用户:', user);
    await user.save();
    console.log('用户保存成功');
    
    // 生成JWT令牌
    const token = jwt.sign({ _id: user._id, username: user.username }, 'your-secret-key', { expiresIn: '24h' });
    console.log('生成令牌:', token);
    
    res.status(201).json({ user, token });
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({ message: '注册失败', error: error.message });
  }
});

// 登录
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 查找用户
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }
    
    // 验证密码
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: '用户名或密码错误' });
    }
    
    // 生成JWT令牌
    const token = jwt.sign({ _id: user._id, username: user.username }, 'your-secret-key', { expiresIn: '24h' });
    
    res.json({ user, token });
  } catch (error) {
    res.status(500).json({ message: '登录失败', error });
  }
});

module.exports = router;
