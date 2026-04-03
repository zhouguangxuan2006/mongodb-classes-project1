const express = require('express');
const router = express.Router();
const Survey = require('../models/Survey');
const Response = require('../models/Response');
const auth = require('../middleware/auth');

// 创建问卷
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, isAnonymous, questions } = req.body;
    
    // 验证题目结构
    if (!Array.isArray(questions)) {
      return res.status(400).json({ message: '题目列表必须是数组' });
    }
    
    // 验证跳转规则的合法性
    const questionIds = questions.map(q => q.id);
    for (const question of questions) {
      if (question.jumpRules && Array.isArray(question.jumpRules)) {
        for (const rule of question.jumpRules) {
          if (!questionIds.includes(rule.targetQuestionId)) {
            return res.status(400).json({ message: `跳转规则中引用了不存在的题目ID: ${rule.targetQuestionId}` });
          }
        }
      }
    }
    
    // 创建问卷
    const survey = new Survey({
      title,
      description,
      creatorId: req.user._id,
      isAnonymous,
      quota: req.body.quota,
      questions
    });
    
    await survey.save();
    // 重新查询以获取完整的创建者信息
    const populatedSurvey = await Survey.findById(survey._id).populate('creatorId', 'username');
    res.status(201).json(populatedSurvey);
  } catch (error) {
    res.status(500).json({ message: '创建问卷失败', error });
  }
});

// 获取所有问卷列表（所有登录用户可见）
router.get('/', auth, async (req, res) => {
  try {
    // 直接返回所有问卷，不进行任何过滤，先不使用populate方法
    const surveys = await Survey.find();
    res.json(surveys);
  } catch (error) {
    res.status(500).json({ message: '获取问卷列表失败', error });
  }
});

// 获取单个问卷详情（不需要认证，公开访问）
router.get('/:id', async (req, res) => {
  try {
    const survey = await Survey.findById(req.params.id).populate('creatorId', 'username');
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    res.json(survey);
  } catch (error) {
    res.status(500).json({ message: '获取问卷详情失败', error });
  }
});

// 更新问卷
router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description, isAnonymous, questions } = req.body;
    
    // 验证题目结构
    if (!Array.isArray(questions)) {
      return res.status(400).json({ message: '题目列表必须是数组' });
    }
    
    // 验证跳转规则的合法性
    const questionIds = questions.map(q => q.id);
    for (const question of questions) {
      if (question.jumpRules && Array.isArray(question.jumpRules)) {
        for (const rule of question.jumpRules) {
          if (!questionIds.includes(rule.targetQuestionId)) {
            return res.status(400).json({ message: `跳转规则中引用了不存在的题目ID: ${rule.targetQuestionId}` });
          }
        }
      }
    }
    
    // 更新问卷
    const survey = await Survey.findOneAndUpdate(
      { _id: req.params.id, creatorId: req.user._id },
      { title, description, isAnonymous, quota: req.body.quota, questions },
      { new: true }
    ).populate('creatorId', 'username');
    
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    res.json(survey);
  } catch (error) {
    res.status(500).json({ message: '更新问卷失败', error });
  }
});

// 删除问卷
router.delete('/:id', auth, async (req, res) => {
  try {
    const survey = await Survey.findOneAndDelete({ _id: req.params.id, creatorId: req.user._id });
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    res.json({ message: '问卷删除成功' });
  } catch (error) {
    res.status(500).json({ message: '删除问卷失败', error });
  }
});

// 获取问卷统计数据
router.get('/:id/stats', auth, async (req, res) => {
  try {
    const survey = await Survey.findById(req.params.id);
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }

    // 验证用户权限（只有创建者可以查看统计）
    if (survey.creatorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '无权限查看统计数据' });
    }

    // 计算总回答人数
    const totalResponses = await Response.countDocuments({ surveyId: survey._id });

    // 初始化统计结果
    const stats = [];

    // 对每个题目进行统计
    for (const question of survey.questions) {
      const questionStats = {
        questionId: question.id,
        questionText: question.text,
        questionType: question.type,
        stats: {}
      };

      if (question.type === 'single' || question.type === 'multiple') {
        // 对选择题进行统计
        const pipeline = [
          { $match: { surveyId: survey._id } },
          { $unwind: '$answers' },
          { $match: { 'answers.questionId': question.id } },
          { $group: {
            _id: '$answers.value',
            count: { $sum: 1 }
          }}
        ];

        if (question.type === 'multiple') {
          // 多选题需要再次unwind
          pipeline.splice(2, 0, { $unwind: '$answers.value' });
        }

        const result = await Response.aggregate(pipeline);

        // 计算百分比并构建统计结果
        const optionStats = {};
        question.options.forEach(option => {
          const optionResult = result.find(r => r._id === option.id);
          const count = optionResult ? optionResult.count : 0;
          const percentage = totalResponses > 0 ? ((count / totalResponses) * 100).toFixed(2) + '%' : '0%';
          optionStats[option.id] = {
            text: option.text,
            count,
            percentage
          };
        });

        questionStats.stats = optionStats;
      } else if (question.type === 'text') {
        // 对文本填空题进行统计
        const pipeline = [
          { $match: { surveyId: survey._id } },
          { $unwind: '$answers' },
          { $match: { 'answers.questionId': question.id, 'answers.value': { $ne: '', $ne: null } } },
          { $group: {
            _id: null,
            answers: { $push: '$answers.value' }
          }}
        ];

        const result = await Response.aggregate(pipeline);
        questionStats.stats = result.length > 0 ? result[0].answers : [];
      } else if (question.type === 'number') {
        // 对数字填空题进行统计
        const pipeline = [
          { $match: { surveyId: survey._id } },
          { $unwind: '$answers' },
          { $match: { 'answers.questionId': question.id, 'answers.value': { $ne: '', $ne: null } } },
          { $group: {
            _id: null,
            average: { $avg: { $toDouble: '$answers.value' } },
            min: { $min: { $toDouble: '$answers.value' } },
            max: { $max: { $toDouble: '$answers.value' } },
            count: { $sum: 1 }
          }}
        ];

        const result = await Response.aggregate(pipeline);
        questionStats.stats = result.length > 0 ? {
          average: result[0].average ? result[0].average.toFixed(2) : 0,
          min: result[0].min || 0,
          max: result[0].max || 0,
          count: result[0].count || 0
        } : {
          average: 0,
          min: 0,
          max: 0,
          count: 0
        };
      }

      stats.push(questionStats);
    }

    res.json({
      survey: {
        _id: survey._id,
        title: survey.title,
        description: survey.description,
        createdAt: survey.createdAt,
        totalResponses
      },
      stats
    });
  } catch (error) {
    res.status(500).json({ message: '获取统计数据失败', error });
  }
});

module.exports = router;
