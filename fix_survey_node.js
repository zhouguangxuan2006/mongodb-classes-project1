const fs = require('fs');

const filePath = 'public/survey.html';
let content = fs.readFileSync(filePath, 'utf8');

// 找到函数的位置
const startIndex = content.indexOf('function isCurrentQuestionLast()');
if (startIndex === -1) {
    console.log('Function not found!');
    process.exit(1);
}

// 找到函数的结束位置
const endIndex = content.indexOf('        }', startIndex) + 17; // 加上最后的 }

// 提取函数之前的部分
const beforeFunction = content.substring(0, startIndex);

// 提取函数之后的部分
const afterFunction = content.substring(endIndex);

// 新的函数
const newFunction = `function isCurrentQuestionLast() {
            // 先收集当前题目的答案，确保 currentAnswers 是最新的
            collectCurrentAnswer();
            
            // 检查是否是最后一题
            const currentIndex = currentSurvey.questions.findIndex(q => q.id === currentQuestionId);
            
            // 检查当前题目之后是否还有可见的题目
            for (let i = currentIndex + 1; i < currentSurvey.questions.length; i++) {
                const question = currentSurvey.questions[i];
                const isVisible = isQuestionVisible(question);
                console.log(\`检查题目 \${question.id} 是否可见：\${isVisible}\`);
                if (isVisible) {
                    return false;
                }
            }
            
            // 还要检查是否有跳转规则指向后面的题目
            const currentQuestion = currentSurvey.questions.find(q => q.id === currentQuestionId);
            if (currentQuestion && currentQuestion.jumpRules && currentQuestion.jumpRules.length > 0) {
                const currentAnswer = collectCurrentAnswer();
                for (const rule of currentQuestion.jumpRules) {
                    if (matchJumpRule(currentAnswer, rule)) {
                        const targetQuestion = currentSurvey.questions.find(q => q.id === rule.targetQuestionId);
                        if (targetQuestion) {
                            console.log(\`跳转规则指向题目 \${rule.targetQuestionId}，不是最后一题\`);
                            return false;
                        }
                    }
                }
            }
            
            return true;
        }`;

// 组合新的内容
const newContent = beforeFunction + newFunction + afterFunction;

// 写回文件
fs.writeFileSync(filePath, newContent, 'utf8');
console.log('File updated successfully!');
