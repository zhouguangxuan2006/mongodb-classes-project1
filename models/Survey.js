const mongoose = require('mongoose');
const User = require('./User');

const surveySchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  description: {
    type: String
  },
  creatorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  isAnonymous: {
    type: Boolean,
    default: false
  },
  quota: {
    maxResponses: Number,
    isEnabled: Boolean,
    responses: {
      type: Number,
      default: 0
    }
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  // 是否已发布（发布后题目锁定）
  isPublished: {
    type: Boolean,
    default: false
  },
  // 题目引用列表（题目中心化架构）
  questions: [
    {
      questionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question',
        required: true
      },
      // 题目在问卷中的顺序
      order: {
        type: Number,
        default: 0
      },
      // 问卷级别的跳转规则（可选，覆盖题目默认规则）
      jumpRules: [
        {
          triggerValue: mongoose.Schema.Types.Mixed,
          operator: {
            type: String,
            enum: ['equals', 'greaterThan', 'lessThan', 'contains']
          },
          targetQuestionId: String
        }
      ],
      // 问卷级别的显示规则（可选，覆盖题目默认规则）
      visibilityRules: [
        {
          condition: {
            type: {
              type: String,
              enum: ['equals', 'greaterThan', 'lessThan', 'contains']
            },
            questionId: String,
            value: mongoose.Schema.Types.Mixed
          },
          isVisible: Boolean
        }
      ]
    }
  ]
});

// 更新 updatedAt 字段
surveySchema.pre('save', function() {
  this.updatedAt = new Date();
});

// 发布问卷（设置 isPublished 为 true）
surveySchema.methods.publish = async function() {
  this.isPublished = true;
  await this.save();
  
  // 可以选择在这里锁定题目（通过增加题目的锁定标记）
  return this;
};

// 检查问卷中的题目是否被锁定
surveySchema.methods.getLockedQuestions = async function() {
  const Question = mongoose.model('Question');
  const lockedQuestions = [];
  
  for (const qRef of this.questions) {
    const question = await Question.findById(qRef.questionId);
    if (question && await question.isLocked()) {
      lockedQuestions.push({
        questionId: qRef.questionId,
        question: question
      });
    }
  }
  
  return lockedQuestions;
};

const Survey = mongoose.model('Survey', surveySchema);

module.exports = Survey;
