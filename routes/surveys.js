const express = require('express');
const router = express.Router();
const Survey = require('../models/Survey');
const Response = require('../models/Response');
const Question = require('../models/Question');
const auth = require('../middleware/auth');

// 辅助函数：解析跳转目标题目
// 支持两种格式：
// 1. ObjectId 格式（全局 ID）- 直接查找题目
// 2. q1, q2 格式（顺序 ID）- 根据问卷中的顺序查找
function resolveJumpTarget(survey, targetId, currentQuestionIndex) {
  // 尝试作为 ObjectId 解析
  try {
    const mongoose = require('mongoose');
    if (mongoose.Types.ObjectId.isValid(targetId)) {
      // 是 ObjectId，查找该题目在问卷中的位置
      const targetIndex = survey.questions.findIndex(
        q => q.questionId && q.questionId._id.toString() === targetId
      );
      if (targetIndex !== -1) {
        return targetIndex;
      }
    }
  } catch (e) {
    // 不是有效的 ObjectId
  }
  
  // 尝试作为顺序 ID 解析（q1, q2, ...）
  if (typeof targetId === 'string' && targetId.startsWith('q')) {
    const targetIndex = parseInt(targetId.substring(1)) - 1;
    if (targetIndex >= 0 && targetIndex < survey.questions.length) {
      return targetIndex;
    }
  }
  
  // 无法解析，返回 null
  return null;
}

// 创建问卷
router.post('/', auth, async (req, res) => {
  try {
    const { title, description, isAnonymous, questions } = req.body;
    
    // 验证题目列表
    if (!Array.isArray(questions)) {
      return res.status(400).json({ message: '题目列表必须是数组' });
    }
    
    // 处理题目：分离引用题目和新创建题目
    const questionRefs = [];
    const newQuestions = [];
    
    for (const q of questions) {
      if (q.questionId) {
        // 引用已有题目
        questionRefs.push(q);
      } else if (q.questionData) {
        // 新创建题目
        newQuestions.push(q);
      }
    }
    
    // 验证引用的题目是否存在
    if (questionRefs.length > 0) {
      const questionRefIds = questionRefs.map(q => q.questionId);
      const existingQuestions = await Question.find({ _id: { $in: questionRefIds } });
      
      if (existingQuestions.length !== questionRefIds.length) {
        const existingIds = existingQuestions.map(q => q._id.toString());
        const missingIds = questionRefIds.filter(id => !existingIds.includes(id));
        return res.status(400).json({ message: `以下题目不存在：${missingIds.join(', ')}` });
      }
    }
    
    // 创建新题目到题库
    const createdQuestionIds = [];
    for (const q of newQuestions) {
      const questionData = q.questionData;
      
      // 验证必填字段
      if (!questionData.text || !questionData.type) {
        return res.status(400).json({ message: '新题目必须包含文本和类型' });
      }
      
      const newQuestion = new Question({
        text: questionData.text,
        type: questionData.type,
        isRequired: questionData.isRequired || false,
        options: questionData.options || [],
        creatorId: req.user._id,
        isShared: false
      });
      
      await newQuestion.save();
      createdQuestionIds.push(newQuestion._id);
      
      // 更新 questionRefs，添加新创建的题目引用
      questionRefs.push({
        questionId: newQuestion._id,
        order: q.order,
        jumpRules: questionData.jumpRules || [],
        visibilityRules: questionData.visibilityRules || []
      });
    }
    
    // 验证并转换跳转规则（支持 ObjectId 和顺序 ID）
    for (const question of questionRefs) {
      if (question.jumpRules && Array.isArray(question.jumpRules)) {
        for (const rule of question.jumpRules) {
          // 验证跳转目标是否存在
          const targetIndex = resolveJumpTarget(
            { questions: questionRefs.map((q, i) => ({ questionId: { _id: q.questionId } })) },
            rule.targetQuestionId,
            questionRefs.indexOf(question)
          );
          
          if (targetIndex === null) {
            return res.status(400).json({ 
              message: `跳转规则中引用了不存在的题目：${rule.targetQuestionId}`,
              hint: '支持使用 ObjectId 或顺序 ID（如 q1, q2）'
            });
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
      questions: questionRefs.map((q, index) => ({
        questionId: q.questionId,
        order: q.order !== undefined ? q.order : index,
        jumpRules: q.jumpRules || [],
        visibilityRules: q.visibilityRules || []
      }))
    });
    
    await survey.save();
    
    // 增加题目的引用计数
    for (const questionRef of survey.questions) {
      await Question.findByIdAndUpdate(questionRef.questionId, { $inc: { usageCount: 1 } });
    }
    
    // 重新查询以获取完整的创建者信息和题目信息
    const populatedSurvey = await Survey.findById(survey._id)
      .populate('creatorId', 'username')
      .populate('questions.questionId');
    
    res.status(201).json(populatedSurvey);
  } catch (error) {
    console.error('创建问卷失败:', error);
    res.status(500).json({ message: '创建问卷失败', error: error.message });
  }
});

// 获取所有问卷列表（所有登录用户可见）
router.get('/', auth, async (req, res) => {
  try {
    // 返回所有问卷，并 populate 题目信息
    const surveys = await Survey.find().populate('questions.questionId');
    res.json(surveys);
  } catch (error) {
    res.status(500).json({ message: '获取问卷列表失败', error });
  }
});

// 获取单个问卷详情（不需要认证，公开访问）
router.get('/:id', async (req, res) => {
  try {
    const survey = await Survey.findById(req.params.id)
      .populate('creatorId', 'username')
      .populate('questions.questionId');
    
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 构建完整的题目列表（合并题目库数据和问卷特定设置）
    const fullQuestions = survey.questions.map((qRef, index) => {
      const question = qRef.questionId;
      if (!question) return null;
      
      return {
        id: `q${index + 1}`, // 问卷中的顺序 ID
        _id: question._id,
        text: question.text,
        type: question.type,
        options: question.options,
        isRequired: question.isRequired,
        validation: question.validation,
        // 使用问卷级别的规则，如果没有则使用题目默认规则
        jumpRules: qRef.jumpRules.length > 0 ? qRef.jumpRules : question.jumpRules,
        visibilityRules: qRef.visibilityRules.length > 0 ? qRef.visibilityRules : question.visibilityRules
      };
    }).filter(q => q !== null);
    
    res.json({
      ...survey.toObject(),
      questions: fullQuestions
    });
  } catch (error) {
    res.status(500).json({ message: '获取问卷详情失败', error });
  }
});

// 更新问卷
router.put('/:id', auth, async (req, res) => {
  try {
    const { title, description, isAnonymous, questions } = req.body;
    
    // 查找原问卷
    const oldSurvey = await Survey.findOne({ _id: req.params.id, creatorId: req.user._id });
    if (!oldSurvey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 验证题目结构
    if (!Array.isArray(questions)) {
      return res.status(400).json({ message: '题目列表必须是数组' });
    }
    
    // 验证所有题目 ID 是否存在
    const questionRefIds = questions.map(q => q.questionId);
    const existingQuestions = await Question.find({ _id: { $in: questionRefIds } });
    
    if (existingQuestions.length !== questionRefIds.length) {
      const existingIds = existingQuestions.map(q => q._id.toString());
      const missingIds = questionRefIds.filter(id => !existingIds.includes(id));
      return res.status(400).json({ message: `以下题目不存在：${missingIds.join(', ')}` });
    }
    
    // 验证跳转规则的合法性
    const tempQuestionIds = questions.map((q, index) => `q${index + 1}`);
    for (const question of questions) {
      if (question.jumpRules && Array.isArray(question.jumpRules)) {
        for (const rule of question.jumpRules) {
          if (!tempQuestionIds.includes(rule.targetQuestionId)) {
            return res.status(400).json({ message: `跳转规则中引用了不存在的题目 ID: ${rule.targetQuestionId}` });
          }
        }
      }
    }
    
    // 计算题目的增减
    const oldQuestionIds = oldSurvey.questions.map(q => q.questionId.toString());
    const newQuestionIds = questions.map(q => q.questionId);
    
    // 减少被移除题目的引用计数
    const removedIds = oldQuestionIds.filter(id => !newQuestionIds.includes(id));
    for (const id of removedIds) {
      await Question.findByIdAndUpdate(id, { $dec: { usageCount: 1 } });
    }
    
    // 增加新增题目的引用计数
    const addedIds = newQuestionIds.filter(id => !oldQuestionIds.includes(id));
    for (const id of addedIds) {
      await Question.findByIdAndUpdate(id, { $inc: { usageCount: 1 } });
    }
    
    // 更新问卷
    const survey = await Survey.findOneAndUpdate(
      { _id: req.params.id, creatorId: req.user._id },
      { 
        title, 
        description, 
        isAnonymous, 
        quota: req.body.quota,
        questions: questions.map((q, index) => ({
          questionId: q.questionId,
          order: index,
          jumpRules: q.jumpRules || [],
          visibilityRules: q.visibilityRules || []
        }))
      },
      { new: true }
    ).populate('creatorId', 'username').populate('questions.questionId');
    
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    res.json(survey);
  } catch (error) {
    console.error('更新问卷失败:', error);
    res.status(500).json({ message: '更新问卷失败', error: error.message });
  }
});

// 删除问卷
router.delete('/:id', auth, async (req, res) => {
  try {
    const survey = await Survey.findOne({ _id: req.params.id, creatorId: req.user._id });
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 检查问卷是否已发布
    if (survey.isPublished) {
      return res.status(400).json({ message: '已发布的问卷无法删除，请先取消发布' });
    }
    
    // 减少所有题目的引用计数
    for (const questionRef of survey.questions) {
      await Question.findByIdAndUpdate(questionRef.questionId, { $dec: { usageCount: 1 } });
    }
    
    await Survey.findOneAndDelete({ _id: req.params.id, creatorId: req.user._id });
    res.json({ message: '问卷删除成功' });
  } catch (error) {
    console.error('删除问卷失败:', error);
    res.status(500).json({ message: '删除问卷失败', error: error.message });
  }
});

// 发布问卷（锁定题目）
router.post('/:id/publish', auth, async (req, res) => {
  try {
    const survey = await Survey.findOne({ _id: req.params.id, creatorId: req.user._id });
    
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    if (survey.isPublished) {
      return res.status(400).json({ message: '问卷已经发布' });
    }
    
    // 发布问卷
    await survey.publish();
    
    // 获取发布后的题目（现在都是只读的）
    const populatedSurvey = await Survey.findById(survey._id)
      .populate('creatorId', 'username')
      .populate('questions.questionId');
    
    res.json({
      message: '问卷发布成功，题目已锁定',
      survey: populatedSurvey
    });
  } catch (error) {
    console.error('发布问卷失败:', error);
    res.status(500).json({ message: '发布问卷失败', error: error.message });
  }
});

// 取消发布问卷
router.post('/:id/unpublish', auth, async (req, res) => {
  try {
    const survey = await Survey.findOne({ _id: req.params.id, creatorId: req.user._id });
    
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    if (!survey.isPublished) {
      return res.status(400).json({ message: '问卷尚未发布' });
    }
    
    survey.isPublished = false;
    await survey.save();
    
    res.json({
      message: '问卷已取消发布，题目已解锁',
      survey
    });
  } catch (error) {
    console.error('取消发布失败:', error);
    res.status(500).json({ message: '取消发布失败', error: error.message });
  }
});

// 检查问卷题目锁定状态
router.get('/:id/lock-status', auth, async (req, res) => {
  try {
    const survey = await Survey.findById(req.params.id);
    
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    const lockedQuestions = await survey.getLockedQuestions();
    
    res.json({
      isPublished: survey.isPublished,
      lockedQuestions: lockedQuestions.map(q => ({
        questionId: q.questionId,
        questionText: q.question.text,
        version: q.question.version
      })),
      totalLocked: lockedQuestions.length
    });
  } catch (error) {
    console.error('检查锁定状态失败:', error);
    res.status(500).json({ message: '检查锁定状态失败', error: error.message });
  }
});

// 获取问卷统计数据
router.get('/:id/stats', auth, async (req, res) => {
  try {
    const survey = await Survey.findById(req.params.id)
      .populate('questions.questionId');
    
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
    for (const questionRef of survey.questions) {
      const question = questionRef.questionId;
      if (!question) continue;
      
      const questionIndex = survey.questions.indexOf(questionRef) + 1;
      const questionStats = {
        questionId: `q${questionIndex}`,
        questionDbId: question._id,
        questionText: question.text,
        questionType: question.type,
        stats: {}
      };

      if (question.type === 'single' || question.type === 'multiple') {
        // 对选择题进行统计
        const pipeline = [
          { $match: { surveyId: survey._id } },
          { $unwind: '$answers' },
          { $match: { 'answers.questionId': `q${questionIndex}` } },
          { $group: {
            _id: '$answers.value',
            count: { $sum: 1 }
          }}
        ];

        if (question.type === 'multiple') {
          // 多选题需要再次 unwind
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
          { $match: { 'answers.questionId': `q${questionIndex}`, 'answers.value': { $ne: '', $ne: null } } },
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
          { $match: { 'answers.questionId': `q${questionIndex}`, 'answers.value': { $ne: '', $ne: null } } },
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
    console.error('获取统计数据失败:', error);
    res.status(500).json({ message: '获取统计数据失败', error: error.message });
  }
});

module.exports = router;
