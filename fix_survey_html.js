const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'public', 'survey.html');
let content = fs.readFileSync(filePath, 'utf8');

const oldFunction = `        function isCurrentQuestionLast() {
            // 妫€鏌ユ槸鍚槸鏈€鍚竴棰?            const currentIndex = currentSurvey.questions.findIndex(q => q.id === currentQuestionId);

            // 妫€鏌ュ綋鍓嶉鐩箣鍚庢鍚﹁繕鏈夊彲瑙佺殑樼洰
            for (let i = currentIndex + 1; i < currentSurvey.questions.length; i++) {
                const question = currentSurvey.questions[i];
                const isVisible = isQuestionVisible(question);
                console.log(`妫€鏌ラ鐩?${question.id} 鏄惁鍙: ${isVisible}`);
                if (isVisible) {
                    return false;
                }
            }

            return true;
        }`;

const newFunction = `        function isCurrentQuestionLast() {
            // 鍏敹闆嗗綋鍓嶉鐩殑绛锛‘淇?currentAnswers 鏄渶扮殑
            collectCurrentAnswer();
            
            // 妫€鏌ユ槸鍚槸鏈€鍚竴棰?            const currentIndex = currentSurvey.questions.findIndex(q => q.id === currentQuestionId);
            
            // 妫€鏌ュ綋鍓嶉鐩箣鍚庢鍚﹁繕鏈夊彲瑙佺殑樼洰
            for (let i = currentIndex + 1; i < currentSurvey.questions.length; i++) {
                const question = currentSurvey.questions[i];
                const isVisible = isQuestionVisible(question);
                console.log(`妫€鏌ラ鐩?${question.id} 鏄惁鍙: ${isVisible}`);
                if (isVisible) {
                    return false;
                }
            }
            
            // 杩樿妫€鏌ユ槸鍚湁璺宠浆瑙勫垯囧悜庨潰鐨勯鐩?            const currentQuestion = currentSurvey.questions.find(q => q.id === currentQuestionId);
            if (currentQuestion && currentQuestion.jumpRules && currentQuestion.jumpRules.length > 0) {
                const currentAnswer = collectCurrentAnswer();
                for (const rule of currentQuestion.jumpRules) {
                    if (matchJumpRule(currentAnswer, rule)) {
                        const targetQuestion = currentSurvey.questions.find(q => q.id === rule.targetQuestionId);
                        if (targetQuestion) {
                            console.log(`璺宠浆瑙勫垯鎸囧悜樼洰 ${rule.targetQuestionId}锛屼鏄渶鍚竴棰?);
                            return false;
                        }
                    }
                }
            }
            
            return true;
        }`;

content = content.replace(oldFunction, newFunction);

fs.writeFileSync(filePath, content, 'utf8');
console.log('File updated successfully');
