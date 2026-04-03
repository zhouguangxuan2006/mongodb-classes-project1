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
  questions: [
    {
      id: {
        type: String,
        required: true
      },
      type: {
        type: String,
        required: true,
        enum: ['single', 'multiple', 'text', 'number']
      },
      text: {
        type: String,
        required: true
      },
      isRequired: {
        type: Boolean,
        default: false
      },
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
      validation: {
        minLength: Number,
        maxLength: Number,
        minValue: Number,
        maxValue: Number,
        isInteger: Boolean,
        minSelections: Number,
        maxSelections: Number
      },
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
      jumpRules: [
        {
          triggerValue: mongoose.Schema.Types.Mixed,
          operator: {
            type: String,
            enum: ['equals', 'greaterThan', 'lessThan', 'contains']
          },
          targetQuestionId: String
        }
      ]
    }
  ]
});

// 更新updatedAt字段
surveySchema.pre('save', function() {
  this.updatedAt = new Date();
});

const Survey = mongoose.model('Survey', surveySchema);

module.exports = Survey;
