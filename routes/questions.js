const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Question = require('../models/Question');
const Survey = require('../models/Survey');
const auth = require('../middleware/auth');

// 创建题目
router.post('/', auth, async (req, res) => {
  try {
    const { text, type, options, isRequired, validation, logicRules, visibilityRules, jumpRules, isShared } = req.body;
    
    // 验证必填字段
    if (!text || !type) {
      return res.status(400).json({ message: '题目文本和类型是必填项' });
    }
    
    // 验证题目类型
    const validTypes = ['single', 'multiple', 'text', 'number'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ message: '无效的题目类型' });
    }
    
    // 选择题需要选项
    if ((type === 'single' || type === 'multiple') && (!options || !Array.isArray(options) || options.length === 0)) {
      return res.status(400).json({ message: '选择题必须至少有一个选项' });
    }
    
    // 创建题目
    const question = new Question({
      text,
      type,
      creatorId: req.user._id,
      isShared: isShared || false,
      options: options || [],
      isRequired: isRequired || false,
      validation: validation || {},
      logicRules: logicRules || [],
      visibilityRules: visibilityRules || [],
      jumpRules: jumpRules || []
    });
    
    await question.save();
    
    res.status(201).json(question);
  } catch (error) {
    console.error('创建题目失败:', error);
    res.status(500).json({ message: '创建题目失败', error: error.message });
  }
});

// 获取题目库（自己创建的 + 他人共享的）
router.get('/bank', auth, async (req, res) => {
  try {
    const { type, search, page = 1, limit = 20 } = req.query;
    
    // 构建查询条件
    const query = {
      $or: [
        { creatorId: req.user._id },
        { isShared: true }
      ]
    };
    
    // 按类型筛选
    if (type) {
      query.type = type;
    }
    
    // 按关键词搜索
    if (search) {
      query.text = { $regex: search, $options: 'i' };
    }
    
    // 分页
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // 查询题目
    const questions = await Question.find(query)
      .populate('creatorId', 'username')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    // 获取总数
    const total = await Question.countDocuments(query);
    
    res.json({
      questions,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    console.error('获取题目库失败:', error);
    res.status(500).json({ message: '获取题目库失败', error: error.message });
  }
});

// 获取单个题目详情
router.get('/:id', auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id).populate('creatorId', 'username');
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在' });
    }
    
    // 检查权限：只有创建者或共享题目才能查看
    if (question.creatorId._id.toString() !== req.user._id.toString() && !question.isShared) {
      return res.status(403).json({ message: '无权限查看此题目' });
    }
    
    res.json(question);
  } catch (error) {
    console.error('获取题目详情失败:', error);
    res.status(500).json({ message: '获取题目详情失败', error: error.message });
  }
});

// 更新题目（实现 Copy-on-Write 逻辑）
router.put('/:id', auth, async (req, res) => {
  try {
    const question = await Question.findOne({ _id: req.params.id, creatorId: req.user._id });
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在或无权限修改' });
    }
    
    // 检查题目是否被已发布的问卷锁定
    const isLocked = await question.isLocked();
    if (isLocked) {
      // 题目被锁定，创建副本（Copy-on-Write）
      const { text, options, isRequired, validation, logicRules, visibilityRules, jumpRules } = req.body;
      
      const newQuestion = await Question.createCopy(question._id, {
        text,
        options,
        isRequired,
        validation,
        logicRules,
        visibilityRules,
        jumpRules
      });
      
      // 注意：不自动更新问卷，让前端决定如何处理
      // 前端可以选择：
      // 1. 继续使用旧版本（保持问卷指向旧题目）
      // 2. 手动更新问卷使用新版本
      
      return res.status(201).json({
        message: '题目已被锁定，已创建新版本',
        action: 'copy_on_write',
        question: newQuestion,
        oldQuestionId: question._id,
        newQuestionId: newQuestion._id,
        version: newQuestion.version,
        note: '旧问卷仍使用原版本题目，如需使用新版本请手动更新问卷'
      });
    }
    
    // 题目未被锁定，直接更新
    const { text, type, options, isRequired, validation, logicRules, visibilityRules, jumpRules, isShared } = req.body;
    
    if (text) question.text = text;
    if (type) question.type = type;
    if (options) question.options = options;
    if (typeof isRequired === 'boolean') question.isRequired = isRequired;
    if (validation) question.validation = validation;
    if (logicRules) question.logicRules = logicRules;
    if (visibilityRules) question.visibilityRules = visibilityRules;
    if (jumpRules) question.jumpRules = jumpRules;
    if (typeof isShared === 'boolean') question.isShared = isShared;
    
    await question.save();
    
    res.json({
      message: '题目更新成功',
      action: 'updated',
      question
    });
  } catch (error) {
    console.error('更新题目失败:', error);
    res.status(500).json({ message: '更新题目失败', error: error.message });
  }
});

// 删除题目
router.delete('/:id', auth, async (req, res) => {
  try {
    const question = await Question.findOne({ _id: req.params.id, creatorId: req.user._id });
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在或无权限删除' });
    }
    
    // 检查是否被问卷使用
    if (question.usageCount > 0) {
      return res.status(400).json({ 
        message: `题目正被 ${question.usageCount} 个问卷使用，无法删除。请先从相关问卷中移除。`,
        usageCount: question.usageCount
      });
    }
    
    await Question.findByIdAndDelete(req.params.id);
    
    res.json({ message: '题目删除成功' });
  } catch (error) {
    console.error('删除题目失败:', error);
    res.status(500).json({ message: '删除题目失败', error: error.message });
  }
});

// 获取我创建的题目
router.get('/my/questions', auth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const questions = await Question.find({ creatorId: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Question.countDocuments({ creatorId: req.user._id });
    
    res.json({
      questions,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    console.error('获取我的题目失败:', error);
    res.status(500).json({ message: '获取我的题目失败', error: error.message });
  }
});

// 获取共享题目
router.get('/shared/questions', auth, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const questions = await Question.find({ isShared: true, creatorId: { $ne: req.user._id } })
      .populate('creatorId', 'username')
      .sort({ usageCount: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Question.countDocuments({ isShared: true, creatorId: { $ne: req.user._id } });
    
    res.json({
      questions,
      total,
      page: parseInt(page),
      totalPages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    console.error('获取共享题目失败:', error);
    res.status(500).json({ message: '获取共享题目失败', error: error.message });
  }
});

// 获取题目的版本历史
router.get('/:id/versions', auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在' });
    }
    
    // 检查权限
    if (question.creatorId.toString() !== req.user._id.toString() && !question.isShared) {
      return res.status(403).json({ message: '无权限查看此题目' });
    }
    
    // 获取所有版本
    const versions = await Question.getAllVersions(req.params.id);
    
    res.json({
      currentVersion: question,
      versions: versions.sort((a, b) => b.version - a.version),
      totalVersions: versions.length
    });
  } catch (error) {
    console.error('获取版本历史失败:', error);
    res.status(500).json({ message: '获取版本历史失败', error: error.message });
  }
});

// 回滚到指定版本
router.post('/:id/rollback', auth, async (req, res) => {
  try {
    const { targetVersion } = req.body;
    
    if (!targetVersion) {
      return res.status(400).json({ message: '必须指定目标版本号' });
    }
    
    const currentQuestion = await Question.findById(req.params.id);
    if (!currentQuestion) {
      return res.status(404).json({ message: '题目不存在' });
    }
    
    // 检查权限
    if (currentQuestion.creatorId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: '无权限操作此题目' });
    }
    
    // 检查是否被锁定
    const isLocked = await currentQuestion.isLocked();
    if (isLocked) {
      return res.status(400).json({ message: '题目已被发布的问卷锁定，无法回滚' });
    }
    
    // 查找目标版本
    const targetQuestion = await Question.findOne({
      parentQuestionId: currentQuestion.parentQuestionId || currentQuestion._id,
      version: targetVersion
    });
    
    if (!targetQuestion) {
      return res.status(404).json({ message: `未找到版本 ${targetVersion}` });
    }
    
    // 创建目标版本的副本作为最新版本
    const newVersion = await Question.createCopy(currentQuestion._id, {
      text: targetQuestion.text,
      options: targetQuestion.options,
      isRequired: targetQuestion.isRequired,
      validation: targetQuestion.validation,
      logicRules: targetQuestion.logicRules,
      visibilityRules: targetQuestion.visibilityRules,
      jumpRules: targetQuestion.jumpRules
    });
    
    res.json({
      message: '回滚成功',
      question: newVersion
    });
  } catch (error) {
    console.error('回滚操作失败:', error);
    res.status(500).json({ message: '回滚操作失败', error: error.message });
  }
});

// 获取题目的使用情况
router.get('/:id/usage', auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在' });
    }
    
    // 检查权限
    if (question.creatorId.toString() !== req.user._id.toString() && !question.isShared) {
      return res.status(403).json({ message: '无权限查看此题目使用情况' });
    }
    
    // 查找所有使用该题目的问卷
    const Survey = mongoose.model('Survey');
    const surveys = await Survey.find({
      'questions.questionId': new mongoose.Types.ObjectId(req.params.id)
    }).populate('creatorId', 'username');
    
    // 构建使用情况列表
    const usageList = [];
    for (const survey of surveys) {
      const questionRef = survey.questions.find(
        q => q.questionId.toString() === req.params.id
      );
      
      if (questionRef) {
        usageList.push({
          surveyId: survey._id,
          surveyTitle: survey.title,
          questionOrder: questionRef.order,
          isPublished: survey.isPublished,
          createdAt: survey.createdAt,
          creator: survey.creatorId ? survey.creatorId.username : 'Unknown'
        });
      }
    }
    
    res.json({
      questionId: req.params.id,
      questionText: question.text,
      version: question.version,
      usageCount: question.usageCount,
      usageList,
      totalUsage: usageList.length
    });
  } catch (error) {
    console.error('获取使用情况失败:', error);
    res.status(500).json({ message: '获取使用情况失败', error: error.message });
  }
});

// 辅助接口：获取创建新版本后的跳转规则映射
router.post('/:id/copy-with-jump-rules', auth, async (req, res) => {
  try {
    const question = await Question.findOne({ _id: req.params.id, creatorId: req.user._id });
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在或无权限修改' });
    }
    
    // 创建副本（不再强制要求题目被锁定）
    const { text, options, isRequired, validation, logicRules, visibilityRules, jumpRules } = req.body;
    const newQuestion = await Question.createCopy(question._id, {
      text,
      options,
      isRequired,
      validation,
      logicRules,
      visibilityRules,
      jumpRules
    });
    
    // 构建跳转规则映射
    const jumpRulesMapping = {
      oldQuestionId: question._id,
      newQuestionId: newQuestion._id,
      version: newQuestion.version,
      message: '已创建新版本',
      jumpRules: newQuestion.jumpRules.map(rule => ({
        ...rule,
        note: '请检查跳转目标是否需要更新'
      }))
    };
    
    res.status(201).json({
      action: 'copy_on_write',
      question: newQuestion,
      jumpRulesMapping
    });
  } catch (error) {
    console.error('创建副本失败:', error);
    res.status(500).json({ message: '创建副本失败', error: error.message });
  }
});

// 部分更新题目（例如：更新共享状态）
router.patch('/:id', auth, async (req, res) => {
  try {
    const question = await Question.findOne({ _id: req.params.id, creatorId: req.user._id });
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在或无权限修改' });
    }
    
    const { isShared } = req.body;
    
    if (typeof isShared === 'boolean') {
      question.isShared = isShared;
      await question.save();
    }
    
    res.json({
      message: '题目更新成功',
      question
    });
  } catch (error) {
    console.error('部分更新题目失败:', error);
    res.status(500).json({ message: '部分更新题目失败', error: error.message });
  }
});

// 清理重复题目
router.post('/cleanup-duplicates', auth, async (req, res) => {
  try {
    console.log('========== 清理重复题目 API ==========\n');
    
    // 获取当前用户的所有题目
    const questions = await Question.find({ creatorId: req.user._id }).sort({ createdAt: 1 });
    
    console.log(`找到 ${questions.length} 个题目\n`);
    
    // 按题目文本 + 类型 + 选项分组
    const questionGroups = {};
    
    questions.forEach(q => {
      // 创建唯一标识（文本 + 类型 + 选项）
      const optionsKey = q.options && q.options.length > 0 
        ? q.options.map(o => o.text).sort().join('|')
        : '';
      
      const uniqueKey = `${q.text.trim().toLowerCase()}|${q.type}|${optionsKey}`;
      
      if (!questionGroups[uniqueKey]) {
        questionGroups[uniqueKey] = [];
      }
      questionGroups[uniqueKey].push(q);
    });
    
    let totalDeleted = 0;
    
    for (const [uniqueKey, group] of Object.entries(questionGroups)) {
      if (group.length > 1) {
        console.log(`发现重复：${group[0].text} (${group.length}个)`);
        
        // 保留版本最高的
        const sorted = group.sort((a, b) => b.version - a.version);
        const toKeep = sorted[0];
        const toDelete = sorted.slice(1);
        
        console.log(`  保留：${toKeep.text} (v${toKeep.version})`);
        
        for (const q of toDelete) {
          console.log(`  删除：${q.text} (v${q.version})`);
          await Question.findByIdAndDelete(q._id);
          totalDeleted++;
        }
      }
    }
    
    const remaining = await Question.countDocuments({ creatorId: req.user._id });
    
    console.log(`\n清理完成：删除 ${totalDeleted} 个，剩余 ${remaining} 个\n`);
    
    res.json({
      message: '清理完成',
      deletedCount: totalDeleted,
      keptCount: remaining
    });
  } catch (error) {
    console.error('清理重复题目失败:', error);
    res.status(500).json({ message: '清理失败', error: error.message });
  }
});

// 跨问卷统计：基于题目 ID 聚合所有相关回答
router.get('/:id/cross-survey-stats', auth, async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    
    if (!question) {
      return res.status(404).json({ message: '题目不存在' });
    }
    
    // 检查权限
    if (question.creatorId.toString() !== req.user._id.toString() && !question.isShared) {
      return res.status(403).json({ message: '无权限查看此题目统计' });
    }
    
    // 获取该题目的所有版本（包括父版本和子版本）
    const allVersions = await Question.getAllVersions(req.params.id);
    const allVersionIds = allVersions.map(v => v._id);
    
    console.log(`题目版本链路：${allVersionIds.length} 个版本`);
    
    // 查找所有使用该版本题目的问卷
    const Survey = mongoose.model('Survey');
    const surveys = await Survey.find({
      'questions.questionId': { $in: allVersionIds }
    });
    
    const surveyIds = surveys.map(s => s._id);
    console.log(`相关问卷：${surveyIds.length} 个`);
    
    if (surveyIds.length === 0) {
      return res.json({
        questionId: req.params.id,
        questionText: question.text,
        questionType: question.type,
        totalResponses: 0,
        totalSurveys: 0,
        message: '暂无回答数据'
      });
    }
    
    // 获取 Response 模型
    const Response = mongoose.model('Response');
    
    // 构建题目在问卷中的顺序映射
    const questionOrderMap = {};
    surveys.forEach(survey => {
      const qRef = survey.questions.find(
        q => allVersionIds.some(vid => vid.toString() === q.questionId.toString())
      );
      if (qRef) {
        // 问卷中的顺序 ID（q1, q2, ...）
        const orderIndex = survey.questions.indexOf(qRef);
        questionOrderMap[survey._id.toString()] = `q${orderIndex + 1}`;
      }
    });
    
    // 聚合所有回答
    const stats = {
      totalResponses: 0,
      totalSurveys: surveyIds.length,
      surveyStats: []
    };
    
    // 按题目类型分别统计
    if (question.type === 'single' || question.type === 'multiple') {
      // 选择题统计
      const optionStats = {};
      
      // 初始化选项统计
      if (question.options && question.options.length > 0) {
        question.options.forEach(opt => {
          optionStats[opt.id] = {
            text: opt.text,
            count: 0,
            percentage: 0
          };
        });
      }
      
      // 从每个问卷收集数据
      for (const survey of surveys) {
        const questionOrderId = questionOrderMap[survey._id.toString()];
        const responses = await Response.find({ surveyId: survey._id });
        
        let surveyTotal = 0;
        const surveyOptionCounts = {};
        
        // 初始化当前问卷的选项计数
        if (question.options) {
          question.options.forEach(opt => {
            surveyOptionCounts[opt.id] = 0;
          });
        }
        
        // 统计当前问卷的回答
        for (const response of responses) {
          const answer = response.answers.find(a => a.questionId === questionOrderId);
          if (answer) {
            surveyTotal++;
            stats.totalResponses++;
            
            // 处理单选/多选
            if (Array.isArray(answer.value)) {
              // 多选
              answer.value.forEach(val => {
                if (surveyOptionCounts[val] !== undefined) {
                  surveyOptionCounts[val]++;
                }
              });
            } else if (answer.value) {
              // 单选
              if (surveyOptionCounts[answer.value] !== undefined) {
                surveyOptionCounts[answer.value]++;
              }
            }
          }
        }
        
        // 累加选项计数
        for (const [optId, count] of Object.entries(surveyOptionCounts)) {
          if (optionStats[optId]) {
            optionStats[optId].count += count;
          }
        }
        
        stats.surveyStats.push({
          surveyId: survey._id,
          surveyTitle: survey.title,
          responses: surveyTotal
        });
      }
      
      // 计算百分比
      if (stats.totalResponses > 0) {
        for (const optId in optionStats) {
          optionStats[optId].percentage = 
            ((optionStats[optId].count / stats.totalResponses) * 100).toFixed(2) + '%';
        }
      }
      
      stats.optionStats = optionStats;
      
    } else if (question.type === 'number') {
      // 数字题统计
      const allNumbers = [];
      
      for (const survey of surveys) {
        const questionOrderId = questionOrderMap[survey._id.toString()];
        const responses = await Response.find({ surveyId: survey._id });
        
        let surveyTotal = 0;
        const surveyNumbers = [];
        
        for (const response of responses) {
          const answer = response.answers.find(a => a.questionId === questionOrderId);
          if (answer && answer.value !== null && answer.value !== undefined && answer.value !== '') {
            const num = parseFloat(answer.value);
            if (!isNaN(num)) {
              surveyNumbers.push(num);
              allNumbers.push(num);
              surveyTotal++;
              stats.totalResponses++;
            }
          }
        }
        
        stats.surveyStats.push({
          surveyId: survey._id,
          surveyTitle: survey.title,
          responses: surveyTotal,
          average: surveyNumbers.length > 0 
            ? (surveyNumbers.reduce((a, b) => a + b, 0) / surveyNumbers.length).toFixed(2)
            : 0
        });
      }
      
      // 总体统计
      if (allNumbers.length > 0) {
        stats.numericStats = {
          total: stats.totalResponses,
          average: (allNumbers.reduce((a, b) => a + b, 0) / allNumbers.length).toFixed(2),
          min: Math.min(...allNumbers),
          max: Math.max(...allNumbers),
          sum: allNumbers.reduce((a, b) => a + b, 0)
        };
      }
    } else if (question.type === 'text') {
      // 文本题统计
      const allTexts = [];
      
      for (const survey of surveys) {
        const questionOrderId = questionOrderMap[survey._id.toString()];
        const responses = await Response.find({ surveyId: survey._id });
        
        let surveyTotal = 0;
        const surveyTexts = [];
        
        for (const response of responses) {
          const answer = response.answers.find(a => a.questionId === questionOrderId);
          if (answer && answer.value) {
            surveyTexts.push(answer.value);
            allTexts.push(answer.value);
            surveyTotal++;
            stats.totalResponses++;
          }
        }
        
        stats.surveyStats.push({
          surveyId: survey._id,
          surveyTitle: survey.title,
          responses: surveyTotal
        });
      }
      
      stats.textStats = {
        total: stats.totalResponses,
        uniqueCount: new Set(allTexts).size
      };
    }
    
    res.json({
      questionId: req.params.id,
      questionDbId: question._id,
      questionText: question.text,
      questionType: question.type,
      version: question.version,
      totalResponses: stats.totalResponses,
      totalSurveys: stats.totalSurveys,
      versionCount: allVersions.length,
      surveyStats: stats.surveyStats,
      // 根据题目类型返回不同的统计
      ...(question.type === 'single' || question.type === 'multiple' ? { optionStats: stats.optionStats } : {}),
      ...(question.type === 'number' ? { numericStats: stats.numericStats } : {}),
      ...(question.type === 'text' ? { textStats: stats.textStats } : {})
    });
  } catch (error) {
    console.error('跨问卷统计失败:', error);
    res.status(500).json({ message: '跨问卷统计失败', error: error.message });
  }
});

module.exports = router;
