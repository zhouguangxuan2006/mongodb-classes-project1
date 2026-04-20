const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
  // 题目文本
  text: {
    type: String,
    required: true
  },
  
  // 题目类型：single（单选）、multiple（多选）、text（填空）、number（数字）
  type: {
    type: String,
    required: true,
    enum: ['single', 'multiple', 'text', 'number']
  },
  
  // 创建者 ID
  creatorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // 是否共享到题目库
  isShared: {
    type: Boolean,
    default: false
  },
  
  // 被引用次数（被多少个问卷使用）
  usageCount: {
    type: Number,
    default: 0
  },
  
  // 选项列表（仅选择题需要）
  options: [
    {
      id: {
        type: String,
        required: true
      },
      text: {
        type: String,
        required: true
      },
      optionQuota: {
        maxSelections: Number,
        isEnabled: Boolean
      }
    }
  ],
  
  // 是否必填
  isRequired: {
    type: Boolean,
    default: false
  },
  
  // 验证规则
  validation: {
    minLength: Number,
    maxLength: Number,
    minValue: Number,
    maxValue: Number,
    isInteger: Boolean,
    minSelections: Number,
    maxSelections: Number
  },
  
  // 跳转规则（原 logicRules）
  logicRules: [
    {
      condition: {
        type: {
          type: String,
          enum: ['equals', 'greaterThan', 'lessThan', 'contains']
        },
        value: mongoose.Schema.Types.Mixed
      },
      nextQuestionId: {
        type: String,
        required: true
      }
    }
  ],
  
  // 显示规则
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
  ],
  
  // 跳转规则（新格式，支持树状图）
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
  
  // 版本号（用于版本控制）
  version: {
    type: Number,
    default: 1
  },
  
  // 父题目 ID（用于版本溯源）
  parentQuestionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Question'
  },
  
  // 创建时间
  createdAt: {
    type: Date,
    default: Date.now
  },
  
  // 更新时间
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  // 注意：唯一性索引已移除，改为在应用层检查重复
  // 版本题目（有 parentQuestionId）允许重复
  indexes: [
    {
      fields: { creatorId: 1, text: 1, type: 1 },
      options: {
        name: 'question_creator_text_type'
      }
    }
  ]
});

// 更新 updatedAt 字段
questionSchema.pre('save', function() {
  this.updatedAt = new Date();
});

// 增加引用次数的方法
questionSchema.methods.incrementUsage = function() {
  this.usageCount += 1;
  return this.save();
};

// 减少引用次数的方法
questionSchema.methods.decrementUsage = function() {
  if (this.usageCount > 0) {
    this.usageCount -= 1;
  }
  return this.save();
};

// 创建题目的副本（用于版本控制）
questionSchema.statics.createCopy = async function(originalQuestionId, updates = {}) {
  const original = await this.findById(originalQuestionId);
  if (!original) {
    throw new Error('原题目不存在');
  }
  
  // 找到根版本
  let rootId = originalQuestionId;
  let tempQuestion = original;
  while (tempQuestion.parentQuestionId) {
    rootId = tempQuestion.parentQuestionId;
    tempQuestion = await this.findById(rootId);
    if (!tempQuestion) break;
  }
  
  // 获取所有版本中的最大版本号
  const allVersions = await this.getAllVersions(rootId);
  const maxVersion = allVersions.reduce((max, v) => Math.max(max, v.version), 0);
  
  // 创建副本
  const copy = new this({
    text: updates.text !== undefined ? updates.text : original.text,
    type: original.type,
    creatorId: original.creatorId,
    isShared: original.isShared,
    options: updates.options !== undefined ? updates.options : original.options,
    isRequired: updates.isRequired !== undefined ? updates.isRequired : original.isRequired,
    validation: updates.validation !== undefined ? updates.validation : original.validation,
    logicRules: updates.logicRules !== undefined ? updates.logicRules : original.logicRules,
    visibilityRules: updates.visibilityRules !== undefined ? updates.visibilityRules : original.visibilityRules,
    jumpRules: updates.jumpRules !== undefined ? updates.jumpRules : original.jumpRules,
    version: maxVersion + 1,
    parentQuestionId: originalQuestionId,
    usageCount: 0
  });
  
  await copy.save();
  return copy;
};

// 获取题目的所有版本
questionSchema.statics.getAllVersions = async function(questionId) {
  // 首先获取当前题目
  const currentQuestion = await this.findById(questionId);
  if (!currentQuestion) {
    return [];
  }
  
  // 找到根题目（没有 parentQuestionId 的版本）
  let rootQuestionId = questionId;
  let tempQuestion = currentQuestion;
  
  // 向上追溯到根版本
  while (tempQuestion.parentQuestionId) {
    rootQuestionId = tempQuestion.parentQuestionId;
    tempQuestion = await this.findById(rootQuestionId);
    if (!tempQuestion) break;
  }
  
  // 获取根题目的所有后代版本
  const allVersions = [];
  const queue = [rootQuestionId];
  
  while (queue.length > 0) {
    const currentId = queue.shift();
    const current = await this.findById(currentId);
    
    if (current) {
      allVersions.push(current);
      
      // 查找所有以当前题目为父版本的子版本
      const children = await this.find({ parentQuestionId: currentId });
      for (const child of children) {
        if (!allVersions.find(v => v._id.toString() === child._id.toString())) {
          queue.push(child._id);
        }
      }
    }
  }
  
  // 按版本号排序
  return allVersions.sort((a, b) => a.version - b.version);
};

// 检查题目是否被已发布的问卷使用
questionSchema.methods.isLocked = async function() {
  const Survey = mongoose.model('Survey');
  const lockedSurveys = await Survey.find({
    'questions.questionId': this._id,
    isPublished: true
  });
  
  return lockedSurveys.length > 0;
};

const Question = mongoose.model('Question', questionSchema);

module.exports = Question;
