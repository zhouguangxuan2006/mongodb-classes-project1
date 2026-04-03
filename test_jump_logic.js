// 模拟问卷跳转逻辑测试

// 模拟 survey.html 中的全局变量
let currentSurvey = {
  title: '测试问卷',
  questions: [
    {
      id: 'q1',
      type: 'single',
      text: '问题1：请选择一个选项',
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
      text: '问题2：请选择一个选项',
      options: [
        { id: 'opt2-1', text: 'to 4' },
        { id: 'opt2-2', text: 'to 5' }
      ],
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q1', value: 'to 2' }, isVisible: true }
      ],
      jumpRules: [
        { triggerValue: 'to 4', operator: 'equals', targetQuestionId: 'q4' },
        { triggerValue: 'to 5', operator: 'equals', targetQuestionId: 'q5' }
      ]
    },
    {
      id: 'q3',
      type: 'single',
      text: '问题3：请选择一个选项',
      options: [{ id: 'opt3-1', text: '选项1' }, { id: 'opt3-2', text: '选项2' }],
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q1', value: 'to 3' }, isVisible: true }
      ]
    },
    {
      id: 'q4',
      type: 'single',
      text: '问题4：请选择一个选项',
      options: [{ id: 'opt4-1', text: '选项A' }, { id: 'opt4-2', text: '选项B' }],
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q2', value: 'to 4' }, isVisible: true }
      ]
    },
    {
      id: 'q5',
      type: 'single',
      text: '问题5：请选择一个选项',
      options: [{ id: 'opt5-1', text: '选项X' }, { id: 'opt5-2', text: '选项Y' }],
      visibilityRules: [
        { condition: { type: 'equals', questionId: 'q2', value: 'to 5' }, isVisible: true }
      ]
    }
  ]
};

let currentAnswers = {};
let currentQuestionId = 'q1';
let pathStack = ['q1'];

// 模拟 matchJumpRule 函数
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

// 模拟 isQuestionVisible 函数
function isQuestionVisible(question) {
  console.log(`[isQuestionVisible] 检查题目 ${question.id} 的可见性`);
  console.log(`  currentAnswers:`, JSON.parse(JSON.stringify(currentAnswers)));
  
  // 问题1默认可见
  if (question.id === 'q1') {
    console.log(`  题目 ${question.id} 是问题1，默认可见`);
    return true;
  }
  
  // 问题2: 当 q1 == "to 2" 时显示
  if (question.id === 'q2') {
    const isVisible = currentAnswers['q1'] === 'to 2';
    console.log(`  题目 ${question.id} 是问题2，q1=${currentAnswers['q1']}，可见性: ${isVisible}`);
    return isVisible;
  }
  
  // 问题3: 当 q1 == "to 3" 时显示
  if (question.id === 'q3') {
    const isVisible = currentAnswers['q1'] === 'to 3';
    console.log(`  题目 ${question.id} 是问题3，q1=${currentAnswers['q1']}，可见性: ${isVisible}`);
    return isVisible;
  }
  
  // 问题4: 当 q2 == "to 4" 时显示
  if (question.id === 'q4') {
    const isVisible = currentAnswers['q2'] === 'to 4';
    console.log(`  题目 ${question.id} 是问题4，q2=${currentAnswers['q2']}，可见性: ${isVisible}`);
    return isVisible;
  }
  
  // 问题5: 当 q2 == "to 5" 时显示
  if (question.id === 'q5') {
    const isVisible = currentAnswers['q2'] === 'to 5';
    console.log(`  题目 ${question.id} 是问题5，q2=${currentAnswers['q2']}，可见性: ${isVisible}`);
    return isVisible;
  }
  
  return false;
}

// 模拟 collectCurrentAnswer 函数
function collectCurrentAnswer() {
  const currentQuestion = currentSurvey.questions.find(q => q.id === currentQuestionId);
  if (!currentQuestion) return null;
  
  // 这里模拟用户选择的答案
  const value = currentAnswers[currentQuestionId];
  console.log(`[collectCurrentAnswer] 收集答案: ${currentQuestionId} = ${value}`);
  return value;
}

// 模拟 goToNextQuestion 函数
function goToNextQuestion() {
  console.log('\n[goToNextQuestion] 开始跳转到下一题');
  console.log(`  当前题目: ${currentQuestionId}`);
  console.log(`  当前答案:`, JSON.parse(JSON.stringify(currentAnswers)));
  
  // 收集当前题目的答案
  const currentAnswer = collectCurrentAnswer();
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
        } else {
          console.log(`    目标题目不可见`);
        }
      }
    }
  }
  
  // 如果没有匹配到跳转规则，按顺序查找下一个可见的题目
  if (!nextQuestionId) {
    console.log(`  没有匹配到跳转规则，按顺序查找下一个可见的题目`);
    const currentIndex = currentSurvey.questions.findIndex(q => q.id === currentQuestionId);
    
    for (let i = currentIndex + 1; i < currentSurvey.questions.length; i++) {
      const nextQuestion = currentSurvey.questions[i];
      if (isQuestionVisible(nextQuestion)) {
        nextQuestionId = nextQuestion.id;
        console.log(`    找到下一个可见题目: ${nextQuestionId}`);
        break;
      }
    }
  }
  
  // 更新当前题目和路径
  if (nextQuestionId) {
    currentQuestionId = nextQuestionId;
    pathStack.push(currentQuestionId);
    console.log(`  跳转到题目: ${currentQuestionId}`);
    console.log(`  路径: ${JSON.stringify(pathStack)}`);
  } else {
    console.log(`  没有找到下一题!`);
  }
}

// 模拟用户选择选项
function selectOption(questionId, optionText) {
  console.log(`\n[selectOption] 用户选择: ${questionId} = "${optionText}"`);
  currentAnswers[questionId] = optionText;
  console.log(`  更新后的 currentAnswers:`, JSON.parse(JSON.stringify(currentAnswers)));
}

// ==================== 测试场景 ====================

console.log('========================================');
console.log('开始测试问卷跳转逻辑');
console.log('========================================');

// 场景1: 问题1选择 "to 2"
console.log('\n=== 场景1: 问题1选择 "to 2" ===');
selectOption('q1', 'to 2');

// 跳转到问题2
goToNextQuestion();

// 场景2: 问题2选择 "to 4"
console.log('\n=== 场景2: 问题2选择 "to 4" ===');
selectOption('q2', 'to 4');

// 跳转到问题4
goToNextQuestion();

// 场景3: 问题2选择 "to 5"
console.log('\n=== 场景3: 问题2选择 "to 5" ===');
currentQuestionId = 'q2'; // 重置到问题2
pathStack = ['q1', 'q2'];
selectOption('q2', 'to 5');

// 跳转到问题5
goToNextQuestion();

console.log('\n========================================');
console.log('测试完成');
console.log('========================================');
