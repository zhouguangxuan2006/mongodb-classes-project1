import re

# 读取文件
with open('public/survey.html', 'r', encoding='utf-8') as f:
    content = f.read()

# 定义旧函数
old_function = r'''        function isCurrentQuestionLast\(\) \{
            // 检查是否是最后一题
            const currentIndex = currentSurvey\.questions\.findIndex\(q => q\.id === currentQuestionId\);
            
            // 检查当前题目之后是否还有可见的题目
            for \(let i = currentIndex \+ 1; i < currentSurvey\.questions\.length; i\+\+\) \{
                const question = currentSurvey\.questions\[i\];
                const isVisible = isQuestionVisible\(question\);
                console\.log\(`检查题目 \$\{question\.id\} 是否可见： \$\{isVisible\}`\);
                if \(isVisible\) \{
                    return false;
                \}
            \}
            
            return true;
        \}'''

# 定义新函数
new_function = '''        function isCurrentQuestionLast() {
            // 先收集当前题目的答案，确保 currentAnswers 是最新的
            collectCurrentAnswer();
            
            // 检查是否是最后一题
            const currentIndex = currentSurvey.questions.findIndex(q => q.id === currentQuestionId);
            
            // 检查当前题目之后是否还有可见的题目
            for (let i = currentIndex + 1; i < currentSurvey.questions.length; i++) {
                const question = currentSurvey.questions[i];
                const isVisible = isQuestionVisible(question);
                console.log(`检查题目 ${question.id} 是否可见：${isVisible}`);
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
                            console.log(`跳转规则指向题目 ${rule.targetQuestionId}，不是最后一题`);
                            return false;
                        }
                    }
                }
            }
            
            return true;
        }'''

# 替换
content = re.sub(old_function, new_function, content, flags=re.DOTALL)

# 写回文件
with open('public/survey.html', 'w', encoding='utf-8') as f:
    f.write(content)

print('File updated successfully')
