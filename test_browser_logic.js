// 模拟浏览器中的问卷填写逻辑测试

// 模拟 survey.html 中的全局变量
let currentSurvey = {
  title: '2',
  questions: [
    {
      id: 'q1',
      type: 'single',
      text: '1',
      options: [
        { id: 'opt1-1', text: 'to 2' },
        { id: 'opt1-2', text: 'to 3' }
      ],
      jumpRules: [
        { triggerValue: 'to 2', operator: 'equals', targetQuestionId: 'q2' },
        { triggerValue: 'to 3', operator: 'equals', targetQuestionId: 'q3' }
      ]
    },
    {
      id: 'q2',
      type: 'single',
      text: '2',
      options: [
        { id: 'opt2-1', text: 'to 4' },
        { id: 'opt2-2', text: 'to 5' }
      ],
      jumpRules: [
        { triggerValue: 'to 4', operator: 'equals', targetQuestionId: 'q4' },
        { triggerValue: 'to 5', operator: 'equals', targetQuestionId: 'q5' }
      ]
    },
    {
      id: 'q3',
      type: 'single',
      text: '3',
      options: [{ id: 'opt3-1', text: '0' }],
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q1', value: 'to 3' }, isVisible: true }
      ]
    },
    {
      id: 'q4',
      type: 'single',
      text: '4',
      options: [{ id: 'opt4-1', text: '0' }, { id: 'opt4-2', text: '1' }],
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q2', value: 'to 4' }, isVisible: true }
      ]
    },
    {
      id: 'q5',
      type: 'single',
      text: '5',
      options: [{ id: 'opt5-1', text: '0' }, { id: 'opt5-2', text: '1' }],
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q2', value: 'to 5' }, isVisible: true }
      ]
    }
  ]
};

let currentAnswers = {};
let currentQuestionId = null;
let pathStack = [];

// 模拟 matchJumpRule 函数
function matchJumpRule(value, rule) {
  if (!value) return false;
  if (Array.isArray(value)) {
    return value.includes(rule.triggerValue);
  }
  switch (rule.operator) {
    case 'equals':
      return value === rule.triggerValue;
    case 'greater':
    case 'greaterThan':
      return Number(value) > Number(rule.triggerValue);
    case 'less':
    case 'lessThan':
      return Number(value) < Number(rule.triggerValue);
    case 'contains':
      return value.includes(rule.triggerValue);
    default:
      return false;
  }
}

// 模拟 isQuestionVisibleWithAnswers 函数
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
    let conditionMet = false;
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
    }
    if (conditionMet) {
      return rule.isVisible;
    }
  }
  return false;
}

// 模拟 isLeafQuestion 函数
function isLeafQuestion(questionId, answers) {
  const currentQuestion = currentSurvey.questions.find(q => q.id === questionId);
  if (!currentQuestion) return true;

  const currentAnswer = answers[questionId];

  console.log(`  [isLeafQuestion] 检查题目 ${questionId}:`);
  console.log(`    currentAnswer: ${currentAnswer}`);
  console.log(`    jumpRules: ${JSON.stringify(currentQuestion.jumpRules)}`);

  // 如果当前问题还没有答案，说明用户正在填写这道题，它肯定不是叶子节点
  if (currentAnswer === undefined || currentAnswer === null || currentAnswer === '') {
    console.log(`    还没有答案，不是叶子节点 -> 返回 false`);
    return false;
  }

  // 检查是否有跳转规则指向其他问题
  if (currentQuestion.jumpRules && currentQuestion.jumpRules.length > 0) {
    for (const rule of currentQuestion.jumpRules) {
      console.log(`    检查跳转规则: ${rule.triggerValue} -> ${rule.targetQuestionId}`);
      if (matchJumpRule(currentAnswer, rule)) {
        console.log(`    规则匹配!`);
        const targetQuestion = currentSurvey.questions.find(q => q.id === rule.targetQuestionId);
        if (targetQuestion && isQuestionVisibleWithAnswers(targetQuestion, answers)) {
          console.log(`    目标题目 ${targetQuestion.id} 可见，不是叶子节点 -> 返回 false`);
          return false;
        }
      }
    }
  }

  console.log(`    是叶子节点 -> 返回 true`);
  return true;
}

// 模拟 isCurrentQuestionLast 函数
function isCurrentQuestionLast() {
  console.log(`[isCurrentQuestionLast] currentQuestionId=${currentQuestionId}, currentAnswers=`, JSON.parse(JSON.stringify(currentAnswers)));
  const result = isLeafQuestion(currentQuestionId, currentAnswers);
  console.log(`[isCurrentQuestionLast] result=${result} (${result ? '显示提交按钮' : '显示下一题按钮'})`);
  return result;
}

// 模拟 isQuestionVisible 函数
function isQuestionVisible(question) {
  console.log(`[isQuestionVisible] 检查题目 ${question.id} 的可见性`);
  
  if (question.id === 'q1') {
    console.log(`  题目 ${question.id} 是问题1，默认可见`);
    return true;
  }
  if (question.id === 'q2') {
    const isVisible = currentAnswers['q1'] === 'to 2';
    console.log(`  题目 ${question.id} 是问题2，q1=${currentAnswers['q1']}，可见性: ${isVisible}`);
    return isVisible;
  }
  if (question.id === 'q3') {
    const isVisible = currentAnswers['q1'] === 'to 3';
    console.log(`  题目 ${question.id} 是问题3，q1=${currentAnswers['q1']}，可见性: ${isVisible}`);
    return isVisible;
  }
  if (question.id === 'q4') {
    const isVisible = currentAnswers['q2'] === 'to 4';
    console.log(`  题目 ${question.id} 是问题4，q2=${currentAnswers['q2']}，可见性: ${isVisible}`);
    return isVisible;
  }
  if (question.id === 'q5') {
    const isVisible = currentAnswers['q2'] === 'to 5';
    console.log(`  题目 ${question.id} 是问题5，q2=${currentAnswers['q2']}，可见性: ${isVisible}`);
    return isVisible;
  }
  if (!question.visibilityRules || question.visibilityRules.length === 0) {
    console.log(`  题目 ${question.id} 没有visibilityRules，默认可见`);
    return true;
  }
  for (const rule of question.visibilityRules) {
    const answerValue = currentAnswers[rule.condition.questionId];
    if (answerValue === undefined) continue;
    let conditionMet = false;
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
    }
    if (conditionMet) {
      return rule.isVisible;
    }
  }
  return false;
}

// 模拟 goToNextQuestion 函数
function goToNextQuestion() {
  console.log('\n[goToNextQuestion] 开始跳转到下一题');
  console.log(`  当前题目: ${currentQuestionId}`);
  console.log(`  当前答案:`, JSON.parse(JSON.stringify(currentAnswers)));

  // 收集当前题目的答案（这里假设已经通过事件监听器更新了 currentAnswers）
  const currentAnswer = currentAnswers[currentQuestionId];
  console.log(`  当前题目的答案: ${currentAnswer}`);

  // 查找跳转规则
  const currentQuestion = currentSurvey.questions.find(q => q.id === currentQuestionId);
  let nextQuestionId = null;

  // 优先使用jumpRules
  if (currentQuestion && currentQuestion.jumpRules && currentQuestion.jumpRules.length > 0) {
    console.log(`  检查跳转规则...`);
    for (const rule of currentQuestion.jumpRules) {
      console.log(`    检查规则: ${rule.triggerValue} -> ${rule.targetQuestionId}`);
      if (matchJumpRule(currentAnswer, rule)) {
        console.log(`    规则匹配!`);
        const targetQuestion = currentSurvey.questions.find(q => q.id === rule.targetQuestionId);
        if (targetQuestion && isQuestionVisible(targetQuestion)) {
          nextQuestionId = rule.targetQuestionId;
          console.log(`    目标题目可见，设置 nextQuestionId = ${nextQuestionId}`);
          break;
        }
      }
    }
  }

  // 更新当前题目和路径
  if (nextQuestionId) {
    currentQuestionId = nextQuestionId;
    pathStack.push(currentQuestionId);
    console.log(`  跳转到题目: ${currentQuestionId}`);
    console.log(`  路径: ${JSON.stringify(pathStack)}`);
    
    // 渲染新题目后，检查按钮状态
    console.log('\n[renderCurrentQuestion] 渲染题目后检查按钮状态');
    isCurrentQuestionLast();
  } else {
    console.log(`  没有找到下一题!`);
  }
}

// 模拟用户选择选项并更新 currentAnswers
function selectOption(questionId, optionText) {
  console.log(`\n[selectOption] 用户选择: ${questionId} = "${optionText}"`);
  currentAnswers[questionId] = optionText;
  console.log(`  更新后的 currentAnswers:`, JSON.parse(JSON.stringify(currentAnswers)));
  
  // 触发 renderActionButtons
  console.log('\n[renderActionButtons] 选择选项后更新按钮');
  isCurrentQuestionLast();
}

// ==================== 测试场景 ====================

console.log('========================================');
console.log('开始测试问卷填写流程');
console.log('========================================');

// 初始化
console.log('\n[初始化] 加载问卷，显示第一题');
currentQuestionId = 'q1';
pathStack = ['q1'];
console.log(`currentQuestionId: ${currentQuestionId}`);
console.log(`pathStack: ${JSON.stringify(pathStack)}`);
console.log(`currentAnswers:`, JSON.parse(JSON.stringify(currentAnswers)));

// 渲染第一题后检查按钮
console.log('\n[renderCurrentQuestion] 渲染第一题后检查按钮状态');
isCurrentQuestionLast();

// 场景1: 用户选择 "to 2"
console.log('\n========================================');
console.log('场景1: 用户选择 "to 2"');
console.log('========================================');
selectOption('q1', 'to 2');

// 用户点击"下一题"
goToNextQuestion();

// 场景2: 在问题2，用户选择 "to 4"
console.log('\n========================================');
console.log('场景2: 在问题2，用户选择 "to 4"');
console.log('========================================');
selectOption('q2', 'to 4');

// 用户点击"下一题"
goToNextQuestion();

// 场景3: 在问题4，用户选择答案
console.log('\n========================================');
console.log('场景3: 在问题4，用户选择答案');
console.log('========================================');
selectOption('q4', '0');

console.log('\n========================================');
console.log('测试完成');
console.log('========================================');
