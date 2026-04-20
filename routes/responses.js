const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Survey = require('../models/Survey');
const Response = require('../models/Response');
const auth = require('../middleware/auth');

// 提交问卷回答
router.post('/', async (req, res) => {
  let session = null;
  
  try {
    const { surveyId, answers, respondentId, previousAnswers = [] } = req.body;
    
    // 查找问卷
    const survey = await Survey.findById(surveyId);
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 验证是否需要登录
    if (!survey.isAnonymous && !respondentId) {
      return res.status(401).json({ message: '该问卷需要登录才能填写' });
    }
    
    // 检查问卷配额 - 使用原子操作更新配额
    if (survey.quota && survey.quota.isEnabled && survey.quota.maxResponses) {
      // 使用原子操作更新问卷已填人数
      const updatedSurvey = await Survey.findOneAndUpdate(
        {
          _id: surveyId,
          quota: {
            $elemMatch: {
              isEnabled: true,
              maxResponses: { $gt: survey.quota.responses || 0 }
            }
          }
        },
        {
          $inc: { 'quota.responses': 1 }
        },
        { new: true }
      );
      
      if (!updatedSurvey) {
        return res.status(400).json({ message: '问卷填写人数已达到上限' });
      }
    }
    
    // 验证答案
    const validationErrors = [];
    const answerMap = {};
    
    // 合并之前的答案和当前答案，用于显示逻辑判断
    const allAnswers = [...previousAnswers, ...answers];
    allAnswers.forEach(answer => {
      answerMap[answer.questionId] = answer.value;
    });
    
    // 只验证当前回答的题目
    for (const answer of answers) {
      const question = survey.questions.find(q => q.id === answer.questionId);
      if (!question) continue;
      
      // 检查选项配额
      if (question.type === 'single' || question.type === 'multiple') {
        const answerValue = answer.value;
        const values = Array.isArray(answerValue) ? answerValue : [answerValue];
        
        for (const value of values) {
          const option = question.options.find(opt => opt.id === value);
          if (option && option.optionQuota && option.optionQuota.isEnabled && option.optionQuota.maxSelections) {
            // 统计该选项的选择次数
            const optionCount = await Response.countDocuments({
              surveyId,
              'answers.questionId': question.id,
              'answers.value': value
            });
            
            if (optionCount >= option.optionQuota.maxSelections) {
              validationErrors.push(`选项 ${option.text} 已达到选择上限`);
            }
          }
        }
      }
      
      const answerValue = answer.value;
      
      // 验证必填项
      if (question.isRequired && (!answerValue || (Array.isArray(answerValue) && answerValue.length === 0))) {
        validationErrors.push(`题目 ${question.text} 是必填项`);
        continue;
      }
      
      // 验证单选题
      if (question.type === 'single') {
        if (answerValue && !question.options.some(opt => opt.id === answerValue)) {
          validationErrors.push(`题目 ${question.text} 的答案无效`);
        }
      }
      
      // 验证多选题
      if (question.type === 'multiple') {
        if (answerValue && Array.isArray(answerValue)) {
          // 验证选项有效性
          for (const optionId of answerValue) {
            if (!question.options.some(opt => opt.id === optionId)) {
              validationErrors.push(`题目 ${question.text} 的答案包含无效选项`);
              break;
            }
          }
          
          // 验证选择数量
          if (question.validation) {
            if (question.validation.minSelections && answerValue.length < question.validation.minSelections) {
              validationErrors.push(`题目 ${question.text} 至少需要选择 ${question.validation.minSelections} 个选项`);
            }
            if (question.validation.maxSelections && answerValue.length > question.validation.maxSelections) {
              validationErrors.push(`题目 ${question.text} 最多只能选择 ${question.validation.maxSelections} 个选项`);
            }
          }
        }
      }
      
      // 验证文本填空
      if (question.type === 'text') {
        if (answerValue && question.validation) {
          if (question.validation.minLength && answerValue.length < question.validation.minLength) {
            validationErrors.push(`题目 ${question.text} 的答案长度至少为 ${question.validation.minLength} 个字符`);
          }
          if (question.validation.maxLength && answerValue.length > question.validation.maxLength) {
            validationErrors.push(`题目 ${question.text} 的答案长度最多为 ${question.validation.maxLength} 个字符`);
          }
        }
      }
      
      // 验证数字填空
      if (question.type === 'number') {
        if (answerValue !== undefined && answerValue !== null) {
          const numValue = Number(answerValue);
          if (isNaN(numValue)) {
            validationErrors.push(`题目 ${question.text} 的答案必须是数字`);
          } else {
            if (question.validation) {
              if (question.validation.isInteger && !Number.isInteger(numValue)) {
                validationErrors.push(`题目 ${question.text} 的答案必须是整数`);
              }
              if (question.validation.minValue !== undefined && numValue < question.validation.minValue) {
                validationErrors.push(`题目 ${question.text} 的答案必须大于或等于 ${question.validation.minValue}`);
              }
              if (question.validation.maxValue !== undefined && numValue > question.validation.maxValue) {
                validationErrors.push(`题目 ${question.text} 的答案必须小于或等于 ${question.validation.maxValue}`);
              }
            }
          }
        }
      }
    }
    
    // 如果有验证错误，返回错误信息
    if (validationErrors.length > 0) {
      return res.status(400).json({ message: '验证失败', errors: validationErrors });
    }
    
    // 计算下一个题目ID
    let nextQuestionId = null;
    if (answers && answers.length > 0) {
      const lastAnswer = answers[answers.length - 1];
      const lastQuestion = survey.questions.find(q => q.id === lastAnswer.questionId);
      
      if (lastQuestion && lastQuestion.logicRules && lastQuestion.logicRules.length > 0) {
        for (const rule of lastQuestion.logicRules) {
          let conditionMet = false;
          const answerValue = lastAnswer.value;
          
          switch (rule.condition.type) {
            case 'equals':
              conditionMet = answerValue === rule.condition.value;
              break;
            case 'greaterThan':
              conditionMet = Number(answerValue) > Number(rule.condition.value);
              break;
            case 'lessThan':
              conditionMet = Number(answerValue) < Number(rule.condition.value);
              break;
            case 'contains':
              conditionMet = Array.isArray(answerValue) && answerValue.includes(rule.condition.value);
              break;
            default:
              break;
          }
          
          if (conditionMet) {
            nextQuestionId = rule.nextQuestionId;
            break;
          }
        }
      }
      
      // 如果没有匹配的跳转规则，返回下一个顺序的题目
      if (!nextQuestionId) {
        const currentIndex = survey.questions.findIndex(q => q.id === lastAnswer.questionId);
        let nextIndex = currentIndex + 1;
        
        // 跳过不显示的题目
        while (nextIndex < survey.questions.length) {
          const nextQuestion = survey.questions[nextIndex];
          let isVisible = true;
          
          // 检查显示逻辑
          if (nextQuestion.visibilityRules && nextQuestion.visibilityRules.length > 0) {
            for (const rule of nextQuestion.visibilityRules) {
              const conditionQuestionId = rule.condition.questionId;
              const conditionValue = rule.condition.value;
              const answerValue = answerMap[conditionQuestionId];
              let conditionMet = false;
              
              if (answerValue === undefined) {
                isVisible = false;
                break;
              }
              
              switch (rule.condition.type) {
                case 'equals':
                  conditionMet = answerValue === conditionValue;
                  break;
                case 'greaterThan':
                  conditionMet = Number(answerValue) > Number(conditionValue);
                  break;
                case 'lessThan':
                  conditionMet = Number(answerValue) < Number(conditionValue);
                  break;
                case 'contains':
                  conditionMet = Array.isArray(answerValue) && answerValue.includes(conditionValue);
                  break;
                default:
                  break;
              }
              
              if (conditionMet) {
                isVisible = rule.isVisible;
                break;
              }
            }
          }
          
          if (isVisible) {
            nextQuestionId = nextQuestion.id;
            break;
          }
          
          nextIndex++;
        }
      }
    } else {
      // 如果是第一次提交，返回第一个显示的题目
      for (const question of survey.questions) {
        let isVisible = true;
        
        // 检查显示逻辑
        if (question.visibilityRules && question.visibilityRules.length > 0) {
          for (const rule of question.visibilityRules) {
            const conditionQuestionId = rule.condition.questionId;
            const conditionValue = rule.condition.value;
            const answerValue = answerMap[conditionQuestionId];
            let conditionMet = false;
            
            if (answerValue === undefined) {
              isVisible = false;
              break;
            }
            
            switch (rule.condition.type) {
              case 'equals':
                conditionMet = answerValue === conditionValue;
                break;
              case 'greaterThan':
                conditionMet = Number(answerValue) > Number(conditionValue);
                break;
              case 'lessThan':
                conditionMet = Number(answerValue) < Number(conditionValue);
                break;
              case 'contains':
                conditionMet = Array.isArray(answerValue) && answerValue.includes(conditionValue);
                break;
              default:
                break;
            }
            
            if (conditionMet) {
              isVisible = rule.isVisible;
              break;
            }
          }
        }
        
        if (isVisible) {
          nextQuestionId = question.id;
          break;
        }
      }
    }
    
    // 保存回答
    const response = new Response({
      surveyId,
      respondentId,
      answers
    });
    
    if (session && session.inTransaction()) {
      await response.save({ session });
      await session.commitTransaction();
    } else {
      await response.save();
    }
    
    res.json({ 
      message: '回答提交成功', 
      response, 
      nextQuestionId 
    });
  } catch (error) {
    if (session && session.inTransaction()) {
      await session.abortTransaction();
    }
    res.status(500).json({ message: '提交回答失败', error });
  } finally {
    if (session) {
      session.endSession();
    }
  }
});

// 获取问卷的回答统计
router.get('/:surveyId/stats', auth, async (req, res) => {
  try {
    const { surveyId } = req.params;
    
    // 验证问卷所有权
    const survey = await Survey.findOne({ _id: surveyId, creatorId: req.user._id });
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 使用Aggregation Pipeline进行统计
    const stats = [];
    
    for (const question of survey.questions) {
      let questionStats = {
        questionId: question.id,
        questionText: question.text,
        questionType: question.type,
        stats: {}
      };
      
      if (question.type === 'single' || question.type === 'multiple') {
        // 统计单选/多选占比
        const aggregationResult = await Response.aggregate([
          { $match: { surveyId: survey._id } },
          { $unwind: '$answers' },
          { $match: { 'answers.questionId': question.id } },
          { $unwind: {
              path: '$answers.value',
              preserveNullAndEmptyArrays: question.type === 'single'
            }
          },
          { $group: {
              _id: '$answers.value',
              count: { $sum: 1 }
            }
          },
          { $sort: { count: -1 } }
        ]);
        
        // 计算总回答数
        const totalResponses = aggregationResult.reduce((sum, item) => sum + item.count, 0);
        
        // 计算占比
        const optionsStats = {};
        question.options.forEach(option => {
          const result = aggregationResult.find(item => item._id === option.id);
          const count = result ? result.count : 0;
          const percentage = totalResponses > 0 ? (count / totalResponses * 100).toFixed(2) : '0.00';
          optionsStats[option.id] = {
            text: option.text,
            count,
            percentage: `${percentage}%`
          };
        });
        
        questionStats.stats = optionsStats;
      } else if (question.type === 'number') {
        // 计算数字填空的平均值
        const aggregationResult = await Response.aggregate([
          { $match: { surveyId: survey._id } },
          { $unwind: '$answers' },
          { $match: { 'answers.questionId': question.id } },
          { $group: {
              _id: null,
              average: { $avg: { $toDouble: '$answers.value' } },
              count: { $sum: 1 }
            }
          }
        ]);
        
        if (aggregationResult.length > 0) {
          questionStats.stats = {
            average: aggregationResult[0].average ? aggregationResult[0].average.toFixed(2) : 0,
            count: aggregationResult[0].count
          };
        }
      }
      
      stats.push(questionStats);
    }
    
    res.json({ survey, stats });
  } catch (error) {
    res.status(500).json({ message: '获取统计数据失败', error });
  }
});

// 获取交叉统计数据
router.get('/:surveyId/cross-stats', auth, async (req, res) => {
  try {
    const { surveyId } = req.params;
    const { question1Id, question2Id } = req.query;
    
    // 验证问卷所有权
    const survey = await Survey.findOne({ _id: surveyId, creatorId: req.user._id });
    if (!survey) {
      return res.status(404).json({ message: '问卷不存在' });
    }
    
    // 验证两个题目是否存在
    const question1 = survey.questions.find(q => q.id === question1Id);
    const question2 = survey.questions.find(q => q.id === question2Id);
    if (!question1 || !question2) {
      return res.status(400).json({ message: '题目ID无效' });
    }
    
    // 使用Aggregation Pipeline进行交叉统计
    const crossStats = await Response.aggregate([
      { $match: { surveyId: survey._id } },
      { $unwind: '$answers' },
      { $match: {
          $or: [
            { 'answers.questionId': question1Id },
            { 'answers.questionId': question2Id }
          ]
        }
      },
      { $group: {
          _id: '$_id',
          answers: { $push: '$answers' }
        }
      },
      { $match: {
          'answers.1': { $exists: true } // 确保两个题目都有回答
        }
      },
      { $unwind: '$answers' },
      { $group: {
          _id: {
            question1: {
              $cond: [
                { $eq: ['$answers.questionId', question1Id] },
                '$answers.value',
                null
              ]
            },
            question2: {
              $cond: [
                { $eq: ['$answers.questionId', question2Id] },
                '$answers.value',
                null
              ]
            }
          },
          count: { $sum: 1 }
        }
      },
      { $group: {
          _id: '$_id.question1',
          options: {
            $push: {
              option: '$_id.question2',
              count: '$count'
            }
          }
        }
      }
    ]);
    
    // 格式化结果
    const formattedStats = {};
    crossStats.forEach(item => {
      formattedStats[item._id] = {};
      item.options.forEach(opt => {
        formattedStats[item._id][opt.option] = opt.count;
      });
    });
    
    const totalResponses = await Response.countDocuments({ surveyId: survey._id });
    
    res.json({ 
      survey,
      crossStats: formattedStats,
      hasData: crossStats.length > 0,
      message: crossStats.length === 0 ? '暂无交叉统计数据，请确保两个题目都有回答记录' : undefined,
      totalResponses,
      question1: {
        id: question1.id,
        text: question1.text
      },
      question2: {
        id: question2.id,
        text: question2.text
      }
    });
  } catch (error) {
    res.status(500).json({ message: '获取交叉统计数据失败', error });
  }
});

module.exports = router;
