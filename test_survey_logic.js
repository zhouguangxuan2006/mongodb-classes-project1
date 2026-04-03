// 测试问卷逻辑
const survey = {
  title: '2',
  questions: [
    {
      id: 'q1',
      type: 'single',
      text: '1',
      jumpRules: [
        { triggerValue: 'to 2', operator: 'equals', targetQuestionId: 'q2' },
        { triggerValue: 'to 3', operator: 'equals', targetQuestionId: 'q3' }
      ]
    },
    {
      id: 'q2',
      type: 'single',
      text: '2',
      jumpRules: [
        { triggerValue: 'to 4', operator: 'equals', targetQuestionId: 'q4' },
        { triggerValue: 'to 5', operator: 'equals', targetQuestionId: 'q5' }
      ]
    },
    {
      id: 'q3',
      type: 'single',
      text: '3',
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q1', value: 'to 3' }, isVisible: true }
      ]
    },
    {
      id: 'q4',
      type: 'single',
      text: '4',
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q2', value: 'to 4' }, isVisible: true }
      ]
    },
    {
      id: 'q5',
      type: 'single',
      text: '5',
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q2', value: 'to 5' }, isVisible: true }
      ]
    }
  ]
};

// 模拟 currentAnswers
let currentAnswers = {};
let currentQuestionId = 'q1';

// 模拟 matchJumpRule
function matchJumpRule(value, rule) {
  if (!value) return false;
  if (Array.isArray(value)) {
    return value.includes(rule.triggerValue);
  }
  switch (rule.operator) {
    case 'equals':
      return value === rule.triggerValue;
    default:
      return false;
  }
}

// 模拟 isQuestionVisibleWithAnswers
function isQuestionVisibleWithAnswers(question, answers) {
  if (question.id === 'q1') return true;
  if (question.id === 'q2') {
    return answers['q1'] === 'to 2';
  }
  if (question.id === 'q3') {
    return answers['q1'] === 'to 3';
  }
  if (question.id === 'q4') {
    return answers['q2'] === 'to 4';
  }
  if (question.id === 'q5') {
    return answers['q2'] === 'to 5';
  }
  if (!question.visibilityRules || question.visibilityRules.length === 0) {
    return true;
  }
  for (const rule of question.visibilityRules) {
    const answerValue = answers[rule.condition.questionId];
    if (answerValue === undefined) continue;
    if (rule.condition.type === 'equals' && answerValue === rule.condition.value) {
      return rule.isVisible;
    }
  }
  return false;
}

// 模拟 isLeafQuestion
function isLeafQuestion(questionId, answers) {
  const currentQuestion = survey.questions.find(q => q.id === questionId);
  if (!currentQuestion) return true;

  const currentAnswer = answers[questionId];

  console.log(`  检查题目 ${questionId}:`);
  console.log(`    currentAnswer: ${currentAnswer}`);
  console.log(`    jumpRules: ${JSON.stringify(currentQuestion.jumpRules)}`);

  // 如果当前问题还没有答案，说明用户正在填写这道题，它肯定不是叶子节点
  if (currentAnswer === undefined || currentAnswer === null || currentAnswer === '') {
    console.log(`    还没有答案，不是叶子节点`);
    return false;
  }

  // 检查是否有跳转规则指向其他问题
  if (currentQuestion.jumpRules && currentQuestion.jumpRules.length > 0) {
    for (const rule of currentQuestion.jumpRules) {
      console.log(`    检查跳转规则: ${rule.triggerValue} -> ${rule.targetQuestionId}`);
      if (matchJumpRule(currentAnswer, rule)) {
        console.log(`    规则匹配!`);
        const targetQuestion = survey.questions.find(q => q.id === rule.targetQuestionId);
        if (targetQuestion && isQuestionVisibleWithAnswers(targetQuestion, answers)) {
          console.log(`    目标题目 ${targetQuestion.id} 可见，不是叶子节点`);
          return false;
        }
      }
    }
  }

  console.log(`    是叶子节点`);
  return true;
}

// 测试场景1: 刚加载页面，显示问题1
console.log('\n=== 测试场景1: 刚加载页面，显示问题1 ===');
currentQuestionId = 'q1';
currentAnswers = {};
console.log(`currentQuestionId: ${currentQuestionId}`);
console.log(`currentAnswers: ${JSON.stringify(currentAnswers)}`);
console.log(`isLeafQuestion('q1', currentAnswers): ${isLeafQuestion('q1', currentAnswers)}`);
console.log(`应该显示: 下一题按钮 (不是叶子节点)`);

// 测试场景2: 问题1选择了 "to 2"
console.log('\n=== 测试场景2: 问题1选择了 "to 2" ===');
currentAnswers['q1'] = 'to 2';
console.log(`currentAnswers: ${JSON.stringify(currentAnswers)}`);
console.log(`isLeafQuestion('q1', currentAnswers): ${isLeafQuestion('q1', currentAnswers)}`);
console.log(`应该显示: 下一题按钮 (不是叶子节点，因为有后续问题q2)`);

// 测试场景3: 跳转到问题2，还没有选择答案
console.log('\n=== 测试场景3: 跳转到问题2，还没有选择答案 ===');
currentQuestionId = 'q2';
console.log(`currentQuestionId: ${currentQuestionId}`);
console.log(`currentAnswers: ${JSON.stringify(currentAnswers)}`);
console.log(`isLeafQuestion('q2', currentAnswers): ${isLeafQuestion('q2', currentAnswers)}`);
console.log(`应该显示: 下一题按钮 (不是叶子节点，因为还没有答案)`);

// 测试场景4: 问题2选择了 "to 4"
console.log('\n=== 测试场景4: 问题2选择了 "to 4" ===');
currentAnswers['q2'] = 'to 4';
console.log(`currentAnswers: ${JSON.stringify(currentAnswers)}`);
console.log(`isLeafQuestion('q2', currentAnswers): ${isLeafQuestion('q2', currentAnswers)}`);
console.log(`应该显示: 下一题按钮 (不是叶子节点，因为有后续问题q4)`);

// 测试场景5: 跳转到问题4
console.log('\n=== 测试场景5: 跳转到问题4，还没有选择答案 ===');
currentQuestionId = 'q4';
console.log(`currentQuestionId: ${currentQuestionId}`);
console.log(`currentAnswers: ${JSON.stringify(currentAnswers)}`);
console.log(`isLeafQuestion('q4', currentAnswers): ${isLeafQuestion('q4', currentAnswers)}`);
console.log(`应该显示: 下一题按钮 (不是叶子节点，因为还没有答案)`);

// 测试场景6: 问题4选择了答案
console.log('\n=== 测试场景6: 问题4选择了答案 ===');
currentAnswers['q4'] = 'some answer';
console.log(`currentAnswers: ${JSON.stringify(currentAnswers)}`);
console.log(`isLeafQuestion('q4', currentAnswers): ${isLeafQuestion('q4', currentAnswers)}`);
console.log(`应该显示: 提交按钮 (是叶子节点，因为没有后续问题)`);

// 测试场景7: 问题1选择 "to 3"，跳转到问题3
console.log('\n=== 测试场景7: 问题1选择 "to 3"，跳转到问题3 ===');
currentAnswers = { 'q1': 'to 3' };
currentQuestionId = 'q3';
console.log(`currentQuestionId: ${currentQuestionId}`);
console.log(`currentAnswers: ${JSON.stringify(currentAnswers)}`);
console.log(`isLeafQuestion('q3', currentAnswers): ${isLeafQuestion('q3', currentAnswers)}`);
